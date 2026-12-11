# reelkix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Tick a step only after its verification passes.

**Goal:** Build the reelkix MVP: a mobile-friendly public catalogue, AI-assisted photo identification with quotations that have a unique `RKX-` ID and QR code, and a role-restricted back-office for `admin` and `super_admin`.

**Architecture:** npm workspaces monorepo (`shared/`, `server/`, `client/`). The server is a Fastify modular monolith (`catalogue`, `vision`, `quotations`, `admin` modules) on PostgreSQL via Drizzle ORM. Modules talk to each other only through service interfaces, never through another module's queries. The client is React + Vite + Tailwind and imports Zod schemas from `shared/`.

**Tech Stack:** TypeScript (strict), Node.js 20.11+, Fastify, Zod 3, Drizzle ORM + drizzle-kit, PostgreSQL 16 (Docker locally, Neon or Supabase in production), Vitest, React, Vite, Tailwind CSS v4, React Router, qrcode.react, Google Gemini API (vision), Cloudflare R2 or Supabase Storage (images).

## Phase Map

| Phase | Outcome | Task granularity |
| :--- | :--- | :--- |
| 1. Foundation & Catalogue | Runnable monorepo, DB schema, seed data, public catalogue | Full bite-sized steps with code (below) |
| 2. AI Vision & Matching | Photo scan with camera or gallery, vision result, product match | Task-level; expand to bite-sized steps before starting |
| 3. Quotations & QR | `RKX-` quotations, snapshotted prices, `/q/:code` page with QR | Task-level; expand before starting |
| 4. Back-Office & RBAC | Admin login, product CRUD, manual quoting, create product from quotation, super admin users | Task-level; expand before starting |
| 5. Portfolio & Deployment | CI, README, free-tier deploy, real-phone verification | Task-level; expand before starting |

Phases 2 to 5 depend on code that Phase 1 creates, so their exact file contents are best written once that code exists. Expand each phase into bite-sized steps at the start of that phase.

## Global Constraints

- Node.js `>= 20.11.0` and npm 10+ (check with `node -v` and `npm -v` in PowerShell).
- TypeScript `strict: true` and `noUncheckedIndexedAccess: true`. No `any` unless a comment justifies it on the same line.
- Every external input (HTTP body, params, query, env vars, AI JSON response) is validated with Zod at the boundary.
- Money is stored as integer `price_cents` in PHP centavos. Currency is `PHP`. Never use floats for money.
- Quotations snapshot `quoted_model_name`, `quoted_factory_name`, and `quoted_price_cents` at creation. Later catalogue edits never change them.
- `preferred_size` is the customer's optional size preference (text, max 50 characters, blank stored as `null`). It is customer input, not a snapshot, and it never changes the price. Admins see it.
- API JSON uses camelCase (`priceCents`). Database columns use snake_case (`price_cents`), mapped by Drizzle.
- Images go to object storage only. Never store image bytes in PostgreSQL.
- Never commit `.env` files, API keys, or real inventory exports. Seed data uses fictional brands (`Stride`, `Vantor`, `Northline`).
- Local PostgreSQL runs via Docker Desktop (`docker compose up -d`). Tests need `TEST_DATABASE_URL` set in `server/.env`.
- After any change to `shared/`, run `npm run build:shared` before running server or client code that depends on it.
- A task is done only when `npm run typecheck`, `npm run lint`, and `npm test` pass from the repo root, then commit with a Conventional Commit message (`feat:`, `chore:`, `test:`, `fix:`).

---

# Phase 1: Foundation & Public Catalogue

## Phase 1 File Structure

```text
reelkix/
  package.json                      # root workspaces + scripts
  tsconfig.base.json                # shared compiler options
  eslint.config.js                  # lint rules for all workspaces
  .prettierrc.json                  # formatting rules
  docker-compose.yml                # local PostgreSQL 16
  shared/
    package.json
    tsconfig.json
    tsconfig.build.json
    src/
      constants.ts                  # enum tuples used by shared, server, client
      index.ts                      # public exports
      schemas/product.ts            # product Zod schemas and types
      schemas/product.test.ts
  server/
    package.json
    tsconfig.json                     # typecheck (includes drizzle.config.ts)
    tsconfig.build.json              # emits dist/
    vitest.config.ts
    drizzle.config.ts
    .env.example
    drizzle/                          # generated SQL migrations (commit these)
    src/
      config.ts                       # validated env vars
      app.ts                          # buildApp(): Fastify app factory
      index.ts                        # process entrypoint
      app.test.ts
      test/setup-env.ts              # loads server/.env for tests
      test/db.ts                     # createTestDb() helper
      shared/middleware/error-handler.ts
      shared/db/client.ts            # Drizzle client factory
      shared/db/schema.ts            # tables and enums
      shared/db/schema.test.ts
      shared/db/seed-data.ts         # generic catalogue rows
      shared/db/seed-catalogue.ts    # idempotent seed function
      shared/db/seed-catalogue.test.ts
      shared/db/seed.ts              # CLI entrypoint for npm run db:seed
      modules/catalogue/catalogue.repository.ts
      modules/catalogue/catalogue.service.ts
      modules/catalogue/catalogue.routes.ts
      modules/catalogue/catalogue.service.test.ts
      modules/catalogue/catalogue.routes.test.ts
  client/
    package.json
    tsconfig.json
    vite.config.ts
    index.html
    .env.example
    src/
      main.tsx
      index.css
      App.tsx
      lib/api.ts
      lib/format.ts
      lib/format.test.ts
      lib/catalogue-query.ts
      lib/catalogue-query.test.ts
      hooks/useAsync.ts
      hooks/useProducts.ts
      components/ProductCard.tsx
      components/FilterBar.tsx
      pages/CataloguePage.tsx
      pages/ProductDetailPage.tsx
      pages/NotFoundPage.tsx
```

## Task 1.1: Root Monorepo Tooling

**Files:**

- Create: `package.json`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc.json`
- Modify: none (`.gitignore` already exists)

**Interfaces:**

- Consumes: nothing
- Produces: root scripts `build`, `build:shared`, `dev`, `typecheck`, `lint`, `test`, `format`. Workspace list starts as `["shared"]` and grows in Tasks 1.3 and 1.7.

- [ ] **Step 1: Write root** `package.json`

```json
{
  "name": "reelkix",
  "private": true,
  "type": "module",
  "workspaces": ["shared"],
  "engines": { "node": ">=20.11.0" },
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "build:shared": "npm run build -w shared",
    "dev": "npm run build:shared && concurrently -n server,client \"npm run dev -w server\" \"npm run dev -w client\"",
    "typecheck": "npm run build:shared && npm run typecheck --workspaces --if-present",
    "lint": "eslint .",
    "test": "npm run build:shared && npm test --workspaces --if-present",
    "format": "prettier --write ."
  }
}
```

- [ ] **Step 2: Add root dev dependencies**

Run in PowerShell from the repo root:

```powershell
npm install -D typescript eslint @eslint/js typescript-eslint eslint-plugin-react-hooks prettier concurrently
```

Expected: `package-lock.json` is created and `node_modules/` is populated. Exit code `0`.

- [ ] **Step 3: Write** `tsconfig.base.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 4: Write** `eslint.config.js`

```js
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/drizzle/**", "**/coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
);
```

- [ ] **Step 5: Write** `.prettierrc.json`

```json
{
  "semi": true,
  "singleQuote": false,
  "trailingComma": "all",
  "printWidth": 100
}
```

- [ ] **Step 6: Verify**

Run: `npm run lint`
Expected: exit code `0` (lints `eslint.config.js` and finds no errors).

- [ ] **Step 7: Commit**

```powershell
git add -A
git commit -m "chore: scaffold npm workspaces and lint tooling"
```

## Task 1.2: Shared Contracts Package

**Files:**

- Create: `shared/package.json`, `shared/tsconfig.json`, `shared/tsconfig.build.json`, `shared/src/constants.ts`, `shared/src/schemas/product.ts`, `shared/src/index.ts`
- Test: `shared/src/schemas/product.test.ts`

**Interfaces:**

- Consumes: root workspace from Task 1.1
- Produces:
  - `constants.ts`: `PRODUCT_CATEGORIES`, `CONDITION_TYPES`, `USER_ROLES`, `QUOTATION_STATUSES`, `QUOTATION_SOURCES`, `DEFAULT_CURRENCY`
  - `product.ts`: `productSchema`, `type Product`, `productListQuerySchema`, `type ProductListQuery`, `productListResponseSchema`, `type ProductListResponse`

- [ ] **Step 1: Write** `shared/package.json`

```json
{
  "name": "@reelkix/shared",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: Write** `shared/tsconfig.json` **and** `shared/tsconfig.build.json`

`shared/tsconfig.json`:

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": { "noEmit": true },
  "include": ["src"]
}
```

`shared/tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}
```

- [ ] **Step 3: Install shared dependencies**

Run: `npm install zod -w shared` then `npm install -D vitest -w shared`
Expected: `shared/package.json` gains `zod` in `dependencies` and `vitest` in `devDependencies`.

- [ ] **Step 4: Write** `shared/src/constants.ts`

```ts
export const PRODUCT_CATEGORIES = [
  "shoes",
  "shirts",
  "pants",
  "sunglasses",
  "apparel_other",
] as const;

export const CONDITION_TYPES = ["replica", "authentic"] as const;

export const USER_ROLES = ["admin", "super_admin"] as const;

export const QUOTATION_STATUSES = [
  "PENDING_QUOTE",
  "QUOTED",
  "UNAVAILABLE",
  "EXPIRED",
] as const;

export const QUOTATION_SOURCES = ["AI_SCAN", "CATALOGUE"] as const;

export const DEFAULT_CURRENCY = "PHP";
```

- [ ] **Step 5: Write the failing test** `shared/src/schemas/product.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { productListQuerySchema } from "./product.js";

describe("productListQuerySchema", () => {
  it("applies pagination defaults", () => {
    expect(productListQuerySchema.parse({})).toEqual({ page: 1, limit: 24 });
  });

  it("coerces numeric query strings", () => {
    const parsed = productListQuerySchema.parse({
      page: "2",
      limit: "10",
      minPriceCents: "100",
      maxPriceCents: "500",
    });
    expect(parsed).toMatchObject({ page: 2, limit: 10, minPriceCents: 100, maxPriceCents: 500 });
  });

  it("rejects an unknown category", () => {
    expect(productListQuerySchema.safeParse({ category: "hats" }).success).toBe(false);
  });

  it("rejects a minimum price above the maximum price", () => {
    expect(
      productListQuerySchema.safeParse({ minPriceCents: "500", maxPriceCents: "100" }).success,
    ).toBe(false);
  });

  it("rejects a limit above 50", () => {
    expect(productListQuerySchema.safeParse({ limit: "51" }).success).toBe(false);
  });
});
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `npm test -w shared`
Expected: FAIL with `Cannot find module './product.js'`.

- [ ] **Step 7: Write** `shared/src/schemas/product.ts`

```ts
import { z } from "zod";
import { CONDITION_TYPES, PRODUCT_CATEGORIES } from "../constants.js";

