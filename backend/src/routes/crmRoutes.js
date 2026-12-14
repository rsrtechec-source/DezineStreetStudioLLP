import express from 'express';
import { z } from 'zod';
import { auth, requirePermission, recordAudit } from '../middleware/auth.js';
import { prisma, STAFF_ROLES, CRM_ROLES, makeDocNumber } from '../utils/roles.js';
import { normalizeEmail, normalizePhone, normalizeText, getIdempotentResult, setIdempotentResult } from '../utils/normalize.js';
import { buildLeadScopeWhere, buildProjectScopeWhere } from '../services/rbacService.js';
import {
  SHEET_HEADER_ALIASES,
  parseCsvText,
  parseExcelBuffer,
  parseAnySheetBuffer,
  resolveGoogleSheetExportUrl,
  mapSheetRowToLead,
  buildLeadsExcelWorkbook,
  buildLeadsCsvString,
  buildBlankLeadImportTemplate
} from '../services/crmSheetService.js';

const router = express.Router();

const LEAD_STAGES = [
  'NEW',
  'CONTACTED',
  'SITE_VISIT_SCHEDULED',
  'SITE_VISIT_COMPLETED',
  'QUALIFIED',
  'QUOTATION_SENT',
  'NEGOTIATION',
  'WON',
  'CONVERTED',
  'LOST'
];

const TERMINAL_LOCKED = ['CONVERTED'];

router.get('/leads', auth(), requirePermission('leads', 'VIEW'), async (req, res) => {
  const { stage, source, priority, search, page, limit } = req.query;
  const scopeWhere = buildLeadScopeWhere(req.user, req.authScope);
  const leads = await prisma.lead.findMany({
    where: {
      ...scopeWhere,
      ...(stage && stage !== 'ALL' ? { stage: String(stage) } : {}),
      ...(source && source !== 'ALL' ? { source: String(source) } : {}),
      ...(priority && priority !== 'ALL' ? { priority: String(priority) } : {})
    },
    include: {
      activities: { orderBy: { createdAt: 'desc' }, take: 8 },
      siteVisits: { orderBy: { createdAt: 'desc' }, take: 3 }
    },
    orderBy: { createdAt: 'desc' }
  });

  const emailCounts = {};
  const phoneCounts = {};
  for (const l of leads) {
    const e = normalizeEmail(l.email);
    const p = l.normalizedPhone || normalizePhone(l.phone);
    if (e) emailCounts[e] = (emailCounts[e] || 0) + 1;
    if (p && p.length >= 7) phoneCounts[p] = (phoneCounts[p] || 0) + 1;
  }

  let enriched = leads.map((l) => {
    const e = normalizeEmail(l.email);
    const p = l.normalizedPhone || normalizePhone(l.phone);
    return {
      ...l,
      isDuplicate: (e && emailCounts[e] > 1) || (p && phoneCounts[p] > 1)
    };
  });

  if (search) {
    const q = normalizeText(search);
    const qDigits = String(search).replace(/\D/g, '');
    enriched = enriched.filter(
      (l) =>
        normalizeText(l.name).includes(q) ||
        normalizeEmail(l.email).includes(q) ||
        normalizeText(l.city).includes(q) ||
        normalizeText(l.stage).includes(q) ||
        normalizeText(l.propertyType).includes(q) ||
        normalizeText(l.assignedTo).includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (qDigits.length >= 3 && (l.normalizedPhone || normalizePhone(l.phone)).includes(qDigits))
    );
  }

  res.setHeader('X-Total-Count', String(enriched.length));
  if (page && limit) {
    const pNum = Math.max(1, Number(page));
    const lNum = Math.max(1, Math.min(100, Number(limit)));
    enriched = enriched.slice((pNum - 1) * lNum, pNum * lNum);
  }

  res.json(enriched);
});

