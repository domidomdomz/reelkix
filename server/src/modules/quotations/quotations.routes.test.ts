import type { FastifyInstance } from "fastify";
import {
  quotationPublicSchema,
  scanResponseSchema,
  type QuotationPublic,
} from "@reelkix/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.js";
import type { StorageAdapter } from "../../shared/storage/storage.interface.js";
import { MockVisionProvider } from "../vision/mock.vision-provider.js";
import type { ProductMatcher } from "../vision/product-matcher.service.js";
import { createVisionService } from "../vision/vision.service.js";
import type { QuotationsService } from "./quotations.service.js";

const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

const KNOWN_PRODUCT_ID = "11111111-1111-4111-8111-111111111111";
const UNKNOWN_PRODUCT_ID = "99999999-9999-4999-8999-999999999999";

const SAMPLE_QUOTATION: QuotationPublic = {
  code: "RKX-AB23C",
  status: "QUOTED",
  source: "CATALOGUE",
  customerImageUrl: null,
  aiResult: null,
  quotedModelName: "Vantor Hoop Pro",
  quotedFactoryName: "Alpha Factory",
  quotedPriceCents: 12500,
  expiresAt: "2026-12-13T00:00:00.000Z",
  createdAt: "2026-12-11T00:00:00.000Z",
};

function buildMultipartPayload(options: {
  fieldName: string;
  filename: string;
  contentType: string;
  content: Buffer;
}): { boundary: string; payload: Buffer } {
  const boundary = "----reelkixQuoteTestBoundary7MA4YWxkTrZu0gW";
  const header = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${options.fieldName}"; filename="${options.filename}"\r\n` +
      `Content-Type: ${options.contentType}\r\n\r\n`,
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    boundary,
    payload: Buffer.concat([header, options.content, footer]),
  };
}

describe("Quotation routes & scan integration", () => {
  const apps: FastifyInstance[] = [];

  afterEach(async () => {
    while (apps.length > 0) {
      const app = apps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  function createTestApp(): {
    app: FastifyInstance;
    quotations: {
      createFromProduct: ReturnType<typeof vi.fn<QuotationsService["createFromProduct"]>>;
      createFromScan: ReturnType<typeof vi.fn<QuotationsService["createFromScan"]>>;
      getByCode: ReturnType<typeof vi.fn<QuotationsService["getByCode"]>>;
    };
  } {
    const createFromProduct = vi
      .fn<QuotationsService["createFromProduct"]>()
      .mockImplementation(async (productId) =>
        productId === KNOWN_PRODUCT_ID ? SAMPLE_QUOTATION : null,
      );

    const createFromScan = vi
      .fn<QuotationsService["createFromScan"]>()
      .mockImplementation(async (input): Promise<QuotationPublic> => ({
        code: "RKX-PEND2",
        status: input.matchedProductId ? "QUOTED" : "PENDING_QUOTE",
        source: "AI_SCAN",
        customerImageUrl: input.customerImageUrl,
        aiResult: input.aiResult,
        quotedModelName: input.matchedProductId ? "Vantor Hoop Pro" : null,
        quotedFactoryName: input.matchedProductId ? "Alpha Factory" : null,
        quotedPriceCents: input.matchedProductId ? 12500 : null,
        expiresAt: input.matchedProductId ? "2026-12-13T00:00:00.000Z" : null,
        createdAt: "2026-12-11T00:00:00.000Z",
      }));

    const getByCode = vi
      .fn<QuotationsService["getByCode"]>()
      .mockImplementation(async (code) =>
        code === SAMPLE_QUOTATION.code ? SAMPLE_QUOTATION : null,
      );

    const quotations: QuotationsService = {
      createFromProduct,
      createFromScan,
      getByCode,
      requestManualQuote: vi.fn<QuotationsService["requestManualQuote"]>(),
      getForAdminById: vi.fn<QuotationsService["getForAdminById"]>(),
      listForAdmin: vi.fn<QuotationsService["listForAdmin"]>(),
      updateManualQuote: vi.fn<QuotationsService["updateManualQuote"]>(),
      linkMatchedProduct: vi.fn<QuotationsService["linkMatchedProduct"]>(),
    };

    const uploadImage = vi.fn<StorageAdapter["uploadImage"]>().mockResolvedValue({
      key: "scans/unmatched.jpg",
      url: "http://localhost:3000/uploads/scans/unmatched.jpg",
    });
    const match = vi.fn<ProductMatcher["match"]>().mockResolvedValue(null);

    const vision = createVisionService({
      storage: { uploadImage },
      visionProvider: new MockVisionProvider(),
      matcher: { match },
      quotations,
    });

    const app = buildApp({
      corsOrigin: "http://localhost:5173",
      quotations,
      vision,
    });
    apps.push(app);

    return {
      app,
      quotations: { createFromProduct, createFromScan, getByCode },
    };
  }

  it("POST /api/quotations creates a quotation from catalogue and returns 201 with QUOTED", async () => {
    const { app, quotations } = createTestApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/quotations",
      payload: { productId: KNOWN_PRODUCT_ID },
    });

    expect(response.statusCode).toBe(201);
    const body = quotationPublicSchema.parse(response.json());
    expect(body.status).toBe("QUOTED");
    expect(body.code).toBe("RKX-AB23C");
    expect(quotations.createFromProduct).toHaveBeenCalledWith(KNOWN_PRODUCT_ID);
  });

  it("POST /api/quotations returns 404 for an unknown product", async () => {
    const { app } = createTestApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/quotations",
      payload: { productId: UNKNOWN_PRODUCT_ID },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: "NOT_FOUND" });
  });

  it("POST /api/quotations returns 400 for a non-UUID productId", async () => {
    const { app } = createTestApp();

    const response = await app.inject({
      method: "POST",
      url: "/api/quotations",
      payload: { productId: "not-a-uuid" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "VALIDATION_ERROR" });
  });

  it("GET /api/quotations/:code returns 200 with the quotation when found", async () => {
    const { app, quotations } = createTestApp();

    const response = await app.inject({
      method: "GET",
      url: `/api/quotations/${SAMPLE_QUOTATION.code}`,
    });

    expect(response.statusCode).toBe(200);
    const body = quotationPublicSchema.parse(response.json());
    expect(body).toEqual(SAMPLE_QUOTATION);
    expect(quotations.getByCode).toHaveBeenCalledWith(SAMPLE_QUOTATION.code);
  });

  it("GET /api/quotations/:code returns 404 for an unknown code", async () => {
    const { app } = createTestApp();

    const response = await app.inject({
      method: "GET",
      url: "/api/quotations/RKX-NOPE9",
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: "NOT_FOUND" });
  });

  it("POST /api/vision/scan with no match creates a PENDING_QUOTE quotation", async () => {
    const { app, quotations } = createTestApp();
    const { boundary, payload } = buildMultipartPayload({
      fieldName: "image",
      filename: "unmatched.jpg",
      contentType: "image/jpeg",
      content: VALID_JPEG_BYTES,
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/vision/scan",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(response.statusCode).toBe(200);
    const body = scanResponseSchema.parse(response.json());
    expect(body.match).toBeNull();
    expect(body.quotation).toEqual({
      code: "RKX-PEND2",
      status: "PENDING_QUOTE",
    });
    expect(quotations.createFromScan).toHaveBeenCalledWith({
      customerImageUrl: "http://localhost:3000/uploads/scans/unmatched.jpg",
      aiResult: body.identification,
      matchedProductId: null,
    });
  });
});