export const productCategorySchema = z.enum(PRODUCT_CATEGORIES);
export const conditionTypeSchema = z.enum(CONDITION_TYPES);

export const productSchema = z.object({
  id: z.string().uuid(),
  sku: z.string().min(1).nullable(),
  slug: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().min(1),
  category: productCategorySchema,
  conditionType: conditionTypeSchema,
  factoryName: z.string().nullable(),
  colorway: z.string().nullable(),
  sizeRange: z.string().min(1).nullable(),
  priceCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  aliases: z.array(z.string()),
  imageUrls: z.array(z.string()),
  isAvailable: z.boolean(),
});
export type Product = z.infer<typeof productSchema>;

export const productListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: productCategorySchema.optional(),
    conditionType: conditionTypeSchema.optional(),
    brand: z.string().trim().max(60).optional(),
    minPriceCents: z.coerce.number().int().nonnegative().optional(),
    maxPriceCents: z.coerce.number().int().nonnegative().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(24),
  })
  .refine(
    (query) =>
      query.minPriceCents === undefined ||
      query.maxPriceCents === undefined ||
      query.minPriceCents <= query.maxPriceCents,
    { message: "minPriceCents must be less than or equal to maxPriceCents", path: ["minPriceCents"] },
  );
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productListResponseSchema = z.object({
  items: z.array(productSchema),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().nonnegative(),
});
export type ProductListResponse = z.infer<typeof productListResponseSchema>;
```

- [ ] **Step 8: Write** `shared/src/index.ts`

```ts
export * from "./constants.js";
export * from "./schemas/product.js";
```

- [ ] **Step 9: Run the tests and typecheck**

Run: `npm test -w shared`
Expected: 5 tests PASS.

Run: `npm run typecheck`
Expected: exit code `0`.

- [ ] **Step 10: Commit**

```powershell
git add -A
git commit -m "feat(shared): add product schemas and shared enum constants"
```

## Task 1.3: Server Skeleton (Fastify, Config, Health Check)

**Files:**

- Create: `server/package.json`, `server/tsconfig.json`, `server/tsconfig.build.json`, `server/vitest.config.ts`, `server/.env.example`, `server/src/config.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/src/app.test.ts`, `server/src/test/setup-env.ts`, `server/src/shared/middleware/error-handler.ts`
- Modify: root `package.json` (workspaces becomes `["shared", "server"]`)

**Interfaces:**

- Consumes: `@reelkix/shared` (Task 1.2)
- Produces:
  - `buildApp(options: { corsOrigin: string; catalogue?: CatalogueService }): FastifyInstance`
  - `config`: `{ NODE_ENV, PORT, CORS_ORIGIN, DATABASE_URL }`
  - `registerErrorHandler(app: FastifyInstance): void`

- [ ] **Step 1: Add** `server` **to root workspaces**

In root `package.json`, change `"workspaces": ["shared"]` to `"workspaces": ["shared", "server"]`.

- [ ] **Step 2: Write** `server/package.json`

```json
{
  "name": "@reelkix/server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/index.js",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "vitest run",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:seed": "tsx src/shared/db/seed.ts"
  }
}
```

- [ ] **Step 3: Install server dependencies**

Run:

```powershell
npm install fastify @fastify/cors @fastify/helmet zod dotenv -w server
npm install -D typescript tsx vitest @types/node -w server
```

Expected: `server/package.json` lists the packages under `dependencies` and `devDependencies`. Also add `"@reelkix/shared": "*"` under `dependencies` in `server/package.json` (the workspace link), then run `npm install` from the root.

- [ ] **Step 4: Write** `server/tsconfig.json` **and** `server/tsconfig.build.json`

`server/tsconfig.json` (typecheck covers the Drizzle config too):

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": { "noEmit": true, "types": ["node"] },
  "include": ["src", "drizzle.config.ts", "vitest.config.ts"]
}
```

`server/tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": false
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts", "src/test/**"]
}
```

- [ ] **Step 5: Write** `server/vitest.config.ts` **and** `server/src/test/setup-env.ts`

`server/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup-env.ts"],
    fileParallelism: false,
  },
});
```

`server/src/test/setup-env.ts`:

```ts
import "dotenv/config";
```

`fileParallelism: false` keeps database tests from racing each other on the shared test database.

- [ ] **Step 6: Write** `server/.env.example` **and create your local** `.env`

`server/.env.example`:

```text
PORT=3000
CORS_ORIGIN=http://localhost:5173
DATABASE_URL=postgres://reelkix:reelkix@localhost:5432/reelkix
TEST_DATABASE_URL=postgres://reelkix:reelkix@localhost:5432/reelkix_test
```

Run: `Copy-Item server\.env.example server\.env`
Expected: `server/.env` exists. It is ignored by git.

- [ ] **Step 7: Write the failing test** `server/src/app.test.ts`

```ts
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

describe("GET /api/health", () => {
  const app = buildApp({ corsOrigin: "http://localhost:5173" });

  afterAll(async () => {
    await app.close();
  });

  it("returns status ok", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });
});
```

- [ ] **Step 8: Run the test to verify it fails**

Run: `npm test -w server`
Expected: FAIL with `Cannot find module './app.js'`.

- [ ] **Step 9: Write** `server/src/shared/middleware/error-handler.ts`

```ts
import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";

function statusOf(error: unknown): number {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  ) {
    return error.statusCode;
  }
  return 500;
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({ error: "VALIDATION_ERROR", issues: error.issues });
    }
    const statusCode = statusOf(error);
    if (statusCode >= 500) {
      app.log.error(error);
      return reply.status(500).send({ error: "INTERNAL_ERROR", message: "Something went wrong" });
    }
    const message = error instanceof Error ? error.message : "Request failed";
    return reply.status(statusCode).send({ error: "REQUEST_ERROR", message });
  });
}
```

- [ ] **Step 10: Write** `server/src/app.ts`

```ts
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import Fastify, { type FastifyInstance } from "fastify";
import { registerErrorHandler } from "./shared/middleware/error-handler.js";

export interface AppOptions {
  corsOrigin: string;
}

export function buildApp(options: AppOptions): FastifyInstance {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "test"
        ? false
        : {
            redact: [
              "req.headers.cookie",
              "req.headers.authorization",
              "*.password",
              "*.passwordHash",
            ],
          },
  });

  void app.register(helmet);
  void app.register(cors, { origin: options.corsOrigin });
  registerErrorHandler(app);

  app.get("/api/health", async () => ({ status: "ok" }));

  return app;
}
```

- [ ] **Step 11: Write** `server/src/config.ts` **and** `server/src/index.ts`

`server/src/config.ts`:

```ts
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
});

export const config = envSchema.parse(process.env);
```

`server/src/index.ts`:

```ts
import { buildApp } from "./app.js";
import { config } from "./config.js";

const app = buildApp({ corsOrigin: config.CORS_ORIGIN });
await app.listen({ port: config.PORT, host: "0.0.0.0" });
```

- [ ] **Step 12: Run the tests and typecheck**

Run: `npm test -w server`
Expected: 1 test PASS.

Run: `npm run typecheck`
Expected: exit code `0`.

- [ ] **Step 13: Manual check**

Run in one terminal: `npm run dev -w server`
Run in a second terminal: `Invoke-RestMethod http://localhost:3000/api/health`
Expected: `status` is `ok`. Stop the dev server with `Ctrl+C`.

- [ ] **Step 14: Commit**

```powershell
git add -A
git commit -m "feat(server): add Fastify app factory, config, and health route"
```

## Task 1.4: Database Schema, Migration, and Local PostgreSQL

**Files:**

- Create: `docker-compose.yml`, `server/drizzle.config.ts`, `server/src/shared/db/schema.ts`, `server/src/shared/db/client.ts`, `server/src/test/db.ts`, `server/src/shared/db/schema.test.ts`
- Generated: `server/drizzle/0000_*.sql` and `server/drizzle/meta/*`

**Interfaces:**

- Consumes: `@reelkix/shared` constants; `DATABASE_URL` and `TEST_DATABASE_URL` from `server/.env`
- Produces:
  - `schema.ts`: tables `users`, `products`, `quotations`; enums `productCategoryEnum`, `conditionTypeEnum`, `userRoleEnum`, `quotationStatusEnum`, `quotationSourceEnum`; types `NewProduct`, `ProductRow`
  - `client.ts`: `type Db`, `createDb(databaseUrl: string): { db: Db; close: () => Promise<void> }`
  - `test/db.ts`: `type TestDb`, `createTestDb(): Promise<TestDb>` (runs migrations on `TEST_DATABASE_URL`)

- [ ] **Step 1: Write** `docker-compose.yml` **at the repo root**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: reelkix
      POSTGRES_PASSWORD: reelkix
      POSTGRES_DB: reelkix
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

- [ ] **Step 2: Start PostgreSQL and create the test database**

Run:

```powershell
docker compose up -d
docker compose exec postgres psql -U reelkix -c "CREATE DATABASE reelkix_test;"
```

Expected: the container is `Up`. The `CREATE DATABASE` command prints `CREATE DATABASE`. If Docker Desktop is not installed, install it first, or use a free Neon dev database and put its URLs in `server/.env`.

- [ ] **Step 3: Install the Drizzle packages**

Run:

```powershell
npm install drizzle-orm postgres -w server
npm install -D drizzle-kit -w server
```

Expected: exit code `0`.

- [ ] **Step 4: Write the failing test** `server/src/shared/db/schema.test.ts`

```ts
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";

describe("database schema", () => {
  let ctx: TestDb;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("creates users, products, and quotations tables", async () => {
    const rows = await ctx.db.execute<{ table_name: string }>(sql`
      select table_name from information_schema.tables where table_schema = 'public'
    `);
    const tables = rows.map((row) => row.table_name);
    expect(tables).toEqual(expect.arrayContaining(["users", "products", "quotations"]));
  });

  it("stores price as integer cents and has a text slug column", async () => {
    const rows = await ctx.db.execute<{ column_name: string; data_type: string }>(sql`
      select column_name, data_type from information_schema.columns
      where table_name = 'products' and column_name in ('price_cents', 'slug')
    `);
    const byName = Object.fromEntries(rows.map((row) => [row.column_name, row.data_type]));
    expect(byName.price_cents).toBe("integer");
    expect(byName.slug).toBe("text");
  });
});
```

- [ ] **Step 5: Run the test to verify it fails**

Run: `npm test -w server`
Expected: FAIL because `createTestDb` cannot find `server/drizzle` migrations, or the `schema.test.ts` import errors.

- [ ] **Step 6: Write** `server/src/shared/db/schema.ts`

