import React, { useState, useEffect } from 'react';
import { Compass, Box, Layers, Calculator, FileSpreadsheet, Save, Plus, Copy, Trash2 } from 'lucide-react';
import TwoDStudio from '../components/TwoDStudio';
import ThreeCanvas from '../components/ThreeCanvas';
import { PageHeader, formatINR } from '../components/UI';

const FURNITURE_PRESETS = [
  { type: 'wardrobe', name: 'Sliding Wardrobe', category: 'Carpentry', wFt: 7.0, dFt: 2.0, hFt: 7.5, color: '#8D714D', textureType: 'wood' },
  { type: 'kitchen', name: 'Modular Kitchen Run', category: 'Carpentry', wFt: 9.0, dFt: 2.2, hFt: 3.0, color: '#6E7763', textureType: 'laminate' },
  { type: 'sofa', name: 'Boucle 3-Seater Sofa', category: 'Furniture', wFt: 7.0, dFt: 3.0, hFt: 2.8, color: '#89917D', textureType: 'fabric' },
  { type: 'bed', name: 'King Size Bed', category: 'Furniture', wFt: 6.5, dFt: 7.0, hFt: 3.2, color: '#585751', textureType: 'wood' },
  { type: 'tv', name: 'Fluted Media Console', category: 'Carpentry', wFt: 7.5, dFt: 1.5, hFt: 1.8, color: '#242321', textureType: 'wood' },
  { type: 'table', name: 'Travertine Coffee Table', category: 'Furniture', wFt: 4.0, dFt: 2.2, hFt: 1.4, color: '#D6CEC0', textureType: 'marble' },
  { type: 'light', name: 'Architectural Floor Lamp', category: 'Lighting', wFt: 1.4, dFt: 1.4, hFt: 6.0, color: '#D9A74A', textureType: 'metal' }
];

