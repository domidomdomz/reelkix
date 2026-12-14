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
    const response = await app.inject({ method: "GET", url: "/api/products?category=footwear" });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ items: unknown[]; total: number }>();
    expect(body.items.length).toBe(body.total);
    expect(body.total).toBe(4);
  });

  it("GET /api/products filters by subcategory", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/products?category=other_apparels&subcategory=eyewear",
    });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ items: unknown[]; total: number }>();
    expect(body.total).toBeGreaterThan(0);
    expect(body.items.length).toBe(body.total);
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
