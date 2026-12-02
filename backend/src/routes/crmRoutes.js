import express from 'express';
import { z } from 'zod';
import { auth, recordAudit } from '../middleware/auth.js';
import { prisma, STAFF_ROLES, CRM_ROLES, makeDocNumber } from '../utils/roles.js';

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

router.get('/leads', auth(STAFF_ROLES), async (req, res) => {
  const { stage, source, priority, search } = req.query;
  const leads = await prisma.lead.findMany({
    where: {
      ...(stage && stage !== 'ALL' ? { stage: String(stage) } : {}),
      ...(source && source !== 'ALL' ? { source: String(source) } : {}),
      ...(priority && priority !== 'ALL' ? { priority: String(priority) } : {})
    },
    include: {
      activities: { orderBy: { createdAt: 'desc' }, take: 5 },
      siteVisits: { orderBy: { createdAt: 'desc' }, take: 3 }
    },
    orderBy: { createdAt: 'desc' }
  });

  // Duplicate detection by normalized email/phone
  const emailCounts = {};
  const phoneCounts = {};
  for (const l of leads) {
    const e = l.email?.trim().toLowerCase();
    const p = l.phone?.replace(/\D/g, '').slice(-10);
    if (e) emailCounts[e] = (emailCounts[e] || 0) + 1;
    if (p && p.length >= 7) phoneCounts[p] = (phoneCounts[p] || 0) + 1;
  }

  let enriched = leads.map((l) => {
    const e = l.email?.trim().toLowerCase();
    const p = l.phone?.replace(/\D/g, '').slice(-10);
    return {
      ...l,
      isDuplicate: (e && emailCounts[e] > 1) || (p && phoneCounts[p] > 1)
    };
  });

  if (search) {
    const q = String(search).toLowerCase();
    enriched = enriched.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q)
    );
  }

  res.json(enriched);
});

router.post('/leads', auth(STAFF_ROLES), async (req, res) => {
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

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid lead details' });

  const { allowDuplicate, ...leadData } = parsed.data;
  const duplicate = await prisma.lead.findFirst({
    where: {
      OR: [
        { email: leadData.email.toLowerCase() },
        ...(leadData.phone ? [{ phone: leadData.phone }] : [])
      ]
    }
  });

  if (duplicate && !allowDuplicate) {
    return res.status(409).json({
      message: `Potential duplicate lead detected (${duplicate.name} — ${duplicate.email}). Pass allowDuplicate: true to create anyway.`,
      duplicateId: duplicate.id
    });
  }

  const lead = await prisma.lead.create({
    data: {
      ...leadData,
      email: leadData.email.toLowerCase(),
      stage: 'NEW'
    }
  });
  await recordAudit(req.user.id, 'LEAD_CREATED', 'Lead', lead.id, `Created CRM lead ${lead.name}`);
  res.status(201).json(lead);
});

router.patch('/leads/:id', auth(STAFF_ROLES), async (req, res) => {
  const schema = z.object({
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

  const updated = await prisma.lead.update({
    where: { id: req.params.id },
    data: parsed.data
  });
  await recordAudit(req.user.id, 'LEAD_UPDATED', 'Lead', updated.id, `Stage: ${updated.stage}`);
  res.json(updated);
});

router.get('/leads/:id/activities', auth(STAFF_ROLES), async (req, res) => {
  const activities = await prisma.leadActivity.findMany({
    where: { leadId: req.params.id },
    include: { user: { select: { id: true, name: true, role: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(activities);
});

router.post('/leads/:id/activities', auth(STAFF_ROLES), async (req, res) => {
  const schema = z.object({
    activityType: z.enum(['CALL', 'WHATSAPP', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'NOTE']).default('CALL'),
    subject: z.string().min(2),
    notes: z.string().optional(),
    nextFollowUpDate: z.string().optional(),
    outcome: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid activity data' });

  const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
  if (!lead) return res.status(404).json({ message: 'Lead not found' });

  const activity = await prisma.leadActivity.create({
    data: {
      ...parsed.data,
      leadId: lead.id,
      userId: req.user.id
    },
    include: { user: { select: { id: true, name: true, role: true } } }
  });

  if (parsed.data.nextFollowUpDate || lead.stage === 'NEW') {
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        ...(parsed.data.nextFollowUpDate ? { followUpDate: parsed.data.nextFollowUpDate } : {}),
        ...(lead.stage === 'NEW' ? { stage: 'CONTACTED' } : {})
      }
    });
  }

  await recordAudit(req.user.id, 'LEAD_ACTIVITY', 'LeadActivity', activity.id, `${parsed.data.activityType}: ${parsed.data.subject}`);
  res.status(201).json(activity);
});

router.get('/follow-ups', auth(STAFF_ROLES), async (_req, res) => {
  const [leads, activities] = await Promise.all([
    prisma.lead.findMany({
      where: { NOT: { stage: { in: ['CONVERTED', 'WON', 'LOST'] } } },
      include: { activities: { orderBy: { createdAt: 'desc' }, take: 2 } },
      orderBy: { followUpDate: 'asc' }
    }),
    prisma.leadActivity.findMany({
      include: {
        lead: { select: { id: true, name: true, phone: true, stage: true, priority: true } },
        user: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    })
  ]);
  res.json({ upcomingLeads: leads, recentActivities: activities });
});

// ── SITE VISITS ────────────────────────────────────────────────────────────────
router.get('/site-visits', auth(STAFF_ROLES), async (req, res) => {
  const { status } = req.query;
  const visits = await prisma.siteVisit.findMany({
    where: status && status !== 'ALL' ? { status: String(status) } : {},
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
      data: { stage: 'SITE_VISIT_SCHEDULED' }
    });
  }

  await recordAudit(req.user.id, 'SITE_VISIT_SCHEDULED', 'SiteVisit', visit.id, `${visit.visitNumber} at ${visit.scheduledAt}`);
  res.status(201).json(visit);
});

router.patch('/site-visits/:id', auth(STAFF_ROLES), async (req, res) => {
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
      data: { stage: 'SITE_VISIT_COMPLETED' }
    });
  }

  await recordAudit(req.user.id, 'SITE_VISIT_UPDATED', 'SiteVisit', updated.id, `Status: ${updated.status}`);
  res.json(updated);
});

router.get('/analytics', auth(STAFF_ROLES), async (_req, res) => {
  const [leads, visits] = await Promise.all([
    prisma.lead.findMany(),
    prisma.siteVisit.findMany()
  ]);

  const byStage = {};
  const bySource = {};
  for (const l of leads) {
    byStage[l.stage] = (byStage[l.stage] || 0) + 1;
    bySource[l.source] = (bySource[l.source] || 0) + 1;
  }

  const wonCount = leads.filter((l) => l.stage === 'WON' || l.stage === 'CONVERTED').length;
  const lostCount = leads.filter((l) => l.stage === 'LOST').length;
  const conversionRate = leads.length ? Math.round((wonCount / leads.length) * 100) : 0;

  res.json({
    totalLeads: leads.length,
    wonCount,
    lostCount,
    conversionRate,
    pipelineValue: leads.filter((l) => l.stage !== 'LOST').reduce((s, l) => s + (l.budget || 0), 0),
    scheduledVisits: visits.filter((v) => v.status === 'SCHEDULED').length,
    completedVisits: visits.filter((v) => v.status === 'COMPLETED').length,
    byStage: Object.entries(byStage).map(([stage, count]) => ({ stage, count })),
    bySource: Object.entries(bySource).map(([source, count]) => ({ source, count }))
  });
});

export default router;