```ts
import {
  CONDITION_TYPES,
  PRODUCT_CATEGORIES,
  QUOTATION_SOURCES,
  QUOTATION_STATUSES,
  USER_ROLES,
  DEFAULT_CURRENCY,
} from "@reelkix/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const productCategoryEnum = pgEnum("product_category", PRODUCT_CATEGORIES);
export const conditionTypeEnum = pgEnum("condition_type", CONDITION_TYPES);
export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const quotationStatusEnum = pgEnum("quotation_status", QUOTATION_STATUSES);
export const quotationSourceEnum = pgEnum("quotation_source", QUOTATION_SOURCES);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").unique(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    brand: text("brand").notNull(),
    category: productCategoryEnum("category").notNull(),
    conditionType: conditionTypeEnum("condition_type").notNull(),
    factoryName: text("factory_name"),
    colorway: text("colorway"),
    sizeRange: text("size_range"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default(DEFAULT_CURRENCY),
    aliases: text("aliases")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    imageUrls: text("image_urls")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isAvailable: boolean("is_available").notNull().default(true),
    ...timestamps,
  },
  (table) => [check("products_price_cents_nonnegative", sql`${table.priceCents} >= 0`)],
);

export const quotations = pgTable("quotations", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  status: quotationStatusEnum("status").notNull(),
  source: quotationSourceEnum("source").notNull(),
  customerImageUrl: text("customer_image_url"),
  aiResult: jsonb("ai_result"),
  matchedProductId: uuid("matched_product_id").references(() => products.id),
  quotedModelName: text("quoted_model_name"),
  quotedFactoryName: text("quoted_factory_name"),
  quotedPriceCents: integer("quoted_price_cents"),
  preferredSize: text("preferred_size"),
  adminNotes: text("admin_notes"),
  quotedByUserId: uuid("quoted_by_user_id").references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  ...timestamps,
});

export type NewProduct = typeof products.$inferInsert;
export type ProductRow = typeof products.$inferSelect;
```

- [ ] **Step 7: Write** `server/src/shared/db/client.ts`

```ts
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type Db = PostgresJsDatabase<typeof schema>;

export function createDb(databaseUrl: string): { db: Db; close: () => Promise<void> } {
  const client = postgres(databaseUrl, { max: 10 });
  return {
    db: drizzle(client, { schema }),
    close: () => client.end(),
  };
}
```

- [ ] **Step 8: Write** `server/drizzle.config.ts`

```ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/shared/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
```

- [ ] **Step 9: Write** `server/src/test/db.ts`

```ts
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb, type Db } from "../shared/db/client.js";

export interface TestDb {
  db: Db;
  close: () => Promise<void>;
}

export function requireTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Copy server/.env.example to server/.env and run docker compose up -d.",
    );
  }
  return url;
}

export async function createTestDb(): Promise<TestDb> {
  const { db, close } = createDb(requireTestDatabaseUrl());
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
  return { db, close };
}
```

- [ ] **Step 10: Generate the first migration**

Run: `npm run build:shared` then `npm run db:generate -w server`
Expected: drizzle-kit reports one new migration and creates `server/drizzle/0000_*.sql` containing `CREATE TYPE "public"."product_category"` and `CREATE TABLE "products"`.

- [ ] **Step 11: Run the test to verify it passes**

Run: `npm test -w server`
Expected: schema tests PASS (2 tests in this file, 3 total with the health test).

- [ ] **Step 12: Commit**

```powershell
git add -A
git commit -m "feat(db): add Drizzle schema, initial migration, and local Postgres"
```

## Task 1.5: Generic Seed Data

**Files:**

- Create: `server/src/shared/db/seed-data.ts`, `server/src/shared/db/seed-catalogue.ts`, `server/src/shared/db/seed.ts`, `server/src/shared/db/seed-catalogue.test.ts`

**Interfaces:**

- Consumes: `products`, `NewProduct`, `Db` (Task 1.4)
- Produces:
  - `seedProducts: NewProduct[]` (8 rows)
  - `seedCatalogue(db: Db): Promise<number>`, idempotent by `slug`. It also resets seeded rows to their defaults, including `isAvailable: true`.

- [ ] **Step 1: Write the failing test** `server/src/shared/db/seed-catalogue.test.ts`

```ts
import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";
import { products } from "./schema.js";
import { seedCatalogue } from "./seed-catalogue.js";

describe("seedCatalogue", () => {
  let ctx: TestDb;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("inserts the generic catalogue and is idempotent on re-run", async () => {
    await seedCatalogue(ctx.db);
    await seedCatalogue(ctx.db);

    const [row] = await ctx.db.select({ value: count() }).from(products);
    expect(row?.value).toBe(8);
  });

  it("includes a replica shoe with a factory and an authentic basketball shoe", async () => {
    await seedCatalogue(ctx.db);

    const replica = await ctx.db
      .select()
      .from(products)
      .where(eq(products.slug, "stride-court-high-white-replica"));
    const authentic = await ctx.db
      .select()
      .from(products)
      .where(eq(products.slug, "vantor-hoop-pro-red-authentic"));

    expect(replica[0]?.conditionType).toBe("replica");
    expect(replica[0]?.factoryName).toBe("Factory A");
    expect(authentic[0]?.conditionType).toBe("authentic");
    expect(authentic[0]?.factoryName).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w server`
Expected: FAIL with `Cannot find module './seed-catalogue.js'`.

- [ ] **Step 3: Write** `server/src/shared/db/seed-data.ts`

```ts
import type { NewProduct } from "./schema.js";

export const seedProducts: NewProduct[] = [
  {
    sku: "STR-CH-001",
    slug: "stride-court-high-white-replica",
    name: "Stride Court High",
    brand: "Stride",
    category: "shoes",
    conditionType: "replica",
    factoryName: "Factory A",
    colorway: "White/Black",
    sizeRange: "US7 - US13",
    priceCents: 350000,
    aliases: ["court high", "stride court", "SCH"],
    isAvailable: true,
  },
  {
    slug: "stride-court-low-grey-replica",
    name: "Stride Court Low",
    brand: "Stride",
    category: "shoes",
    conditionType: "replica",
    factoryName: "Factory B",
    colorway: "Grey/Blue",
    priceCents: 300000,
    aliases: ["court low"],
    isAvailable: true,
  },
  {
    sku: "VNT-HP-101",
    slug: "vantor-hoop-pro-red-authentic",
    name: "Vantor Hoop Pro",
    brand: "Vantor",
    category: "shoes",
    conditionType: "authentic",
    factoryName: null,
    colorway: "Red/White",
    sizeRange: "EU36 - EU45",
    priceCents: 1250000,
    aliases: ["hoop pro", "vantor hoops"],
    isAvailable: true,
  },
  {
    slug: "vantor-hoop-pro-black-authentic",
    name: "Vantor Hoop Pro",
    brand: "Vantor",
    category: "shoes",
    conditionType: "authentic",
    factoryName: null,
    colorway: "Black",
    priceCents: 1299000,
    aliases: ["hoop pro black"],
    isAvailable: true,
  },
  {
    slug: "northline-essential-tee-black-replica",
    name: "Northline Essential Tee",
    brand: "Northline",
    category: "shirts",
    conditionType: "replica",
    factoryName: "Factory C",
    colorway: "Black",
    priceCents: 65000,
    aliases: ["essential tee", "tee"],
    isAvailable: true,
  },
  {
    slug: "northline-cargo-pants-khaki-authentic",
    name: "Northline Cargo Pants",
    brand: "Northline",
    category: "pants",
    conditionType: "authentic",
    factoryName: null,
    colorway: "Khaki",
    priceCents: 189000,
    aliases: ["cargo pants"],
    isAvailable: true,
  },
  {
    slug: "stride-shield-sunglasses-black-authentic",
    name: "Stride Shield Sunglasses",
    brand: "Stride",
    category: "sunglasses",
    conditionType: "authentic",
    factoryName: null,
    colorway: "Black",
    priceCents: 95000,
    aliases: ["shield shades"],
    isAvailable: true,
  },
  {
    slug: "northline-classic-zip-hoodie-navy-replica",
    name: "Classic Zip Hoodie",
    brand: "Northline",
    category: "apparel_other",
    conditionType: "replica",
    factoryName: "Factory C",
    colorway: "Navy",
    priceCents: 120000,
    aliases: ["zip hoodie"],
    isAvailable: true,
  },
];
```

- [ ] **Step 4: Write** `server/src/shared/db/seed-catalogue.ts`

```ts
import { products } from "./schema.js";
import type { Db } from "./client.js";
import { seedProducts } from "./seed-data.js";

export async function seedCatalogue(db: Db): Promise<number> {
  for (const product of seedProducts) {
    await db
      .insert(products)
      .values(product)
      .onConflictDoUpdate({ target: products.slug, set: product });
  }
  return seedProducts.length;
}
```

- [ ] **Step 5: Write** `server/src/shared/db/seed.ts`

```ts
import { config } from "../../config.js";
import { createDb } from "./client.js";
import { seedCatalogue } from "./seed-catalogue.js";

const { db, close } = createDb(config.DATABASE_URL);
const count = await seedCatalogue(db);
console.log(`Seeded ${count} products`);
await close();
```

- [ ] **Step 6: Run the tests**

Run: `npm test -w server`
Expected: all server tests PASS, including the 2 seed tests.

- [ ] **Step 7: Seed the development database**

Run: `npm run db:migrate -w server` then `npm run db:seed -w server`
Expected: `Seeded 8 products`. Running the seed a second time still prints `Seeded 8 products`, and `docker compose exec postgres psql -U reelkix -d reelkix -c "select count(*) from products;"` returns `8`.

- [ ] **Step 8: Commit**

```powershell
git add -A
git commit -m "feat(db): add idempotent generic seed catalogue"
```

## Task 1.6: Catalogue Module (Repository, Service, Routes)

**Files:**

- Create: `server/src/modules/catalogue/catalogue.repository.ts`, `server/src/modules/catalogue/catalogue.service.ts`, `server/src/modules/catalogue/catalogue.routes.ts`, `server/src/modules/catalogue/catalogue.service.test.ts`, `server/src/modules/catalogue/catalogue.routes.test.ts`
- Modify: `server/src/app.ts` (accept `catalogue`), `server/src/index.ts` (wire the database)

**Interfaces:**

- Consumes: `Db`, `createDb`, `products` (Task 1.4); `productListQuerySchema`, `Product`, `ProductListQuery`, `ProductListResponse` (Task 1.2); `seedCatalogue` (Task 1.5)
- Produces:
  - `CatalogueService`: `listProducts(query: ProductListQuery): Promise<ProductListResponse>`, `getProduct(id: string): Promise<Product | null>`
  - `createCatalogueService(db: Db): CatalogueService`
  - `registerCatalogueRoutes(app: FastifyInstance, service: CatalogueService): void`
  - Routes: `GET /api/products`, `GET /api/products/:id`

- [ ] **Step 1: Write the failing service test** `server/src/modules/catalogue/catalogue.service.test.ts`

