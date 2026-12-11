import type {
  AdminQuotationListResponse,
  QuotationAdmin,
  QuotationPublic,
} from "@reelkix/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { quotations, users } from "../../shared/db/schema.js";
import { hashPassword } from "../../shared/security/password.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createCatalogueService } from "../catalogue/catalogue.service.js";
import {
  createQuotationsService,
  type QuotationsService,
} from "../quotations/quotations.service.js";
import { SESSION_COOKIE_NAME } from "./auth.routes.js";

const TEST_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters-long";

describe("admin quotation queue and manual quoting routes", () => {
  let ctx: TestDb;
  let app: FastifyInstance;
  let quotationsService: QuotationsService;
  let adminUserId: string;
  let adminToken: string;
  const createdQuotationCodes: string[] = [];

  beforeAll(async () => {
    ctx = await createTestDb();

    const [adminUser] = await ctx.db
      .insert(users)
      .values({
        email: `admin-quotes-${Date.now()}@reelkix.test`,
        passwordHash: await hashPassword("TestPassword123!"),
        role: "admin",
        isActive: true,
      })
      .returning();

    if (!adminUser) {
      throw new Error("Failed to create test admin user");
    }
    adminUserId = adminUser.id;

    const catalogue = createCatalogueService(ctx.db);
    quotationsService = createQuotationsService(ctx.db, catalogue);

    app = buildApp({
      corsOrigin: "http://localhost:5173",
      catalogue,
      quotations: quotationsService,
      jwtSecret: TEST_JWT_SECRET,
    });
    await app.ready();

    adminToken = app.jwt.sign({
      sub: adminUserId,
      email: adminUser.email,
      role: "admin",
    });
  });

  afterAll(async () => {
    for (const code of createdQuotationCodes) {
      await ctx.db.delete(quotations).where(eq(quotations.code, code));
    }
    if (adminUserId) {
      await ctx.db.delete(users).where(eq(users.id, adminUserId));
    }
    await app.close();
    await ctx.close();
  });

  it("rejects anonymous requests with 401", async () => {
    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
    });
    expect(listRes.statusCode).toBe(401);

    const patchRes = await app.inject({
      method: "PATCH",
      url: "/api/admin/quotations/00000000-0000-4000-8000-000000000000",
      payload: { quotedPriceCents: 550000 },
    });
    expect(patchRes.statusCode).toBe(401);
  });

  it("lists PENDING_QUOTE items, prices one into QUOTED with quotedByUserId, and updates public GET /api/quotations/:code", async () => {
    const pending = await quotationsService.createFromScan({
      customerImageUrl: "http://localhost:3000/uploads/scans/pending-test.jpg",
      aiResult: {
        brand: "Nike",
        modelName: "Air Jordan 4 Military Blue",
        colorway: "Off-White/Military Blue",
        category: "shoes",
        confidenceLevel: "medium",
        reasoning: "Distinctive heel tab and colorway",
        topCandidates: ["Air Jordan 4 Military Blue"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    expect(pending.status).toBe("PENDING_QUOTE");

    // 1. Appears in PENDING_QUOTE queue
    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json<AdminQuotationListResponse>();
    const found = listBody.items.find((item) => item.code === pending.code);
    expect(found).toBeDefined();
    expect(found?.status).toBe("PENDING_QUOTE");

    const quotationId = found!.id;

    // 2. Admin prices the pending quote -> transitions to QUOTED
    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/admin/quotations/${quotationId}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        quotedModelName: "Air Jordan 4 Military Blue (2024)",
        quotedFactoryName: "GX Batch",
        quotedPriceCents: 680000,
        adminNotes: "Customer requested US 10, supplier confirmed stock",
      },
    });
    expect(patchRes.statusCode).toBe(200);
    const updated = patchRes.json<QuotationAdmin>();
    expect(updated.id).toBe(quotationId);
    expect(updated.status).toBe("QUOTED");
    expect(updated.quotedModelName).toBe("Air Jordan 4 Military Blue (2024)");
    expect(updated.quotedFactoryName).toBe("GX Batch");
    expect(updated.quotedPriceCents).toBe(680000);
    expect(updated.adminNotes).toBe("Customer requested US 10, supplier confirmed stock");
    expect(updated.quotedByUserId).toBe(adminUserId);
    expect(updated.expiresAt).not.toBeNull();

    // 3. Public GET /api/quotations/:code reflects the new values immediately
    const publicRes = await app.inject({
      method: "GET",
      url: `/api/quotations/${pending.code}`,
    });
    expect(publicRes.statusCode).toBe(200);
    const publicBody = publicRes.json<QuotationPublic>();
    expect(publicBody.status).toBe("QUOTED");
    expect(publicBody.quotedModelName).toBe("Air Jordan 4 Military Blue (2024)");
    expect(publicBody.quotedFactoryName).toBe("GX Batch");
    expect(publicBody.quotedPriceCents).toBe(680000);
    expect(publicBody.expiresAt).not.toBeNull();
    expect("adminNotes" in publicBody).toBe(false);
    expect("quotedByUserId" in publicBody).toBe(false);
  });

  it("can mark a quotation UNAVAILABLE and returns 404 for unknown quotation id", async () => {
    const pending = await quotationsService.createFromScan({
      customerImageUrl: "http://localhost:3000/uploads/scans/unavail-test.jpg",
      aiResult: {
        brand: "Adidas",
        modelName: "Rare Sample",
        colorway: null,
        category: "shoes",
        confidenceLevel: "low",
        reasoning: "Blurry photo",
        topCandidates: ["Rare Sample"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    const found = listRes
      .json<AdminQuotationListResponse>()
      .items.find((item) => item.code === pending.code);
    expect(found).toBeDefined();

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/admin/quotations/${found!.id}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        status: "UNAVAILABLE",
        adminNotes: "Out of production",
      },
    });
    expect(patchRes.statusCode).toBe(200);
    const updated = patchRes.json<QuotationAdmin>();
    expect(updated.status).toBe("UNAVAILABLE");
    expect(updated.expiresAt).toBeNull();
    expect(updated.quotedByUserId).toBe(adminUserId);

    const notFoundRes = await app.inject({
      method: "PATCH",
      url: "/api/admin/quotations/00000000-0000-4000-8000-000000000000",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: { status: "UNAVAILABLE" },
    });
    expect(notFoundRes.statusCode).toBe(404);
  });
});
