import { describe, expect, it } from "vitest";
import { scanResponseSchema, visionResultSchema } from "./vision.js";

describe("visionResultSchema", () => {
  const validResult = {
    category: "footwear",
    brand: "Vantor",
    modelName: "Hoop Pro",
    colorway: "Red/White",
    confidenceLevel: "high",
    reasoning: "High-top silhouette with red overlays and white mid-panel.",
    topCandidates: ["Vantor Hoop Pro Red/White", "Vantor Court Mid Red"],
  };

  it("accepts a valid vision result", () => {
    expect(visionResultSchema.parse(validResult)).toEqual(validResult);
  });

  it("accepts a null colorway and empty topCandidates", () => {
    const parsed = visionResultSchema.parse({
      ...validResult,
      colorway: null,
      topCandidates: [],
    });
    expect(parsed.colorway).toBeNull();
    expect(parsed.topCandidates).toEqual([]);
  });

  it("rejects percentage string confidenceLevel like '95%'", () => {
    expect(
      visionResultSchema.safeParse({ ...validResult, confidenceLevel: "95%" }).success,
    ).toBe(false);
  });

  it("rejects more than 3 topCandidates", () => {
    expect(
      visionResultSchema.safeParse({
        ...validResult,
        topCandidates: ["One", "Two", "Three", "Four"],
      }).success,
    ).toBe(false);
  });

  it("rejects reasoning longer than 500 characters", () => {
    expect(
      visionResultSchema.safeParse({
        ...validResult,
        reasoning: "a".repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe("scanResponseSchema", () => {
  const validIdentification = {
    category: "footwear",
    brand: "Vantor",
    modelName: "Hoop Pro",
    colorway: "Red/White",
    confidenceLevel: "medium",
    reasoning: "Matches red high-top profile.",
    topCandidates: ["Vantor Hoop Pro"],
  };

  it("accepts a response with a matched product", () => {
    const payload = {
      identification: validIdentification,
      match: {
        productId: "00000000-0000-4000-8000-000000000001",
        score: 0.87,
        matchType: "exact" as const,
      },
      quotation: {
        code: "RKX-AB23C",
        status: "QUOTED",
      },
    };
    expect(scanResponseSchema.parse(payload)).toEqual(payload);
  });

  it("accepts a response with null match", () => {
    const payload = {
      identification: validIdentification,
      match: null,
      quotation: {
        code: "RKX-DE45F",
        status: "PENDING_QUOTE",
      },
    };
    expect(scanResponseSchema.parse(payload)).toEqual(payload);
  });

  it("rejects a match score outside [0, 1]", () => {
    expect(
      scanResponseSchema.safeParse({
        identification: validIdentification,
        match: {
          productId: "00000000-0000-4000-8000-000000000001",
          score: 1.5,
        },
        quotation: {
          code: "RKX-AB23C",
          status: "QUOTED",
        },
      }).success,
    ).toBe(false);
  });
});
