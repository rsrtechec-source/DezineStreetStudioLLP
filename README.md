# DEZINE STREET STUDIO LLP — Enterprise Interior Design, 3D PBR, BOM/BOQ & Turnkey ERP

**Tagline:** Design. Visualize. Estimate. Execute.

DEZINE STREET is a full-stack enterprise interior design, 3D visualization, geometry quantity calculation, labour payroll, procurement, and turnkey construction ERP built with React 18 + Vite + Three.js, Node.js + Express + ExcelJS, and Prisma ORM (SQLite dev / PostgreSQL production).

---

## Implemented Architecture

- **Public Website (`frontend/src/pages/PublicWebsite.jsx`)**
  - Home, Project Gallery (filterable), Packages & Pricing, About & FAQ, and Live Consultation Booking (`POST /api/public/enquiries` -> creates CRM Lead + Admin notification).
  - Separate **Customer Portal** login/registration and **Admin Portal** login.
- **Customer Portal (`/customer` experience)**
  - **Overview**: Live database-backed KPIs (Active Projects, Contract Value, Paid, Outstanding Balance), shortcuts, and customer-isolated project cards.
  - **My Properties**: Multi-property registry with built-up/carpet area, typology, and room counts.
  - **8-Step Requirement Wizard**: Property -> Rooms -> Style -> Interior Scope -> Budget -> Timeline -> Floor Plan Upload -> Submit (`POST /api/projects` + `POST /api/projects/:id/documents`).
  - **Interactive 2D Floor Planner (`frontend/src/components/TwoDStudio.jsx`)**: Real coordinate system in Feet, furniture/carpentry/opening/MEP library, drag-and-drop, 0.5 ft snap-to-grid, undo/redo, layers filter, reference floor-plan image underlay, and persistent version saving (`POST /api/projects/:id/designs`).
  - **Interactive 3D Visualization (`frontend/src/components/ThreeCanvas.jsx`)**: Real Three.js WebGL room engine synchronized 1:1 with 2D layout geometry, dimensions, wall/floor colors, orbit controls, Isometric / Top-Down / Walkthrough camera modes, Day/Night lighting, and PNG render export.
  - **Materials Catalogue**: Searchable, filterable SKU catalog with project shortlisting.
  - **Automated BOM & BOQ Engine (`backend/src/services/estimationEngine.js`)**: Room-wise & category-wise BOQ (material + labour rates, GST) and wastage-adjusted BOM across Economy, Standard, Premium, and Luxury tiers with CSV/Excel and Print/PDF exports.
  - **Proposals & Digital Signoff**: Branded versioned proposals; Customer approval runs an atomic transaction transitioning the project to `EXECUTION` and generating stage-wise GST invoices.
  - **Payments, Tracking, Documents, Support & AI Assistant**: Razorpay sandbox order & verified transaction settlement, WBS task progress, file uploads to `/uploads`, support ticket threads, and context-isolated AI assistant.
- **Admin & Staff ERP Portal (`/admin` experience)**
  - **Executive Dashboard**: Real-time KPIs, Recharts stage distribution chart, low-stock alerts, audit activity, and Table/Grid project portfolio.
  - **CRM & Leads**: Manage website enquiries and convert leads into Customer + Property + Project in a single transaction (`POST /api/leads/:id/convert`).
  - **Procurement & Inventory**: Vendor directory, Purchase Orders, and Goods Receipt Notes (`PATCH /api/purchase-orders/:id/receive`) that automatically increment material stock.
  - **Finance & Expenses**: Customer invoices, payment verification, and site expense tracking.
  - **Governance**: Role-based user management (`SUPER_ADMIN`, `ADMIN`, `DESIGNER`, `ESTIMATOR`, `PROJECT_MANAGER`, `PROCUREMENT`, `FINANCE`, `CONTRACTOR`, `VENDOR`), immutable Audit Logs, and configurable estimation settings (`GST %`, `Wastage %`, `Design/PM Fees`).

---

## Running Locally

### 1. Backend API
```bash
cd backend
npm install
npx prisma db push
npx prisma generate
npm run seed
npm run dev
```
- API Server: `http://localhost:4000`
- Health Check: `http://localhost:4000/health`

### 2. Frontend Web Application
```bash
cd frontend
npm install
npm run dev
```
- Web App: `http://localhost:5173`

### 3. Production Build & PostgreSQL Switch
- By default in local sandbox dev, `backend/prisma/schema.prisma` uses SQLite (`backend/prisma/dev.db`) so it runs zero-config without Docker.
- For PostgreSQL production deployment, copy `backend/prisma/schema.postgres.prisma` to `backend/prisma/schema.prisma`, set `DATABASE_URL` in `backend/.env` (matching `docker-compose.yml` or your managed Postgres), and run `npx prisma migrate deploy`.
- Optional environment variables in `backend/.env`:
  - `OPENAI_API_KEY`: Enables live `gpt-4o-mini` responses in `/api/ai/chat` (falls back gracefully to the built-in context-aware architectural reasoning engine when unset).
  - `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`: Enables live Razorpay order mode.

---

## Demo Accounts (Password: `Password123!`)
| Role | Email | Portal |
| :--- | :--- | :--- |
| **Customer** | `customer@example.com` | Customer Portal (`Priya Sharma`, 2 projects) |
| **Customer** | `rahul.customer@example.com` | Customer Portal (`Rahul Mehta`, 1 project) |
| **Super Admin** | `admin@example.com` | Admin Portal (`Vikramaditya Rao`) |
| **Designer** | `designer@example.com` | Admin Portal (`Ananya Roy`) |
| **Project Manager** | `pm@example.com` | Admin Portal (`Karthik Nair`) |
| **Estimator** | `estimator@example.com` | Admin Portal (`Meera Iyer`) |
