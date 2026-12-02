# INTERIO360 — Existing Project Audit (`docs/PROJECT_AUDIT.md`)

**Inspection Date:** 2026-12-01  
**Workspace Root:** `c:\Users\HarishRuler\OneDrive\Desktop\interior_design_erp_source_code`

---

## 1. Current Architecture & Dependencies

- **Backend (`backend/`)**
  - **Runtime & Framework:** Node.js (`type: "module"`), Express `^4.21.2`, Helmet `^8.0.0`, CORS `^2.8.5`, Morgan `^1.10.0`, Zod `^3.24.2`, bcryptjs `^2.4.3`, jsonwebtoken `^9.0.2`.
  - **Database & ORM:** Prisma (`@prisma/client` / `prisma` `^6.5.0`, generated `v6.19.3`). Active local datasource is SQLite (`backend/prisma/dev.db`) with `backend/prisma/schema.postgres.prisma` maintained for PostgreSQL deployment.
  - **Structure:** `src/server.js` (REST API), `src/middleware/auth.js` (JWT auth, RBAC, `accessibleProject`, `recordAudit`), `src/services/estimationEngine.js` (BOM/BOQ formula engine), `prisma/schema.prisma`, `prisma/seed.js`.
- **Frontend (`frontend/`)**
  - **Framework & Build:** React `^18.3.1`, Vite `^6.0.7`, TypeScript devDep `^5.7.2` (source files are `.jsx`).
  - **Libraries:** `lucide-react ^0.468.0`, `recharts ^3.11.3`, `three ^0.187.0`.
  - **Structure:** `src/App.jsx`, `src/main.jsx`, `src/styles/theme.css`, `src/components/` (`Sidebar`, `TopNav`, `TwoDStudio`, `ThreeCanvas`, `Modals`, `CommandPalette`, `UI`), `src/pages/` (`PublicWebsite`, `AdminDashboard`, `CustomerDashboard`, `ProjectWorkspace`, `DesignStudioPage`, `BoqBomPage`, `ProposalsPage`, `RequirementWizardPage`, `MaterialsPage`, `CustomersPage`, `AnalyticsPage`, `OperationsPages`, `AIAssistantPage`).
- **Mobile (`mobile/`)**
  - Expo `~52.0.0`, Expo Router `~4.0.0`, React Native `0.76.5` (minimal starter login + project list).
- **Environment Variables Configured (keys only):** `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CLIENT_ORIGIN` in `backend/.env`. Optional `OPENAI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` supported gracefully with fallback.

---

## 2. Existing Working Functionality

1. **Public Website:** Home, filterable Project Gallery, Packages & Pricing, About & FAQ, and Consultation Enquiry form persisting to `Lead` table (`POST /api/public/enquiries`).
2. **Authentication & RBAC:** JWT login (`POST /api/auth/login`), customer registration (`POST /api/auth/register`), role guards, and customer isolation (`customerId === req.user.id`).
3. **2D & 3D Design Engine:** `TwoDStudio.jsx` (feet coordinate grid, snap-to-grid, undo/redo, layers, underlay image upload, version saving) synced 1:1 with `ThreeCanvas.jsx` (Three.js WebGL room, walls, floor, ceiling, orbit controls, isometric/top-down/walkthrough presets, day/night lighting, PNG export).
4. **BOM & BOQ Engine:** Room-wise & category-wise formula BOQ (material + labour rates, GST) and wastage-adjusted BOM (`Economy`, `Standard`, `Premium`, `Luxury`), inline admin editing, CSV/Excel and Print/PDF export.
5. **Proposals, Execution, Procurement, Finance & AI:** Versioned proposals with transactional approval generating milestone invoices, WBS task tracking, PO + GRN inventory increment, Razorpay sandbox order & settlement, file uploads to `/uploads`, support tickets, audit logs, and context-isolated AI assistant.

---

## 3. Gaps, Technical Issues & Inconsistencies Identified

1. **Legacy CSS Conflict:** `frontend/src/main.jsx` still imports `frontend/src/style.css` before `App.jsx` imports `styles/theme.css`. Needs removal of legacy `style.css` import.
2. **Portal-Separated Authentication & URL Routing (Phase 2):**
   - App currently routes via internal React state rather than real URL paths (`/`, `/login`, `/register`, `/forgot-password`, `/admin/login`, `/customer/...`, `/admin/...`).
   - `/api/auth/login` does not enforce portal isolation (`portal: 'customer' | 'admin'` check so customer login rejects staff/admin accounts and admin login rejects customer accounts).
   - Missing Forgot/Reset Password and Change Password flows (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `PUT /api/auth/password`).
3. **Customer 360 & CRM Kanban (Phase 4):**
   - `CustomersPage.jsx` lacks a dedicated **Customer 360** drill-down view (personal info, properties, projects, proposals, invoices/payments, documents, support tickets, internal notes, staff assignment, activate/deactivate, activity timeline).
   - `LeadsCrmPage` lacks a **Kanban Lead Pipeline** view with stage transitions.
4. **Property Management CRUD (Phase 3.2):**
   - Missing `PUT /api/properties/:id` and `DELETE /api/properties/:id` endpoints and Edit/Delete actions in `PropertiesPage.jsx`.
5. **Proposal Immutability & Payment Idempotency (Phases 11 & 14):**
   - `PATCH /api/proposals/:id/status` does not yet block modifications to already-`APPROVED` proposals (immutability rule: changes must create a new version).
   - `POST /api/invoices/:id/verify-payment` does not yet enforce idempotency against already-paid invoices or duplicate `transactionRef`.
6. **Automated Test Suite (Phase 20):**
   - No automated backend integration/security test suite exists yet to continuously verify RBAC, customer isolation, calculations, and financial transactions.

---

## 4. Implementation Priorities

1. **Milestone A (Architecture & Cleanup):** Remove legacy `style.css` import from `main.jsx`; add URL-synced routing (`window.history.pushState` / `popstate`) supporting `/`, `/login`, `/register`, `/forgot-password`, `/admin/login`, `/customer`, `/admin`.
2. **Milestone B (Portal Auth & Security):** Enforce portal separation on `POST /api/auth/login` (`portal: 'customer' | 'admin'`), add Forgot/Reset Password & Change Password APIs + UI, and support role-based admin landing routes.
3. **Milestone C (Customer 360, CRM Kanban & Property CRUD):** Add `GET/PATCH /api/customers/:id/360`, internal notes, staff assignment, activate/deactivate, Property Edit/Delete, and Kanban CRM board.
4. **Milestone D (Proposal Immutability & Payment Idempotency):** Harden `PATCH /api/proposals/:id/status` and `POST /api/invoices/:id/verify-payment`.
5. **Milestone E (Automated QA Suite & Browser Verification):** Write and run automated backend integration & security tests (`npm test` in `backend/`) and verify live UI across desktop & mobile widths.
