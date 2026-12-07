import ExcelJS from 'exceljs';
import { normalizeEmail, normalizePhone, normalizeText } from '../utils/normalize.js';

export const SHEET_HEADER_ALIASES = {
  full_name: 'name',
  'full name': 'name',
  name: 'name',
  'lead name': 'name',
  'client name': 'name',
  customer_name: 'name',
  email: 'email',
  'email address': 'email',
  work_email: 'email',
  phone: 'phone',
  'phone number': 'phone',
  phone_number: 'phone',
  mobile: 'phone',
  contact: 'phone',
  city: 'city',
  location: 'city',
  property_type: 'propertyType',
  'property type': 'propertyType',
  property: 'propertyType',
  area: 'areaSqft',
  'area sqft': 'areaSqft',
  'area (sqft)': 'areaSqft',
  'area in sq. ft.': 'areaSqft',
  area_sqft: 'areaSqft',
  'estimated area': 'areaSqft',
  budget: 'budget',
  'target budget': 'budget',
  'target budget (₹)': 'budget',
  'estimated budget': 'budget',
  'estimated budget (₹)': 'budget',
  source: 'source',
  'lead source': 'source',
  platform: 'sourcePlatform',
  'source platform': 'sourcePlatform',
  campaign: 'campaign',
  priority: 'priority',
  stage: 'stage',
  status: 'stage',
  assigned_to: 'assignedTo',
  'assigned to': 'assignedTo',
  'assigned executive': 'assignedTo',
  follow_up: 'followUpDate',
  'follow-up': 'followUpDate',
  'follow-up date': 'followUpDate',
  'next follow-up': 'followUpDate',
  notes: 'notes',
  'property address & notes': 'notes',
  comments: 'notes'
};

const VALID_STAGES = new Set([
  'NEW', 'CONTACTED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_COMPLETED',
  'QUALIFIED', 'QUOTATION_SENT', 'NEGOTIATION', 'WON', 'CONVERTED', 'LOST'
]);
const VALID_PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

function cellToString(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if (val.text) return String(val.text).trim();
    if (Array.isArray(val.richText)) return val.richText.map((r) => r.text || '').join('').trim();
    if (val.result !== undefined) return String(val.result).trim();
    if (val instanceof Date) return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

function parseNumberSafe(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
  const cleaned = String(val || '').replace(/[^\d.]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvText(csvText) {
  const lines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (!lines.length) return { sheetName: 'CSV', headers: [], rawRows: [] };
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const rawRows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    if (vals.every((v) => !v)) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = vals[idx] || '';
    });
    rawRows.push(obj);
  }
  return { sheetName: 'CSV', headers: headers.filter(Boolean), rawRows };
}

export async function parseExcelBuffer(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws) return { sheetName: 'Sheet1', headers: [], rawRows: [] };

  let headers = [];
  const rawRows = [];
  ws.eachRow((row, rowNumber) => {
    const vals = [];
    const maxCol = Math.max(row.cellCount, headers.length, 15);
    for (let c = 1; c <= maxCol; c++) {
      vals.push(cellToString(row.getCell(c).value));
    }
    if (rowNumber === 1) {
      headers = vals.map((v, i) => v || `Column_${i + 1}`);
      while (headers.length && !vals[headers.length - 1]) headers.pop();
    } else {
      if (vals.slice(0, headers.length).every((v) => !v)) return;
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? '';
      });
      rawRows.push(obj);
    }
  });

  return { sheetName: ws.name || 'Sheet1', headers, rawRows };
}

export function parseDelimitedText(text, delimiter = null) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (!lines.length) return { sheetName: 'Sheet1', headers: [], rawRows: [] };
  const sep = delimiter || (lines[0].includes('\t') ? '\t' : lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',');
  const splitLine = (line) => {
    if (sep === ',') return parseCsvLine(line);
    return line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, ''));
  };
  const headers = splitLine(lines[0]).map((h) => h.trim()).filter(Boolean);
  const rawRows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitLine(lines[i]);
    if (vals.every((v) => !v)) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    rawRows.push(obj);
  }
  return { sheetName: sep === '\t' ? 'TSV' : 'CSV', headers, rawRows };
}

