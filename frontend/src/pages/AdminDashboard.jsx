import React, { useState } from 'react';
import {
  FolderKanban,
  Users,
  Compass,
  Calculator,
  DollarSign,
  Plus,
  RefreshCw,
  LayoutGrid,
  List,
  Search,
  Bot,
  AlertTriangle,
  FileText,
  UserPlus
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { PageHeader, StatCard, StatusBadge, formatINR } from '../components/UI';

export default function AdminDashboard({
  data = { metrics: {}, charts: {}, projects: [], lowStockMaterials: [], auditLogs: [] },
  user,
  onOpenProject,
  onOpenCreateProject,
  onOpenCreateCustomer,
  onNavigate,
  onRefresh
}) {
  const [viewMode, setViewMode] = useState('table');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const { metrics = {}, charts = {}, projects = [], lowStockMaterials = [], auditLogs = [] } = data;

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.projectNumber?.toLowerCase().includes(search.toLowerCase()) ||
      p.customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.location?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'ALL' || p.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div>
      <PageHeader
        title={`Good day, ${user?.name || 'Administrator'}`}
        subtitle="Executive overview of leads, architectural designs, BOQ proposals, and turnkey site execution."
        actions={
          <>
            <button className="btn btn-secondary btn-sm" onClick={onRefresh}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="btn btn-secondary btn-sm" onClick={onOpenCreateCustomer}>
              <UserPlus size={14} /> Add Customer
            </button>
            <button className="btn btn-primary btn-sm" onClick={onOpenCreateProject}>
              <Plus size={14} /> New Project
            </button>
          </>
        }
      />

      {/* Quick Actions Bar */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Leads')}><UserPlus size={14} /> CRM Leads ({metrics.leads || 0})</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('2D Designer')}><Compass size={14} /> 2D Design Studio</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('BOQ & BOM')}><Calculator size={14} /> BOQ & BOM Engine</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('Proposals')}><FileText size={14} /> Proposals ({metrics.pendingProposals || 0} pending)</button>
        <button className="btn btn-bronze btn-sm" onClick={() => onNavigate('AI Assistant')}><Bot size={14} /> Ask AI Studio Assistant</button>
      </div>

      {/* 4 Key Database KPIs */}
      <div className="stats-grid">
        <StatCard
          label="Active Projects"
          value={metrics.activeProjects ?? projects.length}
          meta={`${metrics.projects || 0} total · ${metrics.completedProjects || 0} completed`}
          icon={FolderKanban}
          accent="bronze"
          onClick={() => onNavigate('Projects')}
        />
        <StatCard
          label="Turnkey Pipeline Value"
          value={formatINR(metrics.totalBudget || 0)}
          meta={`${metrics.proposalConversionRate || 0}% proposal approval rate`}
          icon={DollarSign}
          accent="sage"
          onClick={() => onNavigate('Analytics')}
        />
        <StatCard
          label="Settled / Outstanding"
          value={formatINR(metrics.amountPaid || 0)}
          meta={`Due: ${formatINR(metrics.outstandingAmount || 0)}`}
          icon={Calculator}
          onClick={() => onNavigate('Payments')}
        />
        <StatCard
          label="Customers & Leads"
          value={`${metrics.customers || 0} / ${metrics.leads || 0}`}
          meta={`${metrics.materials || 0} catalog SKUs (${metrics.lowStockCount || 0} low stock)`}
          icon={Users}
          onClick={() => onNavigate('Leads')}
        />
      </div>

      {/* Recharts Visualizations + Low Stock / Audit Rail */}
      <div className="grid-12" style={{ marginBottom: 24 }}>
        <div className="col-8 card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Live Project Stage Distribution</h3>
              <p className="card-subtitle">Calculated directly from active database project records</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.stageChart || []} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E5DE" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#585751' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#585751' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E8E5DE' }} />
                <Bar dataKey="count" fill="#A88A63" radius={[6, 6, 0, 0]} name="Projects" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-4 card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h3 className="card-title">Inventory & Recent Activity</h3>
          </div>

          {lowStockMaterials.length > 0 && (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--warning-bg)', fontSize: 12.5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--warning)', marginBottom: 4 }}>
                <AlertTriangle size={14} /> Low Stock Alert ({lowStockMaterials.length})
              </div>
              {lowStockMaterials.slice(0, 2).map((m) => (
                <div key={m.id} style={{ color: 'var(--charcoal)' }}>
                  {m.sku}: {m.stockQty} {m.unit} left (min {m.minStock})
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 165 }}>
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} style={{ fontSize: 12, paddingBottom: 8, borderBottom: '1px solid var(--light-grey)' }}>
                <div style={{ fontWeight: 600, color: 'var(--charcoal)' }}>{log.action.replace(/_/g, ' ')}</div>
                <div style={{ color: 'var(--text-subtle)' }}>{log.details || log.entity}</div>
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
            <p className="card-subtitle">Open any project to manage 2D/3D designs, BOQ, proposals, tasks, and invoices</p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-light)' }} />
              <input
                className="form-input"
                style={{ paddingLeft: 30, width: 210, height: 34, fontSize: 12.5 }}
                placeholder="Search project or client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="form-select"
              style={{ width: 150, height: 34, padding: '0 10px', fontSize: 12.5 }}
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="ALL">All Stages</option>
              <option value="REQUIREMENT_GATHERING">Requirements</option>
              <option value="DESIGN_IN_PROGRESS">Design</option>
              <option value="ESTIMATION">Estimation</option>
              <option value="PROPOSAL_SENT">Proposal Sent</option>
              <option value="EXECUTION">Execution</option>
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
                <tr>
                  <th>Project</th>
                  <th>Customer</th>
                  <th>Property & Area</th>
                  <th>Budget</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Workspace</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--charcoal)' }}>{p.name}</div>
                      <small style={{ color: 'var(--text-subtle)' }}>{p.projectNumber} · {p.location}</small>
                    </td>
                    <td>{p.customer?.name}</td>
                    <td>{p.propertyType} · <span className="num">{p.areaSqft}</span> sqft ({p.rooms?.length || 0} rooms)</td>
                    <td className="num"><strong>{formatINR(p.budget)}</strong></td>
                    <td style={{ minWidth: 110 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 3 }}>{p.progressPct || 0}%</div>
                      <div style={{ height: 6, background: 'var(--light-grey)', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${p.progressPct || 0}%`, height: '100%', background: 'var(--bronze)' }} />
                      </div>
                    </td>
                    <td><StatusBadge status={p.status} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => onOpenProject(p)}>
                        Open Workspace →
                      </button>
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
                <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => onOpenProject(p)}>Open Studio →</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
