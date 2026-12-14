import type { Product } from "@reelkix/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { products } from "../../shared/db/schema.js";
import type { StorageAdapter } from "../../shared/storage/storage.interface.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createCatalogueService } from "../catalogue/catalogue.service.js";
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
  const boundary = "----reelkixTestBoundary7MA4YWxkTrZu0gW";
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

describe("admin product CRUD routes", () => {
  let ctx: TestDb;
  let app: FastifyInstance;
  let adminToken: string;
  const createdIds: string[] = [];
  let uploadCounter = 0;

  const fakeStorage: StorageAdapter = {
    async uploadImage({ prefix, mimeType }) {
      uploadCounter += 1;
      const ext = mimeType === "image/png" ? "png" : "jpg";
      const key = `${prefix}/test-image-${uploadCounter}.${ext}`;
      return {
        key,
        url: `http://localhost:3000/uploads/${key}`,
      };
    },
  };

  beforeAll(async () => {
    ctx = await createTestDb();
    app = buildApp({
      corsOrigin: "http://localhost:5173",
      catalogue: createCatalogueService(ctx.db),
      adminProducts: createAdminProductsService(ctx.db, fakeStorage),
      jwtSecret: TEST_JWT_SECRET,
    });
    await app.ready();
    adminToken = app.jwt.sign({
      sub: "11111111-1111-4111-8111-111111111111",
      email: "admin@reelkix.test",
      role: "admin",
    });
  });

  afterAll(async () => {
    for (const id of createdIds) {
      await ctx.db.delete(products).where(eq(products.id, id));
    }
    await app.close();
    await ctx.close();
  });

  it("rejects anonymous requests with 401", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/admin/products",
    });
    expect(res.statusCode).toBe(401);
  });

  it("creates a product (201) with derived slug, sku, sizeRange, and aliases, then rejects duplicate slug and sku (409)", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/admin/products",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        name: "Admin Test Jordan 4 Bred",
        brand: "Nike",
        sku: "ADMIN-TEST-J4-BRED",
        category: "footwear",
        conditionType: "replica",
        factoryName: "GX Batch",
        colorway: "Black/Fire Red",
        sizeRange: "US 7-12",
        priceCents: 650000,
        aliases: ["aj4 bred", "jordan 4 bred reimagined"],
      },
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<Product>();
    createdIds.push(created.id);

    expect(created.slug).toBe("admin-test-jordan-4-bred");
    expect(created.sku).toBe("ADMIN-TEST-J4-BRED");
    expect(created.sizeRange).toBe("US 7-12");
    expect(created.aliases).toEqual(["aj4 bred", "jordan 4 bred reimagined"]);
    expect(created.isAvailable).toBe(true);

    // Duplicate slug -> 409
    const dupSlugRes = await app.inject({
      method: "POST",
      url: "/api/admin/products",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        slug: "admin-test-jordan-4-bred",
        name: "Different Name Same Slug",
        brand: "Nike",
        category: "footwear",
        conditionType: "replica",
        priceCents: 500000,
      },
    });
    expect(dupSlugRes.statusCode).toBe(409);

    // Duplicate SKU -> 409
    const dupSkuRes = await app.inject({
      method: "POST",
      url: "/api/admin/products",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        slug: "admin-test-jordan-4-bred-other",
        sku: "ADMIN-TEST-J4-BRED",
        name: "Different Slug Same SKU",
        brand: "Nike",
        category: "footwear",
        conditionType: "replica",
        priceCents: 500000,
      },
    });
    expect(dupSkuRes.statusCode).toBe(409);
  });

  it("updates price and aliases via PATCH, uploads an image, and hides archived product from public catalogue on DELETE", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/api/admin/products",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        slug: "admin-test-dunk-low-panda",
        name: "Admin Test Dunk Low Panda",
        brand: "Nike",
        category: "footwear",
        conditionType: "authentic",
        priceCents: 450000,
        aliases: ["panda dunk"],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<Product>();
    createdIds.push(created.id);

    // PATCH price and aliases
    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/admin/products/${created.id}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      payload: {
        priceCents: 480000,
        aliases: ["panda dunk", "dunk low black white"],
        sizeRange: "US 6-11",
      },
    });
    expect(patchRes.statusCode).toBe(200);
    const patched = patchRes.json<Product>();
    expect(patched.priceCents).toBe(480000);
    expect(patched.aliases).toEqual(["panda dunk", "dunk low black white"]);
    expect(patched.sizeRange).toBe("US 6-11");

    // Upload image
    const { payload, boundary } = buildMultipartPayload(
      "image",
      "panda.png",
      "image/png",
      VALID_PNG_BUFFER,
    );
    const uploadRes = await app.inject({
      method: "POST",
      url: `/api/admin/products/${created.id}/images`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
    expect(uploadRes.statusCode).toBe(201);
    const uploaded = uploadRes.json<{ product: Product; imageUrl: string }>();
    expect(uploaded.imageUrl).toContain("/uploads/products/");
    expect(uploaded.product.imageUrls).toContain(uploaded.imageUrl);

    // Reject non-image upload
    const badMultipart = buildMultipartPayload(
      "image",
      "notes.txt",
      "text/plain",
      Buffer.from("not an image"),
    );
    const badUploadRes = await app.inject({
      method: "POST",
      url: `/api/admin/products/${created.id}/images`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
      headers: {
        "content-type": `multipart/form-data; boundary=${badMultipart.boundary}`,
      },
      payload: badMultipart.payload,
    });
    expect(badUploadRes.statusCode).toBe(400);

    // Visible in public catalogue before DELETE
    const publicBefore = await app.inject({
      method: "GET",
      url: `/api/products/${created.id}`,
    });
    expect(publicBefore.statusCode).toBe(200);

    // DELETE archives (sets isAvailable = false)
    const deleteRes = await app.inject({
      method: "DELETE",
      url: `/api/admin/products/${created.id}`,
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json<Product>().isAvailable).toBe(false);

    // Hidden from public catalogue after DELETE
    const publicAfter = await app.inject({
      method: "GET",
      url: `/api/products/${created.id}`,
    });
    expect(publicAfter.statusCode).toBe(404);

    // Still visible in admin list when filtering isAvailable=false
    const adminListRes = await app.inject({
      method: "GET",
      url: "/api/admin/products?isAvailable=false&q=admin-test-dunk-low-panda",
      cookies: { [SESSION_COOKIE_NAME]: adminToken },
    });
    expect(adminListRes.statusCode).toBe(200);
    const listBody = adminListRes.json<{ items: Product[]; total: number }>();
    expect(listBody.items.some((item) => item.id === created.id)).toBe(true);
  });
});