```ts
import { eq } from "drizzle-orm";
import type { ProductListQuery } from "@reelkix/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";
import { products } from "../../shared/db/schema.js";
import { seedCatalogue } from "../../shared/db/seed-catalogue.js";
import { createCatalogueService, type CatalogueService } from "./catalogue.service.js";

const query = (overrides: Partial<ProductListQuery> = {}): ProductListQuery => ({
  page: 1,
  limit: 24,
  ...overrides,
});

describe("catalogue service", () => {
  let ctx: TestDb;
  let service: CatalogueService;

  beforeAll(async () => {
    ctx = await createTestDb();
    service = createCatalogueService(ctx.db);
  });

  beforeEach(async () => {
    await seedCatalogue(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("lists only available products", async () => {
    await ctx.db
      .update(products)
      .set({ isAvailable: false })
      .where(eq(products.slug, "stride-court-high-white-replica"));

    const result = await service.listProducts(query());
    expect(result.total).toBe(7);
    expect(result.items.some((p) => p.slug === "stride-court-high-white-replica")).toBe(false);
  });

  it("filters by category and condition type", async () => {
    const result = await service.listProducts(query({ category: "shoes", conditionType: "authentic" }));
    expect(result.items.length).toBeGreaterThan(0);
    for (const product of result.items) {
      expect(product.category).toBe("shoes");
      expect(product.conditionType).toBe("authentic");
    }
  });

  it("searches names and colorways", async () => {
    const result = await service.listProducts(query({ q: "Grey" }));
    expect(result.items.map((p) => p.slug)).toEqual(["stride-court-low-grey-replica"]);
  });

  it("searches aliases", async () => {
    const result = await service.listProducts(query({ q: "shield shades" }));
    expect(result.items.map((p) => p.slug)).toEqual(["stride-shield-sunglasses-black-authentic"]);
  });

  it("filters by brand case-insensitively", async () => {
    const result = await service.listProducts(query({ brand: "vantor" }));
    expect(result.items.every((p) => p.brand === "Vantor")).toBe(true);
    expect(result.total).toBe(2);
  });

  it("filters by price range in cents", async () => {
    const result = await service.listProducts(query({ minPriceCents: 100000, maxPriceCents: 200000 }));
    for (const product of result.items) {
      expect(product.priceCents).toBeGreaterThanOrEqual(100000);
      expect(product.priceCents).toBeLessThanOrEqual(200000);
    }
  });

  it("paginates without overlapping pages", async () => {
    const first = await service.listProducts(query({ limit: 2, page: 1 }));
    const second = await service.listProducts(query({ limit: 2, page: 2 }));
    expect(first.total).toBe(8);
    expect(first.items).toHaveLength(2);
    const firstIds = new Set(first.items.map((p) => p.id));
    expect(second.items.some((p) => firstIds.has(p.id))).toBe(false);
  });

  it("returns a product by id and null for an unavailable or unknown id", async () => {
    const [row] = await ctx.db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, "vantor-hoop-pro-red-authentic"));
    if (!row) throw new Error("Seed product missing");

    const found = await service.getProduct(row.id);
    expect(found?.slug).toBe("vantor-hoop-pro-red-authentic");

    expect(await service.getProduct("00000000-0000-4000-8000-000000000000")).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w server`
Expected: FAIL with `Cannot find module './catalogue.service.js'`.

- [ ] **Step 3: Write** `server/src/modules/catalogue/catalogue.repository.ts`

This file is internal to the catalogue module. Other modules must not import it.

```ts
import { and, asc, count, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import type { ProductListQuery } from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import { products, type ProductRow } from "../../shared/db/schema.js";

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function buildProductFilters(query: ProductListQuery): SQL[] {
  const filters: SQL[] = [eq(products.isAvailable, true)];

  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const searchCondition = or(
      ilike(products.name, pattern),
      ilike(products.sku, pattern),
      ilike(products.brand, pattern),
      ilike(products.colorway, pattern),
      sql`array_to_string(${products.aliases}, ' ') ilike ${pattern}`,
    );
    if (searchCondition) filters.push(searchCondition);
  }
  if (query.category) filters.push(eq(products.category, query.category));
  if (query.conditionType) filters.push(eq(products.conditionType, query.conditionType));
  if (query.brand) filters.push(sql`lower(${products.brand}) = lower(${query.brand})`);
  if (query.minPriceCents !== undefined) filters.push(gte(products.priceCents, query.minPriceCents));
  if (query.maxPriceCents !== undefined) filters.push(lte(products.priceCents, query.maxPriceCents));

  return filters;
}

export async function findProducts(
  db: Db,
  query: ProductListQuery,
): Promise<{ items: ProductRow[]; total: number }> {
  const where = and(...buildProductFilters(query));
  const offset = (query.page - 1) * query.limit;

  const [items, totals] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      .orderBy(asc(products.brand), asc(products.name), asc(products.id))
      .limit(query.limit)
      .offset(offset),
    db.select({ total: count() }).from(products).where(where),
  ]);

  return { items, total: totals[0]?.total ?? 0 };
}

export async function findProductById(db: Db, id: string): Promise<ProductRow | null> {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.isAvailable, true)))
    .limit(1);
  return row ?? null;
}
```

- [ ] **Step 4: Write** `server/src/modules/catalogue/catalogue.service.ts`

```ts
import type { Product, ProductListQuery, ProductListResponse } from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import type { ProductRow } from "../../shared/db/schema.js";
import { findProductById, findProducts } from "./catalogue.repository.js";

export interface CatalogueService {
  listProducts(query: ProductListQuery): Promise<ProductListResponse>;
  getProduct(id: string): Promise<Product | null>;
}

function toPublicProduct(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    conditionType: row.conditionType,
    factoryName: row.factoryName,
    colorway: row.colorway,
    sizeRange: row.sizeRange,
    priceCents: row.priceCents,
    currency: row.currency,
    aliases: row.aliases,
    imageUrls: row.imageUrls,
    isAvailable: row.isAvailable,
  };
}

export function createCatalogueService(db: Db): CatalogueService {
  return {
    async listProducts(query) {
      const { items, total } = await findProducts(db, query);
      return {
        items: items.map(toPublicProduct),
        page: query.page,
        limit: query.limit,
        total,
      };
    },
    async getProduct(id) {
      const row = await findProductById(db, id);
      return row ? toPublicProduct(row) : null;
    },
  };
}
```

- [ ] **Step 5: Run the service tests to verify they pass**

Run: `npm test -w server -- catalogue.service`
Expected: 7 tests PASS.

- [ ] **Step 6: Write the failing route test** `server/src/modules/catalogue/catalogue.routes.test.ts`

```ts
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { seedCatalogue } from "../../shared/db/seed-catalogue.js";
import { createCatalogueService } from "./catalogue.service.js";
import type { FastifyInstance } from "fastify";

describe("catalogue routes", () => {
  let ctx: TestDb;
  let app: FastifyInstance;

  beforeAll(async () => {
    ctx = await createTestDb();
    await seedCatalogue(ctx.db);
    app = buildApp({
      corsOrigin: "http://localhost:5173",
      catalogue: createCatalogueService(ctx.db),
    });
  });

  afterAll(async () => {
    await app.close();
    await ctx.close();
  });

  it("GET /api/products returns a paginated list", async () => {
    const response = await app.inject({ method: "GET", url: "/api/products?category=shoes" });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ items: unknown[]; total: number }>();
    expect(body.items.length).toBe(body.total);
    expect(body.total).toBe(4);
  });

  it("GET /api/products returns 400 for a non-numeric price filter", async () => {
    const response = await app.inject({ method: "GET", url: "/api/products?minPriceCents=abc" });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "VALIDATION_ERROR" });
  });

  it("GET /api/products/:id returns 400 for a non-UUID id", async () => {
    const response = await app.inject({ method: "GET", url: "/api/products/not-a-uuid" });
    expect(response.statusCode).toBe(400);
  });

  it("GET /api/products/:id returns 404 for an unknown product", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/products/00000000-0000-4000-8000-000000000000",
    });
    expect(response.statusCode).toBe(404);
  });
});
```

- [ ] **Step 7: Run the route test to verify it fails**

Run: `npm test -w server -- catalogue.routes`
Expected: FAIL because `buildApp` does not accept `catalogue` yet.

- [ ] **Step 8: Write** `server/src/modules/catalogue/catalogue.routes.ts`

```ts
import type { FastifyInstance } from "fastify";
import { productListQuerySchema } from "@reelkix/shared";
import { z } from "zod";
import type { CatalogueService } from "./catalogue.service.js";

const idParamsSchema = z.object({ id: z.string().uuid() });

export function registerCatalogueRoutes(app: FastifyInstance, service: CatalogueService): void {
  app.get("/api/products", async (request) => {
    const query = productListQuerySchema.parse(request.query);
    return service.listProducts(query);
  });

  app.get("/api/products/:id", async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const product = await service.getProduct(id);
    if (!product) {
      return reply.status(404).send({ error: "NOT_FOUND", message: "Product not found" });
    }
    return product;
  });
}
```

- [ ] **Step 9: Update** `server/src/app.ts` **and** `server/src/index.ts`

`server/src/app.ts`:

```ts
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { sql } from "drizzle-orm";
import Fastify, { type FastifyInstance } from "fastify";
import type { Db } from "./shared/db/client.js";
import { registerErrorHandler } from "./shared/middleware/error-handler.js";
import type { CatalogueService } from "./modules/catalogue/catalogue.service.js";
import { registerCatalogueRoutes } from "./modules/catalogue/catalogue.routes.js";

export interface AppOptions {
  corsOrigin: string;
  db?: Db;
  catalogue?: CatalogueService;
}

export function buildApp(options: AppOptions): FastifyInstance {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "test"
        ? false
        : {
            redact: [
              "req.headers.cookie",
              "req.headers.authorization",
              "*.password",
              "*.passwordHash",
            ],
          },
  });

  void app.register(helmet);
  void app.register(cors, { origin: options.corsOrigin });
  registerErrorHandler(app);

  app.get("/api/health", async () => ({ status: "ok" }));

  if (options.db) {
    const db = options.db;
    app.get("/api/health/ready", async (_request, reply) => {
      try {
        await db.execute(sql`select 1`);
        return { status: "ok", db: "ok" };
      } catch (error) {
        app.log.error(error, "Database readiness check failed");
        return reply.status(503).send({ status: "error", db: "unreachable" });
      }
    });
  }

  if (options.catalogue) {
    registerCatalogueRoutes(app, options.catalogue);
  }

  return app;
}
```

`server/src/index.ts`:

```ts
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { createCatalogueService } from "./modules/catalogue/catalogue.service.js";
import { createDb } from "./shared/db/client.js";

const { db, close } = createDb(config.DATABASE_URL);
const app = buildApp({
  corsOrigin: config.CORS_ORIGIN,
  db,
  catalogue: createCatalogueService(db),
});
app.addHook("onClose", async () => {
  await close();
});

await app.listen({ port: config.PORT, host: "0.0.0.0" });
```

