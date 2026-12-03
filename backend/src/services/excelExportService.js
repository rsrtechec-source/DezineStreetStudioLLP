import ExcelJS from 'exceljs';
import { round2 } from './quantityEngine.js';

const CHARCOAL = 'FF242321';
const IVORY = 'FFF7F5F0';
const BRONZE = 'FFB89A70';
const AMBER = 'FFFF9D25';
const WHITE = 'FFFFFFFF';
const INR_FMT = '₹#,##0.00';

function styleHeaderBanner(sheet, title, subtitle, colCount) {
  sheet.mergeCells(1, 1, 1, colCount);
  sheet.mergeCells(2, 1, 2, colCount);
  const r1 = sheet.getRow(1);
  r1.getCell(1).value = `DEZINE STREET STUDIO LLP — ${title}`;
  r1.getCell(1).font = { name: 'Calibri', size: 14, bold: true, color: { argb: WHITE } };
  r1.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CHARCOAL } };
  r1.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  r1.height = 28;

  const r2 = sheet.getRow(2);
  r2.getCell(1).value = `${subtitle} · Design. Visualize. Estimate. Execute.`;
  r2.getCell(1).font = { name: 'Calibri', size: 10, italic: true, color: { argb: CHARCOAL } };
  r2.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: IVORY } };
  r2.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  r2.height = 20;

  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  sheet.headerFooter = {
    oddFooter: '&LDEZINE STREET STUDIO LLP · Confidential Project Workbook&RPage &P of &N'
  };
}

function styleTableHeader(row, colCount) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: CHARCOAL } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRONZE } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      top: { style: 'thin', color: { argb: CHARCOAL } },
      bottom: { style: 'medium', color: { argb: CHARCOAL } }
    };
  }
}

function autoSizeColumns(sheet, minW = 12, maxW = 42) {
  sheet.columns.forEach((col) => {
    let maxLen = minW;
    col.eachCell({ includeEmpty: false }, (cell) => {
      const val = cell.value ? String(cell.value.formula ? '' : cell.value) : '';
      maxLen = Math.max(maxLen, Math.min(maxW, val.length + 3));
    });
    col.width = maxLen;
  });
}

