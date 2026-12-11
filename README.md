# reelkix

**reelkix** is a mobile-first web application for a sneaker and apparel shop. Customers can browse the public catalogue, snap or upload a photo of any sneaker or garment to identify it with AI Vision, and receive a shareable quotation—complete with a unique `RKX-...` reference code and scannable QR code—to send directly to reelkix's social media channels.

## Problem Statement

Sneaker and apparel resellers often handle dozens of daily DMs asking *"Do you have this pair? How much?"* with blurry screenshots and no structured reference. **reelkix** streamlines that workflow:

- **Public Catalogue:** Mobile-first browsing with full-text search, category/brand/tier filtering, and instant quotation requests.
- **AI Vision Scan & Matching:** Customers capture a photo with their phone camera (or upload from gallery). A `VisionProvider` adapter (Google Gemini in production, deterministic mock in local dev) extracts the item's brand, model, colorway, and category, then matches it against the PostgreSQL catalogue using `pg_trgm` fuzzy similarity.
- **Shareable Quotations & QR Codes:** Every quotation gets a unique `RKX-YYYYMMDD-XXXX` code, a public lookup URL (`/q/:code`), a scannable QR code, and a one-tap copyable summary for Facebook, Instagram, or TikTok DMs. Matched items snapshot `model_name`, `factory_name`, and `price` at creation time so future catalogue edits never mutate past quotes.
- **Back-Office & RBAC:** Authenticated `admin` and `super_admin` staff can manage the product catalogue, price pending/unmatched quotations, create new catalogue products directly from customer-submitted quotation photos, and manage admin accounts (`super_admin` only).

## Architecture

reelkix is structured as an npm workspaces monorepo with a **modular monolith** backend. Domain modules (`catalogue`, `vision`, `quotations`, `admin`) communicate through service interfaces rather than cross-importing internal DB queries.

```mermaid
flowchart LR
  subgraph Client["Client (React + Vite + Tailwind CSS v4)"]
    UI["Public Catalogue / Scan / Quote (/q/:code)"]
    AdminUI["Back-Office (/admin)"]
  end

  subgraph Server["Server (Fastify + TypeScript + Zod)"]
    Cat["catalogue module"]
    Vis["vision module<br/>(VisionProvider + pg_trgm matcher)"]
    Quot["quotations module<br/>(RKX IDs + QR payload)"]
    Adm["admin module<br/>(JWT cookies + Argon2 + RBAC)"]
  end

  subgraph Infra["External Services & Storage"]
    DB[("PostgreSQL 16<br/>(Drizzle ORM + pg_trgm)")]
    Store[("Object Storage<br/>(Local Disk / S3 / R2)")]
    Gemini["Google Gemini Vision API<br/>(or Mock Provider)"]
  end

  UI -->|REST /api/*| Cat
  UI -->|multipart image| Vis
  UI -->|REST /api/quotations| Quot
  AdminUI -->|HTTP-only JWT cookie| Adm

  Cat --> DB
  Vis --> Gemini
  Vis --> Store
  Vis --> DB
  Quot --> DB
  Adm --> DB
  Adm --> Store
```

## Monorepo Layout

- `shared/` (`@reelkix/shared`) — Shared Zod schemas, TypeScript types, and domain constants
- `server/` (`@reelkix/server`) — Fastify + Drizzle ORM + PostgreSQL modular monolith API
- `client/` (`@reelkix/client`) — React + Vite + Tailwind CSS v4 mobile-first web app

## Prerequisites

- **Node.js** `>= 20.11.0`
- **npm** `10+`
- **Docker Desktop** (for local PostgreSQL 16)

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the server environment template:

```powershell
# PowerShell (Windows)
Copy-Item server\.env.example server\.env
```

```bash
# macOS / Linux
cp server/.env.example server/.env
```

The defaults in `server/.env.example` match the local Docker PostgreSQL service (`reelkix` / `reelkix` on `localhost:5432`).

Before running migrations or starting the server, configure the auth and optional super-admin seed variables in `server/.env`:

