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
