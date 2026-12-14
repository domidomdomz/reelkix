import type { FastifyInstance } from "fastify";
import { scanResponseSchema, type Product, type QuotationPublic } from "@reelkix/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../app.js";
import type { StorageAdapter } from "../../shared/storage/storage.interface.js";
import type { QuotationsService } from "../quotations/quotations.service.js";
import { MockVisionProvider } from "./mock.vision-provider.js";
import type { ProductMatcher } from "./product-matcher.service.js";
import { MAX_SCAN_FILE_SIZE_BYTES } from "./vision.routes.js";
import { createVisionService } from "./vision.service.js";

const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

const SAMPLE_PRODUCT: Product = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "vantor-hoop-pro-red-white",
  sku: "VNT-HP-001",
  name: "Vantor Hoop Pro",
  brand: "Vantor",
  category: "footwear",
  subcategory: "basketball_shoes",
  conditionType: "authentic",
  factoryName: "Alpha Factory",
  colorway: "Red/White",
  sizeRange: "US7 - US13",
  priceCents: 12500,
  currency: "PHP",
  aliases: ["hoop pro"],
  imageUrls: ["https://example.com/hoop-pro.jpg"],
  isAvailable: true,
};

function buildMultipartPayload(options: {
  fieldName: string;
  filename: string;
  contentType: string;
  content: Buffer;
}): { boundary: string; payload: Buffer } {
  const boundary = "----reelkixTestBoundary7MA4YWxkTrZu0gW";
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

describe("POST /api/vision/scan", () => {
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
    uploadImage: ReturnType<typeof vi.fn<StorageAdapter["uploadImage"]>>;
    match: ReturnType<typeof vi.fn<ProductMatcher["match"]>>;
    createFromScan: ReturnType<typeof vi.fn<QuotationsService["createFromScan"]>>;
  } {
    const uploadImage = vi.fn<StorageAdapter["uploadImage"]>().mockResolvedValue({
      key: "scans/test.jpg",
      url: "http://localhost:3000/uploads/scans/test.jpg",
    });
    const match = vi.fn<ProductMatcher["match"]>().mockResolvedValue({
      product: SAMPLE_PRODUCT,
      score: 1,
      matchType: "exact",
    });
    const createFromScan = vi
      .fn<QuotationsService["createFromScan"]>()
      .mockImplementation(async (input): Promise<QuotationPublic> => ({
        code: "RKX-AB23C",
        status: input.matchedProductId ? "QUOTED" : "PENDING_QUOTE",
        source: "AI_SCAN",
        customerImageUrl: input.customerImageUrl,
        aiResult: input.aiResult,
        quotedModelName: input.matchedProductId ? SAMPLE_PRODUCT.name : null,
        quotedFactoryName: input.matchedProductId ? SAMPLE_PRODUCT.factoryName : null,
        quotedPriceCents: input.matchedProductId ? SAMPLE_PRODUCT.priceCents : null,
        preferredSize: null,
        expiresAt: input.matchedProductId ? "2026-12-13T00:00:00.000Z" : null,
        createdAt: "2026-12-11T00:00:00.000Z",
      }));

    const quotations: QuotationsService = {
      createFromProduct: vi.fn<QuotationsService["createFromProduct"]>(),
      createFromScan,
      getByCode: vi.fn<QuotationsService["getByCode"]>(),
      requestManualQuote: vi.fn<QuotationsService["requestManualQuote"]>(),
      getForAdminById: vi.fn<QuotationsService["getForAdminById"]>(),
      listForAdmin: vi.fn<QuotationsService["listForAdmin"]>(),
      updateManualQuote: vi.fn<QuotationsService["updateManualQuote"]>(),
      linkMatchedProduct: vi.fn<QuotationsService["linkMatchedProduct"]>(),
    };

    const vision = createVisionService({
      storage: { uploadImage },
      visionProvider: new MockVisionProvider(),
      matcher: { match },
      quotations,
    });

    const app = buildApp({
      corsOrigin: "http://localhost:5173",
      vision,
    });
    apps.push(app);
    return { app, uploadImage, match, createFromScan };
  }

  it("returns 400 when a text file is uploaded (even with image/jpeg content-type)", async () => {
    const { app, uploadImage } = createTestApp();
    const { boundary, payload } = buildMultipartPayload({
      fieldName: "image",
      filename: "fake.jpg",
      contentType: "image/jpeg",
      content: Buffer.from("this is plain text, not a jpeg", "utf8"),
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/vision/scan",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "VALIDATION_ERROR" });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("returns 413 when the uploaded file exceeds 5 MB", async () => {
    const { app, uploadImage } = createTestApp();
    const oversized = Buffer.concat([
      VALID_JPEG_BYTES,
      Buffer.alloc(MAX_SCAN_FILE_SIZE_BYTES + 1024),
    ]);
    const { boundary, payload } = buildMultipartPayload({
      fieldName: "image",
      filename: "huge.jpg",
      contentType: "image/jpeg",
      content: oversized,
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/vision/scan",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(response.statusCode).toBe(413);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("returns 200 with identification, match, and quotation for a valid JPEG", async () => {
    const { app, uploadImage, match, createFromScan } = createTestApp();
    const { boundary, payload } = buildMultipartPayload({
      fieldName: "image",
      filename: "shoe.jpg",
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
    expect(body.identification.brand).toBe("Vantor");
    expect(body.identification.modelName).toBe("Hoop Pro");
    expect(body.match).toEqual({
      productId: SAMPLE_PRODUCT.id,
      score: 1,
      matchType: "exact",
    });
    expect(body.quotation).toEqual({
      code: "RKX-AB23C",
      status: "QUOTED",
    });
    expect(uploadImage).toHaveBeenCalledWith({
      buffer: VALID_JPEG_BYTES,
      mimeType: "image/jpeg",
      prefix: "scans",
    });
    expect(match).toHaveBeenCalledWith(body.identification);
    expect(createFromScan).toHaveBeenCalledWith({
      customerImageUrl: "http://localhost:3000/uploads/scans/test.jpg",
      aiResult: body.identification,
      matchedProductId: SAMPLE_PRODUCT.id,
    });
  });

  it("returns 429 on the 11th request from the same IP within an hour", async () => {
    const { app } = createTestApp();
    const { boundary, payload } = buildMultipartPayload({
      fieldName: "image",
      filename: "shoe.jpg",
      contentType: "image/jpeg",
      content: VALID_JPEG_BYTES,
    });

    for (let i = 0; i < 10; i += 1) {
      const res = await app.inject({
        method: "POST",
        url: "/api/vision/scan",
        remoteAddress: "203.0.113.10",
        headers: {
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });
      expect(res.statusCode).toBe(200);
    }

    const eleventh = await app.inject({
      method: "POST",
      url: "/api/vision/scan",
      remoteAddress: "203.0.113.10",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
    expect(eleventh.statusCode).toBe(429);

    const otherIp = await app.inject({
      method: "POST",
      url: "/api/vision/scan",
      remoteAddress: "203.0.113.11",
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
    expect(otherIp.statusCode).toBe(200);
  });
});
