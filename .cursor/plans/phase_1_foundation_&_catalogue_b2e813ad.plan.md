---
name: Phase 1 Foundation & Catalogue
overview: Scaffold the reelkix npm workspaces monorepo (shared, server, client), set up PostgreSQL 16 + Drizzle schema and generic seed data, and build the public catalogue API and mobile-first UI.
todos:
  - id: phase1-monorepo-setup
    content: "Task 1.1: Initialize root npm workspaces, tsconfig.base.json, ESLint/Prettier, and root scripts"
    status: pending
  - id: phase1-shared-schemas
    content: "Task 1.2: Create @reelkix/shared with enum constants, product Zod schemas, and unit tests"
    status: pending
  - id: phase1-server-skeleton
    content: "Task 1.3: Scaffold server/ Fastify app factory, config, Zod error handler, and GET /api/health"
    status: pending
  - id: phase1-db-schema
    content: "Task 1.4: Add docker-compose.yml (Postgres 16), Drizzle schema, initial migration, and schema tests"
    status: pending
  - id: phase1-seed-script
    content: "Task 1.5: Create idempotent generic seed script (8 sample products) with tests"
    status: pending
  - id: phase1-catalogue-api
    content: "Task 1.6: Implement catalogue repository, service, and GET /api/products + GET /api/products/:id routes with tests"
    status: pending
  - id: phase1-client-skeleton
    content: "Task 1.7: Scaffold client/ with Vite, React, TypeScript, Tailwind CSS v4, and React Router"
    status: pending
  - id: phase1-catalogue-ui
    content: "Task 1.8: Build mobile-first CataloguePage, FilterBar, ProductDetailPage, and run full verification"
    status: pending
  - id: phase1-product-sku
    content: "Add optional unique sku field to product Zod schema, Drizzle table/migration, seed data, search, and detail UI"
    status: completed
  - id: phase1-product-size-range
    content: "Add optional sizeRange (size_range) field to product Zod schema, Drizzle table/migration, seed data, and detail UI"
    status: pending
  - id: phase1-local-readme
    content: "Task 1.9: Add README.md with step-by-step instructions on how to run the app locally"
    status: pending
---

# Phase 1: Foundation & Public Catalogue

> **For agentic workers:** Follow `superpowers:subagent-driven-development` or `superpowers:executing-plans`. Full step-by-step code for every task is in [docs/PLAN.md](docs/PLAN.md).

**Goal:** Stand up the runnable `reelkix` monorepo (`shared/`, `server/`, `client/`) with strict TypeScript, PostgreSQL 16 + Drizzle ORM schema, generic seed data, and a mobile-first Public Catalogue backed by `GET /api/products` and `GET /api/products/:id`.

**Architecture:** npm workspaces monorepo. `server/` is a Fastify modular monolith; `client/` is React + Vite + Tailwind CSS v4. Both import Zod schemas and enum constants from `@reelkix/shared`.

## Global Constraints
- Node.js `>= 20.11.0`, npm 10+, TypeScript `strict: true` + `noUncheckedIndexedAccess: true`, no `any`.
- Validate all external inputs with Zod; money stored as integer `price_cents` (`PHP`).
- API JSON uses camelCase; DB columns use snake_case via Drizzle.
- Local Postgres runs via Docker (`docker compose up -d`); tests use `TEST_DATABASE_URL` in `server/.env`.
- Run `npm run build:shared` after changes to `shared/`. Verify every task with `npm run typecheck`, `npm run lint`, and `npm test`, then commit with a Conventional Commit message.

## Architecture Overview

```mermaid
flowchart LR
  Client["client/ (React + Vite + Tailwind)"] -->|HTTP JSON| Server["server/ (Fastify + Drizzle)"]
  Client -.->|imports Zod schemas| Shared["@reelkix/shared"]
  Server -.->|imports Zod schemas| Shared
  Server --> DB[(PostgreSQL 16)]
```

## Tasks

### Task 1.1: Root Monorepo Tooling
- **Files:** [package.json](package.json), [tsconfig.base.json](tsconfig.base.json), [eslint.config.js](eslint.config.js), [.prettierrc.json](.prettierrc.json)
- **Produces:** Root scripts `build`, `build:shared`, `dev`, `typecheck`, `lint`, `test`, `format`.
- **Verify:** `npm run lint` exits `0`.

### Task 1.2: Shared Contracts Package (`@reelkix/shared`)
- **Files:** [shared/package.json](shared/package.json), [shared/src/constants.ts](shared/src/constants.ts), [shared/src/schemas/product.ts](shared/src/schemas/product.ts), [shared/src/schemas/product.test.ts](shared/src/schemas/product.test.ts), [shared/src/index.ts](shared/src/index.ts)
- **Produces:** `PRODUCT_CATEGORIES`, `CONDITION_TYPES`, `USER_ROLES`, `QUOTATION_STATUSES`, `QUOTATION_SOURCES`, `DEFAULT_CURRENCY`, `productSchema`, `productListQuerySchema`, `productListResponseSchema`.
- **Verify:** `npm test -w shared` (5 tests pass) and `npm run typecheck`.

