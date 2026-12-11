# reelkix

**reelkix** is a mobile-first web application for a sneaker and apparel shop. Customers can browse the public catalogue, search and filter items, scan photos with AI Vision to identify items and match them against the catalogue, and (in upcoming phases) receive shareable quotations with unique IDs and QR codes.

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

```powershell
npm install
```

### 2. Configure environment variables

Copy the server environment template:

```powershell
Copy-Item server\.env.example server\.env
```

*(On macOS/Linux, run `cp server/.env.example server/.env`.)*

The defaults in `server/.env.example` match the local Docker PostgreSQL service (`reelkix` / `reelkix` on `localhost:5432`).

Before running migrations or starting the server, configure the auth and super-admin seed variables in `server/.env`:

- `JWT_SECRET` (required, minimum 32 characters) — Secret used to sign `rkx_session` cookies. Generate a strong random secret with Node:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- `SEED_SUPER_ADMIN_EMAIL` (optional) — Email for the initial `super_admin` account created by `db:seed`.
- `SEED_SUPER_ADMIN_PASSWORD` (optional) — Password for the initial `super_admin` account created by `db:seed` (stored as an Argon2 hash; never commit real credentials).

For the client, `client/.env.example` is provided for reference. Leave `VITE_API_URL` unset in development—Vite automatically proxies `/api` requests to `http://localhost:3000`.

### 3. Start PostgreSQL with Docker

```powershell
docker compose up -d
```

### 4. Create the test database

The server test suite runs against `TEST_DATABASE_URL` (`reelkix_test`). Create it once inside the running Postgres container:

```powershell
docker compose exec postgres psql -U reelkix -d reelkix -c "CREATE DATABASE reelkix_test;"
```

### 5. Run migrations and seed the catalogue

```powershell
npm run db:migrate -w server
npm run db:seed -w server
```

`db:seed` is idempotent: it populates the catalogue with generic sample sneaker and apparel items, and (when `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` are set in `server/.env`) creates the initial `super_admin` account.

### 6. Start the development servers

```powershell
npm run dev
```

This builds `@reelkix/shared` and starts both the Fastify API server and the Vite dev server concurrently.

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
4. **Camera vs. Gallery:** Live camera capture (`getUserMedia`) works on `http://localhost:5173` on desktop and over HTTPS on mobile devices (e.g., via an HTTPS tunnel). If camera access is unavailable or denied, use **Choose from Gallery** to upload a photo.

## Verification Commands

Run these from the repository root:

```powershell
npm run typecheck
npm run lint
npm test
```

> **Note:** After making changes in `shared/`, run `npm run build:shared` (or use `npm run typecheck` / `npm test` / `npm run dev`, which build `shared` automatically).
