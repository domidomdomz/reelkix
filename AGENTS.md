# reelkix — Agent & Developer Guide

## Overview
**reelkix** is a mobile-friendly React web application for a sneaker and apparel shop. Customers can browse a public catalogue or upload/capture a photo of an item to identify it via AI Vision and receive a shareable quotation (with a unique ID and QR code) to send to reelkix's social media accounts.

## Tech Stack
- **Monorepo Layout**: npm workspaces (`client/` + `server/` + `shared/`)
- **Frontend (`client/`)**: React, Vite, TypeScript, Tailwind CSS
- **Backend (`server/`)**: Node.js, Fastify, TypeScript, Zod (validation), Drizzle ORM
- **Database**: PostgreSQL (Supabase or Neon free tier)
- **Object Storage**: Supabase Storage or Cloudflare R2 (never store image blobs in Postgres)
- **AI Vision**: Google Gemini API (free tier) behind a `VisionProvider` interface
- **Testing**: Vitest (unit & integration)

## Architecture: Modular Monolith
Organize `server/src/modules/` by domain. Modules must not import another module's internal DB queries directly—expose a clean service interface instead.

```text
server/src/
  modules/
    catalogue/     # Public product listing, filtering, search
    vision/        # VisionProvider adapter + DB product matching
    quotations/    # Quotation creation, RKX-... ID, QR payload, public lookup
    admin/         # Auth, RBAC (admin / super_admin), product CRUD, manual quotes, create product from quotation
  shared/
    db/            # Drizzle client, schema, migrations
    storage/       # Object storage adapter
    middleware/    # Auth, RBAC, rate limiting, error handling
```

## Coding Conventions
- Use strict TypeScript everywhere (`strict: true`). No `any` unless justified.
- Validate all external inputs (HTTP bodies, params, query strings, AI JSON responses) with **Zod**.
- Snapshot product details (`model_name`, `factory_name`, `price`) onto `quotations` at creation time so future catalogue edits do not mutate past quotes.
- Never commit `.env` files, real API keys, or real shop inventory exports. Use generic sneaker/apparel seed data in the repository.

## Verification
Before marking any task complete:
1. Run typecheck (`npm run typecheck`)
2. Run tests (`npm test`)
3. Run lint (`npm run lint`)