- [ ] **Step 10: Run all server tests and typecheck**

Run: `npm test -w server`
Expected: all server tests PASS (health, schema, seed, 7 service tests, 4 route tests).

Run: `npm run typecheck`
Expected: exit code `0`.

- [ ] **Step 11: Manual check**

Run `npm run dev -w server`, then in a second terminal run `Invoke-RestMethod "http://localhost:3000/api/products?category=shoes"`.
Expected: `total` is `4`. Stop the server with `Ctrl+C`.

- [ ] **Step 12: Commit**

```powershell
git add -A
git commit -m "feat(catalogue): add product listing and detail API with tests"
```

## Task 1.7: Client Skeleton (Vite, React, Tailwind, Routing)

**Files:**

- Create: `client/package.json`, `client/tsconfig.json`, `client/vite.config.ts`, `client/index.html`, `client/.env.example`, `client/src/main.tsx`, `client/src/index.css`, `client/src/App.tsx`, `client/src/pages/NotFoundPage.tsx`
- Modify: root `package.json` (workspaces becomes `["shared", "server", "client"]`), root `eslint.config.js` (adds React Hooks rules for the client)

**Interfaces:**

- Consumes: `@reelkix/shared` (Task 1.2)
- Produces: `App` component with a sticky mobile header and routes; Vite dev server on port 5173 that proxies `/api` to `http://localhost:3000`

- [ ] **Step 1: Add** `client` **to root workspaces**

In root `package.json`, change `"workspaces": ["shared", "server"]` to `"workspaces": ["shared", "server", "client"]`.

- [ ] **Step 2: Write** `client/package.json`

```json
{
  "name": "@reelkix/client",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

- [ ] **Step 3: Install client dependencies**

Run:

```powershell
npm install react react-dom react-router-dom zod @reelkix/shared -w client
npm install -D vite @vitejs/plugin-react tailwindcss @tailwindcss/vite @types/react @types/react-dom vitest -w client
```

Expected: exit code `0`. `client/package.json` lists React 19, Vite 6 or newer, and Tailwind v4.

- [ ] **Step 4: Write** `client/tsconfig.json`

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "noEmit": true,
    "isolatedModules": true,
    "types": ["vite/client"]
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 5: Write** `client/vite.config.ts`**,** `client/index.html`**, and** `client/.env.example`

`client/vite.config.ts`:

```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { "/api": "http://localhost:3000" },
  },
});
```

`client/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>reelkix</title>
  </head>
  <body class="bg-neutral-50 text-neutral-900">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`client/.env.example`:

```text
# Leave empty in development. The Vite proxy forwards /api to localhost:3000.
# Set to the deployed API origin in production, for example https://reelkix-api.onrender.com
VITE_API_URL=
```

- [ ] **Step 6: Write** `client/src/index.css`**,** `client/src/main.tsx`**, and** `client/src/App.tsx`

`client/src/index.css`:

```css
@import "tailwindcss";
```

`client/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root is missing from index.html");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

`client/src/App.tsx`:

```tsx
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
  return (
    <BrowserRouter>
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between p-4">
          <Link to="/" className="text-lg font-bold tracking-tight">
            reelkix
          </Link>
        </nav>
      </header>
      <main className="min-h-screen">
        <Routes>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
```

`client/src/pages/NotFoundPage.tsx`:

```tsx
import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-6xl p-4">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <Link to="/" className="mt-2 inline-block underline">
        Back to catalogue
      </Link>
    </section>
  );
}
```

- [ ] **Step 7: Add the React Hooks lint rules**

In root `eslint.config.js`, add the import and a config block. The file becomes:

```js
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/drizzle/**", "**/coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    files: ["client/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
);
```

- [ ] **Step 8: Verify**

Run: `npm run typecheck` then `npm run build -w client`
Expected: both exit code `0`. `client/dist/` is created.

Run: `npm run dev -w client`, then open `http://localhost:5173` in a browser.
Expected: the reelkix header appears. Visiting `http://localhost:5173/anything` shows "Page not found". Stop with `Ctrl+C`.

- [ ] **Step 9: Commit**

```powershell
git add -A
git commit -m "feat(client): scaffold React, Vite, Tailwind, and routing shell"
```

## Task 1.8: Mobile-First Public Catalogue UI

**Files:**

- Create: `client/src/lib/api.ts`, `client/src/lib/format.ts`, `client/src/lib/format.test.ts`, `client/src/lib/catalogue-query.ts`, `client/src/lib/catalogue-query.test.ts`, `client/src/hooks/useAsync.ts`, `client/src/hooks/useProducts.ts`, `client/src/components/ProductCard.tsx`, `client/src/components/FilterBar.tsx`, `client/src/pages/CataloguePage.tsx`, `client/src/pages/ProductDetailPage.tsx`
- Modify: `client/src/App.tsx` (add catalogue and detail routes)

**Interfaces:**

- Consumes: `productListResponseSchema`, `productSchema`, `productListQuerySchema`, `PRODUCT_CATEGORIES`, `CONDITION_TYPES`, `Product`, `ProductListQuery` (Task 1.2); the `/api/products` endpoints (Task 1.6)
- Produces:
  - `fetchProducts(query: ProductListQuery, signal?: AbortSignal): Promise<ProductListResponse>`
  - `fetchProduct(id: string, signal?: AbortSignal): Promise<Product | null>`
  - `catalogueQueryFromParams(params: URLSearchParams): ProductListQuery`
  - `formatPrice(priceCents: number, currency: string): string`
  - `useAsync`, `useProducts(searchString: string)`, `useProduct(id: string)`

- [ ] **Step 1: Write the failing test** `client/src/lib/format.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { formatPrice } from "./format";

describe("formatPrice", () => {
  it("formats centavos as pesos without decimals", () => {
    expect(formatPrice(350000, "PHP")).toContain("3,500");
  });

  it("formats zero", () => {
    expect(formatPrice(0, "PHP")).toContain("0");
  });
});
```

- [ ] **Step 2: Write the failing test** `client/src/lib/catalogue-query.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { catalogueQueryFromParams } from "./catalogue-query";

describe("catalogueQueryFromParams", () => {
  it("parses valid filters from the URL", () => {
    const query = catalogueQueryFromParams(new URLSearchParams("category=shoes&page=2"));
    expect(query).toEqual({ category: "shoes", page: 2, limit: 24 });
  });

  it("falls back to defaults when a parameter is invalid", () => {
    const query = catalogueQueryFromParams(new URLSearchParams("category=hats"));
    expect(query).toEqual({ page: 1, limit: 24 });
  });
});
```

- [ ] **Step 3: Run the client tests to verify they fail**

Run: `npm test -w client`
Expected: FAIL with `Cannot find module './format'` and `Cannot find module './catalogue-query'`.

- [ ] **Step 4: Write** `client/src/lib/format.ts` **and** `client/src/lib/catalogue-query.ts`

`client/src/lib/format.ts`:

```ts
export function formatPrice(priceCents: number, currency: string): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}
```

`client/src/lib/catalogue-query.ts`:

```ts
import { productListQuerySchema, type ProductListQuery } from "@reelkix/shared";

export function catalogueQueryFromParams(params: URLSearchParams): ProductListQuery {
  const parsed = productListQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : productListQuerySchema.parse({});
}
```

- [ ] **Step 5: Run the client tests to verify they pass**

Run: `npm test -w client`
Expected: 4 tests PASS.

- [ ] **Step 6: Write** `client/src/lib/api.ts`

```ts
import {
  productListResponseSchema,
  productSchema,
  type Product,
  type ProductListQuery,
  type ProductListResponse,
} from "@reelkix/shared";

const baseUrl = import.meta.env.VITE_API_URL ?? "";

async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export async function fetchProducts(
  query: ProductListQuery,
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const body = await getJson(`/api/products?${params.toString()}`, signal);
  return productListResponseSchema.parse(body);
}

export async function fetchProduct(id: string, signal?: AbortSignal): Promise<Product | null> {
  const body = await getJson(`/api/products/${encodeURIComponent(id)}`, signal);
  return body === null ? null : productSchema.parse(body);
}
```

- [ ] **Step 7: Write** `client/src/hooks/useAsync.ts`**,** `client/src/hooks/useProducts.ts`

`client/src/hooks/useAsync.ts`:

```ts
import { useEffect, useState } from "react";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

export function useAsync<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : "Something went wrong";
        setState({ status: "error", message });
      });

    return () => controller.abort();
    // The caller controls the dependency list, so the lint rule is disabled for this hook only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
```

`client/src/hooks/useProducts.ts`:

```ts
import { fetchProduct, fetchProducts } from "../lib/api";
import { catalogueQueryFromParams } from "../lib/catalogue-query";
import { useAsync } from "./useAsync";

export function useProducts(searchString: string) {
  return useAsync(
    (signal) => fetchProducts(catalogueQueryFromParams(new URLSearchParams(searchString)), signal),
    [searchString],
  );
}

export function useProduct(id: string) {
  return useAsync((signal) => fetchProduct(id, signal), [id]);
}
```

- [ ] **Step 8: Write the UI components and pages**

`client/src/components/ProductCard.tsx`:

```tsx
import type { Product } from "@reelkix/shared";
import { Link } from "react-router-dom";
import { formatPrice } from "../lib/format";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="block overflow-hidden rounded-xl border border-neutral-200 bg-white"
    >
      <div className="aspect-square bg-neutral-100" aria-hidden="true" />
      <div className="space-y-1 p-3">
        <p className="text-xs uppercase tracking-wide text-neutral-500">{product.brand}</p>
        <h2 className="line-clamp-2 text-sm font-semibold">{product.name}</h2>
        <p className="text-xs text-neutral-600">
          {product.conditionType === "replica" ? "Replica" : "Authentic"}
          {product.factoryName ? ` · ${product.factoryName}` : ""}
        </p>
        <p className="font-bold">{formatPrice(product.priceCents, product.currency)}</p>
      </div>
    </Link>
  );
}
```

`client/src/components/FilterBar.tsx`:

