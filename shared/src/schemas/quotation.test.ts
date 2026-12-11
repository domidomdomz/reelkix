import { describe, expect, it } from "vitest";
import {
  createQuotationFromProductSchema,
  quotationAdminSchema,
  quotationPublicSchema,
} from "./quotation.js";

describe("createQuotationFromProductSchema", () => {
  it("accepts a valid UUID productId", () => {
    const result = createQuotationFromProductSchema.safeParse({
      productId: "00000000-0000-4000-8000-000000000001",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a non-UUID productId", () => {
    expect(createQuotationFromProductSchema.safeParse({ productId: "not-a-uuid" }).success).toBe(
      false,
    );
    expect(createQuotationFromProductSchema.safeParse({ productId: "" }).success).toBe(false);
  });
});

describe("quotationPublicSchema", () => {
  const baseQuotation = {
    code: "RKX-23456",
    status: "QUOTED",
    source: "CATALOGUE",
    customerImageUrl: null,
    aiResult: null,
    quotedModelName: "Stride Court High",
    quotedFactoryName: "Factory A",
    quotedPriceCents: 350000,
    expiresAt: "2026-12-13T12:00:00.000Z",
    createdAt: "2026-12-11T12:00:00.000Z",
  };

  it("accepts a valid public quotation", () => {
    expect(quotationPublicSchema.safeParse(baseQuotation).success).toBe(true);
  });

  it("accepts a pending scan quotation with aiResult and null price", () => {
    const result = quotationPublicSchema.safeParse({
      ...baseQuotation,
      status: "PENDING_QUOTE",
      source: "AI_SCAN",
      customerImageUrl: "https://storage.example.com/scans/123.jpg",
      aiResult: {
        category: "shoes",
        brand: "Stride",
        modelName: "Court High",
        colorway: "White/Black",
        confidenceLevel: "medium",
        reasoning: "Distinct high-top silhouette.",
        topCandidates: ["Stride Court High"],
      },
      quotedModelName: null,
      quotedFactoryName: null,
      quotedPriceCents: null,
      expiresAt: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(
      quotationPublicSchema.safeParse({ ...baseQuotation, status: "APPROVED" }).success,
    ).toBe(false);
  });

  it("rejects an unknown source", () => {
    expect(
      quotationPublicSchema.safeParse({ ...baseQuotation, source: "MANUAL" }).success,
    ).toBe(false);
  });

  it("rejects a negative quotedPriceCents", () => {
    expect(
      quotationPublicSchema.safeParse({ ...baseQuotation, quotedPriceCents: -100 }).success,
    ).toBe(false);
  });

  it("does not include adminNotes in parsed public output", () => {
    const parsed = quotationPublicSchema.parse({
      ...baseQuotation,
      adminNotes: "Internal margin note",
    });
    expect("adminNotes" in parsed).toBe(false);
  });
});

describe("quotationAdminSchema", () => {
  it("includes admin-only fields such as adminNotes", () => {
    const parsed = quotationAdminSchema.parse({
      id: "00000000-0000-4000-8000-000000000010",
      code: "RKX-23456",
      status: "QUOTED",
      source: "CATALOGUE",
      customerImageUrl: null,
      aiResult: null,
      matchedProductId: "00000000-0000-4000-8000-000000000001",
      quotedModelName: "Stride Court High",
      quotedFactoryName: "Factory A",
      quotedPriceCents: 350000,
      adminNotes: "Verified stock with supplier",
      quotedByUserId: "00000000-0000-4000-8000-000000000099",
      expiresAt: "2026-12-13T12:00:00.000Z",
      createdAt: "2026-12-11T12:00:00.000Z",
      updatedAt: "2026-12-11T12:05:00.000Z",
    });
    expect(parsed.adminNotes).toBe("Verified stock with supplier");
  });
});
