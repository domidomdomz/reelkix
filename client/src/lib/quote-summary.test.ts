import type { QuotationPublic } from "@reelkix/shared";
import { describe, expect, it } from "vitest";
import { buildQuoteSummary } from "./quote-summary";

const baseQuote: QuotationPublic = {
  code: "RKX-7K2M9",
  status: "QUOTED",
  source: "CATALOGUE",
  customerImageUrl: null,
  aiResult: null,
  quotedModelName: "Air Jordan 1 High Chicago",
  quotedFactoryName: "LJR",
  quotedPriceCents: 650000,
  preferredSize: null,
  expiresAt: "2026-12-13T05:00:00.000Z",
  createdAt: "2026-12-11T05:00:00.000Z",
};

describe("buildQuoteSummary", () => {
  it("includes code, model, factory, price, and link for a quoted item", () => {
    const summary = buildQuoteSummary(baseQuote, "https://reelkix.app");

    expect(summary).toContain("RKX-7K2M9");
    expect(summary).toContain("Air Jordan 1 High Chicago");
    expect(summary).toContain("LJR");
    expect(summary).toContain("6,500");
    expect(summary).toContain("https://reelkix.app/q/RKX-7K2M9");
  });

  it("says Pending manual quote from reelkix for a pending quote", () => {
    const pendingQuote: QuotationPublic = {
      ...baseQuote,
      status: "PENDING_QUOTE",
      source: "AI_SCAN",
      quotedModelName: null,
      quotedFactoryName: null,
      quotedPriceCents: null,
      aiResult: {
        category: "footwear",
        brand: "Nike",
        modelName: "Dunk Low Panda",
        colorway: "Black/White",
        confidenceLevel: "medium",
        reasoning: "Distinctive black and white paneling.",
        topCandidates: ["Nike Dunk Low Panda"],
      },
    };

    const summary = buildQuoteSummary(pendingQuote, "https://reelkix.app");

    expect(summary).toContain("RKX-7K2M9");
    expect(summary).toContain("Pending manual quote from reelkix");
    expect(summary).toContain("Nike Dunk Low Panda");
    expect(summary).toContain("https://reelkix.app/q/RKX-7K2M9");
  });

  it("handles unavailable and expired quotes cleanly", () => {
    const expiredSummary = buildQuoteSummary(
      { ...baseQuote, status: "EXPIRED" },
      "https://reelkix.app",
    );
    expect(expiredSummary).toContain("RKX-7K2M9");
    expect(expiredSummary).toContain("Expired");
    expect(expiredSummary).toContain("https://reelkix.app/q/RKX-7K2M9");

    const unavailableSummary = buildQuoteSummary(
      { ...baseQuote, status: "UNAVAILABLE" },
      "https://reelkix.app",
    );
    expect(unavailableSummary).toContain("RKX-7K2M9");
    expect(unavailableSummary).toContain("Unavailable");
    expect(unavailableSummary).toContain("https://reelkix.app/q/RKX-7K2M9");
  });

  it("includes the preferred size when the customer provided one", () => {
    const summary = buildQuoteSummary(
      { ...baseQuote, preferredSize: "US 10" },
      "https://reelkix.app",
    );
    expect(summary).toContain("Preferred Size: US 10");
  });

  it("omits the preferred size line when none was provided", () => {
    const summary = buildQuoteSummary(baseQuote, "https://reelkix.app");
    expect(summary).not.toContain("Preferred Size");
  });
});
