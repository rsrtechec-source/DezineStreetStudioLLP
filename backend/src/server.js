import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { auth, JWT_SECRET, recordAudit, accessibleProject, issueAuthToken, requirePermission, loadUserPermissionsPayload } from './middleware/auth.js';
import { STAFF_ROLES, isCustomerRole, makeDocNumber } from './utils/roles.js';
import { normalizeEmail, normalizePhone, normalizeText, getIdempotentResult, setIdempotentResult } from './utils/normalize.js';
import { seedRbacIfEmpty, checkUserPermission, buildProjectScopeWhere, buildLeadScopeWhere } from './services/rbacService.js';
import crmRoutes from './routes/crmRoutes.js';
import metaRoutes from './routes/metaRoutes.js';
import rbacRoutes from './routes/rbacRoutes.js';
import workOrderRoutes from './routes/workOrderRoutes.js';
import partnerRoutes from './routes/partnerRoutes.js';
import labourRoutes from './routes/labourRoutes.js';
import executionRoutes from './routes/executionRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import financeReportRoutes from './routes/financeReportRoutes.js';
import engineeringRoutes from './routes/engineeringRoutes.js';
import { generateProjectEstimation } from './services/estimationEngine.js';
import { seedIfEmpty } from '../prisma/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');
const frontendDistDir = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();
const prisma = new PrismaClient();

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || true }));
app.use(express.json({
  limit: '15mb',
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(morgan('dev'));
app.use('/uploads', express.static(uploadsDir));

const safeUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  roleId: u.roleId,
  companyId: u.companyId || 'default',
  teamId: u.teamId || null,
  department: u.department || null,
  assignedLocation: u.assignedLocation || null,
  phone: u.phone,
  city: u.city,
  company: u.company,
  status: u.status
});

// ── HEALTH & PUBLIC WEBSITE ENDPOINTS ──────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'aura-interiors-api', timestamp: new Date().toISOString() }));

app.post('/api/public/enquiries', async (req, res) => {
  const preCleaned = {
    ...req.body,
    name: typeof req.body?.name === 'string' ? req.body.name.trim() : req.body?.name,
    email: typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : req.body?.email,
    phone: typeof req.body?.phone === 'string' ? req.body.phone.trim() : req.body?.phone
  };
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().optional(),
    city: z.string().optional(),
    propertyType: z.string().optional(),
    areaSqft: z.coerce.number().nonnegative().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    notes: z.string().optional()
  });
  const parsed = schema.safeParse(preCleaned);
  if (!parsed.success) return res.status(400).json({ message: 'Please enter a valid name and email address.' });

  const emailNorm = normalizeEmail(parsed.data.email);
  const phoneNorm = normalizePhone(parsed.data.phone);
  const idemKey = `pub-enq:${emailNorm}:${phoneNorm}:${normalizeText(parsed.data.propertyType)}`;
  const cached = getIdempotentResult(idemKey);
  if (cached) return res.status(cached.status).json(cached.body);

  // Check if an identical open enquiry already exists within last 24h
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const existingOpen = await prisma.lead.findFirst({
    where: {
      createdAt: { gte: since },
      stage: { notIn: ['LOST', 'CONVERTED'] },
      OR: [
        { email: emailNorm },
        ...(phoneNorm.length >= 7 ? [{ normalizedPhone: phoneNorm }] : [])
      ]
    },
    orderBy: { createdAt: 'desc' }
  });

  if (existingOpen) {
    await prisma.leadActivity.create({
      data: {
        leadId: existingOpen.id,
        activityType: 'FOLLOW_UP',
        subject: 'Repeat Website Consultation Enquiry',
        notes: parsed.data.notes || `Client re-submitted enquiry for ${parsed.data.propertyType || existingOpen.propertyType}`,
        status: 'PENDING'
      }
    });
    const resp = { lead: existingOpen, message: 'Thank you! Your enquiry is already registered and updated for our design team.' };
    setIdempotentResult(idemKey, 200, resp);
    return res.status(200).json(resp);
  }

  const lead = await prisma.lead.create({
    data: {
      ...parsed.data,
      email: emailNorm,
      normalizedPhone: phoneNorm || null,
      source: 'Public Website',
      stage: 'NEW'
    }
  });

  // Notify admins
  const admins = await prisma.user.findMany({ where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } } });
  if (admins.length) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: 'New Website Enquiry',
        message: `${lead.name} (${lead.propertyType}, ${lead.city || 'India'}) requested a design consultation.`,
        type: 'CRM'
      }))
    });
  }

  res.status(201).json({ message: 'Thank you! Our senior design consultant will contact you shortly.', lead });
});

app.get('/api/public/packages', async (_req, res) => {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'estimation_config' } });
  res.json(setting?.value || {});
});

