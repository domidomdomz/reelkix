import { eq } from "drizzle-orm";
import type { VisionResult } from "@reelkix/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { products, quotations } from "../../shared/db/schema.js";
import { seedCatalogue } from "../../shared/db/seed-catalogue.js";
import { createTestDb, type TestDb } from "../../test/db.js";
import { createCatalogueService, type CatalogueService } from "../catalogue/catalogue.service.js";
import { createQuotationsService, type QuotationsService } from "./quotations.service.js";

const SAMPLE_AI_RESULT: VisionResult = {
  category: "footwear",
  brand: "Stride",
  modelName: "Court High White",
  colorway: "White/Gum",
  confidenceLevel: "high",
  reasoning: "Clear silhouette and branding on side panel",
  topCandidates: ["Stride Court High White"],
};

describe("quotations service", () => {
  let ctx: TestDb;
  let catalogue: CatalogueService;
  let service: QuotationsService;

  beforeAll(async () => {
    ctx = await createTestDb();
    catalogue = createCatalogueService(ctx.db);
    service = createQuotationsService(ctx.db, catalogue);
  });

  beforeEach(async () => {
    await ctx.db.delete(quotations);
    await seedCatalogue(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function getSeedProduct(slug: string) {
    const [row] = await ctx.db.select().from(products).where(eq(products.slug, slug));
    if (!row) throw new Error(`Seed product missing: ${slug}`);
    return row;
  }

  it("snapshots product name, factory, and price and keeps them immutable after product edits", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");

    const created = await service.createFromProduct(product.id);
    expect(created).not.toBeNull();
    if (!created) throw new Error("Expected quotation to be created");

    expect(created.code).toMatch(/^RKX-[A-HJ-NP-Z2-9]{5}$/);
    expect(created.status).toBe("QUOTED");
    expect(created.source).toBe("CATALOGUE");
    expect(created.quotedModelName).toBe(product.name);
    expect(created.quotedFactoryName).toBe(product.factoryName);
    expect(created.quotedPriceCents).toBe(product.priceCents);
    expect(created.expiresAt).not.toBeNull();

    const expiresMs = new Date(created.expiresAt!).getTime() - new Date(created.createdAt).getTime();
    expect(expiresMs).toBeGreaterThanOrEqual(47.9 * 60 * 60 * 1000);
    expect(expiresMs).toBeLessThanOrEqual(48.1 * 60 * 60 * 1000);

    // Mutate the product's price and name in the catalogue
    await ctx.db
      .update(products)
      .set({
        name: "Updated Model Name",
        factoryName: "Updated Factory",
        priceCents: product.priceCents + 50000,
      })
      .where(eq(products.id, product.id));

    const fetched = await service.getByCode(created.code);
    expect(fetched).not.toBeNull();
    expect(fetched?.quotedModelName).toBe(product.name);
    expect(fetched?.quotedFactoryName).toBe(product.factoryName);
    expect(fetched?.quotedPriceCents).toBe(product.priceCents);
  });

  it("returns null from createFromProduct when product does not exist", async () => {
    const result = await service.createFromProduct("00000000-0000-4000-8000-000000000000");
    expect(result).toBeNull();
  });

  it("creates a QUOTED quotation from a matched AI scan", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");

    const created = await service.createFromScan({
      customerImageUrl: "https://example.com/scan.jpg",
      aiResult: SAMPLE_AI_RESULT,
      matchedProductId: product.id,
    });

    expect(created.status).toBe("QUOTED");
    expect(created.source).toBe("AI_SCAN");
    expect(created.customerImageUrl).toBe("https://example.com/scan.jpg");
    expect(created.aiResult).toEqual(SAMPLE_AI_RESULT);
    expect(created.quotedModelName).toBe(product.name);
    expect(created.quotedFactoryName).toBe(product.factoryName);
    expect(created.quotedPriceCents).toBe(product.priceCents);
    expect(created.expiresAt).not.toBeNull();
  });

  it("creates a SCANNED quotation from an unmatched AI scan and transitions to PENDING_QUOTE on request", async () => {
    const created = await service.createFromScan({
      customerImageUrl: "https://example.com/unknown.jpg",
      aiResult: SAMPLE_AI_RESULT,
      matchedProductId: null,
    });

    expect(created.status).toBe("SCANNED");
    expect(created.source).toBe("AI_SCAN");
    expect(created.customerImageUrl).toBe("https://example.com/unknown.jpg");
    expect(created.aiResult).toEqual(SAMPLE_AI_RESULT);
    expect(created.quotedModelName).toBeNull();
    expect(created.quotedFactoryName).toBeNull();
    expect(created.quotedPriceCents).toBeNull();
    expect(created.expiresAt).toBeNull();

    const requested = await service.requestManualQuote(created.code);
    expect(requested?.status).toBe("PENDING_QUOTE");
  });

  it("returns EXPIRED from getByCode when expiresAt is in the past", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");
    const created = await service.createFromProduct(product.id);
    if (!created) throw new Error("Expected quotation to be created");

    const pastDate = new Date(Date.now() - 60_000);
    await ctx.db
      .update(quotations)
      .set({ expiresAt: pastDate })
      .where(eq(quotations.code, created.code));

    const fetched = await service.getByCode(created.code);
    expect(fetched?.status).toBe("EXPIRED");
  });

  it("returns null from getByCode for an unknown code", async () => {
    expect(await service.getByCode("RKX-ZZZZZ")).toBeNull();
  });

  it("retries up to 5 times on code collision and succeeds when a unique code is generated", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");
    const existing = await service.createFromProduct(product.id);
    if (!existing) throw new Error("Expected quotation to be created");

    const codes = [existing.code, existing.code, "RKX-23456"];
    let index = 0;
    const retryingService = createQuotationsService(ctx.db, catalogue, {
      generateCode: () => codes[index++] ?? "RKX-99999",
    });

    const created = await retryingService.createFromProduct(product.id);
    expect(created?.code).toBe("RKX-23456");
    expect(index).toBe(3);
  });

  it("throws after 5 consecutive code collisions", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");
    const existing = await service.createFromProduct(product.id);
    if (!existing) throw new Error("Expected quotation to be created");

    let attempts = 0;
    const collidingService = createQuotationsService(ctx.db, catalogue, {
      generateCode: () => {
        attempts += 1;
        return existing.code;
      },
    });

    await expect(collidingService.createFromProduct(product.id)).rejects.toThrow();
    expect(attempts).toBe(5);
  });

  it("stores the customer's preferredSize on a catalogue quotation and leaves it null when omitted", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");

    const withSize = await service.createFromProduct(product.id, "US 10");
    expect(withSize?.preferredSize).toBe("US 10");

    const withoutSize = await service.createFromProduct(product.id);
    expect(withoutSize?.preferredSize).toBeNull();

    const fetched = await service.getByCode(withSize!.code);
    expect(fetched?.preferredSize).toBe("US 10");
  });

  it("saves preferredSize on a SCANNED quotation while transitioning it to PENDING_QUOTE", async () => {
    const created = await service.createFromScan({
      customerImageUrl: "https://example.com/unknown.jpg",
      aiResult: SAMPLE_AI_RESULT,
      matchedProductId: null,
    });
    expect(created.preferredSize).toBeNull();

    const requested = await service.requestManualQuote(created.code, { preferredSize: "EU 44" });
    expect(requested?.status).toBe("PENDING_QUOTE");
    expect(requested?.preferredSize).toBe("EU 44");
  });

  it("saves preferredSize on a QUOTED scan match without changing its status", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");
    const created = await service.createFromScan({
      customerImageUrl: "https://example.com/scan.jpg",
      aiResult: SAMPLE_AI_RESULT,
      matchedProductId: product.id,
    });

    const requested = await service.requestManualQuote(created.code, { preferredSize: "L" });
    expect(requested?.status).toBe("QUOTED");
    expect(requested?.preferredSize).toBe("L");
  });

  it("keeps a previously saved preferredSize when a later request sends none", async () => {
    const product = await getSeedProduct("stride-court-high-white-replica");
    const created = await service.createFromProduct(product.id, "US 10");
    if (!created) throw new Error("Expected quotation to be created");

    const requestedWithoutSize = await service.requestManualQuote(created.code, {
      preferredSize: null,
    });
    expect(requestedWithoutSize?.preferredSize).toBe("US 10");

    const requestedWithoutInput = await service.requestManualQuote(created.code);
    expect(requestedWithoutInput?.preferredSize).toBe("US 10");
  });

  it("normalizes legacy pre-0007 aiResult categories when reading quotations", async () => {
    await ctx.db.insert(quotations).values([
      {
        code: "RKX-LEG01",
        status: "PENDING_QUOTE",
        source: "AI_SCAN",
        customerImageUrl: "https://example.com/legacy-shoes.jpg",
        aiResult: { ...SAMPLE_AI_RESULT, category: "shoes" },
      },
      {
        code: "RKX-LEG02",
        status: "PENDING_QUOTE",
        source: "AI_SCAN",
        customerImageUrl: "https://example.com/legacy-sunglasses.jpg",
        aiResult: { ...SAMPLE_AI_RESULT, category: "sunglasses" },
      },
    ]);

    const listed = await service.listForAdmin({
      status: "PENDING_QUOTE",
      limit: 50,
      offset: 0,
    });
    expect(listed.total).toBe(2);
    const byCode = new Map(listed.items.map((item) => [item.code, item]));
    expect(byCode.get("RKX-LEG01")?.aiResult?.category).toBe("footwear");
    expect(byCode.get("RKX-LEG02")?.aiResult?.category).toBe("other_apparels");

    const single = await service.getByCode("RKX-LEG01");
    expect(single?.aiResult?.category).toBe("footwear");
  });
});
