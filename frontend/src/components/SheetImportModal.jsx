import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet, Upload, Download, Link2, CheckCircle2,
  AlertTriangle, X, Share2, RefreshCw
} from 'lucide-react';
import { formatINR } from './UI';

export default function SheetImportModal({ api, notify, onClose, onImported, onDownloadExcel, onDownloadCsv, onOpenMeta, initialTab = 'file', initialFile = null }) {
  const [tab, setTab] = useState(initialTab); // file | google | export
  const [fileName, setFileName] = useState(initialFile?.fileName || '');
  const [fileBase64, setFileBase64] = useState(initialFile?.fileBase64 || '');
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [selectedRows, setSelectedRows] = useState({});
  const [rowActions, setRowActions] = useState({});

  const base = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = String(reader.result || '');
      setFileBase64(b64);
      runPreview('file', { fileName: file.name, fileBase64: b64 });
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (initialFile?.fileBase64) {
      runPreview('file', initialFile);
    }
  }, []);

  const downloadTemplate = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/crm/leads/import-template`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'DezineStreet_Lead_Import_Template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      notify('Downloaded Excel Lead Import Template.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const runPreview = async (mode, overrideFile = null) => {
    const chosenName = overrideFile?.fileName || fileName;
    const chosenB64 = overrideFile?.fileBase64 || fileBase64;
    if (mode === 'file' && !chosenB64) {
      notify('Please choose an Excel, CSV, Google Sheet, or data file from your laptop first.', 'error');
      return;
    }
    if (mode === 'google' && !googleSheetUrl.trim()) {
      notify('Please paste your Google Sheets link first.', 'error');
      return;
    }
    setLoadingPreview(true);
    try {
      const res = await api('/api/crm/leads/import-sheet/preview', {
        method: 'POST',
        body: JSON.stringify(
          mode === 'google'
            ? { googleSheetUrl: googleSheetUrl.trim() }
            : { fileBase64: chosenB64, fileName: chosenName }
        )
      });
      setPreviewData(res);
      const sel = {};
      const act = {};
      for (const r of res.rows || []) {
        act[r.rowIndex] = r.defaultAction || 'CREATE_NEW';
        sel[r.rowIndex] = Boolean(r.isValid && r.defaultAction !== 'SKIP');
      }
      setSelectedRows(sel);
      setRowActions(act);
      notify(`Parsed ${res.totalRows} row(s) from ${res.fileName}.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const runCommit = async (importAll = false) => {
    if (!previewData?.rows?.length) return;
    const chosen = previewData.rows.filter((r) => (importAll ? r.isValid : selectedRows[r.rowIndex]));
    if (!chosen.length) {
      notify('Select at least one valid lead row to import.', 'error');
      return;
    }
    setImporting(true);
    try {
      const payload = chosen.map((r) => ({
        name: r.name,
        email: r.email,
        phone: r.phone,
        city: r.city,
        propertyType: r.propertyType,
        areaSqft: r.areaSqft,
        budget: r.budget,
        source: r.source,
        sourcePlatform: r.sourcePlatform,
        campaign: r.campaign,
        priority: r.priority,
        stage: r.stage,
        assignedTo: r.assignedTo,
        followUpDate: r.followUpDate,
        notes: r.notes,
        action: importAll && rowActions[r.rowIndex] === 'SKIP' && !r.duplicateMatch ? 'CREATE_NEW' : (rowActions[r.rowIndex] || 'CREATE_NEW'),
        existingLeadId: r.duplicateMatch?.id || null
      }));
      const res = await api('/api/crm/leads/import-sheet/commit', {
        method: 'POST',
        body: JSON.stringify({ leads: payload })
      });
      notify(`Sheet Import done: ${res.importedCount} created, ${res.updatedCount} updated, ${res.skippedCount} skipped${res.failedCount ? `, ${res.failedCount} failed` : ''}.`);
      if (onImported) await onImported();
      onClose();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(18,18,16,0.65)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 1060, maxHeight: '92vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: 0 }}>
        {/* Header */}
        <div style={{ background: '#1E1E1B', color: '#F7F5F0', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #B89A70' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 34, height: 34, borderRadius: 8, background: 'linear-gradient(135deg, #D9A441, #B89A70)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1E1E1B' }}>
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Import & Export Leads — Excel Sheets & Google Sheets</h2>
              <p style={{ margin: 0, fontSize: 12, color: '#C9C3B8' }}>
                Download CRM leads as Excel/CSV or import directly back from .xlsx, .csv, Google Sheets, or Meta Lead Ads
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Import Modal" style={{ background: 'transparent', border: 'none', color: '#F7F5F0', cursor: 'pointer', padding: 6 }}>
            <X size={20} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: 8, padding: '10px 20px', background: '#F7F5F0', borderBottom: '1px solid #E5E0D5', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${tab === 'file' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('file')}>
              <Upload size={14} /> Upload Excel / CSV
            </button>
            <button type="button" className={`btn btn-sm ${tab === 'google' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('google')}>
              <Link2 size={14} /> Google Sheets Link
            </button>
            <button type="button" className={`btn btn-sm ${tab === 'export' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('export')}>
              <Download size={14} /> Download Excel / Google Sheets
            </button>
          </div>
          {onOpenMeta && (
            <button type="button" className="btn btn-bronze btn-sm" onClick={() => { onClose(); onOpenMeta(); }}>
              <Share2 size={14} /> Meta Lead Ads Sync
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: 20, overflowY: 'auto', flex: 1, display: 'grid', gap: 16 }}>
          {tab === 'file' && (
            <div className="card" style={{ border: '1px solid #E5E0D5' }}>
              <h3 className="card-title" style={{ marginBottom: 6 }}>Import Directly from Laptop (Excel Sheets, Google Sheets CSV, JSON, or Any File)</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginBottom: 12 }}>
                Choose any file from your laptop — <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code> (Google Sheets), <code>.tsv</code>, <code>.txt</code>, or <code>.json</code>. Rows auto-preview right below!
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input type="file" accept=".xlsx,.xls,.csv,.tsv,.txt,.json,*" className="form-input" style={{ maxWidth: 360 }} onChange={handleFileChange} />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => runPreview('file')} disabled={loadingPreview || !fileBase64}>
                  <RefreshCw size={14} /> {loadingPreview ? 'Reading Sheet...' : 'Preview Leads'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={downloadTemplate}>
                  <Download size={14} /> Download Sample Template (.xlsx)
                </button>
              </div>
            </div>
          )}

          {tab === 'google' && (
            <div className="card" style={{ border: '1px solid #E5E0D5' }}>
              <h3 className="card-title" style={{ marginBottom: 6 }}>Direct Import from Google Sheets URL</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginBottom: 12 }}>
                Paste your Google Sheets share link (with <em>Anyone with the link can view</em> enabled). DEZINE STREET automatically fetches and maps every row.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="url"
                  className="form-input"
                  style={{ flex: 1, minWidth: 280 }}
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
                  value={googleSheetUrl}
                  onChange={(e) => setGoogleSheetUrl(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => runPreview('google')} disabled={loadingPreview}>
                  <RefreshCw size={14} /> {loadingPreview ? 'Fetching Google Sheet...' : 'Fetch & Preview'}
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="card" style={{ border: '1px solid #E5E0D5' }}>
              <h3 className="card-title" style={{ marginBottom: 6 }}>Download CRM Leads as Excel (.xlsx) or Google Sheets (.csv)</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginBottom: 14 }}>
                Download your filtered CRM Pipeline data cleanly formatted with dynamic totals & Pipeline Summary tabs, ready to edit and re-import directly into your website.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={onDownloadExcel}>
                  <FileSpreadsheet size={14} /> Download Excel Workbook (.xlsx)
                </button>
                <button type="button" className="btn btn-bronze btn-sm" onClick={onDownloadCsv}>
                  <Download size={14} /> Download Google Sheets / CSV (.csv)
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={downloadTemplate}>
                  <Download size={14} /> Blank Lead Template (.xlsx)
                </button>
              </div>
            </div>
          )}

          {/* Preview Table */}
          {previewData && (
            <div className="card" style={{ border: '1px solid #E5E0D5', padding: 0 }}>
              <div style={{ padding: '12px 16px', background: '#F7F5F0', borderBottom: '1px solid #E5E0D5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong>Preview: {previewData.fileName}</strong> ({previewData.totalRows} row(s) detected in sheet "{previewData.sheetName}")
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-bronze btn-sm" onClick={() => runCommit(false)} disabled={importing}>
                    <CheckCircle2 size={14} /> {importing ? 'Importing...' : 'Import Selected'}
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => runCommit(true)} disabled={importing}>
                    Import All Valid
                  </button>
                </div>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Sel</th>
                      <th>Row</th>
                      <th>Full Name</th>
                      <th>Email / Phone</th>
                      <th>City / Property</th>
                      <th>Area / Budget</th>
                      <th>Stage / Priority</th>
                      <th>Status / Duplicate Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(previewData.rows || []).map((r) => (
                      <tr key={r.rowIndex}>
                        <td>
                          <input
                            type="checkbox"
                            disabled={!r.isValid}
                            checked={Boolean(selectedRows[r.rowIndex])}
                            onChange={(e) => setSelectedRows({ ...selectedRows, [r.rowIndex]: e.target.checked })}
                          />
                        </td>
                        <td>{r.rowIndex}</td>
                        <td><strong>{r.name || '—'}</strong></td>
                        <td>
                          <div>{r.email || '—'}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{r.phone || '—'}</div>
                        </td>
                        <td>
                          <div>{r.city || '—'}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>{r.propertyType}</div>
                        </td>
                        <td>
                          <div>{r.areaSqft ? `${r.areaSqft} sqft` : '—'}</div>
                          <div style={{ fontSize: 11 }}>{r.budget ? formatINR(r.budget) : '—'}</div>
                        </td>
                        <td>
                          <span className="badge badge-info">{r.stage}</span>
                          <div style={{ fontSize: 11, marginTop: 2 }}>{r.priority}</div>
                        </td>
                        <td>
                          {!r.isValid ? (
                            <span style={{ fontSize: 11, color: '#B91C1C' }}>Missing Name / Email</span>
                          ) : (
                            <>
                              {r.duplicateMatch && (
                                <div style={{ fontSize: 11, color: '#B45309', marginBottom: 4 }}>
                                  <AlertTriangle size={11} style={{ verticalAlign: 'middle' }} /> Matches {r.duplicateMatch.name}
                                </div>
                              )}
                              <select
                                className="form-select"
                                style={{ fontSize: 11, padding: '4px 6px' }}
                                value={rowActions[r.rowIndex] || 'CREATE_NEW'}
                                onChange={(e) => setRowActions({ ...rowActions, [r.rowIndex]: e.target.value })}
                              >
                                <option value="CREATE_NEW">Import as New Lead</option>
                                <option value="SKIP">Skip Row</option>
                                {r.duplicateMatch && <option value="UPDATE_EXISTING">Update Existing Lead</option>}
                              </select>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
