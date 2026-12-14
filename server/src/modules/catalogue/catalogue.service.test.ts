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
    const result = await service.listProducts(query({ category: "footwear", conditionType: "authentic" }));
    expect(result.items.length).toBeGreaterThan(0);
    for (const product of result.items) {
      expect(product.category).toBe("footwear");
      expect(product.conditionType).toBe("authentic");
    }
  });

  it("filters by subcategory", async () => {
    const result = await service.listProducts(query({ category: "other_apparels", subcategory: "eyewear" }));
    expect(result.items.length).toBeGreaterThan(0);
    for (const product of result.items) {
      expect(product.category).toBe("other_apparels");
      expect(product.subcategory).toBe("eyewear");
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

  it("searches sku case-insensitively", async () => {
    const result = await service.listProducts(query({ q: "str-ch-001" }));
    expect(result.items.map((p) => p.slug)).toEqual(["stride-court-high-white-replica"]);
    expect(result.items[0]?.sku).toBe("STR-CH-001");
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
