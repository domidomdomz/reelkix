import { describe, expect, it } from "vitest";
import { formatPrice } from "./format";

describe("formatPrice", () => {
  it("formats centavos as pesos without decimals", () => {
    expect(formatPrice(350000, "PHP")).toContain("3,500");
  });

  it("formats zero", () => {
    expect(formatPrice(0, "PHP")).toContain("0");
  });
});