export async function parseAnySheetBuffer(buffer, fileName = 'upload.xlsx') {
  const lower = String(fileName || '').toLowerCase();
  const isZip = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b; // PK (.xlsx)

  if (isZip || lower.endsWith('.xlsx')) {
    return parseExcelBuffer(buffer);
  }

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!text) return { sheetName: 'Empty', headers: [], rawRows: [] };

  // JSON array or { leads / data / rows: [...] }
  if (lower.endsWith('.json') || text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (parsed.leads || parsed.rows || parsed.data || [parsed]);
      if (Array.isArray(arr) && arr.length) {
        const headers = Array.from(new Set(arr.flatMap((item) => Object.keys(item || {}))));
        return { sheetName: 'JSON', headers, rawRows: arr };
      }
    } catch {
      // Fall through to delimited parser
    }
  }

  // HTML table (.xls legacy HTML export)
  if (/<table[\s>]/i.test(text)) {
    const rowMatches = [...text.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    const parsedRows = rowMatches.map((m) =>
      [...m[1].matchAll(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)].map((c) =>
        c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()
      )
    ).filter((r) => r.length > 0);
    if (parsedRows.length > 1) {
      const headers = parsedRows[0];
      const rawRows = parsedRows.slice(1).map((vals) => {
        const obj = {};
        headers.forEach((h, idx) => { if (h) obj[h] = vals[idx] || ''; });
        return obj;
      });
      return { sheetName: 'HTML Table', headers, rawRows };
    }
  }

  // Delimited text fallback (.csv, .tsv, .txt, or any text file)
  return parseDelimitedText(text);
}

export function resolveGoogleSheetExportUrl(inputUrl) {
  let parsed;
  try {
    parsed = new URL(String(inputUrl || '').trim());
  } catch {
    throw new Error('Please enter a valid Google Sheets URL.');
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
    throw new Error('Only HTTPS Google Sheets URLs (https://docs.google.com/spreadsheets/d/...) are supported.');
  }
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) {
    throw new Error('Could not extract Spreadsheet ID from Google Sheets URL.');
  }
  const sheetId = match[1];
  const gid = parsed.searchParams.get('gid') || (parsed.hash.match(/gid=(\d+)/)?.[1]);
  return {
    sheetId,
    xlsxUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx${gid ? `&gid=${gid}` : ''}`,
    csvUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gid ? `&gid=${gid}` : ''}`
  };
}

export function mapSheetRowToLead(rawRow, customMappings = {}, userName = 'Studio Team') {
  const merged = { ...SHEET_HEADER_ALIASES };
  for (const [k, v] of Object.entries(customMappings || {})) {
    merged[String(k).trim().toLowerCase()] = v;
  }

  const out = {
    name: '',
    email: '',
    phone: '',
    city: 'Bengaluru',
    propertyType: 'Apartment',
    areaSqft: 0,
    budget: 0,
    source: 'Excel Sheet',
    sourcePlatform: null,
    campaign: null,
    priority: 'MEDIUM',
    stage: 'NEW',
    assignedTo: userName,
    followUpDate: null,
    notes: ''
  };
  const extraNotes = [];

  for (const [colName, rawVal] of Object.entries(rawRow || {})) {
    const val = String(rawVal ?? '').trim();
    if (!val) continue;
    const key = colName.trim().toLowerCase();
    const target = merged[key];
    if (!target || target === 'SKIP') {
      if (target !== 'SKIP') extraNotes.push(`${colName}: ${val}`);
      continue;
    }
    if (target === 'areaSqft' || target === 'budget') {
      out[target] = parseNumberSafe(val);
    } else if (target === 'priority') {
      const upper = val.toUpperCase();
      out.priority = VALID_PRIORITIES.has(upper) ? upper : 'MEDIUM';
    } else if (target === 'stage') {
      const upper = val.toUpperCase().replace(/\s+/g, '_');
      out.stage = VALID_STAGES.has(upper) ? upper : 'NEW';
    } else if (target === 'email') {
      out.email = normalizeEmail(val);
    } else {
      out[target] = val;
    }
  }

  if (extraNotes.length) {
    out.notes = [out.notes, extraNotes.join(' | ')].filter(Boolean).join(' | ');
  }

  return {
    ...out,
    normalizedPhone: normalizePhone(out.phone) || null
  };
}

