import React, { useState, useEffect } from 'react';
import {
  FolderKanban, Users, Compass, Calculator, DollarSign, Plus, RefreshCw,
  LayoutGrid, List, Search, Bot, AlertTriangle, FileText, UserPlus, Briefcase,
  Calendar, ArrowRight, Shield, CheckCircle2, Layers
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell
} from 'recharts';
import { PageHeader, StatCard, StatusBadge, formatINR } from '../components/UI';

const PROJECT_THUMBS = [
  '/images/villa-interior.jpg',
  '/images/hero-living.jpg',
  '/images/modular-kitchen.jpg',
  '/images/luxury-bedroom.jpg'
];

const PIE_COLORS = ['#F36B32', '#FF9D25', '#2A6F4E', '#B89A70'];

export default function AdminDashboard({
  data = { metrics: {}, charts: {}, projects: [], lowStockMaterials: [], auditLogs: [] },
  user,
  api,
  onOpenProject,
  onOpenCreateProject,
  onOpenCreateCustomer,
  onNavigate,
  onRefresh
}) {
  const [viewMode, setViewMode] = useState('table');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [studioTab, setStudioTab] = useState('Design'); // Design | Quotation | Work Order | Execution
  const [erpLive, setErpLive] = useState({ crm: null, workOrders: [], quotations: [], siteVisits: [] });

  useEffect(() => {
    if (!api) return;
    Promise.all([
      api('/api/crm/analytics').catch(() => null),
      api('/api/work-orders').catch(() => []),
      api('/api/quotations').catch(() => []),
      api('/api/crm/site-visits').catch(() => [])
    ]).then(([crm, workOrders, quotations, siteVisits]) => {
      setErpLive({ crm, workOrders: workOrders || [], quotations: quotations || [], siteVisits: siteVisits || [] });
    });
  }, [api, data?.projects?.length]);

  const { metrics = {}, charts = {}, projects = [], lowStockMaterials = [], auditLogs = [] } = data;

  const filteredProjects = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.projectNumber?.toLowerCase().includes(q) ||
      p.customer?.name?.toLowerCase().includes(q) ||
      p.location?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q);
    const matchesStatus = filterStatus === 'ALL' || p.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const stageCounts = erpLive.crm?.byStage || [];
  const countStage = (names) => stageCounts.filter((s) => names.includes(s.stage)).reduce((sum, s) => sum + s.count, 0);
  const pipelineFunnel = [
    { label: 'New Leads', val: countStage(['NEW']), bg: '#111111', color: '#FFD23F' },
    { label: 'Contacted & Visits', val: countStage(['CONTACTED', 'SITE_VISIT', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_COMPLETED']), bg: '#242321', color: '#FFFFFF' },
    { label: 'Qualified & Quoted', val: countStage(['QUALIFIED', 'QUOTATION_SENT', 'NEGOTIATION']), bg: '#F36B32', color: '#111111' },
    { label: 'Won / Converted', val: countStage(['WON', 'CONVERTED']), bg: '#FF9D25', color: '#111111' }
  ];

  const onTrackCount = projects.filter((p) => (p.progressPct || 0) >= 35 && !['COMPLETED', 'HANDOVER'].includes(p.status)).length;
  const completedCount = projects.filter((p) => ['COMPLETED', 'HANDOVER'].includes(p.status)).length;
  const earlyStageCount = Math.max(0, projects.length - onTrackCount - completedCount);
  const donutData = [
    { name: 'Active Execution', value: onTrackCount || 1 },
    { name: 'Early Design/Est', value: earlyStageCount },
    { name: 'Completed/Handover', value: completedCount }
  ].filter((d) => d.value > 0);

  const activeWorkOrders = erpLive.workOrders;
  const latestQuotation = erpLive.quotations[0];
  const latestWorkOrder = activeWorkOrders[0];
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="ds-fade-in">
      <PageHeader
        title={`Welcome back, ${user?.name || 'Administrator'}`}
        subtitle={`DEZINE STREET Command Center · ${todayLabel} · ${user?.role?.replace(/_/g, ' ')}`}
        actions={
          <>
            <button className="btn btn-secondary btn-sm" onClick={onRefresh}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="btn btn-secondary btn-sm" onClick={onOpenCreateCustomer}>
              <UserPlus size={14} /> Add Customer
            </button>
            <button className="btn btn-gradient btn-sm" onClick={onOpenCreateProject}>
              <Plus size={14} /> New Project
            </button>
          </>
        }
      />

      {/* Quick Actions Bar */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 22 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Leads')}><UserPlus size={14} /> CRM Pipeline ({metrics.leads || 0})</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('2D Designer')}><Compass size={14} /> 2D Design Studio</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('BOQ & BOM')}><Calculator size={14} /> BOQ & BOM</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Proposals')}><FileText size={14} /> Quotations ({metrics.pendingProposals || 0})</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Work Orders')}><Briefcase size={14} /> Work Orders ({activeWorkOrders.length})</button>
        <button className="btn btn-gradient btn-sm" onClick={() => onNavigate('AI Assistant')}><Bot size={14} /> AI Studio Concierge</button>
      </div>

      {/* Top 4 Live KPIs */}
      <div className="stats-grid">
        <StatCard
          label="Total Leads & Customers"
          value={`${metrics.leads || 0} / ${metrics.customers || 0}`}
          meta={`${erpLive.crm?.conversionRate ?? 0}% lead conversion rate`}
          icon={Users}
          accent="bronze"
          onClick={() => onNavigate('Leads')}
        />
        <StatCard
          label="Active Projects"
          value={metrics.activeProjects ?? projects.length}
          meta={`${metrics.projects || 0} total · ${metrics.completedProjects || 0} completed`}
          icon={FolderKanban}
          accent="sage"
          onClick={() => onNavigate('Projects')}
        />
        <StatCard
          label="Revenue Collected"
          value={formatINR(metrics.amountPaid || 0)}
          meta={`Outstanding: ${formatINR(metrics.outstandingAmount || 0)}`}
          icon={DollarSign}
          onClick={() => onNavigate('Payments')}
        />
        <StatCard
          label="Work Orders & Quotations"
          value={`${activeWorkOrders.length} WOs`}
          meta={`Pipeline: ${formatINR(metrics.totalBudget || 0)}`}
          icon={Briefcase}
          onClick={() => onNavigate('Work Orders')}
        />
      </div>

      {/* Lead Pipeline Funnel + Project Progress Donut + Upcoming Site Visits */}
      <div className="grid-12" style={{ marginBottom: 24 }}>
        <div className="col-5 card">
          <div className="card-header">
            <h3 className="card-title">Lead Pipeline</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Leads')}>View All →</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 16 }}>
            {pipelineFunnel.map((st) => (
              <div key={st.label} style={{ background: st.bg, color: st.color, padding: '14px 10px', borderRadius: 10, textAlign: 'center' }}>
                <div className="num" style={{ fontSize: 22, fontWeight: 800 }}>{st.val}</div>
                <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.9 }}>{st.label}</div>
              </div>
            ))}
          </div>
          <div style={{ height: 155 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.stageChart || []} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E5DE" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#585751' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#585751' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E8E5DE' }} />
                <Bar dataKey="count" fill="#F36B32" radius={[5, 5, 0, 0]} name="Projects" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-3 card">
          <div className="card-header">
            <h3 className="card-title">Project Progress</h3>
          </div>
          <div style={{ height: 165 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={66} paddingAngle={3}>
                  {donutData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
            {donutData.map((d, i) => (
              <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 99, background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  {d.name}
                </span>
                <strong className="num">{d.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="col-4 card">
          <div className="card-header">
            <h3 className="card-title">Upcoming Site Visits & Alerts</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Site Visits')}>Schedule →</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {erpLive.siteVisits.slice(0, 3).map((sv) => (
              <div key={sv.id} style={{ padding: 10, background: 'var(--ivory)', borderRadius: 10, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{sv.lead?.name || sv.project?.name || sv.visitNumber}</strong>
                  <StatusBadge status={sv.status} />
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>{sv.scheduledAt} · {sv.address}</div>
              </div>
            ))}
            {lowStockMaterials.length > 0 && (
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--warning-bg)', fontSize: 12 }}>
                <strong style={{ color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <AlertTriangle size={13} /> Low Stock ({lowStockMaterials.length} SKUs): {lowStockMaterials[0].sku} ({lowStockMaterials[0].stockQty} left)
                </strong>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reference-Inspired Recent Projects + Interactive Design/Quotation/WO Widget */}
      <div className="grid-12" style={{ marginBottom: 24 }}>
        <div className="col-5 card">
          <div className="card-header">
            <h3 className="card-title">Recent Projects</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Projects')}>View All →</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {projects.slice(0, 3).map((p, idx) => (
              <div key={p.id} className="ds-card-hover" style={{ display: 'flex', gap: 12, padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--ivory)', alignItems: 'center' }}>
                <img
                  src={PROJECT_THUMBS[idx % PROJECT_THUMBS.length]}
                  alt={p.name}
                  style={{ width: 84, height: 68, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                    <strong style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</strong>
                    <StatusBadge status={p.status} />
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-subtle)', marginBottom: 6 }}>
                    {p.propertyType} · {p.areaSqft} sqft · <strong className="num">{formatINR(p.budget)}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 6, background: '#E2DFD7', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ width: `${p.progressPct || 0}%`, height: '100%', background: 'var(--ds-gradient)' }} />
                    </div>
                    <span className="num" style={{ fontSize: 11.5, fontWeight: 700 }}>{p.progressPct || 0}%</span>
                    <button className="btn btn-secondary btn-sm" style={{ padding: '4px 9px', fontSize: 11 }} onClick={() => onOpenProject(p)}>
                      Track →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Design / Quotation / Work Order / Execution Quick Studio Panel */}
        <div className="col-7 card">
          <div className="card-header" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['Design', 'Quotation', 'Work Order', 'Execution'].map((t) => (
                <button key={t} className={`tab-btn ${studioTab === t ? 'active' : ''}`} onClick={() => setStudioTab(t)}>
                  {t}
                </button>
              ))}
            </div>
            <button className="btn btn-gradient btn-sm" onClick={() => onNavigate(studioTab === 'Design' ? '2D Designer' : studioTab === 'Quotation' ? 'Proposals' : studioTab === 'Work Order' ? 'Work Orders' : 'Work Execution')}>
              Open Full Module <ArrowRight size={13} />
            </button>
          </div>

          {studioTab === 'Design' && (
            <div className="grid-12" style={{ alignItems: 'center' }}>
              <div className="col-6">
                <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', height: 220 }}>
                  <img src="/images/modular-kitchen.jpg" alt="Studio 3D Design Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <div style={{ position: 'absolute', bottom: 10, left: 10, display: 'flex', gap: 6 }}>
                    <button className="btn btn-sm" style={{ background: '#111111', color: '#FFD23F', fontSize: 11 }} onClick={() => onNavigate('2D Designer')}>2D Planner</button>
                    <button className="btn btn-gradient btn-sm" style={{ fontSize: 11 }} onClick={() => onNavigate('3D Visualization')}>3D View</button>
                  </div>
                </div>
              </div>
              <div className="col-6">
                <h4 style={{ fontWeight: 700, marginBottom: 8 }}>Live Material & BOQ Snapshot</h4>
                <div className="table-container">
                  <table className="data-table">
                    <thead><tr><th>Material</th><th>Stock</th><th>Unit Rate</th></tr></thead>
                    <tbody>
                      {lowStockMaterials.slice(0, 3).concat(data.projects?.[0]?.rooms ? [] : []).slice(0, 3).map((m) => (
                        <tr key={m.id}><td>{m.name}</td><td className="num">{m.stockQty} {m.unit}</td><td className="num">{formatINR(m.unitPrice)}</td></tr>
                      ))}
                      {!lowStockMaterials.length && (
                        <tr><td colSpan={3} style={{ fontSize: 12.5, color: 'var(--text-subtle)' }}>All {metrics.materials || 17} studio SKUs stocked & linked to 2D/3D BOQ.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop: 10, fontSize: 12, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <CheckCircle2 size={14} /> Automated Formula BOQ & BOM Synced
                </div>
              </div>
            </div>
          )}

          {studioTab === 'Quotation' && (
            <div style={{ padding: 14, background: 'var(--ivory)', borderRadius: 12 }}>
              {latestQuotation ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <code>{latestQuotation.quotationNumber || latestQuotation.proposalNumber}</code>
                    <StatusBadge status={latestQuotation.status} />
                  </div>
                  <h4 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>{latestQuotation.title}</h4>
                  <div className="num" style={{ fontSize: 22, fontWeight: 800, color: '#F36B32', marginBottom: 8 }}>{formatINR(latestQuotation.amount)}</div>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{latestQuotation.scopeSummary}</p>
                </>
              ) : <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>No quotations created yet.</p>}
            </div>
          )}

          {studioTab === 'Work Order' && (
            <div style={{ padding: 14, background: 'var(--ivory)', borderRadius: 12 }}>
              {latestWorkOrder ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <code>{latestWorkOrder.workOrderNumber}</code>
                    <StatusBadge status={latestWorkOrder.status} />
                  </div>
                  <h4 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>{latestWorkOrder.title}</h4>
                  <div className="num" style={{ fontSize: 22, fontWeight: 800, color: '#111111', marginBottom: 8 }}>{formatINR(latestWorkOrder.totalAmount)}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-subtle)' }}>
                    Vendor: {latestWorkOrder.vendor?.name || 'In-House'} · Due: {latestWorkOrder.targetEndDate || 'TBD'}
                  </div>
                </>
              ) : <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>Accept a quotation to generate your first Work Order.</p>}
            </div>
          )}

          {studioTab === 'Execution' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {auditLogs.slice(0, 4).map((log) => (
                <div key={log.id} style={{ padding: 10, background: 'var(--ivory)', borderRadius: 10, fontSize: 12.5, display: 'flex', justifyContent: 'space-between' }}>
                  <span><strong>{log.action.replace(/_/g, ' ')}</strong> — {log.details || log.entity}</span>
                  <span style={{ color: 'var(--text-subtle)', fontSize: 11 }}>{String(log.createdAt).slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Summary Row: Quotation Summary + Work Orders + Role Access Overview */}
      <div className="grid-12" style={{ marginBottom: 24 }}>
        <div className="col-4 card">
          <div className="card-header"><h3 className="card-title">Quotation Summary</h3><button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Proposals')}>View All →</button></div>
          {latestQuotation ? (
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{latestQuotation.title}</div>
              <div className="num" style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>{formatINR(latestQuotation.amount)}</div>
              <StatusBadge status={latestQuotation.status} />
            </div>
          ) : <div style={{ fontSize: 13, color: 'var(--text-subtle)' }}>No quotations yet.</div>}
        </div>

        <div className="col-4 card">
          <div className="card-header"><h3 className="card-title">Work Orders</h3><button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Work Orders')}>View All →</button></div>
          {latestWorkOrder ? (
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{latestWorkOrder.workOrderNumber}</div>
              <div style={{ fontSize: 13, color: 'var(--text-subtle)', marginBottom: 6 }}>{latestWorkOrder.title}</div>
              <StatusBadge status={latestWorkOrder.status} />
            </div>
          ) : <div style={{ fontSize: 13, color: 'var(--text-subtle)' }}>No active work orders.</div>}
        </div>

        <div className="col-4 card">
          <div className="card-header"><h3 className="card-title">Role Access Overview</h3><button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Users & Roles')}>Manage Roles →</button></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            {[
              { label: 'Super Admin', bg: '#FBF4E8', color: '#9B7847' },
              { label: 'Project Manager', bg: '#EDF4FA', color: '#2D5D8A' },
              { label: 'Customer Portal', bg: '#EBF5EF', color: '#2A6F4E' },
              { label: 'Sales & Design', bg: '#FDF4E6', color: '#A66A14' }
            ].map((r) => (
              <div key={r.label} style={{ padding: '10px 12px', borderRadius: 10, background: r.bg, color: r.color, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Shield size={13} /> {r.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* All Projects Table / Grid */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Project Execution Portfolio</h2>
            <p className="card-subtitle">Open any project to manage 2D/3D designs, BOQ, quotations, tasks, and invoices</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-light)' }} />
              <input className="form-input" style={{ paddingLeft: 30, width: 210, height: 34, fontSize: 12.5 }} placeholder="Search project or client..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="form-select" style={{ width: 150, height: 34, padding: '0 10px', fontSize: 12.5 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="ALL">All Stages</option>
              <option value="REQUIREMENT_GATHERING">Requirements</option>
              <option value="DESIGN_IN_PROGRESS">Design</option>
              <option value="ESTIMATION">Estimation</option>
              <option value="PROPOSAL_SENT">Proposal Sent</option>
              <option value="EXECUTION">Execution</option>
              <option value="HANDOVER">Handover</option>
              <option value="COMPLETED">Completed</option>
            </select>
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
              <button className="btn-icon" style={{ border: 'none', borderRadius: 0, width: 34, height: 34, background: viewMode === 'table' ? 'var(--light-grey)' : 'var(--white)' }} onClick={() => setViewMode('table')}><List size={15} /></button>
              <button className="btn-icon" style={{ border: 'none', borderRadius: 0, width: 34, height: 34, background: viewMode === 'grid' ? 'var(--light-grey)' : 'var(--white)' }} onClick={() => setViewMode('grid')}><LayoutGrid size={15} /></button>
            </div>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Project</th><th>Customer</th><th>Property & Area</th><th>Budget</th><th>Progress</th><th>Status</th><th style={{ textAlign: 'right' }}>Workspace</th></tr>
              </thead>
              <tbody>
                {filteredProjects.map((p) => (
                  <tr key={p.id}>
                    <td><div style={{ fontWeight: 700, color: 'var(--charcoal)' }}>{p.name}</div><small style={{ color: 'var(--text-subtle)' }}>{p.projectNumber} · {p.location}</small></td>
                    <td>{p.customer?.name}</td>
                    <td>{p.propertyType} · <span className="num">{p.areaSqft}</span> sqft ({p.rooms?.length || 0} rooms)</td>
                    <td className="num"><strong>{formatINR(p.budget)}</strong></td>
                    <td style={{ minWidth: 110 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 3 }}>{p.progressPct || 0}%</div>
                      <div style={{ height: 6, background: 'var(--light-grey)', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${p.progressPct || 0}%`, height: '100%', background: 'var(--ds-gradient)' }} />
                      </div>
                    </td>
                    <td><StatusBadge status={p.status} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => onOpenProject(p)}>Open Workspace →</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid-12">
            {filteredProjects.map((p) => (
              <div key={p.id} className="col-4 card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="badge badge-neutral">{p.projectNumber}</span>
                  <StatusBadge status={p.status} />
                </div>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 15.5, fontWeight: 700, marginBottom: 4 }}>{p.name}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginBottom: 12 }}>{p.customer?.name} · {p.areaSqft} sqft</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 14 }}>
                  <span>Budget: <strong className="num">{formatINR(p.budget)}</strong></span>
                  <span>Progress: <strong>{p.progressPct || 0}%</strong></span>
                </div>
                <button className="btn btn-gradient btn-sm" style={{ width: '100%' }} onClick={() => onOpenProject(p)}>Open Studio →</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