export async function buildProjectExcelWorkbook({
  project,
  rooms = [],
  components = [],
  materials = [],
  bomRows = [],
  boqRows = [],
  workers = [],
  attendance = [],
  labourPayments = [],
  costing,
  quotation,
  company = {}
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DEZINE STREET STUDIO LLP';
  wb.created = new Date();
  wb.title = `${project.projectNumber} - ${project.name}`;

  const projectInfo = `${project.projectNumber} | ${project.name} | Client: ${project.customer?.name || 'Client'}`;

  // ── SHEET 1: PROJECT SUMMARY ───────────────────────────────────────────────
  const s1 = wb.addWorksheet('PROJECT SUMMARY');
  styleHeaderBanner(s1, 'PROJECT SUMMARY', projectInfo, 4);
  s1.addRow([]);
  const s1Hdr = s1.addRow(['Attribute', 'Project Details', 'Commercial Metric', 'Value']);
  styleTableHeader(s1Hdr, 4);

  const summaryRows = [
    ['Company Name', company.companyName || 'DEZINE STREET STUDIO LLP', 'Approved Budget', round2(project.budget)],
    ['GSTIN', company.gstin || '29AAACI3601F1Z5', 'Estimated Taxable Value', costing.estimated.taxableValue],
    ['Customer Name', project.customer?.name || 'Homeowner', 'Total GST (18%)', costing.estimated.gstAmount],
    ['Project Number', project.projectNumber, 'Grand Project Value', costing.estimated.finalValue],
    ['Project Name', project.name, 'Collected Payments', costing.financials.amountPaid],
    ['Site Address', project.location || 'Bengaluru', 'Outstanding Balance', costing.financials.outstandingAmount],
    ['Carpet Area (Sq.ft)', project.areaSqft, 'Actual Spend To Date', costing.actual.actualTotalSpend],
    ['Package Tier', project.packageTier, 'Gross Profit Margin (%)', `${costing.financials.profitMarginPct}%`]
  ];
  summaryRows.forEach((r) => {
    const row = s1.addRow(r);
    if (typeof r[3] === 'number') row.getCell(4).numFmt = INR_FMT;
  });
  autoSizeColumns(s1);

  // ── SHEET 2: ROOM DETAILS ──────────────────────────────────────────────────
  const s2 = wb.addWorksheet('ROOM DETAILS');
  styleHeaderBanner(s2, 'ROOM DETAILS & MEASUREMENTS', projectInfo, 7);
  s2.addRow([]);
  const s2Hdr = s2.addRow(['Room Name', 'Room Type', 'Length (ft)', 'Width (ft)', 'Height (ft)', 'Floor Area (sqft)', 'Net Wall Area (sqft)']);
  styleTableHeader(s2Hdr, 7);
  const s2Start = 5;
  rooms.forEach((r, idx) => {
    const rowNum = s2Start + idx;
    const row = s2.addRow([
      r.name,
      r.roomType,
      round2(r.lengthFt),
      round2(r.widthFt),
      round2(r.heightFt),
      { formula: `C${rowNum}*D${rowNum}` },
      { formula: `ROUND(2*(C${rowNum}+D${rowNum})*E${rowNum}*0.85,2)` }
    ]);
    row.getCell(6).numFmt = '#,##0.00';
    row.getCell(7).numFmt = '#,##0.00';
  });
  const s2End = Math.max(s2Start, s2Start + rooms.length - 1);
  const s2Tot = s2.addRow(['TOTAL', '', '', '', '', { formula: rooms.length ? `SUM(F${s2Start}:F${s2End})` : '0' }, { formula: rooms.length ? `SUM(G${s2Start}:G${s2End})` : '0' }]);
  s2Tot.font = { bold: true };
  s2.autoFilter = 'A4:G4';
  autoSizeColumns(s2);

  // ── SHEET 3: DESIGN SCHEDULE ───────────────────────────────────────────────
  const s3 = wb.addWorksheet('DESIGN SCHEDULE');
  styleHeaderBanner(s3, '3D DESIGN SCHEDULE', projectInfo, 7);
  s3.addRow([]);
  const s3Hdr = s3.addRow(['Component ID', 'Room', 'Component Name', 'Type', 'Dimensions (L×W×H ft)', 'Material & Finish', 'Surface Area (sqft)']);
  styleTableHeader(s3Hdr, 7);
  components.forEach((c) => {
    s3.addRow([c.componentKey || c.id, c.roomName, c.name, c.componentType, `${c.lengthFt}×${c.widthFt}×${c.heightFt} (${c.thicknessMm || 18}mm)`, c.finishName || 'Studio Matte', round2(c.surfaceAreaSqft)]);
  });
  s3.autoFilter = 'A4:G4';
  autoSizeColumns(s3);

  // ── SHEET 4: MATERIAL MASTER ───────────────────────────────────────────────
  const s4 = wb.addWorksheet('MATERIAL MASTER');
  styleHeaderBanner(s4, 'MATERIAL MASTER CATALOGUE', projectInfo, 8);
  s4.addRow([]);
  const s4Hdr = s4.addRow(['SKU', 'Category', 'Material Name', 'Brand', 'Specification', 'Unit', 'Cost Rate (₹)', 'Selling Rate (₹)']);
  styleTableHeader(s4Hdr, 8);
  materials.forEach((m) => {
    const row = s4.addRow([m.sku, m.category, m.name, m.brand, m.spec || m.finish, m.unit, round2(m.costPrice), round2(m.unitPrice)]);
    row.getCell(7).numFmt = INR_FMT;
    row.getCell(8).numFmt = INR_FMT;
  });
  s4.autoFilter = 'A4:H4';
  autoSizeColumns(s4);

  // ── SHEET 5: BOM ───────────────────────────────────────────────────────────
  const s5 = wb.addWorksheet('BOM');
  styleHeaderBanner(s5, 'BILL OF MATERIALS (BOM)', projectInfo, 11);
  s5.addRow([]);
  const s5Hdr = s5.addRow(['S.No', 'Room', 'Component', 'SKU', 'Material Name', 'Unit', 'Base Qty', 'Wastage %', 'Final Qty', 'Selling Rate', 'Amount (₹)']);
  styleTableHeader(s5Hdr, 11);
  const s5Start = 5;
  bomRows.forEach((b, idx) => {
    const rNum = s5Start + idx;
    const row = s5.addRow([
      idx + 1,
      b.roomName,
      b.componentName,
      b.sku || '',
      b.materialName,
      b.unit,
      round2(b.baseQty),
      round2(b.wastagePct),
      { formula: `ROUND(G${rNum}*(1+H${rNum}/100),2)` },
      round2(b.sellingRate),
      { formula: `ROUND(I${rNum}*J${rNum},2)` }
    ]);
    row.getCell(10).numFmt = INR_FMT;
    row.getCell(11).numFmt = INR_FMT;
  });
  const s5End = Math.max(s5Start, s5Start + bomRows.length - 1);
  const s5Tot = s5.addRow(['', 'TOTAL BOM MATERIAL COST', '', '', '', '', '', '', '', '', { formula: bomRows.length ? `SUM(K${s5Start}:K${s5End})` : '0' }]);
  s5Tot.font = { bold: true };
  s5Tot.getCell(11).numFmt = INR_FMT;
  s5.autoFilter = 'A4:K4';
  autoSizeColumns(s5);

  // ── SHEET 6: BOQ ───────────────────────────────────────────────────────────
  const s6 = wb.addWorksheet('BOQ');
  styleHeaderBanner(s6, 'BILL OF QUANTITIES (BOQ)', projectInfo, 12);
  s6.addRow([]);
  const s6Hdr = s6.addRow(['Item #', 'Room', 'Work Category', 'Description', 'Qty', 'Unit', 'Mat Rate', 'Lab Rate', 'Other Rates', 'Amount (₹)', 'GST %', 'Total Incl. GST']);
  styleTableHeader(s6Hdr, 12);
  const s6Start = 5;
  boqRows.forEach((q, idx) => {
    const rNum = s6Start + idx;
    const row = s6.addRow([
      q.itemNumber || idx + 1,
      q.roomName,
      q.workCategory,
      q.description,
      round2(q.quantity),
      q.unit,
      round2(q.matRate),
      round2(q.labRate),
      round2((q.equipRate || 0) + (q.transportRate || 0)),
      { formula: `ROUND(E${rNum}*(G${rNum}+H${rNum}+I${rNum}),2)` },
      round2(q.gstPct || 18),
      { formula: `ROUND(J${rNum}*(1+K${rNum}/100),2)` }
    ]);
    [7, 8, 9, 10, 12].forEach((c) => { row.getCell(c).numFmt = INR_FMT; });
  });
  const s6End = Math.max(s6Start, s6Start + boqRows.length - 1);
  const s6Tot = s6.addRow(['', 'TOTAL BOQ', '', '', '', '', '', '', '', { formula: boqRows.length ? `SUM(J${s6Start}:J${s6End})` : '0' }, '', { formula: boqRows.length ? `SUM(L${s6Start}:L${s6End})` : '0' }]);
  s6Tot.font = { bold: true };
  s6Tot.getCell(10).numFmt = INR_FMT;
  s6Tot.getCell(12).numFmt = INR_FMT;
  s6.autoFilter = 'A4:L4';
  autoSizeColumns(s6);

  // ── SHEET 7: LABOUR DETAILS ────────────────────────────────────────────────
  const s7 = wb.addWorksheet('LABOUR DETAILS');
  styleHeaderBanner(s7, 'LABOUR MASTER & ALLOCATION', projectInfo, 7);
  s7.addRow([]);
  const s7Hdr = s7.addRow(['Worker Code', 'Name', 'Trade', 'Skill Level', 'Daily Wage (₹)', 'OT Rate (₹/hr)', 'Status']);
  styleTableHeader(s7Hdr, 7);
  workers.forEach((w) => {
    const row = s7.addRow([w.workerCode, w.name, w.skillType, w.skillLevel, round2(w.dailyWage), round2(w.overtimeRate), w.status]);
    row.getCell(5).numFmt = INR_FMT;
    row.getCell(6).numFmt = INR_FMT;
  });
  s7.autoFilter = 'A4:G4';
  autoSizeColumns(s7);

  // ── SHEET 8: ATTENDANCE ────────────────────────────────────────────────────
  const s8 = wb.addWorksheet('ATTENDANCE');
  styleHeaderBanner(s8, 'DAILY SITE ATTENDANCE', projectInfo, 6);
  s8.addRow([]);
  const s8Hdr = s8.addRow(['Date', 'Worker Code', 'Worker Name', 'Status', 'Hours Worked', 'Overtime Hours']);
  styleTableHeader(s8Hdr, 6);
  attendance.forEach((a) => {
    s8.addRow([a.attendanceDate, a.worker?.workerCode || '', a.worker?.name || '', a.status, round2(a.hoursWorked), round2(a.overtimeHours)]);
  });
  s8.autoFilter = 'A4:F4';
  autoSizeColumns(s8);

  // ── SHEET 9: LABOUR COST ───────────────────────────────────────────────────
  const s9 = wb.addWorksheet('LABOUR COST');
  styleHeaderBanner(s9, 'LABOUR PAYROLL & COST LEDGER', projectInfo, 8);
  s9.addRow([]);
  const s9Hdr = s9.addRow(['Paid Date', 'Worker', 'Type', 'Days Worked', 'OT Hours', 'Gross Wage (₹)', 'Advance Deducted (₹)', 'Net Paid (₹)']);
  styleTableHeader(s9Hdr, 8);
  const s9Start = 5;
  labourPayments.forEach((lp, idx) => {
    const rNum = s9Start + idx;
    const row = s9.addRow([
      lp.paidDate,
      lp.worker?.name || '',
      lp.paymentType,
      round2(lp.daysWorked),
      round2(lp.overtimeHours),
      round2(lp.grossWage),
      round2(lp.advanceDeducted),
      { formula: `ROUND(F${rNum}-G${rNum},2)` }
    ]);
    [6, 7, 8].forEach((c) => { row.getCell(c).numFmt = INR_FMT; });
  });
  const s9End = Math.max(s9Start, s9Start + labourPayments.length - 1);
  const s9Tot = s9.addRow(['TOTAL', '', '', '', '', { formula: labourPayments.length ? `SUM(F${s9Start}:F${s9End})` : '0' }, { formula: labourPayments.length ? `SUM(G${s9Start}:G${s9End})` : '0' }, { formula: labourPayments.length ? `SUM(H${s9Start}:H${s9End})` : '0' }]);
  s9Tot.font = { bold: true };
  [6, 7, 8].forEach((c) => { s9Tot.getCell(c).numFmt = INR_FMT; });
  autoSizeColumns(s9);

  // ── SHEET 10: PROCUREMENT ──────────────────────────────────────────────────
  const s10 = wb.addWorksheet('PROCUREMENT');
  styleHeaderBanner(s10, 'PROCUREMENT & STOCK SHORTFALL PLAN', projectInfo, 7);
  s10.addRow([]);
  const s10Hdr = s10.addRow(['Material SKU', 'Material Name', 'Supplier', 'Required Qty', 'Available Stock', 'Purchase Qty', 'Est. Purchase Value (₹)']);
  styleTableHeader(s10Hdr, 7);
  const s10Start = 5;
  bomRows.forEach((b, idx) => {
    const rNum = s10Start + idx;
    const row = s10.addRow([
      b.sku || '',
      b.materialName,
      b.supplierName || 'Approved Supplier',
      round2(b.finalQty),
      round2(b.availableStock),
      { formula: `MAX(0,ROUND(D${rNum}-E${rNum},2))` },
      { formula: `ROUND(F${rNum}*${round2(b.costRate)},2)` }
    ]);
    row.getCell(7).numFmt = INR_FMT;
  });
  const s10End = Math.max(s10Start, s10Start + bomRows.length - 1);
  const s10Tot = s10.addRow(['TOTAL PROCUREMENT REQUIREMENT', '', '', '', '', '', { formula: bomRows.length ? `SUM(G${s10Start}:G${s10End})` : '0' }]);
  s10Tot.font = { bold: true };
  s10Tot.getCell(7).numFmt = INR_FMT;
  autoSizeColumns(s10);

  // ── SHEET 11: COST SUMMARY ─────────────────────────────────────────────────
  const s11 = wb.addWorksheet('COST SUMMARY');
  styleHeaderBanner(s11, 'CENTRAL PROJECT COST SUMMARY', projectInfo, 3);
  s11.addRow([]);
  const s11Hdr = s11.addRow(['Cost Head', 'Category', 'Amount (₹)']);
  styleTableHeader(s11Hdr, 3);
  const est = costing.estimated;
  const costLines = [
    ['Material Subtotal', 'Direct Cost', est.materialCost],
    ['Labour Subtotal', 'Direct Cost', est.labourCost],
    ['Equipment Cost', 'Direct Cost', est.equipmentCost],
    ['Transportation', 'Direct Cost', est.transportCost],
    ['Design Fee', 'Studio Fee', est.designFee],
    ['Project Management Fee', 'Studio Fee', est.pmFee],
    ['Overhead', 'Indirect', est.overheadCost],
    ['Contingency', 'Reserve', est.contingencyCost],
    ['Discount (Less)', 'Adjustment', -est.discount]
  ];
  costLines.forEach((c) => {
    const r = s11.addRow(c);
    r.getCell(3).numFmt = INR_FMT;
  });
  const rTaxable = s11.addRow(['Taxable Value', 'Subtotal', { formula: 'SUM(C5:C13)' }]);
  rTaxable.font = { bold: true };
  rTaxable.getCell(3).numFmt = INR_FMT;
  const rGst = s11.addRow([`GST (${est.gstPct}%)`, est.gstType, { formula: `ROUND(C14*${est.gstPct / 100},2)` }]);
  rGst.getCell(3).numFmt = INR_FMT;
  const rGrand = s11.addRow(['GRAND TOTAL PROJECT VALUE', 'Total Incl. GST', { formula: 'C14+C15' }]);
  rGrand.font = { bold: true, size: 12 };
  rGrand.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AMBER } };
  rGrand.getCell(3).numFmt = INR_FMT;
  autoSizeColumns(s11);

  // ── SHEET 12: CUSTOMER QUOTATION ───────────────────────────────────────────
  const s12 = wb.addWorksheet('CUSTOMER QUOTATION');
  styleHeaderBanner(s12, 'OFFICIAL CUSTOMER QUOTATION', projectInfo, 5);
  s12.addRow([]);
  const s12Hdr = s12.addRow(['Quotation Ref', 'Work Scope / Deliverable', 'Timeline', 'Payment Terms', 'Quoted Total (₹)']);
  styleTableHeader(s12Hdr, 5);
  const qRow = s12.addRow([
    quotation?.quotationNumber || quotation?.proposalNumber || `QTN-${project.projectNumber}`,
    quotation?.title || `${project.name} — Turnkey Interior Execution`,
    `${quotation?.timelineWeeks || 8} Weeks`,
    quotation?.paymentTerms || '10% Booking · 40% Design Approval · 30% Material Dispatch · 20% Handover',
    { formula: `'COST SUMMARY'!C16` }
  ]);
  qRow.getCell(5).numFmt = INR_FMT;
  qRow.font = { bold: true };
  s12.addRow([]);
  s12.addRow(['Warranty & Exclusions', quotation?.warranty || '10 Years Structural BWP Modular Warranty']);
  autoSizeColumns(s12);

  return wb;
}