```tsx
import { CONDITION_TYPES, PRODUCT_CATEGORIES } from "@reelkix/shared";
import { useSearchParams, type FormEvent } from "react-router-dom";

const TEXT_FIELDS = ["q", "brand"] as const;
const SELECT_FIELDS = ["category", "conditionType"] as const;

export function FilterBar() {
  const [searchParams, setSearchParams] = useSearchParams();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();

    for (const key of [...TEXT_FIELDS, ...SELECT_FIELDS]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }

    const minPesos = Number(form.get("minPesos"));
    const maxPesos = Number(form.get("maxPesos"));
    if (minPesos > 0) next.set("minPriceCents", String(Math.round(minPesos * 100)));
    if (maxPesos > 0) next.set("maxPriceCents", String(Math.round(maxPesos * 100)));

    setSearchParams(next);
  }

  const minCents = Number(searchParams.get("minPriceCents") ?? 0);
  const maxCents = Number(searchParams.get("maxPriceCents") ?? 0);

  return (
    <form
      onSubmit={onSubmit}
      className="grid grid-cols-2 gap-2 rounded-xl bg-white p-3 md:grid-cols-6"
    >
      <input
        name="q"
        placeholder="Search shoes, colorway, alias"
        defaultValue={searchParams.get("q") ?? ""}
        className="col-span-2 rounded-lg border border-neutral-300 p-2 md:col-span-2"
      />
      <select
        name="category"
        defaultValue={searchParams.get("category") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      >
        <option value="">All categories</option>
        {PRODUCT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category.replace("_", " ")}
          </option>
        ))}
      </select>
      <select
        name="conditionType"
        defaultValue={searchParams.get("conditionType") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      >
        <option value="">Any condition</option>
        {CONDITION_TYPES.map((condition) => (
          <option key={condition} value={condition}>
            {condition}
          </option>
        ))}
      </select>
      <input
        name="brand"
        placeholder="Brand"
        defaultValue={searchParams.get("brand") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      />
      <div className="flex gap-2">
        <input
          name="minPesos"
          type="number"
          min={0}
          placeholder="Min ₱"
          defaultValue={minCents ? minCents / 100 : ""}
          className="w-full rounded-lg border border-neutral-300 p-2"
        />
        <input
          name="maxPesos"
          type="number"
          min={0}
          placeholder="Max ₱"
          defaultValue={maxCents ? maxCents / 100 : ""}
          className="w-full rounded-lg border border-neutral-300 p-2"
        />
      </div>
      <button type="submit" className="rounded-lg bg-neutral-900 p-2 font-semibold text-white">
        Apply
      </button>
    </form>
  );
}
```

`client/src/pages/CataloguePage.tsx`:

```tsx
import { useSearchParams } from "react-router-dom";
import { FilterBar } from "../components/FilterBar";
import { ProductCard } from "../components/ProductCard";
import { useProducts } from "../hooks/useProducts";

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useProducts(searchParams.toString());

  function goToPage(page: number) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next);
  }

  return (
    <section className="mx-auto max-w-6xl space-y-4 p-4">
      <FilterBar />

      {state.status === "loading" && <p role="status">Loading products…</p>}
      {state.status === "error" && <p role="alert">{state.message}</p>}

      {state.status === "ready" && state.data.items.length === 0 && (
        <p>No products match your filters.</p>
      )}

      {state.status === "ready" && state.data.items.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {state.data.items.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
          <nav aria-label="Pagination" className="flex items-center justify-between">
            <button
              type="button"
              disabled={state.data.page <= 1}
              onClick={() => goToPage(state.data.page - 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {state.data.page} of {Math.max(1, Math.ceil(state.data.total / state.data.limit))}
            </span>
            <button
              type="button"
              disabled={state.data.page * state.data.limit >= state.data.total}
              onClick={() => goToPage(state.data.page + 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
```

`client/src/pages/ProductDetailPage.tsx`:

```tsx
import { useParams, Link } from "react-router-dom";
import { useProduct } from "../hooks/useProducts";
import { formatPrice } from "../lib/format";

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const state = useProduct(id);

  if (state.status === "loading") return <p className="p-4" role="status">Loading…</p>;
  if (state.status === "error") return <p className="p-4" role="alert">{state.message}</p>;
  if (!state.data) {
    return (
      <section className="p-4">
        <p>Product not found.</p>
        <Link to="/" className="underline">Back to catalogue</Link>
      </section>
    );
  }

  const product = state.data;
  return (
    <article className="mx-auto max-w-3xl space-y-4 p-4">
      <Link to="/" className="text-sm underline">Back to catalogue</Link>
      <div className="aspect-square rounded-xl bg-neutral-100" aria-hidden="true" />
      <p className="text-xs uppercase tracking-wide text-neutral-500">{product.brand}</p>
      <h1 className="text-2xl font-bold">{product.name}</h1>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-neutral-500">SKU</dt>
        <dd>{product.sku ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Condition</dt>
        <dd className="capitalize">{product.conditionType}</dd>
        <dt className="text-neutral-500">Factory</dt>
        <dd>{product.factoryName ?? "Not applicable"}</dd>
        <dt className="text-neutral-500">Colorway</dt>
        <dd>{product.colorway ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Size Range</dt>
        <dd>{product.sizeRange ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Category</dt>
        <dd className="capitalize">{product.category.replace("_", " ")}</dd>
      </dl>
      <p className="text-2xl font-bold">{formatPrice(product.priceCents, product.currency)}</p>
      <button
        type="button"
        disabled
        className="w-full rounded-xl bg-neutral-300 p-3 font-semibold text-neutral-600"
      >
        Request quote (available in Phase 3)
      </button>
    </article>
  );
}
```

- [ ] **Step 9: Wire the routes in** `client/src/App.tsx`

Replace the `<Routes>` block and add imports:

```tsx
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { CataloguePage } from "./pages/CataloguePage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { NotFoundPage } from "./pages/NotFoundPage";

// ...inside <main>:
<Routes>
  <Route path="/" element={<CataloguePage />} />
  <Route path="/products/:id" element={<ProductDetailPage />} />
  <Route path="*" element={<NotFoundPage />} />
</Routes>
```

- [ ] **Step 10: Run the full verification from the repo root**

Run: `npm run typecheck`
Expected: exit code `0`.

Run: `npm run lint`
Expected: exit code `0`.

Run: `npm test`
Expected: all shared, server, and client tests PASS.

- [ ] **Step 11: Manual end-to-end check on a phone-sized viewport**

Start the database (`docker compose up -d`), then run `npm run dev` from the repo root. Open `http://localhost:5173` and set browser devtools to a 390px-wide viewport.

Expected:

- 8 seeded products appear in a 2-column grid.
- Choosing category `shoes` and pressing Apply shows 4 products.
- Tapping a product opens its detail page with price, factory, and colorway. The disabled "Request quote" button is visible.
- Refreshing a filtered URL keeps the filters.

- [ ] **Step 12: Commit**

```powershell
git add -A
git commit -m "feat(catalogue-ui): add mobile-first catalogue, filters, and product detail"
```

## Task 1.9: Local Setup README

**Files:**

- Create: `README.md`

**Interfaces:**

- Consumes: root scripts (`dev`, `typecheck`, `lint`, `test`), `docker-compose.yml`, `server/.env.example`, `client/.env.example`
- Produces: developer quickstart documentation for running `reelkix` locally

- [ ] **Step 1: Write** `README.md` **with local setup & run instructions**
  - Prerequisites (Node.js 20.11+, npm 10+, Docker Desktop).
  - Step-by-step setup: `npm install`, `Copy-Item server\.env.example server\.env`, `docker compose up -d`, create `reelkix_test` DB, `npm run db:migrate -w server`, `npm run db:seed -w server`, `npm run dev`.
  - Verification commands: `npm run typecheck`, `npm run lint`, `npm test`.
  - Local URLs (`http://localhost:5173` client, `http://localhost:3000/api/health` and `/api/health/ready` server).
- [ ] **Step 2: Commit**

```powershell
git add README.md
git commit -m "docs: add local setup and run instructions to README"
```

## Phase 1 Done When

- All 9 tasks are committed in order on the local `main` branch.
- `npm run typecheck`, `npm run lint`, and `npm test` pass from the repo root.
- The manual check in Task 1.8 Step 11 passes on a phone-sized viewport.

---

# Phase 2: AI Vision Scan & Product Matching

**Goal:** A customer can take a photo with the front or back camera, or pick one from the gallery. The server identifies the item with a `VisionProvider` (Gemini free tier), and the result is matched against `products`.

**Architecture:** `vision` module owns the `VisionProvider` interface, the `ProductMatcher`, and the scan route. It depends on `storage` and `catalogue` only through their service interfaces. Gemini returns JSON that is validated with Zod before use.

**Tech Stack additions:** `@fastify/multipart`, `@fastify/rate-limit`, `file-type` (checks real image bytes, not just the claimed MIME type), `@google/genai` (Gemini SDK), `@aws-sdk/client-s3` (Cloudflare R2 is S3-compatible).

**Expansion note:** Expand each task below into bite-sized steps (test first, then code, then verify, then commit) at the start of Phase 2.

### Task 2.1: Shared Vision Schemas

**Files:** Create `shared/src/schemas/vision.ts`, `shared/src/schemas/vision.test.ts`. Modify `shared/src/index.ts`.
**Interfaces:** Produces `visionResultSchema` (`category`, `brand`, `modelName`, `colorway`, `confidenceLevel: "high" | "medium" | "low"`, `reasoning` max 500 chars, `topCandidates` max 3 strings), `type VisionResult`, `scanResponseSchema`.

- [ ] Test first: accepts a valid sample; rejects `confidenceLevel: "95%"`; rejects more than 3 `topCandidates`.
- [ ] Implement with Zod. Export from `index.ts`. Run `npm run build:shared` and `npm test -w shared`.

### Task 2.2: Storage Adapter

**Files:** Create `server/src/shared/storage/storage.interface.ts`, `local-disk.storage.ts`, `s3-compatible.storage.ts`, `storage.factory.ts`, and tests `local-disk.storage.test.ts`. Modify `server/src/config.ts` (add `STORAGE_DRIVER: "local" | "r2"`, `STORAGE_PUBLIC_BASE_URL`, and R2 credentials as optional strings). Modify `server/src/app.ts` to register `@fastify/static` serving `server/uploads/` under the `/uploads/` URL prefix when `STORAGE_DRIVER=local`.
**Interfaces:** `StorageAdapter.uploadImage(input: { buffer: Buffer; mimeType: "image/jpeg" | "image/png" | "image/webp"; prefix: string }): Promise<{ key: string; url: string }>`.

- [ ] Test first: local adapter writes into a temp `uploads/` folder and returns a URL under `STORAGE_PUBLIC_BASE_URL`; an unsupported MIME type throws; `GET /uploads/<key>` returns `200` with the image bytes and `Content-Type` set; path traversal keys such as `../secret` return `404`.
- [ ] Implement local adapter and R2 adapter. Register `@fastify/static` (root: `server/uploads/`, prefix: `/uploads/`) only when `STORAGE_DRIVER=local`, so local files are served to the browser in development. The R2 adapter is tested with a stubbed S3 client. `uploads/` is already in `.gitignore`.

### Task 2.3: VisionProvider, Gemini Adapter, and Mock

**Files:** Create `server/src/modules/vision/vision.provider.ts`, `gemini.vision-provider.ts`, `mock.vision-provider.ts`, `vision-prompt.ts`, and tests for each.
**Interfaces:** `VisionProvider.identify(input: { buffer: Buffer; mimeType: string }): Promise<VisionResult>`. Throws `VisionParseError` when the model output fails Zod.

