import { describe, expect, it } from "vitest";
import { generateQuotationCode } from "./code-generator.js";

const CODE_REGEX = /^RKX-[A-HJ-NP-Z2-9]{5}$/;

describe("generateQuotationCode", () => {
  it("matches the RKX-XXXXX format without ambiguous characters", () => {
    for (let i = 0; i < 100; i += 1) {
      const code = generateQuotationCode();
      expect(code).toMatch(CODE_REGEX);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });

  it("generates 1,000 unique codes", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 1000; i += 1) {
      codes.add(generateQuotationCode());
    }
    expect(codes.size).toBe(1000);
  });
});