### Task 1.3: Server Skeleton
- **Files:** [server/package.json](server/package.json), [server/src/config.ts](server/src/config.ts), [server/src/app.ts](server/src/app.ts), [server/src/index.ts](server/src/index.ts), [server/src/shared/middleware/error-handler.ts](server/src/shared/middleware/error-handler.ts), [server/src/app.test.ts](server/src/app.test.ts)
- **Produces:** `buildApp(options)` with `@fastify/helmet`, Pino log redaction (`cookie`, `authorization`, `password`), `config`, `registerErrorHandler`, `GET /api/health`.
- **Verify:** `npm test -w server` passes health check test.

### Task 1.4: Database Schema, Migration & Local Postgres
- **Files:** [docker-compose.yml](docker-compose.yml), [server/drizzle.config.ts](server/drizzle.config.ts), [server/src/shared/db/schema.ts](server/src/shared/db/schema.ts), [server/src/shared/db/client.ts](server/src/shared/db/client.ts), [server/src/test/db.ts](server/src/test/db.ts), [server/src/shared/db/schema.test.ts](server/src/shared/db/schema.test.ts)
- **Produces:** Tables `users`, `products`, `quotations`, initial SQL migration in `server/drizzle/`, `createDb()`, `createTestDb()`.
- **Verify:** `npm run db:generate -w server` and `npm test -w server` pass schema tests.

### Task 1.5: Generic Seed Data
- **Files:** [server/src/shared/db/seed-data.ts](server/src/shared/db/seed-data.ts), [server/src/shared/db/seed-catalogue.ts](server/src/shared/db/seed-catalogue.ts), [server/src/shared/db/seed.ts](server/src/shared/db/seed.ts), [server/src/shared/db/seed-catalogue.test.ts](server/src/shared/db/seed-catalogue.test.ts)
- **Produces:** Idempotent `seedCatalogue(db)` with 8 generic sneaker/apparel items (fictional brands).
- **Verify:** `npm test -w server` and `npm run db:migrate -w server && npm run db:seed -w server`.

### Task 1.6: Catalogue Module
- **Files:** [server/src/modules/catalogue/catalogue.repository.ts](server/src/modules/catalogue/catalogue.repository.ts), [server/src/modules/catalogue/catalogue.service.ts](server/src/modules/catalogue/catalogue.service.ts), [server/src/modules/catalogue/catalogue.routes.ts](server/src/modules/catalogue/catalogue.routes.ts), [server/src/modules/catalogue/catalogue.service.test.ts](server/src/modules/catalogue/catalogue.service.test.ts), [server/src/modules/catalogue/catalogue.routes.test.ts](server/src/modules/catalogue/catalogue.routes.test.ts)
- **Produces:** `CatalogueService` (`listProducts`, `getProduct`), `GET /api/products`, `GET /api/products/:id`, and `GET /api/health/ready` (DB readiness check via `SELECT 1`).
- **Verify:** Service (7 tests) and route (4 tests) suites pass.

### Task 1.7: Client Skeleton
- **Files:** [client/package.json](client/package.json), [client/vite.config.ts](client/vite.config.ts), [client/src/App.tsx](client/src/App.tsx), [client/src/pages/NotFoundPage.tsx](client/src/pages/NotFoundPage.tsx)
- **Produces:** React + Vite + Tailwind v4 app shell with `/api` proxy to `localhost:3000`.
- **Verify:** `npm run typecheck` and `npm run build -w client`.

### Task 1.8: Mobile-First Public Catalogue UI
- **Files:** [client/src/lib/api.ts](client/src/lib/api.ts), [client/src/lib/format.ts](client/src/lib/format.ts), [client/src/lib/catalogue-query.ts](client/src/lib/catalogue-query.ts), [client/src/hooks/useAsync.ts](client/src/hooks/useAsync.ts), [client/src/hooks/useProducts.ts](client/src/hooks/useProducts.ts), [client/src/components/ProductCard.tsx](client/src/components/ProductCard.tsx), [client/src/components/FilterBar.tsx](client/src/components/FilterBar.tsx), [client/src/pages/CataloguePage.tsx](client/src/pages/CataloguePage.tsx), [client/src/pages/ProductDetailPage.tsx](client/src/pages/ProductDetailPage.tsx)
- **Produces:** Mobile-first 2-col/4-col catalogue grid, URL-synced filters (including `sku` search), pagination, and product detail page displaying `sku` and `sizeRange`.
- **Verify:** `npm run typecheck && npm run lint && npm test` pass, plus manual check at 390px viewport.

### Task 1.9: Local Setup README
- **Files:** [README.md](README.md)
- **Produces:** Step-by-step instructions on prerequisites, `.env` setup, Docker Postgres, migrations, seeding, running `npm run dev`, and verification commands.
- **Verify:** A developer can run the app locally following only `README.md`.