export async function buildLeadsExcelWorkbook(leads) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DEZINE STREET Studio ERP';
  wb.created = new Date();

  const sheet = wb.addWorksheet('CRM Leads', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = [
    { header: 'Full Name', key: 'name', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'City', key: 'city', width: 15 },
    { header: 'Property Type', key: 'propertyType', width: 16 },
    { header: 'Area (Sq. Ft.)', key: 'areaSqft', width: 15 },
    { header: 'Target Budget (INR)', key: 'budget', width: 18 },
    { header: 'Lead Source', key: 'source', width: 16 },
    { header: 'Platform', key: 'sourcePlatform', width: 14 },
    { header: 'Campaign', key: 'campaign', width: 22 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Stage', key: 'stage', width: 20 },
    { header: 'Assigned Executive', key: 'assignedTo', width: 20 },
    { header: 'Follow-Up Date', key: 'followUpDate', width: 15 },
    { header: 'Notes', key: 'notes', width: 32 },
    { header: 'Created Date', key: 'createdAt', width: 16 }
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFF7F5F0' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E1E1B' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const l of leads) {
    sheet.addRow({
      name: l.name || '',
      email: l.email || '',
      phone: l.phone || '',
      city: l.city || '',
      propertyType: l.propertyType || 'Apartment',
      areaSqft: Number(l.areaSqft || 0),
      budget: Number(l.budget || 0),
      source: l.source || 'Website',
      sourcePlatform: l.sourcePlatform || '',
      campaign: l.campaign || '',
      priority: l.priority || 'MEDIUM',
      stage: l.stage || 'NEW',
      assignedTo: l.assignedTo || '',
      followUpDate: l.followUpDate || '',
      notes: l.notes || '',
      createdAt: l.createdAt ? new Date(l.createdAt).toISOString().slice(0, 10) : ''
    });
  }

  // Totals row with dynamic Excel formulas
  if (leads.length > 0) {
    const lastDataRow = leads.length + 1;
    const totalRow = sheet.addRow({
      name: 'TOTALS',
      email: { formula: `COUNTA(A2:A${lastDataRow})` },
      areaSqft: { formula: `SUM(F2:F${lastDataRow})` },
      budget: { formula: `SUM(G2:G${lastDataRow})` }
    });
    totalRow.font = { bold: true };
    totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5F0' } };
  }

  sheet.getColumn('budget').numFmt = '₹#,##0';
  sheet.getColumn('areaSqft').numFmt = '#,##0';

  // Summary sheet
  const summary = wb.addWorksheet('Pipeline Summary');
  summary.columns = [
    { header: 'Pipeline Stage', key: 'stage', width: 26 },
    { header: 'Lead Count', key: 'count', width: 15 },
    { header: 'Total Budget (INR)', key: 'budget', width: 22 }
  ];
  summary.getRow(1).font = { bold: true, color: { argb: 'FFF7F5F0' } };
  summary.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E1E1B' } };

  const stageStats = {};
  for (const l of leads) {
    if (!stageStats[l.stage]) stageStats[l.stage] = { count: 0, budget: 0 };
    stageStats[l.stage].count += 1;
    stageStats[l.stage].budget += Number(l.budget || 0);
  }
  for (const [stage, st] of Object.entries(stageStats)) {
    summary.addRow({ stage, count: st.count, budget: st.budget });
  }
  summary.getColumn('budget').numFmt = '₹#,##0';

  return wb.xlsx.writeBuffer();
}

export function buildLeadsCsvString(leads) {
  const cols = [
    'Full Name', 'Email', 'Phone', 'City', 'Property Type', 'Area (Sq. Ft.)',
    'Target Budget (INR)', 'Lead Source', 'Priority', 'Stage', 'Assigned Executive', 'Follow-Up Date', 'Notes'
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map(esc).join(',')];
  for (const l of leads) {
    lines.push([
      l.name, l.email, l.phone, l.city, l.propertyType, l.areaSqft || 0,
      l.budget || 0, l.source, l.priority, l.stage, l.assignedTo, l.followUpDate, l.notes
    ].map(esc).join(','));
  }
  return lines.join('\n');
}

export async function buildBlankLeadImportTemplate() {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Lead Import Template');
  sheet.columns = [
    { header: 'Full Name', key: 'name', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'City', key: 'city', width: 15 },
    { header: 'Property Type', key: 'propertyType', width: 16 },
    { header: 'Area (Sq. Ft.)', key: 'areaSqft', width: 15 },
    { header: 'Target Budget (INR)', key: 'budget', width: 18 },
    { header: 'Lead Source', key: 'source', width: 16 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Stage', key: 'stage', width: 16 },
    { header: 'Assigned Executive', key: 'assignedTo', width: 20 },
    { header: 'Follow-Up Date', key: 'followUpDate', width: 15 },
    { header: 'Notes', key: 'notes', width: 32 }
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFF7F5F0' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E1E1B' } };
  sheet.addRow({
    name: 'Sample Client',
    email: 'sample.client@example.com',
    phone: '+91 98450 12345',
    city: 'Bengaluru',
    propertyType: 'Villa',
    areaSqft: 2400,
    budget: 3200000,
    source: 'Google Sheets',
    priority: 'HIGH',
    stage: 'NEW',
    assignedTo: 'Rohan Malhotra',
    followUpDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    notes: 'Full home turnkey interior'
  });
  return wb.xlsx.writeBuffer();
}