// ── AUTHENTICATION & ACCOUNT PROFILE ───────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    portal: z.enum(['customer', 'admin']).optional(),
    rememberMe: z.boolean().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password (minimum 8 characters)' });

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }
  if (user.status !== 'ACTIVE') {
    return res.status(403).json({ message: 'Account has been deactivated or suspended. Contact studio administrator.' });
  }

  // Enforce strict portal isolation when portal is specified
  if (parsed.data.portal === 'customer' && !isCustomerRole(user.role)) {
    return res.status(403).json({ message: 'Staff and administrator accounts must sign in via /admin/login.' });
  }
  if (parsed.data.portal === 'admin' && isCustomerRole(user.role)) {
    return res.status(403).json({ message: 'Customer accounts must sign in via the Customer Portal (/login).' });
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const token = issueAuthToken(user);
  const permissions = await loadUserPermissionsPayload(user);
  await recordAudit(user.id, 'USER_LOGIN', 'User', user.id, `${user.role} signed in (${parsed.data.portal || 'direct'})`);
  res.json({ token, user: safeUser(user), permissions });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' });
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user) {
    return res.json({ message: 'If an account matches that email, reset instructions have been issued.' });
  }
  const resetToken = `RST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken, resetTokenExpires: new Date(Date.now() + 30 * 60 * 1000) }
  });
  await recordAudit(user.id, 'PASSWORD_RESET_REQUESTED', 'User', user.id, 'Issued password reset token');
  res.json({
    message: 'Password reset token generated. Enter the token below to set a new password.',
    ...(process.env.NODE_ENV !== 'production' ? { devResetToken: resetToken } : {})
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const parsed = z.object({
    email: z.string().email(),
    token: z.string().min(4),
    newPassword: z.string().min(8)
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Email, reset token, and new password (min 8 chars) are required.' });

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!user || user.resetToken !== parsed.data.token || !user.resetTokenExpires || user.resetTokenExpires < new Date()) {
    return res.status(400).json({ message: 'Invalid or expired password reset token.' });
  }
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetToken: null, resetTokenExpires: null }
  });
  await recordAudit(user.id, 'PASSWORD_RESET_COMPLETED', 'User', user.id, 'Password updated via reset token');
  res.json({ message: 'Password has been reset successfully. You can now sign in.' });
});

app.put('/api/auth/password', auth(), async (req, res) => {
  const parsed = z.object({ currentPassword: z.string().min(8), newPassword: z.string().min(8) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Current and new passwords (min 8 chars) required.' });
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(401).json({ message: 'Current password is incorrect.' });
  }
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  await recordAudit(user.id, 'PASSWORD_CHANGED', 'User', user.id, 'User changed password');
  res.json({ message: 'Password updated successfully.' });
});

app.post('/api/auth/register', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    phone: z.string().optional(),
    city: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Valid name, email and password (min 8 chars) required.' });

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (existing) return res.status(400).json({ message: 'An account with this email already exists.' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone,
      city: parsed.data.city || 'Bengaluru',
      passwordHash,
      role: 'CUSTOMER'
    }
  });

  const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
  await recordAudit(user.id, 'CUSTOMER_REGISTERED', 'User', user.id, 'Self-registered via Customer Portal');
  res.status(201).json({ token, user: safeUser(user) });
});

app.get('/api/auth/me', auth(), async (req, res) => {
  const permissions = await loadUserPermissionsPayload(req.user);
  res.json({ user: req.user, permissions, modules: Object.keys(permissions) });
});

app.put('/api/auth/profile', auth(), async (req, res) => {
  const schema = z.object({ name: z.string().min(2).optional(), phone: z.string().optional(), city: z.string().optional() });
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid profile details' });
  const updated = await prisma.user.update({ where: { id: req.user.id }, data: p.data });
  res.json({ user: safeUser(updated) });
});

// ── DASHBOARD & REAL-TIME DATABASE ANALYTICS ───────────────────────────────────
app.get('/api/dashboard', auth(), async (req, res) => {
  const isCustomer = isCustomerRole(req.user.role);
  const [projPerm, propPerm, custPerm, leadPerm, invPerm, expPerm, auditPerm] = await Promise.all([
    checkUserPermission(req.user, 'projects', 'VIEW'),
    checkUserPermission(req.user, 'properties', 'VIEW'),
    checkUserPermission(req.user, 'customers', 'VIEW'),
    checkUserPermission(req.user, 'leads', 'VIEW'),
    checkUserPermission(req.user, 'invoices', 'VIEW'),
    checkUserPermission(req.user, 'expenses', 'VIEW'),
    checkUserPermission(req.user, 'settings', 'VIEW')
  ]);

  const projWhere = isCustomer
    ? { customerId: req.user.id }
    : projPerm.allowed
      ? buildProjectScopeWhere(req.user, projPerm.scope)
      : { id: '__none__' };

  const propWhere = isCustomer
    ? { customerId: req.user.id }
    : propPerm.allowed
      ? (propPerm.scope === 'COMPANY' || propPerm.scope === 'GLOBAL'
          ? {}
          : { projects: { some: buildProjectScopeWhere(req.user, propPerm.scope) } })
      : { id: '__none__' };

  const [projects, properties, customerCount, leadsCount, materials, proposals, invoices, expenses, purchaseOrders, auditLogs] = await Promise.all([
    projPerm.allowed || isCustomer
      ? prisma.project.findMany({
          where: projWhere,
          include: {
            customer: { select: { id: true, name: true, email: true, phone: true } },
            assignedDesigner: { select: { id: true, name: true } },
            assignedPm: { select: { id: true, name: true } },
            rooms: true,
            proposals: { orderBy: { version: 'desc' } },
            invoices: invPerm.allowed || isCustomer ? true : false,
            tasks: true
          },
          orderBy: { updatedAt: 'desc' }
        })
      : Promise.resolve([]),
    propPerm.allowed || isCustomer
      ? prisma.property.findMany({ where: propWhere, orderBy: { createdAt: 'desc' } })
      : Promise.resolve([]),
    isCustomer
      ? prisma.user.count({ where: { id: req.user.id } })
      : custPerm.allowed
        ? prisma.user.count({ where: { role: { in: ['CUSTOMER', 'CLIENT'] }, companyId: req.user.companyId || 'default' } })
        : Promise.resolve(0),
    !isCustomer && leadPerm.allowed
      ? prisma.lead.count({ where: buildLeadScopeWhere(req.user, leadPerm.scope) })
      : Promise.resolve(0),
    prisma.material.findMany(),
    projPerm.allowed || isCustomer
      ? prisma.proposal.findMany({ where: { project: projWhere } })
      : Promise.resolve([]),
    invPerm.allowed || isCustomer
      ? prisma.invoice.findMany({ where: isCustomer ? { project: { customerId: req.user.id } } : { project: projWhere } })
      : Promise.resolve([]),
    !isCustomer && expPerm.allowed
      ? prisma.expense.findMany({ where: { project: projWhere } })
      : Promise.resolve([]),
    !isCustomer && (expPerm.allowed || projPerm.allowed)
      ? prisma.purchaseOrder.findMany({ where: { project: projWhere } })
      : Promise.resolve([]),
    !isCustomer && auditPerm.allowed
      ? prisma.auditLog.findMany({ take: 12, orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true, role: true } } } })
      : Promise.resolve([])
  ]);

  const totalBudget = projects.reduce((s, p) => s + (p.budget || 0), 0);
  const amountPaid = invoices.filter((i) => i.status === 'PAID').reduce((s, i) => s + i.totalAmount, 0);
  const outstandingAmount = invoices.filter((i) => i.status === 'DUE' || i.status === 'OVERDUE').reduce((s, i) => s + i.totalAmount, 0);
  const totalInvoiced = invoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0) + purchaseOrders.filter((po) => po.status === 'RECEIVED').reduce((s, po) => s + po.totalAmount, 0);

  const pendingProposals = proposals.filter((p) => p.status === 'SENT' || p.status === 'DRAFT' || p.status === 'IN_REVISION').length;
  const approvedProposals = proposals.filter((p) => p.status === 'APPROVED').length;
  const proposalConversionRate = proposals.length ? Math.round((approvedProposals / proposals.length) * 100) : 0;

  const lowStockMaterials = materials.filter((m) => m.stockQty <= m.minStock);

  // Stage breakdown computed directly from DB projects
  const stageMap = {};
  for (const p of projects) {
    stageMap[p.status] = (stageMap[p.status] || 0) + 1;
  }
  const stageChart = Object.entries(stageMap).map(([stage, count]) => ({ stage: stage.replace(/_/g, ' '), count }));

  // Category inventory value chart
  const catMap = {};
  for (const m of materials) {
    catMap[m.category] = (catMap[m.category] || 0) + Math.round(m.stockQty * m.costPrice);
  }
  const categoryChart = Object.entries(catMap).slice(0, 6).map(([category, value]) => ({ category, value }));

  res.json({
    metrics: {
      projects: projects.length,
      properties: properties.length,
      activeProjects: projects.filter((p) => !['COMPLETED', 'HANDOVER'].includes(p.status)).length,
      completedProjects: projects.filter((p) => ['COMPLETED', 'HANDOVER'].includes(p.status)).length,
      customers: customerCount,
      leads: leadsCount,
      materials: materials.length,
      lowStockCount: lowStockMaterials.length,
      proposals: proposals.length,
      pendingProposals,
      approvedProposals,
      proposalConversionRate,
      totalBudget,
      amountPaid,
      outstandingAmount,
      totalInvoiced,
      totalExpenses
    },
    charts: { stageChart, categoryChart },
    projects,
    properties,
    lowStockMaterials,
    auditLogs
  });
});

// ── CRM & LEADS ────────────────────────────────────────────────────────────────
app.get('/api/leads', auth(STAFF_ROLES), async (_req, res) => {
  res.json(await prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }));
});

app.post('/api/leads', auth(STAFF_ROLES), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().optional(),
    city: z.string().optional(),
    propertyType: z.string().optional(),
    areaSqft: z.coerce.number().nonnegative().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    source: z.string().optional(),
    assignedTo: z.string().optional(),
    followUpDate: z.string().optional(),
    notes: z.string().optional()
  });
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid lead details' });
  const lead = await prisma.lead.create({ data: p.data });
  await recordAudit(req.user.id, 'LEAD_CREATED', 'Lead', lead.id, `Created lead ${lead.name}`);
  res.status(201).json(lead);
});

app.patch('/api/leads/:id', auth(STAFF_ROLES), async (req, res) => {
  const lead = await prisma.lead.update({ where: { id: req.params.id }, data: req.body });
  res.json(lead);
});

app.post('/api/leads/:id/convert', auth(['SUPER_ADMIN', 'ADMIN', 'PROJECT_MANAGER', 'SALES_EXECUTIVE']), async (req, res) => {
  const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
  if (!lead) return res.status(404).json({ message: 'Lead not found' });

  if (lead.stage === 'CONVERTED' || lead.convertedProjectId) {
    return res.status(409).json({
      message: 'This lead has already been converted into a project.',
      projectId: lead.convertedProjectId
    });
  }

  const existingLinked = await prisma.project.findFirst({ where: { leadId: lead.id } });
  if (existingLinked) {
    await prisma.lead.update({
      where: { id: lead.id },
      data: { stage: 'CONVERTED', convertedProjectId: existingLinked.id }
    });
    return res.status(409).json({
      message: 'A project already exists for this lead.',
      projectId: existingLinked.id
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const emailNorm = normalizeEmail(lead.email);
    let customer = await tx.user.findUnique({ where: { email: emailNorm } });
    if (!customer) {
      const passwordHash = await bcrypt.hash('Password123!', 12);
      customer = await tx.user.create({
        data: { name: lead.name, email: emailNorm, phone: lead.phone, city: lead.city, passwordHash, role: 'CUSTOMER' }
      });
    }
    const property = await tx.property.create({
      data: {
        customerId: customer.id,
        name: `${lead.name} ${lead.propertyType}`,
        propertyType: lead.propertyType,
        address: lead.propertyAddress || null,
        city: lead.city || 'Bengaluru',
        builtUpArea: lead.areaSqft || 1200,
        carpetArea: Math.round((lead.areaSqft || 1200) * 0.8)
      }
    });
    const project = await tx.project.create({
      data: {
        projectNumber: makeDocNumber('INT'),
        name: `${lead.name} — ${lead.propertyType} Interiors`,
        propertyType: lead.propertyType,
        location: lead.city || 'Bengaluru',
        areaSqft: lead.areaSqft || 1200,
        budget: lead.budget || 850000,
        status: 'REQUIREMENT_GATHERING',
        customerId: customer.id,
        leadId: lead.id,
        propertyId: property.id
      }
    });
    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: {
        stage: 'CONVERTED',
        convertedCustomerId: customer.id,
        convertedProjectId: project.id,
        statusUpdatedAt: new Date(),
        statusUpdatedBy: req.user.name
      }
    });
    return { customer: safeUser(customer), property, project, lead: updatedLead };
  });

  await recordAudit(req.user.id, 'LEAD_CONVERTED', 'Lead', lead.id, `Converted ${lead.name} to customer & project ${result.project.projectNumber}`);
  res.json(result);
});

// ── CUSTOMERS & CUSTOMER 360 & USER MANAGEMENT ─────────────────────────────────
app.get('/api/customers', auth(), requirePermission('customers', 'VIEW'), async (req, res) => {
  const companyFilter = req.authScope === 'GLOBAL' ? {} : { companyId: req.user.companyId || 'default' };
  const scopedFilter =
    req.authScope === 'ASSIGNED' || req.authScope === 'OWN'
      ? {
          OR: [
            { assignedSupport: req.user.name },
            { projects: { some: buildProjectScopeWhere(req.user, 'ASSIGNED') } }
          ]
        }
      : {};
  const customers = await prisma.user.findMany({
    where: { role: { in: ['CUSTOMER', 'CLIENT'] }, ...companyFilter, ...scopedFilter },
    select: {
      id: true, name: true, email: true, phone: true, city: true, role: true, status: true, assignedSupport: true, internalNotes: true, createdAt: true,
      projects: { select: { id: true, budget: true, status: true } },
      _count: { select: { projects: true, properties: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(customers);
});

app.get('/api/customers/:id/360', auth(), requirePermission('customers', 'VIEW'), async (req, res) => {
  const companyFilter = req.authScope === 'GLOBAL' ? {} : { companyId: req.user.companyId || 'default' };
  const customer = await prisma.user.findFirst({
    where: { id: req.params.id, role: { in: ['CUSTOMER', 'CLIENT'] }, ...companyFilter },
    select: {
      id: true, name: true, email: true, phone: true, city: true, status: true, assignedSupport: true, internalNotes: true, createdAt: true, updatedAt: true,
      properties: { orderBy: { createdAt: 'desc' } },
      projects: {
        include: {
          rooms: true,
          designs: { orderBy: { version: 'desc' } },
          proposals: { orderBy: { version: 'desc' } },
          workOrders: { include: { milestones: true }, orderBy: { createdAt: 'desc' } },
          invoices: { orderBy: { createdAt: 'desc' } },
          documents: { orderBy: { createdAt: 'desc' } },
          tasks: true
        },
        orderBy: { createdAt: 'desc' }
      },
      tickets: { orderBy: { updatedAt: 'desc' } },
      auditLogs: { take: 25, orderBy: { createdAt: 'desc' } }
    }
  });
  if (!customer) return res.status(404).json({ message: 'Customer not found' });

  const leads = await prisma.lead.findMany({ where: { email: customer.email }, orderBy: { createdAt: 'desc' } });
  const siteVisits = await prisma.siteVisit.findMany({
    where: {
      OR: [
        { customerId: customer.id },
        ...(leads.length ? [{ leadId: { in: leads.map((l) => l.id) } }] : []),
        ...(customer.projects.length ? [{ projectId: { in: customer.projects.map((p) => p.id) } }] : [])
      ]
    },
    include: { assignedTo: { select: { name: true, role: true } }, project: { select: { name: true, projectNumber: true } } },
    orderBy: { scheduledAt: 'desc' }
  });
  const staff = await prisma.user.findMany({ where: { role: { in: STAFF_ROLES } }, select: { id: true, name: true, role: true } });

  res.json({ customer, leads, siteVisits, staff });
});

app.patch('/api/customers/:id', auth(['SUPER_ADMIN', 'ADMIN', 'PROJECT_MANAGER']), async (req, res) => {
  const allowed = z.object({
    name: z.string().min(2).optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    assignedSupport: z.string().optional(),
    internalNotes: z.string().optional()
  }).safeParse(req.body);
  if (!allowed.success) return res.status(400).json({ message: 'Invalid customer update payload' });

  const updated = await prisma.user.update({
    where: { id: req.params.id },
    data: allowed.data
  });
  await recordAudit(req.user.id, 'CUSTOMER_UPDATED', 'User', updated.id, `Updated Customer 360 profile (${Object.keys(allowed.data).join(', ')})`);
  res.json(safeUser(updated));
});

app.post('/api/customers', auth(['SUPER_ADMIN', 'ADMIN', 'PROJECT_MANAGER']), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().optional(),
    city: z.string().optional(),
    password: z.string().min(8).optional()
  });
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid customer data' });
  const existing = await prisma.user.findUnique({ where: { email: p.data.email.toLowerCase() } });
  if (existing) return res.status(400).json({ message: 'Email already registered' });

  const passwordHash = await bcrypt.hash(p.data.password || 'Password123!', 12);
  const customer = await prisma.user.create({
    data: { name: p.data.name, email: p.data.email.toLowerCase(), phone: p.data.phone, city: p.data.city || 'Bengaluru', passwordHash, role: 'CUSTOMER' }
  });
  await recordAudit(req.user.id, 'CUSTOMER_CREATED', 'User', customer.id, `Created customer ${customer.name}`);
  res.status(201).json(safeUser(customer));
});

app.get('/api/users', auth(['SUPER_ADMIN', 'ADMIN']), async (_req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, phone: true, city: true, role: true, status: true, company: true, createdAt: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(users);
});

app.post('/api/users', auth(['SUPER_ADMIN', 'ADMIN']), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    role: z.string(),
    phone: z.string().optional(),
    city: z.string().optional(),
    password: z.string().min(8).optional()
  });
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid user details' });
  const existing = await prisma.user.findUnique({ where: { email: p.data.email.toLowerCase() } });
  if (existing) return res.status(400).json({ message: 'Email already exists' });

  const passwordHash = await bcrypt.hash(p.data.password || 'Password123!', 12);
  const user = await prisma.user.create({
    data: { name: p.data.name, email: p.data.email.toLowerCase(), role: p.data.role, phone: p.data.phone, city: p.data.city, passwordHash }
  });
  await recordAudit(req.user.id, 'STAFF_CREATED', 'User', user.id, `Added ${user.role}: ${user.name}`);
  res.status(201).json(safeUser(user));
});

app.patch('/api/users/:id', auth(), requirePermission('user_management', 'EDIT'), async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (req.authScope !== 'GLOBAL' && target.companyId !== (req.user.companyId || 'default')) {
    return res.status(404).json({ message: 'User not found' });
  }
  const { name, phone, city, role, status, department, teamId, assignedLocation } = req.body || {};
  if (role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ message: 'Only SUPER_ADMIN can assign SUPER_ADMIN role' });
  }
  if (target.id === req.user.id && role && role !== req.user.role) {
    return res.status(403).json({ message: 'Users cannot modify their own role' });
  }
  const shouldBumpToken = Boolean((role && role !== target.role) || (status && status !== 'ACTIVE'));
  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...(name ? { name: String(name).trim() } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(teamId !== undefined ? { teamId } : {}),
      ...(assignedLocation !== undefined ? { assignedLocation } : {}),
      ...(shouldBumpToken ? { tokenVersion: { increment: 1 } } : {})
    }
  });
  res.json(safeUser(updated));
});

// ── PROPERTIES ─────────────────────────────────────────────────────────────────
app.get('/api/properties', auth(), requirePermission('properties', 'VIEW'), async (req, res) => {
  const where = isCustomerRole(req.user.role)
    ? { customerId: req.user.id }
    : (req.authScope === 'GLOBAL' || req.authScope === 'COMPANY')
      ? {}
      : { projects: { some: buildProjectScopeWhere(req.user, req.authScope) } };
  const properties = await prisma.property.findMany({
    where,
    include: { customer: { select: { name: true, email: true } }, _count: { select: { projects: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(properties);
});

app.post('/api/properties', auth(), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    propertyType: z.string().default('Apartment'),
    address: z.string().optional(),
    city: z.string().default('Bengaluru'),
    state: z.string().default('Karnataka'),
    pinCode: z.string().optional(),
    builtUpArea: z.coerce.number().positive(),
    carpetArea: z.coerce.number().nonnegative().optional(),
    floorNumber: z.coerce.number().int().optional(),
    bedrooms: z.coerce.number().int().nonnegative().optional(),
    bathrooms: z.coerce.number().int().nonnegative().optional(),
    hasKitchen: z.boolean().optional(),
    hasBalcony: z.boolean().optional(),
    hasUtility: z.boolean().optional(),
    notes: z.string().optional(),
    customerId: z.string().optional()
  });
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid property details' });

  const customerId = req.user.role === 'CUSTOMER' ? req.user.id : p.data.customerId;
  if (!customerId) return res.status(400).json({ message: 'Customer selection required' });

  const property = await prisma.property.create({
    data: { ...p.data, carpetArea: p.data.carpetArea || Math.round(p.data.builtUpArea * 0.8), customerId }
  });
  await recordAudit(req.user.id, 'PROPERTY_ADDED', 'Property', property.id, property.name);
  res.status(201).json(property);
});

app.put('/api/properties/:id', auth(), async (req, res) => {
  const existing = await prisma.property.findUnique({ where: { id: req.params.id } });
  if (!existing || (req.user.role === 'CUSTOMER' && existing.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Property not found' });
  }
  const p = z.object({
    name: z.string().min(2).optional(),
    propertyType: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pinCode: z.string().optional(),
    builtUpArea: z.coerce.number().positive().optional(),
    carpetArea: z.coerce.number().nonnegative().optional(),
    bedrooms: z.coerce.number().int().nonnegative().optional(),
    bathrooms: z.coerce.number().int().nonnegative().optional(),
    notes: z.string().optional()
  }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid property update' });

  const updated = await prisma.property.update({ where: { id: existing.id }, data: p.data });
  await recordAudit(req.user.id, 'PROPERTY_UPDATED', 'Property', updated.id, updated.name);
  res.json(updated);
});

app.delete('/api/properties/:id', auth(), async (req, res) => {
  const existing = await prisma.property.findUnique({ where: { id: req.params.id }, include: { _count: { select: { projects: true } } } });
  if (!existing || (req.user.role === 'CUSTOMER' && existing.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Property not found' });
  }
  if (existing._count.projects > 0) {
    return res.status(409).json({ message: 'Cannot delete a property linked to active projects.' });
  }
  await prisma.property.delete({ where: { id: existing.id } });
  await recordAudit(req.user.id, 'PROPERTY_DELETED', 'Property', existing.id, existing.name);
  res.json({ message: 'Property deleted successfully.' });
});

// ── PROJECTS & REQUIREMENT WIZARD ──────────────────────────────────────────────
app.get('/api/projects', auth(), requirePermission('projects', 'VIEW'), async (req, res) => {
  const { search, status } = req.query;
  const scopeWhere = buildProjectScopeWhere(req.user, req.authScope);
  const where = {
    ...scopeWhere,
    ...(status && status !== 'ALL' ? { status: String(status) } : {})
  };
  let projects = await prisma.project.findMany({
    where,
    include: {
      customer: { select: { id: true, name: true, email: true } },
      property: true,
      rooms: true,
      proposals: { orderBy: { version: 'desc' } }
    },
    orderBy: { createdAt: 'desc' }
  });
  if (search) {
    const q = normalizeText(search);
    projects = projects.filter(
      (p) =>
        normalizeText(p.name).includes(q) ||
        normalizeText(p.projectNumber).includes(q) ||
        normalizeText(p.location).includes(q) ||
        normalizeText(p.status).includes(q) ||
        normalizeText(p.customer?.name).includes(q)
    );
  }
  res.json(projects);
});

app.post('/api/projects', auth(), async (req, res) => {
  const preCleaned = {
    ...req.body,
    name: typeof req.body?.name === 'string' ? req.body.name.trim() : req.body?.name,
    location: typeof req.body?.location === 'string' ? req.body.location.trim() : req.body?.location
  };
  const schema = z.object({
    name: z.string().min(2),
    propertyType: z.string().default('Apartment'),
    location: z.string().optional(),
    areaSqft: z.coerce.number().nonnegative().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    designStyle: z.string().optional(),
    packageTier: z.string().optional(),
    propertyId: z.string().optional(),
    customerId: z.string().optional(),
    leadId: z.string().optional(),
    allowDuplicate: z.boolean().optional(),
    rooms: z.array(z.object({
      name: z.string().min(1),
      roomType: z.string().optional(),
      lengthFt: z.coerce.number().positive(),
      widthFt: z.coerce.number().positive(),
      heightFt: z.coerce.number().positive().optional()
    })).optional(),
    requirements: z.any().optional()
  });
  const p = schema.safeParse(preCleaned);
  if (!p.success) return res.status(400).json({ message: 'Invalid project payload' });

  const customerId = req.user.role === 'CUSTOMER' ? req.user.id : p.data.customerId;
  if (!customerId) return res.status(400).json({ message: 'Customer ID required' });

  const normName = normalizeText(p.data.name);
  const normLoc = normalizeText(p.data.location || 'Bengaluru');
  const idemHeader = req.headers['x-idempotency-key'];
  const idemKey = idemHeader ? `proj:${req.user.id}:${idemHeader}` : null;
  const cached = idemKey ? getIdempotentResult(idemKey) : null;
  if (cached && !p.data.allowDuplicate) {
    return res.status(cached.status).json(cached.body);
  }

  // Business-level duplicate detection scoped per customer / lead / property (NOT global project name)
  if (!p.data.allowDuplicate) {
    const custProjects = await prisma.project.findMany({ where: { customerId } });
    const dup = custProjects.find((ex) => {
      if (p.data.leadId && ex.leadId === p.data.leadId) return true;
      const sameName = normalizeText(ex.name) === normName;
      const sameProperty = p.data.propertyId && ex.propertyId === p.data.propertyId;
      const sameLoc = normalizeText(ex.location || 'Bengaluru') === normLoc;
      return sameName && (sameProperty || sameLoc);
    });
    if (dup) {
      return res.status(409).json({
        message: `Potential duplicate project detected for this customer: "${dup.name}" (${dup.projectNumber}).`,
        duplicateId: dup.id,
        existingProject: { id: dup.id, projectNumber: dup.projectNumber, name: dup.name, status: dup.status, location: dup.location }
      });
    }
  }

  const projectNumber = makeDocNumber('INT');
  const roomsInput = p.data.rooms && p.data.rooms.length > 0
    ? p.data.rooms
    : [{ name: 'Living Room', roomType: 'Living Room', lengthFt: 16, widthFt: 12, heightFt: 10 }];

  const project = await prisma.project.create({
    data: {
      projectNumber,
      name: p.data.name,
      propertyType: p.data.propertyType,
      location: p.data.location || 'Bengaluru',
      areaSqft: p.data.areaSqft || roomsInput.reduce((s, r) => s + r.lengthFt * r.widthFt, 0),
      budget: p.data.budget || 850000,
      designStyle: p.data.designStyle || 'Contemporary',
      packageTier: p.data.packageTier || 'Standard',
      status: 'REQUIREMENT_GATHERING',
      customerId,
      leadId: p.data.leadId || null,
      propertyId: p.data.propertyId || null,
      rooms: { create: roomsInput }
    },
    include: { customer: { select: { name: true, email: true } }, rooms: true }
  });

  if (p.data.requirements) {
    await prisma.projectRequirement.create({
      data: {
        projectId: project.id,
        designStyle: p.data.requirements.designStyle || project.designStyle,
        materialPref: p.data.requirements.materialPref || 'BWP Plywood & Matte Laminate',
        colourPref: p.data.requirements.colourPref || 'Warm Ivory & Bronze',
        furnitureReq: p.data.requirements.furnitureReq || '',
        storageReq: p.data.requirements.storageReq || '',
        kitchenReq: p.data.requirements.kitchenReq || '',
        lightingReq: p.data.requirements.lightingReq || '',
        ceilingReq: p.data.requirements.ceilingReq || '',
        civilWork: Boolean(p.data.requirements.civilWork),
        electricalWork: p.data.requirements.electricalWork !== false,
        plumbingWork: Boolean(p.data.requirements.plumbingWork),
        timelineWeeks: Number(p.data.requirements.timelineWeeks || 8),
        specialNotes: p.data.requirements.specialNotes || ''
      }
    });
  }

  setIdempotentResult(idemKey, 201, project);
  await recordAudit(req.user.id, 'PROJECT_CREATED', 'Project', project.id, `${project.projectNumber}: ${project.name}`);
  res.status(201).json(project);
});

app.get('/api/projects/:id', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const full = await prisma.project.findUnique({
    where: { id: project.id },
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      property: true,
      assignedDesigner: { select: { id: true, name: true, email: true } },
      assignedPm: { select: { id: true, name: true, email: true } },
      rooms: true,
      requirements: true,
      designs: { orderBy: { version: 'desc' } },
      estimates: { orderBy: { createdAt: 'desc' } },
      proposals: { orderBy: { version: 'desc' } },
      tasks: { orderBy: { startDay: 'asc' } },
      invoices: { orderBy: { createdAt: 'asc' } },
      documents: { orderBy: { createdAt: 'desc' } },
      shortlists: { include: { material: true } }
    }
  });
  res.json(full);
});

app.put('/api/projects/:id', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const schema = z.object({
    name: z.string().min(2).optional(),
    status: z.enum(['ENQUIRY', 'REQUIREMENT_GATHERING', 'DESIGN_IN_PROGRESS', 'ESTIMATION', 'PROPOSAL_SENT', 'EXECUTION', 'HANDOVER', 'COMPLETED', 'ON_HOLD']).optional(),
    location: z.string().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    progressPct: z.coerce.number().int().min(0).max(100).optional(),
    designStyle: z.string().optional(),
    packageTier: z.string().optional(),
    startDate: z.string().optional(),
    targetEndDate: z.string().optional(),
    assignedDesignerId: z.string().nullable().optional(),
    assignedPmId: z.string().nullable().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid project update fields' });

  const updated = await prisma.project.update({ where: { id: project.id }, data: parsed.data });
  await recordAudit(req.user.id, 'PROJECT_UPDATED', 'Project', updated.id, `${updated.projectNumber}: ${updated.status} (${updated.progressPct}%)`);
  res.json(updated);
});

// ── ROOMS ──────────────────────────────────────────────────────────────────────
app.get('/api/projects/:id/rooms', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await prisma.room.findMany({ where: { projectId: project.id } }));
});

app.post('/api/projects/:id/rooms', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  const p = z.object({
    name: z.string().min(1),
    roomType: z.string().default('Living Room'),
    lengthFt: z.coerce.number().positive(),
    widthFt: z.coerce.number().positive(),
    heightFt: z.coerce.number().positive().default(10),
    flooringType: z.string().default('Porcelain Tile'),
    ceilingType: z.string().default('Gypsum Cove'),
    wallColor: z.string().default('#F7F5F0'),
    floorColor: z.string().default('#C89D66')
  }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid room dimensions' });
  const room = await prisma.room.create({ data: { ...p.data, projectId: project.id } });
  res.status(201).json(room);
});

app.delete('/api/projects/:id/rooms/:roomId', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  await prisma.room.deleteMany({ where: { id: req.params.roomId, projectId: project.id } });
  res.json({ message: 'Room deleted' });
});

// ── 2D / 3D DESIGN VERSIONS (PERSISTENT) ───────────────────────────────────────
app.get('/api/projects/:id/designs', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await prisma.designVersion.findMany({ where: { projectId: project.id }, orderBy: { version: 'desc' } }));
});

app.post('/api/projects/:id/designs', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const latest = await prisma.designVersion.findFirst({ where: { projectId: project.id }, orderBy: { version: 'desc' } });
  const version = (latest?.version || 0) + 1;

  const design = await prisma.designVersion.create({
    data: {
      projectId: project.id,
      roomId: req.body.roomId || null,
      version,
      title: req.body.title || `Interior Layout Revision v${version}`,
      status: req.body.status || 'DRAFT',
      canvasData: req.body.canvasData || { roomLengthFt: 18, roomWidthFt: 14, wallHeightFt: 10, items: [] },
      notes: req.body.notes || '',
      createdBy: req.user.name
    }
  });
  await recordAudit(req.user.id, 'DESIGN_SAVED', 'DesignVersion', design.id, `Saved ${design.title}`);
  res.status(201).json(design);
});

app.patch('/api/designs/:id/status', auth(), async (req, res) => {
  const design = await prisma.designVersion.findUnique({ where: { id: req.params.id }, include: { project: true } });
  if (!design || (req.user.role === 'CUSTOMER' && design.project.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Design revision not found' });
  }
  const status = z.enum(['DRAFT', 'SUBMITTED', 'REVISION_REQUESTED', 'APPROVED', 'LOCKED']).safeParse(req.body.status);
  if (!status.success) return res.status(400).json({ message: 'Invalid status' });
  const updated = await prisma.designVersion.update({ where: { id: design.id }, data: { status: status.data, notes: req.body.notes ?? design.notes } });
  await recordAudit(req.user.id, `DESIGN_${status.data}`, 'DesignVersion', design.id, updated.title);
  res.json(updated);
});

// ── MATERIALS, SHORTLISTS & VENDORS ────────────────────────────────────────────
app.get('/api/materials', auth(), async (_req, res) => {
  res.json(await prisma.material.findMany({ include: { supplier: { select: { id: true, name: true } } }, orderBy: { category: 'asc' } }));
});

app.post('/api/materials', auth(['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT', 'ESTIMATOR']), async (req, res) => {
  const p = z.object({
    name: z.string().min(2),
    category: z.string(),
    brand: z.string().optional(),
    spec: z.string().optional(),
    dimensions: z.string().optional(),
    unit: z.string(),
    costPrice: z.coerce.number().nonnegative().optional(),
    unitPrice: z.coerce.number().nonnegative(),
    gstPct: z.coerce.number().nonnegative().optional(),
    sku: z.string().optional(),
    stockQty: z.coerce.number().nonnegative().optional(),
    minStock: z.coerce.number().nonnegative().optional(),
    swatchColor: z.string().optional(),
    supplierId: z.string().optional()
  }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid material details' });
  const mat = await prisma.material.create({ data: p.data });
  res.status(201).json(mat);
});

app.put('/api/materials/:id', auth(['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT', 'ESTIMATOR']), async (req, res) => {
  const mat = await prisma.material.update({ where: { id: req.params.id }, data: req.body });
  res.json(mat);
});

app.post('/api/projects/:id/shortlist', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  const item = await prisma.projectMaterial.create({
    data: { projectId: project.id, materialId: req.body.materialId, roomName: req.body.roomName || 'General', quantity: Number(req.body.quantity || 1) },
    include: { material: true }
  });
  res.status(201).json(item);
});

app.delete('/api/projects/:id/shortlist/:shortlistId', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  await prisma.projectMaterial.deleteMany({ where: { id: req.params.shortlistId, projectId: project.id } });
  res.json({ message: 'Removed from shortlist' });
});

app.get('/api/vendors', auth(STAFF_ROLES), async (_req, res) => {
  res.json(await prisma.vendor.findMany({ include: { _count: { select: { materials: true, purchaseOrders: true } } }, orderBy: { name: 'asc' } }));
});

app.post('/api/vendors', auth(['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT']), async (req, res) => {
  const v = await prisma.vendor.create({ data: req.body });
  res.status(201).json(v);
});

// ── AUTOMATED FORMULA-DRIVEN BOM & BOQ ENGINE ──────────────────────────────────
app.post('/api/projects/:id/estimate', auth(), async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, ...(req.user.role === 'CUSTOMER' ? { customerId: req.user.id } : {}) },
    include: { rooms: true, designs: { orderBy: { version: 'desc' }, take: 1 } }
  });
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const [materials, configSetting] = await Promise.all([
    prisma.material.findMany(),
    prisma.systemSetting.findUnique({ where: { key: 'estimation_config' } })
  ]);

  const designItems = project.designs?.[0]?.canvasData?.items || [];
  const packageTier = req.body.packageType || project.packageTier || 'Standard';
  const discount = Number(req.body.discount || 0);

  const calc = generateProjectEstimation({
    project,
    rooms: project.rooms,
    designItems,
    materials,
    config: configSetting?.value || {},
    packageTier,
    discount
  });

  const estimate = await prisma.estimate.create({
    data: {
      projectId: project.id,
      packageType: calc.packageType,
      materialCost: calc.materialCost,
      labourCost: calc.labourCost,
      designFee: calc.designFee,
      pmFee: calc.pmFee,
      transportCost: calc.transportCost,
      discount: calc.discount,
      wastagePct: calc.wastagePct,
      subtotal: calc.subtotal,
      tax: calc.tax,
      total: calc.total,
      bom: calc.bom,
      boq: calc.boq,
      notes: `Auto-computed from ${project.rooms.length} room measurements & ${designItems.length} 2D layout objects.`
    }
  });

  await recordAudit(req.user.id, 'ESTIMATE_GENERATED', 'Estimate', estimate.id, `${packageTier} BOQ Total ₹${estimate.total}`);
  res.status(201).json(estimate);
});

app.put('/api/estimates/:id', auth(['SUPER_ADMIN', 'ADMIN', 'ESTIMATOR', 'DESIGNER']), async (req, res) => {
  const existing = await prisma.estimate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ message: 'Estimate not found' });

  const boq = req.body.boq || existing.boq;
  const bom = req.body.bom || existing.bom;
  const materialCost = boq.reduce((s, r) => s + Math.round(Number(r.quantity) * Number(r.matRate || 0)), 0);
  const labourCost = boq.reduce((s, r) => s + Math.round(Number(r.quantity) * Number(r.labRate || 0)), 0);
  const subtotal = materialCost + labourCost + existing.designFee + existing.pmFee + existing.transportCost - Number(req.body.discount ?? existing.discount);
  const tax = Math.round(subtotal * 0.18);
  const total = subtotal + tax;

  const updated = await prisma.estimate.update({
    where: { id: existing.id },
    data: { boq, bom, materialCost, labourCost, subtotal, tax, total }
  });
  res.json(updated);
});

// ── QUOTATIONS & PROPOSALS (WITH TRANSACTIONAL AUTO-PROJECT/INVOICE WORKFLOW) ─
app.get('/api/projects/:id/proposals', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await prisma.proposal.findMany({ where: { projectId: project.id }, orderBy: { version: 'desc' } }));
});

app.post('/api/projects/:id/proposals', auth(['SUPER_ADMIN', 'ADMIN', 'DESIGNER', 'ESTIMATOR', 'PROJECT_MANAGER']), async (req, res) => {
  const project = await prisma.project.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const latest = await prisma.proposal.findFirst({ where: { projectId: project.id }, orderBy: { version: 'desc' } });
  const version = (latest?.version || 0) + 1;

  const proposal = await prisma.proposal.create({
    data: {
      proposalNumber: `PROP-${project.projectNumber}-V${version}`,
      projectId: project.id,
      title: req.body.title || `${project.name} — Turnkey Proposal v${version}`,
      description: req.body.description || 'Complete modular interiors, civil finishes, lighting & supervision.',
      scopeSummary: req.body.scopeSummary || `${project.areaSqft} sq.ft turnkey scope`,
      timelineWeeks: Number(req.body.timelineWeeks || 8),
      amount: Number(req.body.amount || project.budget || 850000),
      status: 'SENT',
      version
    }
  });

  await prisma.project.update({ where: { id: project.id }, data: { status: 'PROPOSAL_SENT' } });
  await prisma.notification.create({
    data: {
      userId: project.customerId,
      title: 'New Quotation Proposal Received',
      message: `${proposal.title} (₹${proposal.amount.toLocaleString('en-IN')}) is ready for your digital approval.`,
      type: 'PROPOSAL'
    }
  });
  await recordAudit(req.user.id, 'PROPOSAL_SENT', 'Proposal', proposal.id, proposal.proposalNumber);
  res.status(201).json(proposal);
});

app.patch('/api/proposals/:id/status', auth(), async (req, res) => {
  const proposal = await prisma.proposal.findUnique({ where: { id: req.params.id }, include: { project: true } });
  if (!proposal || (req.user.role === 'CUSTOMER' && proposal.project.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Proposal not found' });
  }
  if (proposal.status === 'APPROVED') {
    return res.status(409).json({ message: 'Approved proposals are immutable. Publish a new proposal version for subsequent revisions.' });
  }
  const status = z.enum(['APPROVED', 'REJECTED', 'DRAFT', 'SENT', 'IN_REVISION']).safeParse(req.body.status);
  if (!status.success) return res.status(400).json({ message: 'Invalid status' });

  const updated = await prisma.$transaction(async (tx) => {
    const pUpd = await tx.proposal.update({
      where: { id: proposal.id },
      data: {
        status: status.data,
        customerComment: req.body.customerComment || proposal.customerComment,
        approvedAt: status.data === 'APPROVED' ? new Date() : proposal.approvedAt
      }
    });

    if (status.data === 'APPROVED') {
      await tx.project.update({
        where: { id: proposal.projectId },
        data: { status: 'EXECUTION', budget: proposal.amount, progressPct: Math.max(45, proposal.project.progressPct) }
      });

      const existingInvCount = await tx.invoice.count({ where: { projectId: proposal.projectId } });
      if (existingInvCount === 0) {
        const stages = [
          { label: 'Booking & Design Signoff (10%)', pct: 0.1, status: 'DUE', days: 3 },
          { label: 'Factory Production & Material Dispatch (40%)', pct: 0.4, status: 'UPCOMING', days: 14 },
          { label: 'Site Installation & Finishing (30%)', pct: 0.3, status: 'UPCOMING', days: 30 },
          { label: 'Final Handover & Warranty Issuance (20%)', pct: 0.2, status: 'UPCOMING', days: 45 }
        ];
        for (let i = 0; i < stages.length; i++) {
          const totalAmount = Math.round(proposal.amount * stages[i].pct);
          const baseAmount = Math.round(totalAmount / 1.18);
          const gstAmount = totalAmount - baseAmount;
          const due = new Date(Date.now() + stages[i].days * 86400000).toISOString().slice(0, 10);
          await tx.invoice.create({
            data: {
              invoiceNumber: `INV-${proposal.project.projectNumber}-${i + 1}`,
              projectId: proposal.projectId,
              milestone: stages[i].label,
              invoiceType: i === 0 ? 'TAX_INVOICE' : 'PROFORMA',
              baseAmount,
              gstAmount,
              totalAmount,
              status: stages[i].status,
              dueDate: due
            }
          });
        }
      }
    }
    return pUpd;
  });

  await recordAudit(req.user.id, `PROPOSAL_${status.data}`, 'Proposal', proposal.id, req.body.customerComment || '');
  res.json(updated);
});

// ── TASKS & EXECUTION TRACKING ─────────────────────────────────────────────────
app.get('/api/projects/:id/tasks', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await prisma.task.findMany({ where: { projectId: project.id }, orderBy: { startDay: 'asc' } }));
});

app.post('/api/projects/:id/tasks', auth(STAFF_ROLES), async (req, res) => {
  const project = await prisma.project.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ message: 'Project not found' });
  const task = await prisma.task.create({
    data: {
      projectId: project.id,
      title: req.body.title,
      phase: req.body.phase || 'Execution',
      category: req.body.category || 'General',
      assignee: req.body.assignee || 'Site Supervisor',
      status: req.body.status || 'PENDING',
      progressPct: Number(req.body.progressPct || 0),
      startDay: Number(req.body.startDay || 1),
      durationDay: Number(req.body.durationDay || 5),
      dueDate: req.body.dueDate || ''
    }
  });
  res.status(201).json(task);
});

app.patch('/api/tasks/:id', auth([...STAFF_ROLES, 'CONTRACTOR']), async (req, res) => {
  const task = await prisma.task.update({ where: { id: req.params.id }, data: req.body });
  // Recalculate project completion %
  const allTasks = await prisma.task.findMany({ where: { projectId: task.projectId } });
  if (allTasks.length > 0) {
    const avg = Math.round(allTasks.reduce((s, t) => s + (t.status === 'COMPLETED' ? 100 : t.progressPct), 0) / allTasks.length);
    await prisma.project.update({ where: { id: task.projectId }, data: { progressPct: avg } });
  }
  res.json(task);
});

// ── PROCUREMENT & PURCHASE ORDERS (STOCK SYNC) ─────────────────────────────────
app.get('/api/purchase-orders', auth([...STAFF_ROLES, 'VENDOR']), async (_req, res) => {
  res.json(await prisma.purchaseOrder.findMany({
    include: { vendor: true, project: { select: { id: true, name: true, projectNumber: true } } },
    orderBy: { createdAt: 'desc' }
  }));
});

app.post('/api/purchase-orders', auth(['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT', 'PROJECT_MANAGER']), async (req, res) => {
  const items = req.body.items || [];
  const totalAmount = items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.rate || 0), 0);
  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: `PO-2026-${Math.floor(500 + Math.random() * 499)}`,
      projectId: req.body.projectId || null,
      vendorId: req.body.vendorId,
      items,
      totalAmount,
      status: 'ISSUED',
      expectedDate: req.body.expectedDate || ''
    },
    include: { vendor: true }
  });
  await recordAudit(req.user.id, 'PO_ISSUED', 'PurchaseOrder', po.id, `${po.poNumber} ₹${totalAmount}`);
  res.status(201).json(po);
});

app.patch('/api/purchase-orders/:id/receive', auth(['SUPER_ADMIN', 'ADMIN', 'PROCUREMENT', 'PROJECT_MANAGER']), async (req, res) => {
  const po = await prisma.purchaseOrder.findUnique({ where: { id: req.params.id } });
  if (!po) return res.status(404).json({ message: 'PO not found' });
  if (po.status === 'RECEIVED') return res.status(400).json({ message: 'PO already received into inventory' });

  const updated = await prisma.$transaction(async (tx) => {
    const poUpd = await tx.purchaseOrder.update({
      where: { id: po.id },
      data: { status: 'RECEIVED', receivedAt: new Date() }
    });
    for (const item of po.items || []) {
      if (item.sku) {
        await tx.material.updateMany({
          where: { sku: item.sku },
          data: { stockQty: { increment: Number(item.qty || 0) } }
        });
      }
    }
    return poUpd;
  });

  await recordAudit(req.user.id, 'GRN_RECORDED', 'PurchaseOrder', po.id, `Received ${po.poNumber} into stock`);
  res.json(updated);
});

// ── FINANCE: INVOICES, RAZORPAY SANDBOX VERIFICATION & EXPENSES ────────────────
app.get('/api/invoices', auth(), async (req, res) => {
  const where = req.user.role === 'CUSTOMER' ? { project: { customerId: req.user.id } } : {};
  res.json(await prisma.invoice.findMany({
    where,
    include: { project: { select: { id: true, name: true, projectNumber: true, customer: { select: { name: true } } } } },
    orderBy: { createdAt: 'desc' }
  }));
});

app.post('/api/invoices/:id/razorpay-order', auth(), async (req, res) => {
  const inv = await prisma.invoice.findUnique({ where: { id: req.params.id }, include: { project: true } });
  if (!inv || (req.user.role === 'CUSTOMER' && inv.project.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Invoice not found' });
  }
  const orderId = `order_RZP_${Date.now()}`;
  res.json({
    orderId,
    amountPaise: Math.round(inv.totalAmount * 100),
    currency: 'INR',
    keyMode: process.env.RAZORPAY_KEY_ID ? 'LIVE_CONFIGURED' : 'SANDBOX_VERIFICATION',
    invoiceNumber: inv.invoiceNumber
  });
});

app.post('/api/invoices/:id/verify-payment', auth(), async (req, res) => {
  const inv = await prisma.invoice.findUnique({ where: { id: req.params.id }, include: { project: true } });
  if (!inv || (req.user.role === 'CUSTOMER' && inv.project.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Invoice not found' });
  }
  const { orderId, paymentMode, transactionRef, amount } = req.body;
  if (!orderId && !transactionRef) {
    return res.status(400).json({ message: 'Verified payment gateway reference or UTR is required.' });
  }
  if (amount !== undefined && Math.round(Number(amount)) !== Math.round(inv.totalAmount)) {
    return res.status(400).json({ message: `Payment amount mismatch. Expected ₹${inv.totalAmount}.` });
  }
  if (inv.status === 'PAID') {
    if (transactionRef && inv.transactionRef === transactionRef) {
      return res.json(inv); // Idempotent replay returns settled invoice safely
    }
    return res.status(409).json({ message: 'Invoice is already settled.' });
  }
  if (transactionRef) {
    const dupRef = await prisma.invoice.findFirst({ where: { transactionRef } });
    if (dupRef) {
      return res.status(409).json({ message: `Duplicate transaction reference ${transactionRef} already recorded on ${dupRef.invoiceNumber}.` });
    }
  }

  const updated = await prisma.invoice.update({
    where: { id: inv.id },
    data: {
      status: 'PAID',
      paidAt: new Date(),
      paymentMode: paymentMode || 'Razorpay Sandbox',
      transactionRef: transactionRef || `pay_RZP_${Date.now().toString(36).toUpperCase()}`
    }
  });
  await recordAudit(req.user.id, 'PAYMENT_VERIFIED', 'Invoice', inv.id, `${inv.invoiceNumber} ₹${inv.totalAmount} (${updated.transactionRef})`);
  res.json(updated);
});

app.get('/api/expenses', auth(['SUPER_ADMIN', 'ADMIN', 'FINANCE', 'PROJECT_MANAGER']), async (_req, res) => {
  res.json(await prisma.expense.findMany({
    include: { project: { select: { id: true, name: true, projectNumber: true } } },
    orderBy: { createdAt: 'desc' }
  }));
});

app.post('/api/expenses', auth(['SUPER_ADMIN', 'ADMIN', 'FINANCE', 'PROJECT_MANAGER']), async (req, res) => {
  const exp = await prisma.expense.create({
    data: {
      projectId: req.body.projectId || null,
      title: req.body.title,
      category: req.body.category || 'Material',
      amount: Number(req.body.amount),
      paidTo: req.body.paidTo || '',
      expenseDate: req.body.expenseDate || new Date().toISOString().slice(0, 10),
      notes: req.body.notes || ''
    }
  });
  res.status(201).json(exp);
});

// ── DOCUMENTS & FILE UPLOADS ───────────────────────────────────────────────────
app.get('/api/projects/:id/documents', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await prisma.document.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' } }));
});

app.post('/api/projects/:id/documents', auth(), async (req, res) => {
  const project = await accessibleProject(req.params.id, req.user);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  let fileUrl = req.body.fileUrl || '#uploaded';
  if (req.body.base64Data && req.body.fileName) {
    const cleanName = req.body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalName = `${Date.now()}_${cleanName}`;
    const base64Body = req.body.base64Data.includes(',') ? req.body.base64Data.split(',')[1] : req.body.base64Data;
    fs.writeFileSync(path.join(uploadsDir, finalName), Buffer.from(base64Body, 'base64'));
    fileUrl = `/uploads/${finalName}`;
  }

  const doc = await prisma.document.create({
    data: {
      projectId: project.id,
      title: req.body.title || req.body.fileName || 'Uploaded Document',
      category: req.body.category || 'Floor Plan',
      fileType: req.body.fileType || 'FILE',
      fileUrl,
      uploadedBy: req.user.name
    }
  });
  await recordAudit(req.user.id, 'DOCUMENT_UPLOADED', 'Document', doc.id, doc.title);
  res.status(201).json(doc);
});

// ── SUPPORT TICKETS, NOTIFICATIONS, AUDIT LOGS & SETTINGS ──────────────────────
app.get('/api/tickets', auth(), async (req, res) => {
  const where = req.user.role === 'CUSTOMER' ? { customerId: req.user.id } : {};
  res.json(await prisma.supportTicket.findMany({
    where,
    include: { customer: { select: { name: true, email: true } }, project: { select: { name: true } } },
    orderBy: { updatedAt: 'desc' }
  }));
});

app.post('/api/tickets', auth(), async (req, res) => {
  const customerId = req.user.role === 'CUSTOMER' ? req.user.id : req.body.customerId;
  const ticket = await prisma.supportTicket.create({
    data: {
      customerId,
      projectId: req.body.projectId || null,
      subject: req.body.subject,
      category: req.body.category || 'General Query',
      priority: req.body.priority || 'NORMAL',
      status: 'OPEN',
      messages: [{ sender: req.user.name, role: req.user.role, text: req.body.message, time: new Date().toISOString().slice(0, 16).replace('T', ' ') }]
    }
  });
  res.status(201).json(ticket);
});

app.post('/api/tickets/:id/reply', auth(), async (req, res) => {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: req.params.id } });
  if (!ticket || (req.user.role === 'CUSTOMER' && ticket.customerId !== req.user.id)) {
    return res.status(404).json({ message: 'Ticket not found' });
  }
  const messages = [...(Array.isArray(ticket.messages) ? ticket.messages : []), {
    sender: req.user.name,
    role: req.user.role,
    text: req.body.text,
    time: new Date().toISOString().slice(0, 16).replace('T', ' ')
  }];
  const updated = await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: { messages, status: req.body.status || ticket.status }
  });
  res.json(updated);
});

app.get('/api/notifications', auth(), async (req, res) => {
  res.json(await prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 25 }));
});

app.patch('/api/notifications/read-all', auth(), async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id }, data: { isRead: true } });
  res.json({ ok: true });
});

app.get('/api/audit-logs', auth(['SUPER_ADMIN', 'ADMIN']), async (_req, res) => {
  res.json(await prisma.auditLog.findMany({ take: 60, orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true, role: true } } } }));
});

app.get('/api/settings', auth(), async (_req, res) => {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'estimation_config' } });
  res.json(setting?.value || {});
});

app.put('/api/settings', auth(['SUPER_ADMIN', 'ADMIN']), async (req, res) => {
  const setting = await prisma.systemSetting.upsert({
    where: { key: 'estimation_config' },
    update: { value: req.body },
    create: { key: 'estimation_config', value: req.body }
  });
  await recordAudit(req.user.id, 'SETTINGS_UPDATED', 'SystemSetting', 'estimation_config', 'Updated estimation & company rates');
  res.json(setting.value);
});

// ── AI ASSISTANT (CONFIGURABLE OPENAI + CONTEXT-ISOLATED ENGINE) ───────────────
app.post('/api/ai/chat', auth(), async (req, res) => {
  const { message, projectId } = req.body;
  if (!message) return res.status(400).json({ message: 'Message is required' });

  let projectContext = null;
  if (projectId) {
    projectContext = await prisma.project.findFirst({
      where: { id: projectId, ...(req.user.role === 'CUSTOMER' ? { customerId: req.user.id } : {}) },
      include: { rooms: true, estimates: { orderBy: { createdAt: 'desc' }, take: 1 }, proposals: { orderBy: { version: 'desc' }, take: 1 } }
    });
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `You are Aura Interiors AI — an enterprise interior design & construction specialist.
Authenticated User: ${req.user.name} (${req.user.role}). Strictly never expose other customers' data.
${projectContext ? `Project: ${projectContext.name} (${projectContext.propertyType}, ${projectContext.areaSqft} sqft, Budget ₹${projectContext.budget}). Rooms: ${projectContext.rooms.map((r) => `${r.name} ${r.lengthFt}x${r.widthFt}ft`).join(', ')}.` : 'General consultation mode.'}
Clearly mark AI cost/quantity estimates as advisory suggestions subject to BOQ engine validation.`
            },
            { role: 'user', content: message }
          ]
        })
      });
      const data = await response.json();
      if (data.choices?.[0]?.message?.content) {
        return res.json({ reply: data.choices[0].message.content, provider: 'openai', model: 'gpt-4o-mini' });
      }
    } catch (err) {
      console.warn('OpenAI API fallback:', err.message);
    }
  }

  const q = message.toLowerCase();
  const area = projectContext?.rooms?.reduce((s, r) => s + r.lengthFt * r.widthFt, 0) || projectContext?.areaSqft || 1120;
  let reply = '';

  if (q.includes('boq') || q.includes('bom') || q.includes('cost') || q.includes('budget') || q.includes('estimate')) {
    const latestEst = projectContext?.estimates?.[0];
    if (latestEst) {
      reply = `### Validated BOQ Summary — ${projectContext.name}\nYour latest saved **${latestEst.packageType}** BOQ totals **₹${latestEst.total.toLocaleString('en-IN')}** (including 18% GST of ₹${latestEst.tax.toLocaleString('en-IN')}):\n\n- **Material Supply**: ₹${latestEst.materialCost.toLocaleString('en-IN')}\n- **Skilled Labour & Installation**: ₹${latestEst.labourCost.toLocaleString('en-IN')}\n- **Design & Project Management**: ₹${(latestEst.designFee + latestEst.pmFee).toLocaleString('en-IN')}\n\nOpen the **BOQ & Estimation** tab to inspect all ${Array.isArray(latestEst.boq) ? latestEst.boq.length : ''} line items or export to Excel/PDF.`;
    } else {
      reply = `### Advisory Budget Guidance (${area} sq.ft)\n*(Advisory suggestion — generate a formal BOQ in the Estimation engine for locked rates)*\n\n- **Economy Package**: ~₹${Math.round(area * 1150).toLocaleString('en-IN')}\n- **Standard Signature**: ~₹${Math.round(area * 1450).toLocaleString('en-IN')}\n- **Premium Bespoke**: ~₹${Math.round(area * 1950).toLocaleString('en-IN')}\n- **Luxury Italian**: ~₹${Math.round(area * 2650).toLocaleString('en-IN')}`;
    }
  } else if (q.includes('ply') || q.includes('hdhmr') || q.includes('mdf') || q.includes('material')) {
    reply = `### Material Engineering Comparison (Aura Interiors Spec)\n\n1. **CenturyPly BWP 710 Marine Grade (₹2,550/sheet)**: Mandatory for wet-zone kitchen base carcasses and sink cabinets.\n2. **Action TESA HDHMR (₹2,050/sheet)**: Superior density (850+ kg/m³) for wardrobe shutters, fluted CNC panels, and dry storage.\n3. **Surface Finishes**: Pair **Merino Matte Anti-Fingerprint Laminates** for daily durability or **Decowood Teak Veneer** for feature living walls.`;
  } else if (q.includes('kitchen') || q.includes('living') || q.includes('bedroom') || q.includes('design') || q.includes('style')) {
    reply = `### Architectural Design Direction — ${projectContext?.name || 'Modern Residence'}\n\n- **Palette**: Warm Ivory (\`#F7F5F0\`), Charcoal Slate (\`#252522\`), Soft Sage (\`#89917D\`), and Muted Bronze (\`#A88A63\`).\n- **Spatial Zoning**: Keep a minimum 36-inch circulation corridor. Position your sofa facing the focal fluted media console with indirect 3000K cove lighting.\n- **3D Preview**: Open the **2D Floor Plan** editor to position furniture and immediately switch to **3D Visualization** to walk through the room.`;
  } else {
    reply = `### Aura Interiors AI Studio Assistant\nHello **${req.user.name}**. I have loaded your authorized workspace context${projectContext ? ` (**${projectContext.name}**, ${projectContext.rooms?.length || 0} rooms, ${area} sq.ft)` : ''}.\n\nTry asking:\n- *"Explain my project BOQ and material split"*\n- *"Compare BWP Plywood vs HDHMR for wardrobes"*\n- *"Suggest a modern living room layout & lighting plan"*\n- *"Compare Standard vs Premium package costs"*`;
  }

  res.json({ reply, provider: 'aura-interiors-context-engine', model: 'architectural-v3' });
});

// ── MODULAR ENTERPRISE ERP ROUTERS ─────────────────────────────────────────────
app.use('/api/crm', crmRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/rbac', rbacRoutes);
app.use('/api', workOrderRoutes);
app.use('/api/partners', partnerRoutes);
app.use('/api/labour', labourRoutes);
app.use('/api/execution', executionRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api', financeReportRoutes);
app.use('/api', engineeringRoutes);

if (fs.existsSync(frontendDistDir)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path === '/health') {
      return next();
    }
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Unhandled API Error:', err);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Promise Rejection:', err);
});

const PORT = process.env.PORT || 4000;
seedIfEmpty()
  .then(() => seedRbacIfEmpty())
  .catch((err) => console.error('Initial seed warning:', err.message))
  .finally(() => {
    app.listen(PORT, () => console.log(`Aura Interiors API running on http://localhost:${PORT}`));
  });