- `JWT_SECRET` (**required**, minimum 32 characters) — Secret used to sign `rkx_session` HTTP-only cookies. Generate a strong random secret with Node:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- `SEED_SUPER_ADMIN_EMAIL` *(optional)* — Email for the initial `super_admin` account created by `db:seed`.
- `SEED_SUPER_ADMIN_PASSWORD` *(optional)* — Password for the initial `super_admin` account created by `db:seed` (hashed with Argon2; never commit real credentials).

For the client, `client/.env.example` is provided for reference. Leave `VITE_API_URL` unset in development—Vite automatically proxies `/api` requests to `http://localhost:3000`.

### 3. Start PostgreSQL with Docker

```bash
docker compose up -d
```

### 4. Create the test database

The server test suite runs against `TEST_DATABASE_URL` (`reelkix_test`). Create it once inside the running Postgres container:

```bash
docker compose exec postgres psql -U reelkix -d reelkix -c "CREATE DATABASE reelkix_test;"
```

### 5. Run migrations and seed the catalogue

```bash
npm run db:migrate -w server
npm run db:seed -w server
```

`db:seed` is idempotent: it populates the catalogue with generic sample sneaker and apparel items, and (when `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` are set in `server/.env`) creates the initial `super_admin` account.

### 6. Start the development servers

```bash
npm run dev
```

This builds `@reelkix/shared` and starts both the Fastify API server (`:3000`) and the Vite dev server (`:5173`) concurrently.

## Local URLs

### Public App & API
- **Client (Catalogue UI):** http://localhost:5173
- **AI Vision Scan Page:** http://localhost:5173/scan (or click **Scan Item** in the header)
- **Public Quotation Page:** http://localhost:5173/q/:code
- **API Health Check:** http://localhost:3000/api/health
- **API Readiness Check (DB):** http://localhost:3000/api/health/ready
- **Products Endpoint:** http://localhost:3000/api/products
- **Vision Scan Endpoint:** `POST http://localhost:3000/api/vision/scan` (`multipart/form-data`, field `image`)

### Back-Office (Admin & Super Admin)
- **Admin Login:** http://localhost:5173/admin/login
- **Back-Office Home (redirects to Quotations):** http://localhost:5173/admin
- **Quotation Queue & Manual Quoting (`admin`, `super_admin`):** http://localhost:5173/admin/quotations
- **Product Management (`admin`, `super_admin`):** http://localhost:5173/admin/products
- **Admin User Management (`super_admin` only):** http://localhost:5173/admin/users

## Using AI Vision Scan Locally

1. Start the app with `npm run dev` and open http://localhost:5173/scan (or click **Scan Item** in the top navigation bar).
2. By default, `server/.env.example` sets `VISION_PROVIDER=mock`, which returns a deterministic mock identification without requiring an API key.
3. To use real Google Gemini Vision, set `VISION_PROVIDER=gemini` and `GEMINI_API_KEY=<your-key>` in `server/.env` and restart the dev server.
4. **Camera vs. Gallery:** Live camera capture (`getUserMedia`) works on `http://localhost:5173` on desktop and over HTTPS on mobile devices. If camera access is unavailable or denied, use **Choose from Gallery** to upload a photo.

## Screenshots

> Add mobile and desktop screenshots under `docs/screenshots/` (e.g., `catalogue.png`, `scan.png`, `quotation.png`, `admin.png`) once captured from your local or deployed environment.

## Deployment Notes

reelkix is designed to run cleanly on free-tier hosting:

- **Frontend (`client/`):** Vercel or Cloudflare Pages (SPA rewrite to `/index.html`, `VITE_API_URL` pointing to the API origin).
- **Backend (`server/`):** Render or Koyeb (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGIN`, and `STORAGE_DRIVER=r2` / S3-compatible credentials).
- **Database & Storage:** Neon or Supabase PostgreSQL + Cloudflare R2 or Supabase Storage.
- **Cold Starts:** On Render's free tier, the API service sleeps after inactivity and cold starts take approximately **15–30 seconds**.

## Verification & CI

Run these checks from the repository root (also enforced in `.github/workflows/ci.yml` on every push and PR):

```bash
npm run typecheck
npm run lint
npm test
npm audit --audit-level=high
```

> **Note:** After making changes in `shared/`, run `npm run build:shared` (or use `npm run typecheck` / `npm test` / `npm run dev`, which build `shared` automatically).
