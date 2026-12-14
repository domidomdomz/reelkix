import type {
  AdminQuotationListResponse,
  CreateProductFromQuotationResponse,
  ProductListResponse,
  QuotationAdmin,
  QuotationPublic,
} from "@reelkix/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { products, quotations, users } from "../../shared/db/schema.js";
import { hashPassword } from "../../shared/security/password.js";
import type { StorageAdapter } from "../../shared/storage/storage.interface.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createCatalogueService } from "../catalogue/catalogue.service.js";
import {
  createQuotationsService,
  type QuotationsService,
} from "../quotations/quotations.service.js";
import { createAdminProductsService } from "./admin-products.service.js";
import { SESSION_COOKIE_NAME } from "./auth.routes.js";

const TEST_JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters-long";

// Minimal valid 1x1 transparent PNG
const VALID_PNG_BUFFER = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

function buildMultipartPayload(
  fieldName: string,
  filename: string,
  contentType: string,
  content: Buffer,
): { payload: Buffer; boundary: string } {
  const boundary = "----reelkixQuoteProdTestBoundary";
  const header = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([header, content, footer]),
    boundary,
  };
}

describe("admin quotation queue and manual quoting routes", () => {
  let ctx: TestDb;
  let app: FastifyInstance;
  let quotationsService: QuotationsService;
  let adminUserId: string;
  let adminToken: string;
  const createdQuotationCodes: string[] = [];
  const createdProductIds: string[] = [];
  let uploadCounter = 0;

  const fakeStorage: StorageAdapter = {
    async uploadImage({ prefix, mimeType }) {
      uploadCounter += 1;
      const ext = mimeType === "image/png" ? "png" : "jpg";
      const key = `${prefix}/replacement-${uploadCounter}.${ext}`;
      return {
        key,
        url: `http://localhost:3000/uploads/${key}`,
      };
    },
  };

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
      adminProducts: createAdminProductsService(ctx.db, fakeStorage),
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
    for (const id of createdProductIds) {
      await ctx.db.delete(products).where(eq(products.id, id));
    }
    if (adminUserId) {
      await ctx.db.delete(users).where(eq(users.id, adminUserId));
    }
    await app.close();
    await ctx.close();
  });

  it("includes the customer's preferredSize in the admin queue, or null when none was given", async () => {
    const aiResult = {
      brand: "Nike",
      modelName: "Air Force 1 Low",
      colorway: null,
      category: "footwear" as const,
      confidenceLevel: "high" as const,
      reasoning: "Classic low-top silhouette",
      topCandidates: ["Air Force 1 Low"],
    };

    const withSize = await quotationsService.createFromScan({
      customerImageUrl: "http://localhost:3000/uploads/scans/preferred-size-yes.jpg",
      aiResult,
      matchedProductId: null,
    });
    createdQuotationCodes.push(withSize.code);
    await quotationsService.requestManualQuote(withSize.code, { preferredSize: "US 9" });

    const withoutSize = await quotationsService.createFromScan({
      customerImageUrl: "http://localhost:3000/uploads/scans/preferred-size-no.jpg",
      aiResult,
      matchedProductId: null,
    });
    createdQuotationCodes.push(withoutSize.code);
    await quotationsService.requestManualQuote(withoutSize.code);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE&limit=100",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    expect(listRes.statusCode).toBe(200);
    const items = listRes.json<AdminQuotationListResponse>().items;

    expect(items.find((item) => item.code === withSize.code)?.preferredSize).toBe("US 9");
    expect(items.find((item) => item.code === withoutSize.code)?.preferredSize).toBeNull();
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
        category: "footwear",
        confidenceLevel: "medium",
        reasoning: "Distinctive heel tab and colorway",
        topCandidates: ["Air Jordan 4 Military Blue"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    expect(pending.status).toBe("SCANNED");

    // 0. Customer clicks "Get Quotation" -> transitions SCANNED to PENDING_QUOTE
    const requestRes = await app.inject({
      method: "POST",
      url: `/api/quotations/${pending.code}/request`,
    });
    expect(requestRes.statusCode).toBe(200);
    expect(requestRes.json<QuotationPublic>().status).toBe("PENDING_QUOTE");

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
        category: "footwear",
        confidenceLevel: "low",
        reasoning: "Blurry photo",
        topCandidates: ["Rare Sample"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    await quotationsService.requestManualQuote(pending.code);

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

  it("creates a catalogue product pre-filled from AI Vision + quote snapshot, reuses customer image, links quotation, and shows in public catalogue", async () => {
    const suffix = Date.now();
    const customerImageUrl = `http://localhost:3000/uploads/scans/from-quote-${suffix}.jpg`;
    const pending = await quotationsService.createFromScan({
      customerImageUrl,
      aiResult: {
        brand: "Nike",
        modelName: `Dunk Low Panda ${suffix}`,
        colorway: "Black/White",
        category: "footwear",
        confidenceLevel: "high",
        reasoning: "Classic black and white leather panels",
        topCandidates: [`Dunk Low Panda ${suffix}`, "Nike Dunk Low Retro", "Panda Dunk"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    await quotationsService.requestManualQuote(pending.code);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    const found = listRes
      .json<AdminQuotationListResponse>()
      .items.find((item) => item.code === pending.code);
    expect(found).toBeDefined();

    // Price the quotation first so snapshot fields are populated
    await app.inject({
      method: "PATCH",
      url: `/api/admin/quotations/${found!.id}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        quotedModelName: `Nike Dunk Low Panda ${suffix}`,
        quotedFactoryName: "M Batch",
        quotedPriceCents: 450000,
      },
    });

    // Create product from quotation using pre-fill + reuse customer image
    const createRes = await app.inject({
      method: "POST",
      url: `/api/admin/quotations/${found!.id}/product`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        reuseCustomerImage: true,
        linkQuotation: true,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const body = createRes.json<CreateProductFromQuotationResponse>();
    createdProductIds.push(body.product.id);

    expect(body.product.name).toBe(`Nike Dunk Low Panda ${suffix}`);
    expect(body.product.brand).toBe("Nike");
    expect(body.product.category).toBe("footwear");
    expect(body.product.factoryName).toBe("M Batch");
    expect(body.product.colorway).toBe("Black/White");
    expect(body.product.priceCents).toBe(450000);
    expect(body.product.aliases).toEqual([
      `Dunk Low Panda ${suffix}`,
      "Nike Dunk Low Retro",
      "Panda Dunk",
    ]);
    expect(body.product.imageUrls).toEqual([customerImageUrl]);
    expect(body.quotation.matchedProductId).toBe(body.product.id);

    // Appears in public catalogue
    const catalogueRes = await app.inject({
      method: "GET",
      url: `/api/products?q=${encodeURIComponent(`Panda ${suffix}`)}`,
    });
    expect(catalogueRes.statusCode).toBe(200);
    const catalogueBody = catalogueRes.json<ProductListResponse>();
    expect(catalogueBody.items.some((item) => item.id === body.product.id)).toBe(true);
  });

  it("supports uploading a replacement image instead of reusing customer photo", async () => {
    const suffix = Date.now() + 1;
    const pending = await quotationsService.createFromScan({
      customerImageUrl: `http://localhost:3000/uploads/scans/customer-orig-${suffix}.jpg`,
      aiResult: {
        brand: "New Balance",
        modelName: `9060 Sea Salt ${suffix}`,
        colorway: "Sea Salt/White",
        category: "footwear",
        confidenceLevel: "medium",
        reasoning: "Chunky midsole silhouette",
        topCandidates: ["NB 9060"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    await quotationsService.requestManualQuote(pending.code);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    const found = listRes
      .json<AdminQuotationListResponse>()
      .items.find((item) => item.code === pending.code);
    expect(found).toBeDefined();

    const createRes = await app.inject({
      method: "POST",
      url: `/api/admin/quotations/${found!.id}/product`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        priceCents: 520000,
        reuseCustomerImage: false,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const { product } = createRes.json<CreateProductFromQuotationResponse>();
    createdProductIds.push(product.id);
    expect(product.imageUrls).toEqual([]);

    const { payload, boundary } = buildMultipartPayload(
      "image",
      "studio-photo.png",
      "image/png",
      VALID_PNG_BUFFER,
    );
    const uploadRes = await app.inject({
      method: "POST",
      url: `/api/admin/products/${product.id}/images`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
    expect(uploadRes.statusCode).toBe(201);
    const uploadBody = uploadRes.json<{ product: { imageUrls: string[] }; imageUrl: string }>();
    expect(uploadBody.imageUrl).toContain("/uploads/products/replacement-");
    expect(uploadBody.product.imageUrls).toEqual([uploadBody.imageUrl]);
  });

  it("returns 400 validation error when required fields are missing from both quotation and request", async () => {
    const pending = await quotationsService.createFromScan({
      customerImageUrl: "http://localhost:3000/uploads/scans/missing-price.jpg",
      aiResult: {
        brand: "Adidas",
        modelName: "Samba OG",
        colorway: "White/Black",
        category: "footwear",
        confidenceLevel: "medium",
        reasoning: "Three stripes",
        topCandidates: ["Samba OG"],
      },
      matchedProductId: null,
    });
    createdQuotationCodes.push(pending.code);
    await quotationsService.requestManualQuote(pending.code);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/admin/quotations?status=PENDING_QUOTE",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    const found = listRes
      .json<AdminQuotationListResponse>()
      .items.find((item) => item.code === pending.code);
    expect(found).toBeDefined();

    // No priceCents on quotation and none provided in body
    const res = await app.inject({
      method: "POST",
      url: `/api/admin/quotations/${found!.id}/product`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    const errBody = res.json<{ error: string; message: string }>();
    expect(errBody.error).toBe("VALIDATION_ERROR");
    expect(errBody.message).toContain("priceCents");

    // Unknown quotation id returns 404
    const notFoundRes = await app.inject({
      method: "POST",
      url: "/api/admin/quotations/00000000-0000-4000-8000-000000000000/product",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: { priceCents: 100000 },
    });
    expect(notFoundRes.statusCode).toBe(404);
  });
});