- [ ] Test first: mock returns the configured result; Gemini adapter, with an injected stub client, returns a parsed result for valid JSON; invalid JSON or a missing field throws `VisionParseError`.
- [ ] Implement. Gemini calls use `responseMimeType: "application/json"` and a prompt that asks for the `visionResultSchema` shape only. Log Gemini latency and errors via Pino structured logs. Select the provider from `VISION_PROVIDER` (`gemini` or `mock`) in `config.ts`.

### Task 2.4: Product Matcher with pg_trgm

**Files:** Create a custom migration with `npx drizzle-kit generate --custom --name=enable_pg_trgm` (edit the generated SQL to contain `CREATE EXTENSION IF NOT EXISTS pg_trgm;`). Create `server/src/modules/vision/product-matcher.service.ts` and `product-matcher.service.test.ts`.
**Interfaces:** `ProductMatcher.match(result: VisionResult): Promise<{ product: Product; score: number } | null>`. Score is `1` for a normalized alias match, otherwise `similarity(name || ' ' || colorway, modelName || ' ' || colorway)` from pg_trgm. The threshold defaults to `0.45`.

- [ ] Test first, against the seeded catalogue: exact alias "hoop pro" returns score `1`; "Vantor Hoop Pro" with colorway "Red/White" returns the red authentic shoe; an unrelated model returns `null`.
- [ ] Implement the matcher. It uses the catalogue service, not repository functions.

### Task 2.5: Scan Endpoint with Validation and Rate Limiting

**Files:** Create `server/src/modules/vision/vision.routes.ts`, `vision.service.ts`, `vision.routes.test.ts`. Modify `server/src/app.ts` to register the `vision` routes when `options.vision` is set.
**Interfaces:** `POST /api/vision/scan` (multipart field `image`). Response: `{ identification: VisionResult, match: { productId, score } | null }`. Quotation fields come in Phase 3.

- [ ] Test first: text file returns `400`; file over 5 MB returns `413`; a valid JPEG with the mock provider returns `200` and the identification; the 11th request from the same IP returns `429`.
- [ ] Implement. Register `@fastify/multipart` with `limits.fileSize = 5 * 1024 * 1024`. Check real bytes with `file-type`, not only the client MIME type. Register `@fastify/rate-limit` on this route only, `max: 10`, `timeWindow: "1 hour"`, keyed by `request.ip`, and log rate-limit hits as structured warnings.

### Task 2.6: Client Image Compression Helper

**Files:** Create `client/src/lib/image-compress.ts`, `client/src/lib/image-compress.test.ts`.
**Interfaces:** `fitWithin(width: number, height: number, maxSide: number): { width: number; height: number }` (pure, tested) and `compressImage(file: File, maxSide = 1280): Promise<Blob>` (canvas, JPEG quality 0.8, output under 1 MB).

- [ ] Test first: `fitWithin(4000, 3000, 1280)` returns `{ width: 1280, height: 960 }`; images already smaller are not upscaled.
- [ ] Implement `fitWithin` first, then `compressImage` with `createImageBitmap` and `OffscreenCanvas` or `canvas.toBlob`.

### Task 2.7: Mobile Scan Page

**Files:** Create `client/src/pages/ScanPage.tsx`, `client/src/hooks/useCamera.ts`, `client/src/lib/api.ts` (add `scanImage(file: Blob): Promise<ScanResponse>`). Modify `client/src/App.tsx` to add the `/scan` route and a header link.
**Interfaces:** `useCamera()` returns `{ videoRef, facingMode, switchCamera, start, stop, error }` and uses `navigator.mediaDevices.getUserMedia({ video: { facingMode } })`.

- [ ] Implement: a "Use camera" button with a front/back toggle, a "Choose from gallery" `<input type="file" accept="image/*" capture="environment">` fallback, a preview, a loading state, and a result card with the AI identification, its confidence badge, and the matched product or "No match found".
- [ ] Verify: `localhost` works without HTTPS. Phone testing needs HTTPS, so use a tunnel such as Cloudflare Tunnel (`cloudflared tunnel --url http://localhost:5173`) during this phase.

**Phase 2 Done When:** The scan flow works with `MockVisionProvider` and with real Gemini on a phone over HTTPS. `npm run typecheck`, `npm run lint`, and `npm test` pass.

---

# Phase 3: Quotations, Unique ID & QR Code

**Goal:** Every catalogue "Request quote" action and every AI scan creates a persisted quotation with a unique `RKX-XXXXX` code, a price snapshot, a public `/q/:code` page, a QR code, and one-tap copy and share.

**Architecture:** The `quotations` module owns its tables and exposes `QuotationsService` (`createFromProduct`, `createFromScan`, `getByCode`, `updateManualQuote`). Other modules call only this interface.

**Tech Stack additions:** `qrcode.react` (client QR rendering).

**Expansion note:** Expand each task into bite-sized steps at the start of Phase 3.

### Task 3.1: Shared Quotation Schemas

**Files:** Create `shared/src/schemas/quotation.ts`, `shared/src/schemas/quotation.test.ts`. Modify `shared/src/index.ts`.
**Interfaces:** `quotationPublicSchema` (`code`, `status`, `source`, `customerImageUrl`, `aiResult`, `quotedModelName`, `quotedFactoryName`, `quotedPriceCents`, `preferredSize`, `adminNotes` (only in admin schema), `expiresAt`, `createdAt`), `createQuotationFromProductSchema` (`{ productId: uuid, preferredSize?: string | null }`), `requestQuotationBodySchema` (`{ preferredSize?: string | null }`), `preferredSizeInputSchema` (trimmed, max 50 characters, blank becomes `null`), `QuotationStatus` comes from `QUOTATION_STATUSES`.

- [ ] Test first: status outside the enum is rejected; `productId` must be a UUID; `preferredSize` over 50 characters is rejected; a blank `preferredSize` becomes `null`. Implement and run `npm run build:shared`.

### Task 3.2: Code Generator and Quotations Service