// ── EXCEL & GOOGLE SHEETS EXPORT / IMPORT ──────────────────────────────────────
router.get('/leads/export/excel', auth(), requirePermission('leads', 'VIEW'), async (req, res) => {
  const { stage, source, priority, search, format = 'xlsx' } = req.query;
  const scopeWhere = buildLeadScopeWhere(req.user, req.authScope);
  let leads = await prisma.lead.findMany({
    where: {
      ...scopeWhere,
      ...(stage && stage !== 'ALL' ? { stage: String(stage) } : {}),
      ...(source && source !== 'ALL' ? { source: String(source) } : {}),
      ...(priority && priority !== 'ALL' ? { priority: String(priority) } : {})
    },
    orderBy: { createdAt: 'desc' }
  });

  if (search) {
    const q = normalizeText(search);
    const qDigits = String(search).replace(/\D/g, '');
    leads = leads.filter(
      (l) =>
        normalizeText(l.name).includes(q) ||
        normalizeEmail(l.email).includes(q) ||
        normalizeText(l.city).includes(q) ||
        normalizeText(l.stage).includes(q) ||
        normalizeText(l.propertyType).includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (qDigits.length >= 3 && (l.normalizedPhone || normalizePhone(l.phone)).includes(qDigits))
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  if (String(format).toLowerCase() === 'csv') {
    const csv = buildLeadsCsvString(leads);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="DezineStreet_CRM_Leads_${stamp}.csv"`);
    await recordAudit(req.user.id, 'LEADS_EXPORTED_CSV', 'Lead', null, `Exported ${leads.length} lead(s) to CSV`);
    return res.send(csv);
  }

  const buffer = await buildLeadsExcelWorkbook(leads);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="DezineStreet_CRM_Leads_${stamp}.xlsx"`);
  await recordAudit(req.user.id, 'LEADS_EXPORTED_EXCEL', 'Lead', null, `Exported ${leads.length} lead(s) to Excel`);
  return res.send(Buffer.from(buffer));
});

router.get('/leads/import-template', auth(), requirePermission('leads', 'CREATE'), async (_req, res) => {
  const buffer = await buildBlankLeadImportTemplate();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="DezineStreet_Lead_Import_Template.xlsx"');
  return res.send(Buffer.from(buffer));
});

router.post('/leads/import-sheet/preview', auth(), requirePermission('leads', 'CREATE'), async (req, res) => {
  const { fileBase64, fileName = 'upload.xlsx', googleSheetUrl, customMappings = {} } = req.body || {};
  let parsedData;
  let sourceLabel = 'Excel Sheet';

  try {
    if (googleSheetUrl) {
      sourceLabel = 'Google Sheets';
      const { xlsxUrl } = resolveGoogleSheetExportUrl(googleSheetUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(xlsxUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) {
        return res.status(400).json({
          message: `Unable to fetch Google Sheet (${response.status}). Make sure sharing is set to "Anyone with the link can view".`
        });
      }
      const arrBuf = await response.arrayBuffer();
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/csv')) {
        parsedData = parseCsvText(Buffer.from(arrBuf).toString('utf8'));
      } else {
        parsedData = await parseExcelBuffer(Buffer.from(arrBuf));
      }
    } else if (fileBase64) {
      const cleanBase64 = String(fileBase64).includes(',') ? String(fileBase64).split(',').pop() : String(fileBase64);
      const buf = Buffer.from(cleanBase64, 'base64');
      const lowerName = String(fileName).toLowerCase();
      sourceLabel = lowerName.endsWith('.csv')
        ? 'CSV / Google Sheets'
        : lowerName.endsWith('.json')
          ? 'JSON Import'
          : 'Excel Sheet';
      parsedData = await parseAnySheetBuffer(buf, fileName);
    } else {
      return res.status(400).json({ message: 'Provide an Excel/CSV file or a Google Sheets URL.' });
    }
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Could not parse spreadsheet.' });
  }

  // Skip Excel formula summary TOTALS rows if the user re-imports an exported workbook
  const validRawRows = parsedData.rawRows.filter((r) => {
    const firstVal = String(Object.values(r)[0] || '').trim().toUpperCase();
    return firstVal !== 'TOTALS';
  });

  const existingLeads = await prisma.lead.findMany({
    where: { companyId: req.user.companyId || 'default' },
    select: { id: true, name: true, email: true, phone: true, normalizedPhone: true, stage: true }
  });

  const byEmail = new Map();
  const byPhone = new Map();
  for (const ex of existingLeads) {
    const em = normalizeEmail(ex.email);
    const ph = ex.normalizedPhone || normalizePhone(ex.phone);
    if (em) byEmail.set(em, ex);
    if (ph && ph.length >= 7) byPhone.set(ph, ex);
  }

  const previewRows = validRawRows.map((raw, idx) => {
    const mapped = mapSheetRowToLead(raw, customMappings, req.user.name);
    if (!mapped.source || mapped.source === 'Excel Sheet') {
      mapped.source = sourceLabel;
    }
    const match = (mapped.email && byEmail.get(mapped.email)) ||
      (mapped.normalizedPhone && mapped.normalizedPhone.length >= 7 && byPhone.get(mapped.normalizedPhone)) ||
      null;
    return {
      rowIndex: idx + 1,
      ...mapped,
      isValid: Boolean(mapped.name && mapped.email && mapped.email.includes('@')),
      duplicateMatch: match,
      defaultAction: match ? 'SKIP' : 'CREATE_NEW'
    };
  });

  res.json({
    fileName: googleSheetUrl ? 'Google Sheet' : fileName,
    sheetName: parsedData.sheetName,
    headers: parsedData.headers,
    headerAliases: SHEET_HEADER_ALIASES,
    totalRows: previewRows.length,
    rows: previewRows
  });
});

router.post('/leads/import-sheet/commit', auth(), requirePermission('leads', 'CREATE'), async (req, res) => {
  const schema = z.object({
    leads: z.array(z.object({
      name: z.string().optional().default(''),
      email: z.string().optional().default(''),
      phone: z.string().optional().nullable(),
      city: z.string().optional().nullable(),
      propertyType: z.string().optional().nullable(),
      areaSqft: z.coerce.number().nonnegative().optional().default(0),
      budget: z.coerce.number().nonnegative().optional().default(0),
      source: z.string().optional().default('Excel Sheet'),
      sourcePlatform: z.string().optional().nullable(),
      campaign: z.string().optional().nullable(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional().default('MEDIUM'),
      stage: z.enum(LEAD_STAGES).optional().default('NEW'),
      assignedTo: z.string().optional().nullable(),
      followUpDate: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      action: z.enum(['SKIP', 'CREATE_NEW', 'UPDATE_EXISTING']).optional().default('CREATE_NEW'),
      existingLeadId: z.string().optional().nullable()
    })).min(1)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid import payload', issues: parsed.error.issues });

  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const failedRows = [];

  for (let i = 0; i < parsed.data.leads.length; i++) {
    const row = parsed.data.leads[i];
    if (row.action === 'SKIP') {
      skippedCount += 1;
      continue;
    }
    const emailNorm = normalizeEmail(row.email);
    const phoneNorm = normalizePhone(row.phone);
    if (!row.name.trim() || !emailNorm || !emailNorm.includes('@')) {
      failedCount += 1;
      failedRows.push({ row: i + 1, name: row.name, email: row.email, error: 'Missing required Full Name or valid Email' });
      continue;
    }

    try {
      await prisma.$transaction(async (tx) => {
        if (row.action === 'UPDATE_EXISTING' && row.existingLeadId) {
          await tx.lead.update({
            where: { id: row.existingLeadId },
            data: {
              name: row.name.trim(),
              phone: row.phone || undefined,
              normalizedPhone: phoneNorm || undefined,
              city: row.city || undefined,
              propertyType: row.propertyType || undefined,
              areaSqft: row.areaSqft || undefined,
              budget: row.budget || undefined,
              source: row.source || 'Excel Sheet',
              notes: row.notes || undefined,
              importStatus: 'UPDATED',
              importedAt: new Date()
            }
          });
          updatedCount += 1;
          return;
        }

        await tx.lead.create({
          data: {
            name: row.name.trim(),
            email: emailNorm,
            phone: row.phone?.trim() || null,
            normalizedPhone: phoneNorm || null,
            city: row.city || 'Bengaluru',
            propertyType: row.propertyType || 'Apartment',
            areaSqft: row.areaSqft || 0,
            budget: row.budget || 0,
            source: row.source || 'Excel Sheet',
            sourcePlatform: row.sourcePlatform || null,
            campaign: row.campaign || null,
            priority: row.priority || 'MEDIUM',
            stage: row.stage || 'NEW',
            assignedTo: row.assignedTo || req.user.name,
            assignedUserId: req.user.id,
            createdById: req.user.id,
            companyId: req.user.companyId || 'default',
            followUpDate: row.followUpDate || null,
            notes: row.notes || null,
            importStatus: 'IMPORTED',
            importedAt: new Date(),
            statusUpdatedAt: new Date(),
            statusUpdatedBy: req.user.name
          }
        });
        importedCount += 1;
      });
    } catch (err) {
      failedCount += 1;
      failedRows.push({ row: i + 1, name: row.name, email: row.email, error: err.message });
    }
  }

  await recordAudit(
    req.user.id,
    'CRM_SHEET_IMPORTED',
    'Lead',
    null,
    `Imported ${importedCount}, updated ${updatedCount}, skipped ${skippedCount}, failed ${failedCount}`
  );

  res.status(201).json({ importedCount, updatedCount, skippedCount, failedCount, failedRows });
});

router.post('/leads', auth(), requirePermission('leads', 'CREATE'), async (req, res) => {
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
    propertyAddress: z.string().optional(),
    areaSqft: z.coerce.number().nonnegative().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    source: z.string().optional(),
    campaign: z.string().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    score: z.coerce.number().min(0).max(100).optional(),
    expectedTimeline: z.string().optional(),
    assignedTo: z.string().optional(),
    followUpDate: z.string().optional(),
    notes: z.string().optional(),
    allowDuplicate: z.boolean().optional()
  });

  const parsed = schema.safeParse(preCleaned);
  if (!parsed.success) return res.status(400).json({ message: 'Please provide a valid lead name and email address.' });

  const { allowDuplicate, ...leadData } = parsed.data;
  const emailNorm = normalizeEmail(leadData.email);
  const phoneNorm = normalizePhone(leadData.phone);

  // Server-side idempotency guard when client sends explicit idempotency key
  const idemHeader = req.headers['x-idempotency-key'];
  const idemKey = idemHeader ? `lead:${req.user.id}:${idemHeader}` : null;
  const cached = idemKey ? getIdempotentResult(idemKey) : null;
  if (cached && !allowDuplicate) {
    return res.status(cached.status).json(cached.body);
  }

  // Normalized duplicate detection across email & phone
  const existingLeads = await prisma.lead.findMany({
    where: {
      OR: [
        { email: emailNorm },
        ...(phoneNorm.length >= 7 ? [{ normalizedPhone: phoneNorm }, { phone: { contains: phoneNorm } }] : [])
      ]
    },
    orderBy: { createdAt: 'desc' }
  });

  const duplicate = existingLeads.find(
    (l) => normalizeEmail(l.email) === emailNorm || (phoneNorm.length >= 7 && normalizePhone(l.phone) === phoneNorm)
  );

  if (duplicate && !allowDuplicate) {
    return res.status(409).json({
      message: `Potential duplicate lead detected: ${duplicate.name} (${duplicate.email}${duplicate.phone ? ` · ${duplicate.phone}` : ''}).`,
      duplicateId: duplicate.id,
      existingLead: {
        id: duplicate.id,
        name: duplicate.name,
        email: duplicate.email,
        phone: duplicate.phone,
        stage: duplicate.stage,
        city: duplicate.city,
        propertyType: duplicate.propertyType,
        budget: duplicate.budget,
        createdAt: duplicate.createdAt
      }
    });
  }

  const lead = await prisma.lead.create({
    data: {
      ...leadData,
      email: emailNorm,
      normalizedPhone: phoneNorm || null,
      assignedUserId: req.body.assignedUserId || req.user.id,
      createdById: req.user.id,
      companyId: req.user.companyId || 'default',
      stage: 'NEW',
      statusUpdatedAt: new Date(),
      statusUpdatedBy: req.user.name
    },
    include: { activities: true, siteVisits: true }
  });

  setIdempotentResult(idemKey, 201, lead);
  await recordAudit(req.user.id, 'LEAD_CREATED', 'Lead', lead.id, `Created CRM lead ${lead.name}`);
  res.status(201).json(lead);
});

router.patch('/leads/:id', auth(), requirePermission('leads', 'EDIT'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    propertyType: z.string().optional(),
    stage: z.enum(LEAD_STAGES).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    score: z.coerce.number().min(0).max(100).optional(),
    assignedTo: z.string().optional(),
    followUpDate: z.string().optional(),
    lostReason: z.string().optional(),
    competitor: z.string().optional(),
    notes: z.string().optional(),
    budget: z.coerce.number().nonnegative().optional(),
    areaSqft: z.coerce.number().nonnegative().optional(),
    propertyAddress: z.string().optional(),
    expectedTimeline: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid lead update fields' });

  const scopeWhere = buildLeadScopeWhere(req.user, req.authScope);
  const existing = await prisma.lead.findFirst({ where: { id: req.params.id, ...scopeWhere } });
  if (!existing) return res.status(404).json({ message: 'Lead not found or access denied' });

  if (parsed.data.stage && parsed.data.stage !== existing.stage) {
    if (TERMINAL_LOCKED.includes(existing.stage)) {
      return res.status(409).json({ message: `Converted leads cannot be moved back to ${parsed.data.stage}.` });
    }
    if (parsed.data.stage === 'LOST' && !parsed.data.lostReason && !existing.lostReason) {
      return res.status(400).json({ message: 'Please provide a lostReason when marking a lead LOST.' });
    }
  }

  const updateData = {
    ...parsed.data,
    ...(parsed.data.email ? { email: normalizeEmail(parsed.data.email) } : {}),
    ...(parsed.data.phone !== undefined ? { normalizedPhone: normalizePhone(parsed.data.phone) || null } : {}),
    ...(parsed.data.stage && parsed.data.stage !== existing.stage
      ? { statusUpdatedAt: new Date(), statusUpdatedBy: req.user.name }
      : {})
  };

  const updated = await prisma.lead.update({
    where: { id: existing.id },
    data: updateData,
    include: { activities: { orderBy: { createdAt: 'desc' }, take: 8 }, siteVisits: { orderBy: { createdAt: 'desc' }, take: 3 } }
  });
  await recordAudit(req.user.id, 'LEAD_UPDATED', 'Lead', updated.id, `Stage: ${updated.stage} by ${req.user.name}`);
  res.json(updated);
});

router.get('/leads/:id/activities', auth(), requirePermission('leads', 'VIEW'), async (req, res) => {
  const scopeWhere = buildLeadScopeWhere(req.user, req.authScope);
  const lead = await prisma.lead.findFirst({ where: { id: req.params.id, ...scopeWhere }, select: { id: true } });
  if (!lead) return res.status(404).json({ message: 'Lead not found or access denied' });
  const activities = await prisma.leadActivity.findMany({
    where: { leadId: req.params.id },
    include: { user: { select: { id: true, name: true, role: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(activities);
});

router.post('/leads/:id/activities', auth(), requirePermission('followups', 'CREATE'), async (req, res) => {
  const schema = z.object({
    activityType: z.enum(['CALL', 'WHATSAPP', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'NOTE']).default('CALL'),
    subject: z.string().min(2),
    notes: z.string().optional(),
    projectId: z.string().optional(),
    scheduledAt: z.string().optional(),
    nextFollowUpDate: z.string().optional(),
    status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
    outcome: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid activity data' });

  const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
  if (!lead) return res.status(404).json({ message: 'Lead not found' });

  const finalStatus = parsed.data.status || (parsed.data.outcome ? 'COMPLETED' : 'PENDING');
  const activity = await prisma.leadActivity.create({
    data: {
      ...parsed.data,
      leadId: lead.id,
      userId: req.user.id,
      status: finalStatus,
      completedAt: finalStatus === 'COMPLETED' ? new Date() : null
    },
    include: { user: { select: { id: true, name: true, role: true } } }
  });

  if (parsed.data.nextFollowUpDate || lead.stage === 'NEW') {
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        ...(parsed.data.nextFollowUpDate ? { followUpDate: parsed.data.nextFollowUpDate } : {}),
        ...(lead.stage === 'NEW' ? { stage: 'CONTACTED', statusUpdatedAt: new Date(), statusUpdatedBy: req.user.name } : {})
      }
    });
  }

  await recordAudit(req.user.id, 'LEAD_ACTIVITY', 'LeadActivity', activity.id, `${parsed.data.activityType}: ${parsed.data.subject}`);
  res.status(201).json(activity);
});

router.patch('/activities/:activityId', auth(), requirePermission('followups', 'EDIT'), async (req, res) => {
  const schema = z.object({
    status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']),
    outcome: z.string().optional(),
    notes: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid activity update' });

  const upd = await prisma.leadActivity.update({
    where: { id: req.params.activityId },
    data: {
      ...parsed.data,
      completedAt: parsed.data.status === 'COMPLETED' ? new Date() : null
    },
    include: {
      lead: { select: { id: true, name: true, phone: true, stage: true } },
      user: { select: { id: true, name: true } }
    }
  });
  await recordAudit(req.user.id, 'FOLLOW_UP_UPDATED', 'LeadActivity', upd.id, `${upd.status}: ${upd.subject}`);
  res.json(upd);
});

router.get('/follow-ups', auth(), requirePermission('followups', 'VIEW'), async (req, res) => {
  const leadScope = buildLeadScopeWhere(req.user, req.authScope);
  const [leads, activities] = await Promise.all([
    prisma.lead.findMany({
      where: { ...leadScope, NOT: { stage: { in: ['CONVERTED', 'WON', 'LOST'] } } },
      include: { activities: { orderBy: { createdAt: 'desc' }, take: 3 } },
      orderBy: { followUpDate: 'asc' }
    }),
    prisma.leadActivity.findMany({
      where: { lead: leadScope },
      include: {
        lead: { select: { id: true, name: true, phone: true, stage: true, priority: true } },
        user: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 60
    })
  ]);
  res.json({ upcomingLeads: leads, recentActivities: activities });
});

// ── SITE VISITS ────────────────────────────────────────────────────────────────
router.get('/site-visits', auth(), requirePermission('site_visits', 'VIEW'), async (req, res) => {
  const { status } = req.query;
  const scopeFilter = req.authScope === 'COMPANY' || req.authScope === 'GLOBAL'
    ? {}
    : { OR: [{ assignedToId: req.user.id }, { project: buildProjectScopeWhere(req.user, req.authScope) }] };
  const visits = await prisma.siteVisit.findMany({
    where: {
      ...scopeFilter,
      ...(status && status !== 'ALL' ? { status: String(status) } : {})
    },
    include: {
      lead: { select: { id: true, name: true, phone: true, email: true, city: true, stage: true } },
      project: { select: { id: true, name: true, projectNumber: true } },
      property: { select: { id: true, name: true, city: true } },
      assignedTo: { select: { id: true, name: true, role: true } }
    },
    orderBy: { scheduledAt: 'asc' }
  });
  res.json(visits);
});

router.post('/site-visits', auth(CRM_ROLES.concat(['SITE_SUPERVISOR'])), async (req, res) => {
  const schema = z.object({
    leadId: z.string().optional(),
    customerId: z.string().optional(),
    propertyId: z.string().optional(),
    projectId: z.string().optional(),
    assignedToId: z.string().optional(),
    scheduledAt: z.string().min(4),
    address: z.string().optional(),
    requirementsSummary: z.string().optional(),
    siteConditions: z.string().optional(),
    notes: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid site visit schedule details' });

  const visit = await prisma.siteVisit.create({
    data: {
      ...parsed.data,
      visitNumber: makeDocNumber('SV'),
      assignedToId: parsed.data.assignedToId || req.user.id,
      status: 'SCHEDULED'
    },
    include: {
      lead: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true } }
    }
  });

  if (parsed.data.leadId) {
    await prisma.lead.update({
      where: { id: parsed.data.leadId },
      data: { stage: 'SITE_VISIT_SCHEDULED', statusUpdatedAt: new Date(), statusUpdatedBy: req.user.name }
    });
  }

  await recordAudit(req.user.id, 'SITE_VISIT_SCHEDULED', 'SiteVisit', visit.id, `${visit.visitNumber} at ${visit.scheduledAt}`);
  res.status(201).json(visit);
});

router.patch('/site-visits/:id', auth(), requirePermission('site_visits', 'EDIT'), async (req, res) => {
  const schema = z.object({
    status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED']).optional(),
    scheduledAt: z.string().optional(),
    address: z.string().optional(),
    measurementsJson: z.any().optional(),
    requirementsSummary: z.string().optional(),
    siteConditions: z.string().optional(),
    photosJson: z.any().optional(),
    notes: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid site visit update' });

  const existing = await prisma.siteVisit.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ message: 'Site visit not found' });

  const updated = await prisma.siteVisit.update({
    where: { id: existing.id },
    data: parsed.data,
    include: {
      lead: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true } }
    }
  });

  if (parsed.data.status === 'COMPLETED' && existing.leadId) {
    await prisma.lead.update({
      where: { id: existing.leadId },
      data: { stage: 'SITE_VISIT_COMPLETED', statusUpdatedAt: new Date(), statusUpdatedBy: req.user.name }
    });
  }

  await recordAudit(req.user.id, 'SITE_VISIT_UPDATED', 'SiteVisit', updated.id, `Status: ${updated.status}`);
  res.json(updated);
});

router.get('/analytics', auth(), requirePermission('leads', 'VIEW'), async (req, res) => {
  const leadScope = buildLeadScopeWhere(req.user, req.authScope);
  const [leads, visits, pendingActivities, projects] = await Promise.all([
    prisma.lead.findMany({ where: leadScope, orderBy: { createdAt: 'desc' } }),
    prisma.siteVisit.findMany({
      where: req.authScope === 'COMPANY' || req.authScope === 'GLOBAL'
        ? {}
        : { OR: [{ assignedToId: req.user.id }, { lead: leadScope }] }
    }),
    prisma.leadActivity.count({ where: { status: 'PENDING', lead: leadScope } }),
    prisma.project.findMany({
      where: buildProjectScopeWhere(req.user, req.authScope),
      select: { id: true, name: true, status: true, budget: true },
      orderBy: { createdAt: 'desc' }
    })
  ]);

  const byStage = {};
  const bySource = {};
  for (const l of leads) {
    byStage[l.stage] = (byStage[l.stage] || 0) + 1;
    bySource[l.source] = (bySource[l.source] || 0) + 1;
  }

  const wonCount = leads.filter((l) => l.stage === 'WON' || l.stage === 'CONVERTED').length;
  const lostCount = leads.filter((l) => l.stage === 'LOST').length;
  const newCount = leads.filter((l) => l.stage === 'NEW').length;
  const qualifiedCount = leads.filter((l) => l.stage === 'QUALIFIED').length;
  const conversionRate = leads.length ? Math.round((wonCount / leads.length) * 100) : 0;

  // Open lead pipeline excludes LOST and already CONVERTED (whose value lives on active Projects) to prevent double-counting
  const openPipelineValue = leads
    .filter((l) => !['LOST', 'CONVERTED'].includes(l.stage))
    .reduce((s, l) => s + (l.budget || 0), 0);

  res.json({
    totalLeads: leads.length,
    newCount,
    qualifiedCount,
    wonCount,
    lostCount,
    pendingFollowUps: pendingActivities,
    conversionRate,
    pipelineValue: openPipelineValue,
    activeProjectValue: projects.reduce((s, p) => s + (p.budget || 0), 0),
    scheduledVisits: visits.filter((v) => v.status === 'SCHEDULED').length,
    completedVisits: visits.filter((v) => v.status === 'COMPLETED').length,
    recentLeads: leads.slice(0, 5),
    byStage: Object.entries(byStage).map(([stage, count]) => ({ stage, count })),
    bySource: Object.entries(bySource).map(([source, count]) => ({ source, count }))
  });
});

export default router;
