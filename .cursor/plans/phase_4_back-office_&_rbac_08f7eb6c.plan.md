---
name: Phase 4 Back-Office & RBAC
overview: Implement argon2 + HTTP-only JWT cookie auth, RBAC middleware (admin vs super_admin), env-based super_admin seed, admin APIs for product CRUD, manual quoting, create-product-from-quotation (AI Vision pre-fill + image reuse/overwrite), and user management, plus the back-office UI.
todos:
  - id: phase4-auth
    content: "Task 4.1: Implement argon2 password hashing and HTTP-only JWT cookie auth routes with tests"
    status: pending
  - id: phase4-rbac
    content: "Task 4.2: Implement requireRole RBAC middleware with 401/403 unit tests"
    status: pending
  - id: phase4-super-admin-seed
    content: "Task 4.3: Seed initial super_admin from env vars (idempotent, never hardcoded)"
    status: pending
  - id: phase4-admin-products-api
    content: "Task 4.4: Implement Admin Product CRUD API with image upload and aliases support"
    status: pending
  - id: phase4-admin-quotations-api
    content: "Task 4.5: Implement Admin Quotation queue and manual quoting API"
    status: pending
  - id: phase4-users-and-ui
    content: "Task 4.6: Implement Super Admin user management API and full Back-Office UI"
    status: pending
  - id: phase4-product-from-quotation
    content: "Task 4.7: From Quotations page, create a catalogue product pre-filled from AI Vision / quote snapshot; reuse customer image or upload a replacement"
    status: pending
  - id: phase4-admin-preferred-size
    content: "Enhancement: admins see the customer's optional preferred size on the Quotations queue (Not specified when empty); read-only, does not change pricing"
    status: completed
---

# Phase 4: Back-Office (Admin & Super Admin)

> **For agentic workers:** Follow `superpowers:subagent-driven-development` or `superpowers:executing-plans`. Expand each task into bite-sized TDD steps before coding, referencing [docs/PLAN.md](docs/PLAN.md).

**Goal:** Provide a secure, role-restricted back-office where `admin` manages products and fulfills pending quotes (including creating catalogue products from quotation / AI Vision data), and `super_admin` also manages admin accounts.

**Role Boundaries:**
- `admin`: login/logout, product CRUD, quotation queue, manual quote (`quotedModelName`, `quotedFactoryName`, `quotedPriceCents`, `adminNotes`, status `QUOTED` or `UNAVAILABLE`), and create a product from a quotation (pre-fill from AI Vision / quote snapshot; reuse customer photo or upload a replacement).
- `super_admin`: everything `admin` can do + list, create, and activate/deactivate admin accounts (cannot deactivate self).

**Tech Stack Additions:** `@fastify/jwt`, `@fastify/cookie`, `@node-rs/argon2`.

## Tasks

### Task 4.1: Authentication
- **Files:** [server/src/shared/security/password.ts](server/src/shared/security/password.ts), [server/src/modules/admin/auth.service.ts](server/src/modules/admin/auth.service.ts), [server/src/modules/admin/auth.routes.ts](server/src/modules/admin/auth.routes.ts), [server/src/modules/admin/auth.test.ts](server/src/modules/admin/auth.test.ts), [server/src/config.ts](server/src/config.ts)
- **Produces:** `POST /api/admin/auth/login` (sets `rkx_session` HttpOnly cookie, rate-limited 5 attempts/15 min per IP, logs failed logins), `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`.
- **TDD:** Valid login sets HttpOnly cookie; wrong password, unknown email, and inactive user all return `401` with identical message; `/me` without cookie returns `401`; 6th failed login returns `429`.

### Task 4.2: RBAC Middleware
- **Files:** [server/src/shared/middleware/require-role.ts](server/src/shared/middleware/require-role.ts), [server/src/shared/middleware/require-role.test.ts](server/src/shared/middleware/require-role.test.ts)
- **Produces:** `requireRole(...roles: UserRole[])` preHandler hook.
- **TDD:** Anonymous -> `401`; `admin` on `super_admin` route -> `403`; `super_admin` -> passes.

### Task 4.3: Super Admin Seed
- **Files:** [server/src/shared/db/seed.ts](server/src/shared/db/seed.ts), [server/src/shared/db/seed-admin.test.ts](server/src/shared/db/seed-admin.test.ts), [server/.env.example](server/.env.example)
- **Produces:** Idempotent `super_admin` creation from `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` env vars (never hardcoded).
- **TDD:** Seeding twice creates one user with an argon2 hash.

