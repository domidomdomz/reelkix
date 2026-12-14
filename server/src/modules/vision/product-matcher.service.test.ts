import { eq } from "drizzle-orm";
import type { VisionResult } from "@reelkix/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { products } from "../../shared/db/schema.js";
import { seedCatalogue } from "../../shared/db/seed-catalogue.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createCatalogueService } from "../catalogue/catalogue.service.js";
import { createProductMatcher, type ProductMatcher } from "./product-matcher.service.js";

function makeVisionResult(overrides: Partial<VisionResult> = {}): VisionResult {
  return {
    category: "footwear",
    brand: "Vantor",
    modelName: "Vantor Hoop Pro",
    colorway: "Red/White",
    confidenceLevel: "high",
    reasoning: "Matches silhouette and colorway.",
    topCandidates: ["Vantor Hoop Pro"],
    ...overrides,
  };
}

describe("product matcher service", () => {
  let ctx: TestDb;
  let matcher: ProductMatcher;

  beforeAll(async () => {
    ctx = await createTestDb();
    const catalogue = createCatalogueService(ctx.db);
    matcher = createProductMatcher(catalogue);
  });

  beforeEach(async () => {
    await seedCatalogue(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('returns score 1 for an exact normalized alias match ("hoop pro")', async () => {
    const match = await matcher.match(
      makeVisionResult({
        modelName: "  Hoop   Pro ",
        colorway: null,
      }),
    );

    expect(match).not.toBeNull();
    expect(match?.product.slug).toBe("vantor-hoop-pro-red-authentic");
    expect(match?.score).toBe(1);
  });

  it('matches "Vantor Hoop Pro" with colorway "Red/White" to the red authentic shoe', async () => {
    const match = await matcher.match(
      makeVisionResult({
        modelName: "Vantor Hoop Pro",
        colorway: "Red/White",
      }),
    );

    expect(match).not.toBeNull();
    expect(match?.product.slug).toBe("vantor-hoop-pro-red-authentic");
    expect(match?.score).toBeGreaterThanOrEqual(0.45);
  });

  it('distinguishes colorways using pg_trgm similarity', async () => {
    const match = await matcher.match(
      makeVisionResult({
        modelName: "Vantor Hoop Pro",
        colorway: "Black",
      }),
    );

    expect(match).not.toBeNull();
    expect(match?.product.slug).toBe("vantor-hoop-pro-black-authentic");
    expect(match?.score).toBeGreaterThanOrEqual(0.45);
  });

  it("returns different_colorway when model matches but colorway differs", async () => {
    const match = await matcher.match(
      makeVisionResult({
        modelName: "Vantor Hoop Pro",
        colorway: "Purple/Gold",
      }),
    );

    expect(match).not.toBeNull();
    expect(match?.matchType).toBe("different_colorway");
    expect(match?.score).toBeLessThan(1);
  });

  it("returns exact when model and colorway match", async () => {
    const match = await matcher.match(
      makeVisionResult({
        modelName: "Vantor Hoop Pro",
        colorway: "Red/White",
      }),
    );

    expect(match).not.toBeNull();
    expect(match?.matchType).toBe("exact");
  });

  it("returns null for an unrelated model", async () => {
    const match = await matcher.match(
      makeVisionResult({
        brand: "UnknownBrand",
        modelName: "Quantum Flux Boots",
        colorway: "Neon Green",
        topCandidates: ["Quantum Flux Boots"],
      }),
    );

    expect(match).toBeNull();
  });

  it("ignores unavailable products", async () => {
    await ctx.db
      .update(products)
      .set({ isAvailable: false })
      .where(eq(products.slug, "vantor-hoop-pro-red-authentic"));

    const match = await matcher.match(
      makeVisionResult({
        modelName: "hoop pro",
        colorway: null,
      }),
    );

    expect(match?.product.slug).not.toBe("vantor-hoop-pro-red-authentic");
  });
});
