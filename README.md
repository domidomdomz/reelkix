# reelkix

**reelkix** is a mobile-first web application for a sneaker and apparel shop. Customers can browse the public catalogue, search and filter items, and (in upcoming phases) scan photos with AI Vision to receive shareable quotations with unique IDs and QR codes.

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

`db:seed` is idempotent and populates the catalogue with generic sample sneaker and apparel items.

### 6. Start the development servers

```powershell
npm run dev
```

This builds `@reelkix/shared` and starts both the Fastify API server and the Vite dev server concurrently.

## Local URLs

- **Client (Catalogue UI):** http://localhost:5173
- **API Health Check:** http://localhost:3000/api/health
- **API Readiness Check (DB):** http://localhost:3000/api/health/ready
- **Products Endpoint:** http://localhost:3000/api/products

## Verification Commands

Run these from the repository root:

```powershell
npm run typecheck
npm run lint
npm test
```

> **Note:** After making changes in `shared/`, run `npm run build:shared` (or use `npm run typecheck` / `npm test` / `npm run dev`, which build `shared` automatically).
