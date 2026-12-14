import { describe, expect, it } from "vitest";
import { productListQuerySchema, productSchema } from "./product.js";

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

  it("accepts a valid subcategory and rejects an unknown subcategory", () => {
    expect(productListQuerySchema.parse({ category: "footwear", subcategory: "basketball_shoes" })).toMatchObject({
      category: "footwear",
      subcategory: "basketball_shoes",
    });
    expect(productListQuerySchema.safeParse({ subcategory: "invalid_sub" }).success).toBe(false);
  });

  it("rejects an unknown category", () => {
    expect(productListQuerySchema.safeParse({ category: "hats" }).success).toBe(false);
    expect(productListQuerySchema.safeParse({ category: "shoes" }).success).toBe(false);
  });

  it("rejects a minimum price above the maximum price", () => {
    expect(
      productListQuerySchema.safeParse({ minPriceCents: "500", maxPriceCents: "100" }).success,
    ).toBe(false);
  });

  it("rejects a limit above 50", () => {
    expect(productListQuerySchema.safeParse({ limit: "51" }).success).toBe(false);
  });

  it("accepts valid sort options and rejects unknown ones", () => {
    expect(productListQuerySchema.parse({ sort: "price_asc" })).toMatchObject({
      sort: "price_asc",
    });
    expect(productListQuerySchema.parse({ sort: "date_desc" })).toMatchObject({
      sort: "date_desc",
    });
    expect(productListQuerySchema.safeParse({ sort: "popularity" }).success).toBe(false);
  });
});

describe("productSchema", () => {
  const baseProduct = {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "stride-court-high-white-replica",
    sku: "STR-CH-001",
    name: "Stride Court High",
    brand: "Stride",
    category: "footwear",
    subcategory: "basketball_shoes",
    conditionType: "replica",
    factoryName: "Factory A",
    colorway: "White/Black",
    sizeRange: "US7 - US13",
    priceCents: 350000,
    currency: "PHP",
    aliases: ["court high"],
    imageUrls: [],
    isAvailable: true,
  };

  it("accepts a non-empty sku or null", () => {
    expect(productSchema.safeParse(baseProduct).success).toBe(true);
    expect(productSchema.safeParse({ ...baseProduct, sku: null }).success).toBe(true);
  });

  it("rejects an empty string sku", () => {
    expect(productSchema.safeParse({ ...baseProduct, sku: "" }).success).toBe(false);
  });

  it("accepts a non-empty sizeRange or null", () => {
    expect(productSchema.safeParse(baseProduct).success).toBe(true);
    expect(productSchema.safeParse({ ...baseProduct, sizeRange: null }).success).toBe(true);
  });

  it("rejects an empty string sizeRange", () => {
    expect(productSchema.safeParse({ ...baseProduct, sizeRange: "" }).success).toBe(false);
  });

  it("accepts a valid subcategory or null and rejects an unknown subcategory", () => {
    expect(productSchema.safeParse(baseProduct).success).toBe(true);
    expect(productSchema.safeParse({ ...baseProduct, subcategory: null }).success).toBe(true);
    expect(productSchema.safeParse({ ...baseProduct, subcategory: "unknown" }).success).toBe(false);
  });
});
