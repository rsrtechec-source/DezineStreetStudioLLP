import React, { useState } from 'react';
import { FileText, Plus, Printer, Check, X, MessageSquare } from 'lucide-react';
import { PageHeader, StatusBadge, formatINR } from '../components/UI';

export default function ProposalsPage({ project, proposals = [], estimates = [], user, api, onRefresh, notify }) {
  const [selected, setSelected] = useState(proposals[0] || null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [comment, setComment] = useState('');
  const [draft, setDraft] = useState({
    title: `${project?.name || 'Residence'} — Turnkey Proposal`,
    description: 'Comprehensive interior design, modular carpentry, false ceiling, lighting & execution supervision.',
    scopeSummary: `${project?.areaSqft || 1120} sq.ft complete turnkey scope across ${project?.rooms?.length || 0} rooms`,
    timelineWeeks: 8,
    amount: estimates[0]?.total || project?.budget || 1100000
  });

  const activeProp = selected || proposals[0] || null;
  const isCustomer = user?.role === 'CUSTOMER';

  const createProposal = async (e) => {
    e.preventDefault();
    try {
      const created = await api(`/api/projects/${project.id}/proposals`, {
        method: 'POST',
        body: JSON.stringify(draft)
      });
      setSelected(created);
      setShowBuilder(false);
      notify(`Proposal ${created.proposalNumber} published to customer.`);
      if (onRefresh) onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const updateStatus = async (proposalId, status) => {
    try {
      const upd = await api(`/api/proposals/${proposalId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, customerComment: comment })
      });
      setSelected(upd);
      setComment('');
      notify(`Proposal marked ${status}. ${status === 'APPROVED' ? 'Execution milestones & invoices generated automatically.' : ''}`);
      if (onRefresh) onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const latestEst = estimates[0];

  return (
    <div>
      <PageHeader
        title="Quotations & Turnkey Proposals"
        subtitle={project ? `Versioned commercial proposals for ${project.name}` : 'Select a project'}
        actions={
          <>
            {activeProp && (
              <button className="btn btn-secondary btn-sm no-print" onClick={() => window.print()}>
                <Printer size={14} /> Download / Print PDF
              </button>
            )}
            {!isCustomer && project && (
              <button className="btn btn-primary btn-sm no-print" onClick={() => setShowBuilder(!showBuilder)}>
                <Plus size={14} /> {showBuilder ? 'Close Builder' : 'New Proposal Version'}
              </button>
            )}
          </>
        }
      />

      {showBuilder && !isCustomer && (
        <form onSubmit={createProposal} className="card no-print" style={{ marginBottom: 24 }}>
          <h3 className="card-title" style={{ marginBottom: 14 }}>Publish New Proposal Version</h3>
          <div className="grid-12">
            <div className="col-6 form-group">
              <label className="form-label">Proposal Title</label>
              <input className="form-input" required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div className="col-3 form-group">
              <label className="form-label">Amount (₹ incl. GST)</label>
              <input type="number" className="form-input" required value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} />
            </div>
            <div className="col-3 form-group">
              <label className="form-label">Timeline (Weeks)</label>
              <input type="number" className="form-input" value={draft.timelineWeeks} onChange={(e) => setDraft({ ...draft, timelineWeeks: Number(e.target.value) })} />
            </div>
            <div className="col-12 form-group">
              <label className="form-label">Executive Scope & Description</label>
              <textarea className="form-textarea" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-bronze">Send Branded Proposal to Customer</button>
        </form>
      )}

      <div className="grid-12">
        {/* Version Sidebar */}
        <div className="col-4 no-print" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {proposals.map((p) => (
            <div
              key={p.id}
              className="card"
              style={{
                padding: 16,
                cursor: 'pointer',
                borderColor: activeProp?.id === p.id ? 'var(--bronze)' : 'var(--border)'
              }}
              onClick={() => setSelected(p)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge badge-neutral">v{p.version} · {p.proposalNumber}</span>
                <StatusBadge status={p.status} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--charcoal)', marginBottom: 4 }}>{p.title}</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 800, color: 'var(--bronze-dark)' }}>{formatINR(p.amount)}</div>
            </div>
          ))}
          {!proposals.length && (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-subtle)' }}>
              No proposals published yet for this project.
            </div>
          )}
        </div>

        {/* Branded Document Preview */}
        <div className="col-8">
          {activeProp ? (
            <div className="card" style={{ padding: 32 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid var(--charcoal)', paddingBottom: 20, marginBottom: 22 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--bronze)', textTransform: 'uppercase' }}>
                    AURA INTERIORS DESIGN & TURNKEY STUDIO
                  </div>
                  <h2 className="serif-title" style={{ fontSize: 28, marginTop: 4 }}>{activeProp.title}</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginTop: 4 }}>
                    Proposal Ref: <strong>{activeProp.proposalNumber}</strong> · Version {activeProp.version}
                  </div>
                </div>
                <StatusBadge status={activeProp.status} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'var(--ivory)', padding: 16, borderRadius: 12, marginBottom: 20, fontSize: 13 }}>
                <div><span style={{ color: 'var(--text-subtle)' }}>Prepared For:</span> <strong>{project?.customer?.name}</strong></div>
                <div><span style={{ color: 'var(--text-subtle)' }}>Property:</span> <strong>{project?.name} ({project?.location})</strong></div>
                <div><span style={{ color: 'var(--text-subtle)' }}>Carpet Area:</span> <strong>{project?.areaSqft} sq.ft</strong></div>
                <div><span style={{ color: 'var(--text-subtle)' }}>Delivery Timeline:</span> <strong>{activeProp.timelineWeeks} Weeks</strong></div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 6 }}>1. Project Scope & Design Concepts</h4>
                <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{activeProp.description}</p>
                {activeProp.scopeSummary && <p style={{ fontSize: 13, color: 'var(--text-subtle)', marginTop: 4 }}>{activeProp.scopeSummary}</p>}
              </div>

              {project?.rooms?.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>2. Room-Wise Specifications</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {project.rooms.map((r) => (
                      <div key={r.id} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8, fontSize: 12.5 }}>
                        <strong>{r.name}</strong> ({r.lengthFt}′ × {r.widthFt}′)
                        <div style={{ color: 'var(--text-subtle)' }}>{r.flooringType} · {r.ceilingType}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestEst && (
                <div style={{ marginBottom: 20 }}>
                  <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>3. BOQ & Material Cost Breakup ({latestEst.packageType})</h4>
                  <div style={{ fontSize: 13, background: 'var(--light-grey)', padding: 14, borderRadius: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                    <span>Materials: <strong className="num">{formatINR(latestEst.materialCost)}</strong></span>
                    <span>Labour: <strong className="num">{formatINR(latestEst.labourCost)}</strong></span>
                    <span>Design & PM: <strong className="num">{formatINR(latestEst.designFee + latestEst.pmFee)}</strong></span>
                    <span>GST (18%): <strong className="num">{formatINR(latestEst.tax)}</strong></span>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 20, fontSize: 13, color: 'var(--text-muted)' }}>
                <div style={{ marginBottom: 6 }}><strong>Payment Schedule:</strong> {activeProp.paymentTerms}</div>
                <div style={{ marginBottom: 6 }}><strong>Warranty:</strong> {activeProp.warranty}</div>
                <div><strong>Exclusions:</strong> {activeProp.exclusions}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 18, background: 'var(--charcoal)', color: '#FFF', borderRadius: 12 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--taupe)', textTransform: 'uppercase' }}>Final Contract Quotation (Incl. GST)</div>
                  <div className="num" style={{ fontSize: 26, fontWeight: 800 }}>{formatINR(activeProp.amount)}</div>
                </div>
                {activeProp.approvedAt && (
                  <span className="badge badge-success">Digitally Approved {String(activeProp.approvedAt).slice(0, 10)}</span>
                )}
              </div>

              {activeProp.customerComment && (
                <div style={{ marginTop: 14, padding: 12, background: 'var(--warning-bg)', borderRadius: 8, fontSize: 13 }}>
                  <strong>Customer Note:</strong> {activeProp.customerComment}
                </div>
              )}

              {/* Approval Controls */}
              {isCustomer && activeProp.status !== 'APPROVED' && (
                <div className="no-print" style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                  <div className="form-group">
                    <label className="form-label">Revision Notes / Approval Remarks (Optional)</label>
                    <input className="form-input" placeholder="Request material tweak or confirm scope..." value={comment} onChange={(e) => setComment(e.target.value)} />
                  </div>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary" onClick={() => updateStatus(activeProp.id, 'IN_REVISION')}>
                      <MessageSquare size={14} /> Request Revision
                    </button>
                    <button className="btn btn-secondary" style={{ color: 'var(--danger)' }} onClick={() => updateStatus(activeProp.id, 'REJECTED')}>
                      <X size={14} /> Reject
                    </button>
                    <button className="btn btn-primary" onClick={() => updateStatus(activeProp.id, 'APPROVED')}>
                      <Check size={14} /> Approve & Start Execution
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-subtle)' }}>
              Select a proposal version to inspect the full quotation document.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