### Task 4.4: Admin Product CRUD
- **Files:** [shared/src/schemas/product-admin.ts](shared/src/schemas/product-admin.ts), [server/src/modules/admin/admin-products.service.ts](server/src/modules/admin/admin-products.service.ts), [server/src/modules/admin/admin-products.routes.ts](server/src/modules/admin/admin-products.routes.ts), [server/src/modules/admin/admin-products.test.ts](server/src/modules/admin/admin-products.test.ts)
- **Produces:** `GET/POST/PATCH/DELETE /api/admin/products` (including optional unique `sku` and optional `sizeRange`; DELETE archives via `isAvailable = false`) + image upload via `StorageAdapter`.
- **TDD:** Create (`201`), duplicate slug (`409`), PATCH price, DELETE hides from public catalogue.

### Task 4.5: Quotation Queue & Manual Quoting
- **Files:** [server/src/modules/admin/admin-quotations.routes.ts](server/src/modules/admin/admin-quotations.routes.ts), [server/src/modules/admin/admin-quotations.test.ts](server/src/modules/admin/admin-quotations.test.ts), [server/src/modules/quotations/quotations.service.ts](server/src/modules/quotations/quotations.service.ts)
- **Produces:** `GET /api/admin/quotations?status=PENDING_QUOTE`, `PATCH /api/admin/quotations/:id` (calls `QuotationsService` only).
- **TDD:** Pricing a `PENDING_QUOTE` transitions it to `QUOTED`, sets `quotedByUserId`, and updates public `GET /api/quotations/:code`.

### Task 4.6: Super Admin User Management & Admin UI
- **Files:** [server/src/modules/admin/admin-users.routes.ts](server/src/modules/admin/admin-users.routes.ts), [client/src/auth/AuthProvider.tsx](client/src/auth/AuthProvider.tsx), [client/src/auth/RequireRole.tsx](client/src/auth/RequireRole.tsx), [client/src/pages/admin/AdminLoginPage.tsx](client/src/pages/admin/AdminLoginPage.tsx), [client/src/pages/admin/AdminProductsPage.tsx](client/src/pages/admin/AdminProductsPage.tsx), [client/src/pages/admin/AdminQuotationsPage.tsx](client/src/pages/admin/AdminQuotationsPage.tsx), [client/src/pages/admin/AdminUsersPage.tsx](client/src/pages/admin/AdminUsersPage.tsx)
- **Produces:** `GET/POST/PATCH /api/admin/users` (`409` on self-deactivation) and full Back-Office UI.
- **Verify:** Full admin + super_admin flows pass end-to-end; `npm run typecheck && npm run lint && npm test` pass.

### Task 4.7: Create Product from Quotation
- **Files:** [server/src/modules/admin/admin-quotations.routes.ts](server/src/modules/admin/admin-quotations.routes.ts), [server/src/modules/admin/admin-products.service.ts](server/src/modules/admin/admin-products.service.ts), [client/src/pages/admin/AdminQuotationsPage.tsx](client/src/pages/admin/AdminQuotationsPage.tsx), related admin product form reuse, and tests under `admin-quotations.test.ts` / `admin-products.test.ts`.
- **Produces:** From the Quotations page, an **Add to catalogue** action that opens product create pre-filled from `aiResult` (`category`, `brand`, `modelName` → name, `colorway`, aliases from `topCandidates` / model text) and quote snapshot fields when present. Image choice: reuse `customerImageUrl` into `imageUrls`, or upload a replacement via `StorageAdapter`. Optionally set `matchedProductId` on the source quotation after create.
- **Depends on:** Tasks 4.4–4.6.
- **TDD:** Pre-fill maps AI Vision fields; reuse stores customer image URL on the product; overwrite uploads a new storage URL; missing usable AI/snapshot data returns clear validation.
- **Verify:** New product appears in the public catalogue; Phase 4 done criteria include this flow.

### Enhancement: Preferred Size in the Quotations Queue

- **Role boundary:** `admin` and `super_admin` can read the customer's optional `preferredSize` (read-only). Admins still price the quote through the existing manual quote form.
- **Server:** `quotationAdminSchema` inherits `preferredSize` from `quotationPublicSchema`, so `GET /api/admin/quotations` returns it. Files: [server/src/modules/quotations/quotations.service.ts](server/src/modules/quotations/quotations.service.ts) (`toAdminQuotation`), [server/src/modules/admin/admin-quotations.test.ts](server/src/modules/admin/admin-quotations.test.ts).
- **UI:** [client/src/pages/admin/AdminQuotationsPage.tsx](client/src/pages/admin/AdminQuotationsPage.tsx) shows `Preferred size: <value>` or `Not specified` on every queue row.
- **Verify:** Admin queue test covers a size and no size; `npm run typecheck && npm run lint && npm test` pass.
