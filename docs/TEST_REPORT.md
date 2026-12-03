# DEZINE STREET — Automated & Browser QA Test Report

**Date:** 2026-12-03  
**Backend Integration Suite (`npm test --prefix backend`):** **20 / 20 Passing (0 Failed)**  
**Frontend Production Build (`npm run build --prefix frontend`):** **Passed (`2,224` modules transformed, `0` errors)**

---

## Verified Test Coverage (`backend/tests/api.test.js`)

| # | Test Case | Result |
|---|---|---|
| 1 | Health endpoint (`/health`) responds `ok` | **PASS** |
| 2 | Portal login separation rejects cross-portal accounts (`403`) | **PASS** |
| 3 | Customer cannot access Admin endpoints or other customer projects (`403`/`404`) | **PASS** |
| 4 | Customer 360 returns profile, properties, projects, site visits & work orders | **PASS** |
| 5 | Property Create -> Update -> Delete lifecycle | **PASS** |
| 6 | Formula BOQ/BOM calculation & Approved Proposal Immutability (`409`) | **PASS** |
| 7 | Invoice payment verification enforces idempotency & duplicate ref protection (`409`) | **PASS** |
| 8 | Strict customer isolation blocks 11 internal ERP endpoints (`403`) | **PASS** |
| 9 | New RBAC roles (`SALES_EXECUTIVE`, `SITE_SUPERVISOR`, `PROCUREMENT_MANAGER`, `LABOUR_MANAGER`) authenticate | **PASS** |
| 10 | CRM Lead -> Duplicate Check (`409`) -> Activity -> Site Visit -> Conversion workflow | **PASS** |
| 11 | GST Quotation -> Acceptance -> Immutability (`409`) -> Work Order Generation | **PASS** |
| 12 | Procurement PR -> PO -> GRN -> Stock Increment -> Issue -> Negative Stock Guard (`409`) | **PASS** |
| 13 | Labour Attendance, Allocation, Advance & Wage Settlement | **PASS** |
| 14 | DPR, Quality Check, Handover Readiness & 9 Management Reports | **PASS** |
| 15 | Material Rate History & 3D Component Material Assignment sync | **PASS** |
| 16 | Geometry Quantity Engine, BOM, BOQ Lock Immutability (`409`) & BOM->PR | **PASS** |
| 17 | Labour Requirements Plan, Estimate-vs-Actual Costing & Central Project Costing (`CGST/SGST` & `IGST`) | **PASS** |
| 18 | Genuine 12-Sheet Microsoft Excel (`.xlsx`) Workbook Generation & `ExcelJS` Formula Validation (`SUM(C5:C13)`, `C14+C15`, `'COST SUMMARY'!C16`) | **PASS** |
| 19 | Unauthorized Excel/Costing export (`403`) & Invalid Project ID (`404`) edge cases | **PASS** |
