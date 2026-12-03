import React, { useState } from 'react';
import { Calculator, Download, Printer, Layers, FileSpreadsheet, Save, CheckCircle2 } from 'lucide-react';
import { PageHeader, formatINR } from '../components/UI';

export default function BoqBomPage({ project, estimates = [], user, api, onRefresh, notify }) {
  const [selectedEstimate, setSelectedEstimate] = useState(estimates[0] || null);
  const [viewTab, setViewTab] = useState('BOQ'); // 'BOQ' | 'BOM' | 'Summary'
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [editingBoq, setEditingBoq] = useState(null);

  const activeEst = selectedEstimate || estimates[0] || null;
  const isStaff = user?.role !== 'CUSTOMER';

  const generatePackage = async (packageType) => {
    if (!project) return;
    setBusy(true);
    try {
      const est = await api(`/api/projects/${project.id}/estimate`, {
        method: 'POST',
        body: JSON.stringify({ packageType })
      });
      setSelectedEstimate(est);
      setEditingBoq(null);
      notify(`Generated ${packageType} BOQ & BOM (${formatINR(est.total)} incl. GST)`);
      if (onRefresh) onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveEditedBoq = async () => {
    if (!activeEst || !editingBoq) return;
    setBusy(true);
    try {
      const updated = await api(`/api/estimates/${activeEst.id}`, {
        method: 'PUT',
        body: JSON.stringify({ boq: editingBoq })
      });
      setSelectedEstimate(updated);
      setEditingBoq(null);
      notify('BOQ rates and quantities updated in database.');
      if (onRefresh) onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = (type) => {
    if (!activeEst) return;
    if (type === 'BOQ') {
      const headers = ['S.No', 'Room', 'Category', 'Work Description', 'Specification', 'Length', 'Width', 'Height', 'Qty', 'Unit', 'Mat Rate', 'Lab Rate', 'Total'];
      const rows = (activeEst.boq || []).map((r) => [
        r.sno, `"${r.room}"`, `"${r.category}"`, `"${r.description}"`, `"${r.spec || ''}"`, r.length, r.width, r.height, r.quantity, r.unit, r.matRate, r.labRate, r.amount
      ]);
      downloadCsv(`${project.projectNumber || project.name}_BOQ.csv`, [headers, ...rows]);
    } else {
      const headers = ['S.No', 'Room', 'Category', 'SKU', 'Material', 'Spec', 'Base Qty', 'Wastage %', 'Total Qty', 'Unit', 'Unit Cost', 'Total Cost'];
      const rows = (activeEst.bom || []).map((r) => [
        r.sno, `"${r.room}"`, `"${r.category}"`, r.sku, `"${r.item}"`, `"${r.spec}"`, r.baseQty, r.wastagePct, r.totalQty, r.unit, r.unitCost, r.totalCost
      ]);
      downloadCsv(`${project.projectNumber || project.name}_BOM.csv`, [headers, ...rows]);
    }
  };

  const downloadCsv = (filename, matrix) => {
    const csv = 'data:text/csv;charset=utf-8,' + matrix.map((row) => row.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = filename;
    a.click();
  };

  const downloadXlsx = async () => {
    if (!project?.id) return;
    setBusy(true);
    try {
      const token = localStorage.getItem('token');
      const base = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');
      const res = await fetch(`${base}/api/projects/${project.id}/export/excel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Excel export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DEZINE_STREET_${project.projectNumber || 'Project'}_Workbook.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      notify('12-Sheet Microsoft Excel (.xlsx) workbook downloaded!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const createPrFromBom = async () => {
    if (!project?.id) return;
    setBusy(true);
    try {
      await api(`/api/projects/${project.id}/bom/generate`, { method: 'POST', body: JSON.stringify({}) });
      const pr = await api(`/api/projects/${project.id}/bom/create-pr`, { method: 'POST', body: JSON.stringify({}) });
      notify(`Purchase Request ${pr.prNumber} raised from BOM shortfall!`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const boqRows = (editingBoq || activeEst?.boq || []).filter(
    (r) =>
      !search ||
      r.description?.toLowerCase().includes(search.toLowerCase()) ||
      r.room?.toLowerCase().includes(search.toLowerCase()) ||
      r.category?.toLowerCase().includes(search.toLowerCase())
  );

  const bomRows = (activeEst?.bom || []).filter(
    (r) =>
      !search ||
      r.item?.toLowerCase().includes(search.toLowerCase()) ||
      r.category?.toLowerCase().includes(search.toLowerCase()) ||
      r.sku?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Automated BOQ, BOM & Cost Estimation"
        subtitle={project ? `Measurement-driven quantities for ${project.name} (${project.rooms?.length || 0} rooms)` : 'Select a project'}
        actions={
          <>
            {isStaff && project && (
              <>
                <button className="btn btn-gradient btn-sm no-print" onClick={downloadXlsx} disabled={busy}>
                  <FileSpreadsheet size={14} /> Export 12-Sheet XLSX
                </button>
                <button className="btn btn-secondary btn-sm no-print" onClick={createPrFromBom} disabled={busy}>
                  <Layers size={14} /> BOM → Raise PR
                </button>
              </>
            )}
            {activeEst && (
              <>
                <button className="btn btn-secondary btn-sm no-print" onClick={() => exportCsv(viewTab === 'BOM' ? 'BOM' : 'BOQ')}>
                  <Download size={14} /> Export CSV
                </button>
                <button className="btn btn-secondary btn-sm no-print" onClick={() => window.print()}>
                  <Printer size={14} /> Print / PDF
                </button>
              </>
            )}
          </>
        }
      />

      {/* Package Tier Generator */}
      <div className="stats-grid no-print">
        {[
          { tier: 'Economy', note: 'Commercial Ply & Matte Finishes (0.82×)' },
          { tier: 'Standard', note: 'Signature BWP 710 & Laminates (1.0×)' },
          { tier: 'Premium', note: 'Fluted Veneers, Quartz & Cove LED (1.32×)' },
          { tier: 'Luxury', note: 'Italian Marble & PU Lacquer (1.68×)' }
        ].map((pkg) => {
          const isActive = activeEst?.packageType === pkg.tier;
          return (
            <div key={pkg.tier} className="stat-card" style={{ borderColor: isActive ? 'var(--bronze)' : 'var(--border)' }}>
              <div className="stat-card-top">
                <span className="badge badge-bronze">{pkg.tier} Package</span>
                {isActive && <CheckCircle2 size={16} color="var(--success)" />}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', margin: '10px 0 12px' }}>{pkg.note}</p>
              <button
                className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => generatePackage(pkg.tier)}
                disabled={busy}
              >
                <Calculator size={13} /> {busy ? 'Calculating...' : `Compute ${pkg.tier} BOQ`}
              </button>
            </div>
          );
        })}
      </div>

      {activeEst ? (
        <>
          {/* Cost Summary Banner */}
          <div className="card" style={{ marginBottom: 20, background: 'var(--white)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
              <div>
                <span className="badge badge-success">{activeEst.packageType} Package · Auditable Estimate</span>
                <div className="num" style={{ fontSize: 28, fontWeight: 800, marginTop: 8, color: 'var(--charcoal)' }}>
                  {formatINR(activeEst.total)}
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-subtle)', marginLeft: 10 }}>
                    incl. 18% GST ({formatINR(activeEst.tax)})
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13 }}>
                <div><span style={{ color: 'var(--text-subtle)', display: 'block' }}>Material Cost</span><strong className="num">{formatINR(activeEst.materialCost)}</strong></div>
                <div><span style={{ color: 'var(--text-subtle)', display: 'block' }}>Labour Cost</span><strong className="num">{formatINR(activeEst.labourCost)}</strong></div>
                <div><span style={{ color: 'var(--text-subtle)', display: 'block' }}>Design & PM Fee</span><strong className="num">{formatINR((activeEst.designFee || 0) + (activeEst.pmFee || 0))}</strong></div>
                <div><span style={{ color: 'var(--text-subtle)', display: 'block' }}>Subtotal</span><strong className="num">{formatINR(activeEst.subtotal)}</strong></div>
              </div>
            </div>
          </div>

          {/* Sub-Tabs & Search */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div className="tabs-nav" style={{ marginBottom: 0 }}>
              {[
                ['BOQ', `Bill of Quantities (${activeEst.boq?.length || 0})`],
                ['BOM', `Bill of Materials (${activeEst.bom?.length || 0})`],
                ['Summary', 'Cost Breakdown']
              ].map(([id, label]) => (
                <button key={id} className={`tab-btn ${viewTab === id ? 'active' : ''}`} onClick={() => setViewTab(id)}>
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} className="no-print">
              <input
                className="form-input"
                style={{ width: 220, height: 34, fontSize: 12.5 }}
                placeholder="Filter by room, item or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {isStaff && viewTab === 'BOQ' && !editingBoq && (
                <button className="btn btn-secondary btn-sm" onClick={() => setEditingBoq(JSON.parse(JSON.stringify(activeEst.boq)))}>
                  Edit Rates / Qty
                </button>
              )}
              {editingBoq && (
                <button className="btn btn-primary btn-sm" onClick={saveEditedBoq} disabled={busy}>
                  <Save size={13} /> Save Adjustments
                </button>
              )}
            </div>
          </div>

          {viewTab === 'BOQ' && (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Room</th>
                    <th>Category</th>
                    <th>Work Description & Spec</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Material ₹</th>
                    <th>Labour ₹</th>
                    <th>Amount ₹</th>
                  </tr>
                </thead>
                <tbody>
                  {boqRows.map((row, idx) => (
                    <tr key={row.sno || idx}>
                      <td className="num">{row.sno}</td>
                      <td><strong>{row.room}</strong></td>
                      <td><span className="badge badge-neutral">{row.category}</span></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--charcoal)' }}>{row.description}</div>
                        <small style={{ color: 'var(--text-subtle)' }}>{row.spec}</small>
                      </td>
                      <td className="num">
                        {editingBoq ? (
                          <input
                            type="number"
                            className="form-input"
                            style={{ width: 70, padding: '4px 6px' }}
                            value={row.quantity}
                            onChange={(e) => {
                              const next = [...editingBoq];
                              const q = Number(e.target.value);
                              next[idx].quantity = q;
                              next[idx].amount = Math.round(q * (Number(next[idx].matRate) + Number(next[idx].labRate)));
                              setEditingBoq(next);
                            }}
                          />
                        ) : (
                          row.quantity
                        )}
                      </td>
                      <td>{row.unit}</td>
                      <td className="num">
                        {editingBoq ? (
                          <input
                            type="number"
                            className="form-input"
                            style={{ width: 75, padding: '4px 6px' }}
                            value={row.matRate}
                            onChange={(e) => {
                              const next = [...editingBoq];
                              const mr = Number(e.target.value);
                              next[idx].matRate = mr;
                              next[idx].amount = Math.round(Number(next[idx].quantity) * (mr + Number(next[idx].labRate)));
                              setEditingBoq(next);
                            }}
                          />
                        ) : (
                          formatINR(row.matRate)
                        )}
                      </td>
                      <td className="num">{formatINR(row.labRate)}</td>
                      <td className="num"><strong>{formatINR(row.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewTab === 'BOM' && (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>SKU</th>
                    <th>Material & Specification</th>
                    <th>Category</th>
                    <th>Room</th>
                    <th>Base Qty</th>
                    <th>Wastage</th>
                    <th>Total Qty</th>
                    <th>Unit Cost</th>
                    <th>Total Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {bomRows.map((m, idx) => (
                    <tr key={m.sku || idx}>
                      <td className="num">{m.sno}</td>
                      <td><code>{m.sku}</code></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--charcoal)' }}>{m.item}</div>
                        <small style={{ color: 'var(--text-subtle)' }}>{m.brand} · {m.spec}</small>
                      </td>
                      <td><span className="badge badge-bronze">{m.category}</span></td>
                      <td>{m.room}</td>
                      <td className="num">{m.baseQty}</td>
                      <td className="num">{m.wastagePct}%</td>
                      <td className="num"><strong>{m.totalQty} {m.unit}</strong></td>
                      <td className="num">{formatINR(m.unitCost)}</td>
                      <td className="num"><strong>{formatINR(m.totalCost)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewTab === 'Summary' && (
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 14 }}>Commercial Estimation Breakdown</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 540 }}>
                {[
                  ['Direct Material Supply', activeEst.materialCost],
                  ['Skilled Labour & Installation', activeEst.labourCost],
                  ['Architectural Design & 3D Visualization (6%)', activeEst.designFee],
                  ['Project Management & Site Supervision (5%)', activeEst.pmFee],
                  ['Logistics & Material Shifting', activeEst.transportCost],
                  ['Subtotal (Before GST)', activeEst.subtotal],
                  ['GST @ 18%', activeEst.tax]
                ].map(([label, val]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                    <span>{label}</span>
                    <strong className="num">{formatINR(val)}</strong>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, fontSize: 18, fontWeight: 800 }}>
                  <span>Grand Turnkey Total</span>
                  <span className="num" style={{ color: 'var(--bronze-dark)' }}>{formatINR(activeEst.total)}</span>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <Calculator size={34} color="var(--bronze)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 17, marginBottom: 6 }}>No Estimate Generated Yet</h3>
          <p style={{ fontSize: 13.5, color: 'var(--text-subtle)', marginBottom: 18 }}>
            Click any package tier above to compute room-wise BOQ and BOM directly from your measured dimensions.
          </p>
        </div>
      )}
    </div>
  );
}