**Files:** Create `server/src/modules/quotations/code-generator.ts`, `quotations.service.ts`, `quotations.repository.ts` (internal), and tests `code-generator.test.ts`, `quotations.service.test.ts`.
**Interfaces:** `generateQuotationCode(): string` returns `RKX-` plus 5 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0`, `O`, `1`, `I`). `QuotationsService.createFromProduct(productId, preferredSize?)`, `requestManualQuote(code, { preferredSize? })`, `createFromScan({ customerImageUrl, aiResult, matchedProductId | null })`, `getByCode(code)`.

- [ ] Test first: code matches `/^RKX-[A-HJ-NP-Z2-9]{5}$/`; 1,000 generated codes are unique; `createFromProduct` snapshots name, factory, and price, then updating the product price does not change the stored quote; `getByCode` returns `EXPIRED` when `expiresAt` is in the past; a `preferredSize` passed to `createFromProduct` is stored, and a missing one is `null`; `requestManualQuote` saves `preferredSize` on a `SCANNED` quote (moving it to `PENDING_QUOTE`) and on a `QUOTED` scan match (status unchanged); a blank or missing size never overwrites a saved one; none of these change the price.
- [ ] Implement. Insert retries up to 5 times if the unique `code` constraint fails. Quotes from products expire after 48 hours. Quotes from scans with no match start as `PENDING_QUOTE`.

### Task 3.3: Quotation Routes and Scan Integration

**Files:** Create `server/src/modules/quotations/quotations.routes.ts`, `quotations.routes.test.ts`. Modify `server/src/modules/vision/vision.service.ts` to create a quotation after each scan, and `server/src/app.ts` to register the routes.
**Interfaces:** `POST /api/quotations` (body `{ productId, preferredSize? }`, returns `201` with the quotation), `GET /api/quotations/:code` (returns `200` or `404`), `POST /api/quotations/:code/request` (optional body `{ preferredSize }`, returns the quotation or `404`). The scan response gains `quotation: { code, status }`.

- [ ] Test first: create from catalogue returns `201` with `status: "QUOTED"`; unknown product returns `404`; unknown code returns `404`; scan with no match returns `PENDING_QUOTE`; create with `preferredSize` passes it to the service and a blank one is treated as no preference; `preferredSize` over 50 characters returns `400`; `POST /request` works with no body and saves `preferredSize` when sent.
- [ ] Implement, then run the route tests.

### Task 3.4: Public Quotation Page and QR Code

**Files:** Create `client/src/pages/QuotationPage.tsx`, `client/src/components/QuoteQr.tsx`, `client/src/components/StatusPill.tsx`, `client/src/components/PreferredSizeField.tsx`, `client/src/lib/quote-summary.ts`, `client/src/lib/quote-summary.test.ts`. Modify `client/src/App.tsx` (route `/q/:code`), `client/src/pages/ProductDetailPage.tsx` (enable "Request quote" with an optional preferred size input, which posts to `/api/quotations` and navigates to `/q/:code`), and `client/src/pages/ScanPage.tsx` (optional preferred size input next to **Get Quotation**; the button saves the size through `POST /api/quotations/:code/request`, then navigates to `/q/:code`, for both `SCANNED` and `QUOTED` matches).
**Interfaces:** `buildQuoteSummary(quote): string` (pure, tested) returns the text customers paste into social media, including the code, a `Preferred Size:` line when one is set, and the link. `QuoteQr` renders `qrcode.react` for `${window.location.origin}/q/${code}`. `PreferredSizeField` is a shared, optional, text input (max 50 characters) used on both pages.

- [ ] Test first: `buildQuoteSummary` includes the code, model, factory, price, and link; a pending quote says "Pending manual quote from reelkix"; the `Preferred Size:` line appears only when a size is set.
- [ ] Implement the page with a status pill, the snapshotted quote card, the QR code, "Copy quote summary" (`navigator.clipboard.writeText` with a fallback message), and "Message reelkix" links from `VITE_FB_URL` and `VITE_IG_URL`.
- [ ] Verify on a phone: scan the QR code with the camera app and confirm it opens `/q/:code`.

### Enhancement: Optional Preferred Size

Some products have a different price per size, so the customer's size preference is captured before the quote is requested. The field is optional.

- [ ] Migration `0006_curved_whistler`: adds nullable `quotations.preferred_size` (`text`). Run `npm run db:migrate` on each environment.
- [ ] Customer input on the product page ("Request quote") and on the scan result ("Get Quotation"), both through `PreferredSizeField`.
- [ ] Shown on `/q/:code` (`Preferred size` row) and in **Copy quote summary** (`Preferred Size:` line). Shown to admins in the Quotations queue (`Preferred size: … / Not specified`).
- [ ] Never changes the quoted price and is not part of the snapshot.
- [ ] Verify: `npm run typecheck`, `npm run lint`, and `npm test` pass.

**Phase 3 Done When:** Both the catalogue and the scan land on `/q/:code` with a working QR code and copy and share actions. Prices stay unchanged after a product edit. An optional preferred size, when entered, reaches the quotation, `/q/:code`, and the copy summary. `npm run typecheck`, `npm run lint`, and `npm test` pass.

---

# Phase 4: Back-Office (Admin & Super Admin)

**Goal:** A role-restricted back-office. `admin` manages products and fulfills pending quotes (including creating catalogue products from quotation / AI Vision data). `super_admin` also manages admin accounts.

**Role boundaries:**

- `admin`: log in and out, product CRUD, quotation queue, manual quote (set model, factory, price, notes, and status `QUOTED` or `UNAVAILABLE`), and create a product from a quotation (pre-fill from AI Vision / quote snapshot; reuse customer photo or upload a replacement).
- `super_admin`: everything `admin` can do, plus list, create, and deactivate admin accounts.

**Tech Stack additions:** `@fastify/jwt`, `@fastify/cookie`, `@node-rs/argon2` (password hashing).

**Expansion note:** Expand each task into bite-sized steps at the start of Phase 4.

### Task 4.1: Authentication

**Files:** Create `server/src/modules/admin/auth.service.ts`, `auth.routes.ts`, `auth.test.ts`, `server/src/shared/security/password.ts`. Modify `server/src/config.ts` (add `JWT_SECRET`, min 32 chars) and `server/src/app.ts`.
**Interfaces:** `POST /api/admin/auth/login` (body validated with Zod, sets an HTTP-only cookie `rkx_session`), `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`.

- [ ] Test first: valid login returns `200` with a cookie that has `HttpOnly` and `SameSite=Lax`; wrong password returns `401` with the same message as an unknown email; inactive user returns `401`; `/me` without cookie returns `401`; 6th failed login from the same IP returns `429`.
- [ ] Implement with argon2 hashing, `@fastify/jwt` signed tokens, `@fastify/rate-limit` on `/login` (`max: 5`, `timeWindow: "15 minutes"`), and structured Pino warning logs on failed logins. `Secure` is set when `NODE_ENV=production`.

### Task 4.2: RBAC Middleware

**Files:** Create `server/src/shared/middleware/require-role.ts`, `require-role.test.ts`.
**Interfaces:** `requireRole(...roles: UserRole[]): preHandlerHookHandler`. Returns `401` without a valid session and `403` for a role not in the list.

- [ ] Test first: admin on a `super_admin` route returns `403`; anonymous returns `401`; `super_admin` passes everywhere.
- [ ] Implement and attach to the admin route group.

### Task 4.3: Super Admin Seed

**Files:** Modify `server/src/shared/db/seed.ts` to create the first `super_admin` from `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` env vars. Create `server/src/shared/db/seed-admin.test.ts`.

- [ ] Test first: seeding twice creates one user; the stored password is a hash, not the plain text.
- [ ] Implement. The password is read from env, never hardcoded, and env values are added to `server/.env.example` as placeholders with no real values.

### Task 4.4: Admin Product CRUD

**Files:** Create `shared/src/schemas/product-admin.ts` (create and update schemas, including optional unique `sku`, optional `sizeRange`, and `slug` derived from name when omitted), `server/src/modules/admin/admin-products.routes.ts`, `admin-products.service.ts`, `admin-products.test.ts`.
**Interfaces:** `GET /api/admin/products`, `POST`, `PATCH /:id`, `DELETE /:id` (archive: sets `isAvailable = false`). Image upload uses `StorageAdapter` and appends to `imageUrls`.

- [ ] Test first: create with aliases returns `201`; duplicate slug returns `409`; PATCH updates price; DELETE hides the product from the public catalogue; `admin` and `super_admin` can both use these routes.
- [ ] Implement.

### Task 4.5: Quotation Queue and Manual Quoting

**Files:** Create `server/src/modules/admin/admin-quotations.routes.ts`, `admin-quotations.test.ts`. Extend `server/src/modules/quotations/quotations.service.ts` with `listForAdmin(filters)` and `updateManualQuote(id, input, actorUserId)`.
**Interfaces:** `GET /api/admin/quotations?status=PENDING_QUOTE` (each item includes `preferredSize`, `null` when the customer gave none), `PATCH /api/admin/quotations/:id` (body: `quotedModelName`, `quotedFactoryName`, `quotedPriceCents`, `adminNotes`, `status`).

- [ ] Test first: `PENDING_QUOTE` with a price becomes `QUOTED`; the public `GET /api/quotations/:code` shows the new values immediately; `quotedByUserId` is set; the admin list includes the customer's `preferredSize` and the queue shows `Not specified` when it is empty.
- [ ] Implement. The admin module calls `QuotationsService` only, never the quotations repository.

### Task 4.6: Super Admin User Management and Admin UI

**Files:** Create `server/src/modules/admin/admin-users.routes.ts` and tests. Create `client/src/auth/AuthProvider.tsx`, `client/src/auth/RequireRole.tsx`, `client/src/pages/admin/AdminLoginPage.tsx`, `AdminProductsPage.tsx`, `AdminQuotationsPage.tsx`, `AdminUsersPage.tsx`. Modify `client/src/App.tsx` to add `/admin/`* routes.
**Interfaces:** `GET /api/admin/users`, `POST /api/admin/users` (argon2 hash, role `admin` or `super_admin`), `PATCH /api/admin/users/:id` (role or `isActive`). A `super_admin` cannot deactivate their own account.

- [ ] Test first: `super_admin` can create and deactivate an admin; `admin` gets `403`; self-deactivation returns `409`; `RequireRole` redirects an anonymous visitor to `/admin/login`.
- [ ] Implement the pages and verify the full flow: log in, add a product, see a pending quotation, price it, and confirm the public `/q/:code` page updates.

### Task 4.7: Create Product from Quotation

**Files:** Extend `server/src/modules/admin/admin-quotations.routes.ts` (and/or `admin-products.routes.ts`) with a create-from-quotation path; extend `admin-products.service.ts` / `QuotationsService` as needed; update `client/src/pages/admin/AdminQuotationsPage.tsx` (and product form reuse) with an **Add to catalogue** action. Tests in `admin-quotations.test.ts` and/or `admin-products.test.ts`.
**Interfaces:** From a quotation detail/queue row, open product create pre-filled from `ai_result` (`category`, `brand`, `model_name` → name, `colorway`, aliases from `top_candidates` / model text) and quote snapshot fields when present. Image choice: reuse `customer_image_url` into `image_urls`, or upload a replacement via `StorageAdapter`. After create, optionally set `matched_product_id` on the source quotation when appropriate.
**Depends on:** Task 4.4 (product CRUD + image upload) and Task 4.5 / 4.6 (quotation queue UI).

- [ ] Test first: pre-fill maps AI Vision fields into the create payload; reusing the customer image stores that URL on the product; overwriting uploads a new object-storage URL; creating a product from a quotation with no `ai_result` still works when snapshot fields exist (or returns a clear validation error when nothing usable is present).
- [ ] Implement the API + Quotations page CTA and verify the new product appears in the public catalogue.

**Phase 4 Done When:** Anonymous requests to `/api/admin/`* return `401`, `admin` cannot reach `super_admin` routes, a manual quote shows on the public page, and an admin can create a catalogue product from a quotation with AI-pre-filled fields and either the customer photo or a replacement image. `npm run typecheck`, `npm run lint`, and `npm test` pass.

---

# Phase 5: Portfolio Polish & Free-Tier Deployment

**Goal:** A clean public-facing repository with CI and a README, then a live deployment on free tiers, verified on a real phone.

**Expansion note:** Expand each task into bite-sized steps at the start of Phase 5.

### Task 5.1: GitHub Actions CI & Security Scanning

**Files:** Create `.github/workflows/ci.yml`.
**Interfaces:** Runs `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm audit --audit-level=high`. Provides a PostgreSQL 16 service container and sets `TEST_DATABASE_URL` to its URL and `DATABASE_URL` for any seed step.

- [ ] Write the workflow with `actions/checkout`, `actions/setup-node` (Node 20, npm cache), `npm audit --audit-level=high`, and a `services.postgres` block with health checks.
- [ ] Enable GitHub Dependabot alerts and secret scanning on the repository.
- [ ] Verify by pushing a branch to a private GitHub repo and confirming all steps are green.

### Task 5.2: README and Repository Hygiene

**Files:** Create `README.md`, `docs/screenshots/*.png`. Update `AGENTS.md` with the final commands and any new conventions.

- [ ] Write the README: problem statement, architecture diagram (Mermaid), local setup with `docker compose up -d`, `npm run db:migrate`, `npm run db:seed`, and `npm run dev`, plus screenshots.
- [ ] Hygiene check: run `git ls-files` and confirm no `.env`, keys, or real inventory files are tracked. Add a secret scan step if desired.
- [ ] Verify: a fresh clone following only the README reaches a running app.

### Task 5.3: Free-Tier Deployment

**Files:** Create `server/render.yaml` or document Render settings in the README. Create `client/vercel.json` with a SPA rewrite to `/index.html`.

- [ ] Provision Neon or Supabase Postgres. Run migrations and seed against it with `DATABASE_URL` set to the hosted URL.
- [ ] Provision Cloudflare R2 or Supabase Storage. Set `STORAGE_DRIVER=r2` and its credentials on the server host.
- [ ] Deploy the server to Render or Koyeb. Set `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGIN` (the client origin), `SENTRY_DSN`, and storage keys. Confirm `GET /api/health` and `GET /api/health/ready` return `200`.
- [ ] Deploy the client to Vercel or Cloudflare Pages with `VITE_API_URL` set to the server origin, `VITE_SENTRY_DSN`, `VITE_FB_URL`, and `VITE_IG_URL`.
- [ ] Configure free-tier monitoring: connect Sentry (`@sentry/node` + `@sentry/react`) for error tracking and set up UptimeRobot or Better Stack to ping `/api/health`.
- [ ] Note: Render's free tier sleeps after inactivity and cold starts take about 15 to 30 seconds. Mention this in the README.

### Task 5.4: Real-Device Verification

**Files:** Create `docs/QA-CHECKLIST.md` with the steps below.

- [ ] On a physical phone / admin session over HTTPS, complete these flows and record pass or fail:
  1. Browse, search, and filter the public catalogue.
  2. Use the front and back camera on `/scan`, and use gallery upload.
  3. Scan a quotation's QR code with the phone camera and open `/q/:code`.
  4. Copy the quote summary and share it to social media.
  5. Log in at `/admin`, price a pending quotation, and confirm the public page updates.
  6. From a quotation, add a product to the catalogue with AI-pre-filled fields; once with the customer photo reused, once with a replacement upload.
- [ ] Fix any failures as separate commits, then re-run the checklist.

**Phase 5 Done When:** CI is green on the default branch, the live URLs are reachable over HTTPS, and all six checklist flows pass (customer flows on a real phone; admin catalogue-from-quotation verified in back-office).