export default function DesignStudioPage({ activeProject, initialMode = '2D', api, notify, onNavigate }) {
  const [mode, setMode] = useState(initialMode);
  const [fullProj, setFullProj] = useState(activeProject);
  const [liveLayout, setLiveLayout] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [qtyPreview, setQtyPreview] = useState(null);
  const [busyExport, setBusyExport] = useState(false);

  useEffect(() => { setMode(initialMode); }, [initialMode]);

  const loadStudio = async () => {
    if (!activeProject?.id) return;
    try {
      const [proj, mats] = await Promise.all([
        api(`/api/projects/${activeProject.id}`),
        api('/api/materials')
      ]);
      setFullProj(proj);
      setMaterials(mats || []);
      const layout = proj.designs?.[0]?.canvasData || {
        roomLengthFt: proj.rooms?.[0]?.lengthFt || 18,
        roomWidthFt: proj.rooms?.[0]?.widthFt || 14,
        wallHeightFt: proj.rooms?.[0]?.heightFt || 10,
        wallColor: proj.rooms?.[0]?.wallColor || '#F7F5F0',
        floorColor: proj.rooms?.[0]?.floorColor || '#C89D66',
        floorTexture: 'tile',
        items: [
          { id: 'obj-1', type: 'sofa', name: 'Boucle 3-Seater Sofa', category: 'Furniture', xFt: 5.0, yFt: 8.5, wFt: 7.0, dFt: 3.0, hFt: 2.8, rot: 0, color: '#89917D', textureType: 'fabric' },
          { id: 'obj-2', type: 'wardrobe', name: 'Sliding Wardrobe', category: 'Carpentry', xFt: 0.5, yFt: 1.5, wFt: 7.0, dFt: 2.0, hFt: 7.5, rot: 0, color: '#8D714D', textureType: 'wood' }
        ]
      };
      setLiveLayout(layout);
      if (layout.items?.length) setSelectedId(layout.items[0].id);
      const q = await api(`/api/projects/${activeProject.id}/calculate-quantities`, { method: 'POST', body: JSON.stringify({ items: layout.items }) });
      setQtyPreview(q);
    } catch {
      // ignore initial load error
    }
  };

  useEffect(() => { loadStudio(); }, [activeProject?.id]);

  const recalculate = async (layout) => {
    if (!fullProj?.id) return;
    try {
      const q = await api(`/api/projects/${fullProj.id}/calculate-quantities`, {
        method: 'POST',
        body: JSON.stringify({ items: layout?.items || [] })
      });
      setQtyPreview(q);
    } catch {
      // silent
    }
  };

  const updateSelectedItem = (patch) => {
    if (!liveLayout || !selectedId) return;
    const nextItems = (liveLayout.items || []).map((it) => (it.id === selectedId ? { ...it, ...patch } : it));
    const nextLayout = { ...liveLayout, items: nextItems };
    setLiveLayout(nextLayout);
    recalculate(nextLayout);
  };

  const addPresetTo3D = (preset) => {
    const newItem = {
      ...preset,
      id: `obj-${Date.now()}`,
      xFt: 2.0,
      yFt: 2.0,
      rot: 0,
      thicknessMm: 18
    };
    const nextLayout = { ...(liveLayout || { roomLengthFt: 18, roomWidthFt: 14, wallHeightFt: 10, items: [] }), items: [...(liveLayout?.items || []), newItem] };
    setLiveLayout(nextLayout);
    setSelectedId(newItem.id);
    recalculate(nextLayout);
  };

  const duplicateSelected = () => {
    if (!selectedItem) return;
    const copy = { ...selectedItem, id: `obj-${Date.now()}`, xFt: (selectedItem.xFt || 0) + 1.5, yFt: (selectedItem.yFt || 0) + 1.5 };
    const nextLayout = { ...liveLayout, items: [...liveLayout.items, copy] };
    setLiveLayout(nextLayout);
    setSelectedId(copy.id);
    recalculate(nextLayout);
  };

  const deleteSelected = () => {
    if (!selectedItem) return;
    const nextItems = liveLayout.items.filter((i) => i.id !== selectedItem.id);
    const nextLayout = { ...liveLayout, items: nextItems };
    setLiveLayout(nextLayout);
    setSelectedId(nextItems[0]?.id || null);
    recalculate(nextLayout);
  };

  const handleSave = async (canvasData, title) => {
    if (!fullProj?.id) return;
    try {
      const dataToSave = canvasData || liveLayout;
      setLiveLayout(dataToSave);
      await api(`/api/projects/${fullProj.id}/designs`, {
        method: 'POST',
        body: JSON.stringify({ roomId: fullProj.rooms?.[0]?.id, title: title || `3D Studio Revision`, canvasData: dataToSave, status: 'SUBMITTED' })
      });
      await api(`/api/projects/${fullProj.id}/components/sync`, {
        method: 'POST',
        body: JSON.stringify({ items: dataToSave.items || [] })
      });
      notify('2D/3D layout & geometry components saved and synced!');
      recalculate(dataToSave);
    } catch (err) { notify(err.message, 'error'); }
  };

  const triggerGenerateBom = async () => {
    try {
      await api(`/api/projects/${fullProj.id}/components/sync`, { method: 'POST', body: JSON.stringify({ items: liveLayout?.items || [] }) });
      const res = await api(`/api/projects/${fullProj.id}/bom/generate`, { method: 'POST', body: JSON.stringify({ items: liveLayout?.items || [] }) });
      notify(`BOM v${res.revision} generated (${res.items.length} material lines)!`);
      if (onNavigate) onNavigate('BOQ & BOM');
    } catch (err) { notify(err.message, 'error'); }
  };

  const triggerGenerateBoq = async () => {
    try {
      await api(`/api/projects/${fullProj.id}/components/sync`, { method: 'POST', body: JSON.stringify({ items: liveLayout?.items || [] }) });
      const res = await api(`/api/projects/${fullProj.id}/boq/generate`, { method: 'POST', body: JSON.stringify({ items: liveLayout?.items || [] }) });
      notify(`BOQ v${res.revision} generated (${res.items.length} work items)!`);
      if (onNavigate) onNavigate('BOQ & BOM');
    } catch (err) { notify(err.message, 'error'); }
  };

  const downloadExcelWorkbook = async () => {
    if (!fullProj?.id) return;
    setBusyExport(true);
    try {
      const token = localStorage.getItem('token');
      const base = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');
      const res = await fetch(`${base}/api/projects/${fullProj.id}/export/excel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Excel export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DEZINE_STREET_${fullProj.projectNumber}_Workbook.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      notify('12-Sheet Microsoft Excel (.xlsx) workbook downloaded!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyExport(false);
    }
  };

  if (!activeProject) {
    return <div className="card" style={{ textAlign: 'center', padding: 48 }}>Select a project from the top bar to open the 2D/3D Design Studio.</div>;
  }

  const selectedItem = (liveLayout?.items || []).find((i) => i.id === selectedId) || null;
  const selectedMat = materials.find((m) => m.id === selectedItem?.materialId);

  return (
    <div className="ds-fade-in">
      <PageHeader
        title={mode === '3D' ? '3D PBR Visualization & Material Studio' : '2D Spatial Floor Plan Studio'}
        subtitle={`Synced geometry, PBR textures & real-time quantity engine for ${activeProject.name}`}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
              <button className={`btn btn-sm ${mode === '2D' ? 'btn-primary' : 'btn-secondary'}`} style={{ border: 'none', borderRadius: 0 }} onClick={() => setMode('2D')}>
                <Compass size={14} /> 2D Planner
              </button>
              <button className={`btn btn-sm ${mode === '3D' ? 'btn-gradient' : 'btn-secondary'}`} style={{ border: 'none', borderRadius: 0 }} onClick={() => setMode('3D')}>
                <Box size={14} /> 3D PBR Studio
              </button>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => handleSave(liveLayout, `Studio Sync ${new Date().toLocaleTimeString()}`)}>
              <Save size={14} /> Save & Sync
            </button>
          </div>
        }
      />

      {mode === '2D' ? (
        <TwoDStudio
          project={fullProj}
          room={fullProj?.rooms?.[0]}
          initialLayout={liveLayout}
          designs={fullProj?.designs || []}
          onSaveLayout={handleSave}
          onSwitchTo3D={(data) => { setLiveLayout(data); setMode('3D'); recalculate(data); }}
        />
      ) : (
        <div>
          {/* 3-Column Advanced 3D Editor Layout: LEFT Library | CENTRE 3D PBR Viewport | RIGHT Material & Properties */}
          <div className="grid-12" style={{ marginBottom: 20 }}>
            {/* LEFT PANEL */}
            <div className="col-3 card" style={{ padding: 16 }}>
              <h4 style={{ fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Room & Library</h4>
              <div className="grid-12" style={{ gap: 8, marginBottom: 14 }}>
                <div className="col-4"><label className="form-label">L (ft)</label><input type="number" className="form-input" value={liveLayout?.roomLengthFt || 18} onChange={(e) => setLiveLayout({ ...liveLayout, roomLengthFt: Number(e.target.value) })} /></div>
                <div className="col-4"><label className="form-label">W (ft)</label><input type="number" className="form-input" value={liveLayout?.roomWidthFt || 14} onChange={(e) => setLiveLayout({ ...liveLayout, roomWidthFt: Number(e.target.value) })} /></div>
                <div className="col-4"><label className="form-label">H (ft)</label><input type="number" className="form-input" value={liveLayout?.roomHeightFt || 10} onChange={(e) => setLiveLayout({ ...liveLayout, roomHeightFt: Number(e.target.value) })} /></div>
              </div>
              <div className="form-group">
                <label className="form-label">Floor Material Texture</label>
                <select className="form-select" value={liveLayout?.floorTexture || 'tile'} onChange={(e) => setLiveLayout({ ...liveLayout, floorTexture: e.target.value })}>
                  <option value="tile">Porcelain Tile Grid</option>
                  <option value="marble">Italian Botticino Marble</option>
                  <option value="wood">Engineered Oak Flooring</option>
                  <option value="quartz">Polished Stone Quartz</option>
                </select>
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-subtle)', marginBottom: 8 }}>ADD 3D COMPONENT</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {FURNITURE_PRESETS.map((p) => (
                  <button key={p.name} className="btn btn-secondary btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => addPresetTo3D(p)}>
                    <span>{p.name}</span> <Plus size={13} />
                  </button>
                ))}
              </div>
            </div>

            {/* CENTRE PANEL */}
            <div className="col-6">
              <ThreeCanvas
                roomName={fullProj?.rooms?.[0]?.name || fullProj?.name}
                layoutData={liveLayout || { roomLengthFt: 18, roomWidthFt: 14, wallHeightFt: 10, items: [] }}
                selectedId={selectedId}
                onSelectItem={setSelectedId}
              />
            </div>

            {/* RIGHT PANEL: Selected Component Properties & Material Assignment */}
            <div className="col-3 card" style={{ padding: 16 }}>
              <h4 style={{ fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                Component & Material
              </h4>
              {selectedItem ? (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 8 }}>{selectedItem.name}</div>
                  <div className="grid-12" style={{ gap: 8, marginBottom: 10 }}>
                    <div className="col-4"><label className="form-label">L (ft)</label><input type="number" step="0.5" className="form-input" value={selectedItem.wFt} onChange={(e) => updateSelectedItem({ wFt: Number(e.target.value) })} /></div>
                    <div className="col-4"><label className="form-label">D (ft)</label><input type="number" step="0.5" className="form-input" value={selectedItem.dFt} onChange={(e) => updateSelectedItem({ dFt: Number(e.target.value) })} /></div>
                    <div className="col-4"><label className="form-label">H (ft)</label><input type="number" step="0.5" className="form-input" value={selectedItem.hFt} onChange={(e) => updateSelectedItem({ hFt: Number(e.target.value) })} /></div>
                  </div>
                  <div className="grid-12" style={{ gap: 8, marginBottom: 10 }}>
                    <div className="col-6"><label className="form-label">Rotate (°)</label><input type="number" step="15" className="form-input" value={selectedItem.rot || 0} onChange={(e) => updateSelectedItem({ rot: Number(e.target.value) })} /></div>
                    <div className="col-6"><label className="form-label">Thickness (mm)</label><input type="number" className="form-input" value={selectedItem.thicknessMm || 18} onChange={(e) => updateSelectedItem({ thicknessMm: Number(e.target.value) })} /></div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Assign Catalogue Material</label>
                    <select
                      className="form-select"
                      value={selectedItem.materialId || ''}
                      onChange={(e) => {
                        const mat = materials.find((m) => m.id === e.target.value);
                        if (mat) {
                          updateSelectedItem({
                            materialId: mat.id,
                            color: mat.swatchColor || selectedItem.color,
                            textureType: mat.textureType || 'wood',
                            finishName: mat.finish,
                            thicknessMm: mat.thicknessMm || 18
                          });
                        }
                      }}
                    >
                      <option value="">Studio Default Finish</option>
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>{m.sku} — {m.name} (₹{m.unitPrice}/{m.unit})</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">3D PBR Texture Type</label>
                    <select className="form-select" value={selectedItem.textureType || 'wood'} onChange={(e) => updateSelectedItem({ textureType: e.target.value })}>
                      <option value="wood">Natural / Veneer Wood Grain</option>
                      <option value="laminate">Matte Architectural Laminate</option>
                      <option value="marble">Italian Marble Veining</option>
                      <option value="quartz">Engineered Stone Quartz</option>
                      <option value="fabric">Woven Boucle Fabric</option>
                      <option value="metal">Brushed Bronze / Steel</option>
                      <option value="glass">High-Gloss Acrylic / Glass</option>
                    </select>
                  </div>

                  <div style={{ padding: 10, background: 'var(--ivory)', borderRadius: 10, fontSize: 12.5, marginBottom: 12 }}>
                    <div>Elevation Area: <strong>{((selectedItem.wFt || 4) * (selectedItem.hFt || 3)).toFixed(1)} sq.ft</strong></div>
                    {selectedMat && <div>Rate: <strong>{formatINR(selectedMat.unitPrice)} / {selectedMat.unit}</strong></div>}
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={duplicateSelected}><Copy size={13} /> Duplicate</button>
                    <button className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={deleteSelected}><Trash2 size={13} /></button>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>Click any 3D object in the viewport to edit its dimensions, PBR texture, or catalogue material.</p>
              )}
            </div>
          </div>

          {/* BOTTOM PANEL: Live Geometry Schedule & Action Buttons */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Live 3D Quantity Schedule & Cost Summary</h3>
                <p className="card-subtitle">Calculated automatically from room geometry & selected 3D materials</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-secondary btn-sm" onClick={triggerGenerateBom}><Layers size={14} /> Generate BOM</button>
                <button className="btn btn-primary btn-sm" onClick={triggerGenerateBoq}><Calculator size={14} /> Generate BOQ</button>
                <button className="btn btn-gradient btn-sm" onClick={downloadExcelWorkbook} disabled={busyExport}>
                  <FileSpreadsheet size={14} /> {busyExport ? 'Generating XLSX...' : 'Export 12-Sheet Excel'}
                </button>
              </div>
            </div>

            {qtyPreview && (
              <div>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', padding: 14, background: 'var(--ivory)', borderRadius: 10, marginBottom: 14, fontSize: 13 }}>
                  <span>BOM Materials: <strong className="num">{formatINR(qtyPreview.summary.totalBomCost)}</strong></span>
                  <span>BOQ Work Subtotal: <strong className="num">{formatINR(qtyPreview.summary.totalBoqSubTotal)}</strong></span>
                  <span>BOQ Incl. 18% GST: <strong className="num" style={{ color: '#F36B32' }}>{formatINR(qtyPreview.summary.totalBoqWithGst)}</strong></span>
                  <span>Planned Labour: <strong className="num">{formatINR(qtyPreview.summary.totalPlannedLabourCost)}</strong></span>
                </div>
                <div className="table-container">
                  <table className="data-table">
                    <thead><tr><th>Room</th><th>Component</th><th>Dimensions</th><th>Material & Finish</th><th>Surface Area</th></tr></thead>
                    <tbody>
                      {(qtyPreview.scheduleRows || []).map((s) => (
                        <tr key={s.componentKey}>
                          <td>{s.roomName}</td>
                          <td><strong>{s.name}</strong></td>
                          <td className="num">{s.dimensions}</td>
                          <td>{s.materialName} · <small>{s.finishName}</small></td>
                          <td className="num"><strong>{s.surfaceAreaSqft} sq.ft</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
