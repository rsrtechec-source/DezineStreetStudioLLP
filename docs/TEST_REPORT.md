# DEZINE STREET (INTERIO360) — Automated & Live QA Test Report

**Date:** 2026-12-04  
**Backend Suite Command:** `node --test tests/*.test.js` (in `backend/`)  
**Frontend Build Command:** `npm run build --prefix frontend`  

---

## 1. Automated Backend Integration Suite (`24 / 24 PASS`)

| # | Test Case | Result |
|---|---|---|
| 1 | Health endpoint responds ok (`/health`) | PASS |
| 2 | Portal login separation rejects cross-portal accounts | PASS |
| 3 | Customer cannot access Admin endpoints or other customer projects | PASS |
| 4 | Customer 360 returns full customer profile, properties, projects & staff list | PASS |
| 5 | Property Create -> Update -> Delete lifecycle works for Customer | PASS |
| 6 | Formula BOQ/BOM calculation & Approved Proposal Immutability | PASS |
| 7 | Invoice payment verification enforces idempotency & duplicate ref protection | PASS |
| 8 | Strict customer isolation blocks internal vendor, supplier, labour, PR & finance APIs | PASS |
| 9 | New RBAC roles can authenticate on Admin portal | PASS |
| 10 | CRM Lead -> Duplicate Check -> Activity -> Site Visit -> Conversion workflow | PASS |
| 11 | GST Quotation -> Acceptance -> Immutability -> Work Order Generation | PASS |
| 12 | Procurement PR -> PO -> GRN -> Issue -> Negative Stock Guard | PASS |
| 13 | Labour Attendance, Allocation, Advance & Wage Settlement | PASS |
| 14 | DPR, Quality Check, Handover Readiness & Management Reports return live DB data | PASS |
| 15 | Material Rate History & 3D Component Material Assignment sync | PASS |
| 16 | Geometry Quantity Engine, BOM, BOQ Lock Immutability & BOM->PR | PASS |
| 17 | Labour Requirements Plan, Estimate-vs-Actual Costing & Central Project Costing | PASS |
| 18 | Genuine 12-Sheet Microsoft Excel (.xlsx) Workbook Generation & Formula Validation | PASS |
| 19 | Unauthorized Excel/Costing export & Invalid Project ID edge cases | PASS |
| 20 | Duplicate Lead normalization, existingLead payload, allowDuplicate & public idempotency | PASS |
| 21 | Duplicate Project scoped per customer & double-conversion guard (`409`) | PASS |
| 22 | Whitespace-trimmed Search, Pagination, `LOST` validation & Activity persistence | PASS |
| 23 | Dashboard CRM Analytics & Project Progress/Status synchronization | PASS |

*Total: `tests 24`, `pass 24`, `fail 0`.*

---

## 2. Frontend Production Build

- `vite build` (`frontend/`): **PASS** (`2224 modules transformed`, `0` errors).

---

## 3. Live Browser QA (`http://localhost:4000`)

| Check | Result | Notes |
|---|---|---|
| Admin Login (`/admin/login`) | PASS | Redirected to `/admin/dashboard` as `SUPER ADMIN`. |
| Create Lead (Table -> Kanban) | PASS | Appeared in `NEW` column (`13 -> 14`, total `27 -> 28`). |
| Search Trimming & Clear Search | PASS | `'  qa browser  '` matched target lead; `Clear Search` restored list. |
| Duplicate Lead Warning (`409`) | PASS | Displayed `Potential Duplicate Lead Found` with `Open Existing Lead` & `Create Separate Project Enquiry`. |
| Activity Log Persistence | PASS | Logged note persisted across full browser `page.reload()`. |
| Kanban & Table Sync | PASS | Stage change & Table `Edit` updates synced across both views. |
| Responsive Dashboard (`1440x900` & `390x844`) | PASS | Clean layout, no horizontal overflow, zero console errors, zero HTTP `5xx`. |
