import React from 'react';
import {
  Compass,
  FileText,
  Calculator,
  Plus,
  CreditCard,
  FolderKanban,
  Bot,
  Wand2,
  DoorOpen,
  ArrowRight
} from 'lucide-react';
import { StatCard, StatusBadge, formatINR } from '../components/UI';

export default function CustomerDashboard({
  user,
  data = { metrics: {}, projects: [], properties: [] },
  onOpenProject,
  onNavigate
}) {
  const { metrics = {}, projects = [], properties = [] } = data;

  return (
    <div>
      {/* Editorial Concierge Hero Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #252522 0%, #37352F 100%)',
          color: '#F7F5F0',
          padding: '32px 36px',
          marginBottom: 24,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 20,
          border: 'none'
        }}
      >
        <div>
          <span className="badge badge-bronze" style={{ marginBottom: 10 }}>Aura Interiors Client Portal</span>
          <h1 className="serif-title" style={{ fontSize: 32, marginBottom: 6 }}>
            Welcome back, {user?.name}
          </h1>
          <p style={{ fontSize: 14, color: '#D2CEC4', maxWidth: 560 }}>
            Design your spaces in 2D & 3D, review transparent BOM & BOQ schedules, approve proposals, and track every site milestone.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-bronze" onClick={() => onNavigate('Requirement Wizard')}>
            <Wand2 size={15} /> Start New Interior Project
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate('My Properties')}>
            <Plus size={15} /> Add Property
          </button>
        </div>
      </div>

      {/* Real Database Financial & Project KPIs */}
      <div className="stats-grid">
        <StatCard label="My Active Projects" value={metrics.projects || projects.length} meta={`${properties.length} registered properties`} icon={FolderKanban} accent="bronze" onClick={() => onNavigate('My Projects')} />
        <StatCard label="Total Contract Value" value={formatINR(metrics.totalBudget || 0)} meta={`${metrics.pendingProposals || 0} proposal(s) awaiting review`} icon={FileText} onClick={() => onNavigate('Proposals')} />
        <StatCard label="Amount Paid" value={formatINR(metrics.amountPaid || 0)} meta="Verified GST settlements" icon={CreditCard} accent="sage" onClick={() => onNavigate('Payments')} />
        <StatCard label="Outstanding Balance" value={formatINR(metrics.outstandingAmount || 0)} meta="Due milestone invoices" icon={Calculator} onClick={() => onNavigate('Payments')} />
      </div>

      {/* Primary Concierge Shortcuts */}
      <div className="grid-12" style={{ marginBottom: 24 }}>
        {[
          { nav: '2D Designer', icon: Compass, title: '2D & 3D Room Studio', desc: 'Arrange furniture in 2D and explore live 3D walkthroughs.' },
          { nav: 'BOQ & BOM', icon: Calculator, title: 'My BOM & BOQ', desc: 'Inspect itemized material quantities and package tiers.' },
          { nav: 'Proposals', icon: FileText, title: 'Proposals & Approvals', desc: 'Review formal quotations and approve execution.' },
          { nav: 'AI Assistant', icon: Bot, title: 'AI Design Assistant', desc: 'Ask about room styles, material choices & budgets.' }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.nav} className="col-3 card" style={{ cursor: 'pointer', padding: 18 }} onClick={() => onNavigate(item.nav)}>
              <div className="stat-icon-wrap" style={{ marginBottom: 12, background: 'var(--bronze-soft)', color: 'var(--bronze-dark)' }}>
                <Icon size={18} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{item.title}</div>
              <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginBottom: 10 }}>{item.desc}</p>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--bronze-dark)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Open <ArrowRight size={12} />
              </span>
            </div>
          );
        })}
      </div>

      {/* My Projects List */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">My Interior Projects</h2>
            <p className="card-subtitle">Isolated personal residence workspaces</p>
          </div>
        </div>

        <div className="grid-12">
          {projects.map((p) => (
            <div key={p.id} className="col-6 card" style={{ background: 'var(--ivory)', padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <span className="badge badge-neutral" style={{ marginBottom: 6 }}>{p.projectNumber}</span>
                  <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 17, fontWeight: 700 }}>{p.name}</h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-subtle)' }}>{p.propertyType} · {p.location}</div>
                </div>
                <StatusBadge status={p.status} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, background: 'var(--white)', padding: 12, borderRadius: 10, border: '1px solid var(--border)', fontSize: 12.5, marginBottom: 12 }}>
                <div><span style={{ color: 'var(--text-subtle)' }}>Area</span><div><strong className="num">{p.areaSqft} sqft</strong></div></div>
                <div><span style={{ color: 'var(--text-subtle)' }}>Budget</span><div><strong className="num">{formatINR(p.budget)}</strong></div></div>
                <div><span style={{ color: 'var(--text-subtle)' }}>Progress</span><div><strong className="num">{p.progressPct || 0}%</strong></div></div>
              </div>

              {p.rooms?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                  {p.rooms.map((r) => (
                    <span key={r.id} style={{ fontSize: 11.5, background: 'var(--white)', border: '1px solid var(--border)', padding: '3px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <DoorOpen size={11} color="var(--bronze)" /> {r.name}
                    </span>
                  ))}
                </div>
              )}

              <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => onOpenProject(p)}>
                Open Project Workspace →
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
