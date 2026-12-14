import { describe, expect, it } from "vitest";
import { visionResultSchema, type VisionResult } from "@reelkix/shared";
import { MockVisionProvider } from "./mock.vision-provider.js";

describe("MockVisionProvider", () => {
  it("returns a valid default VisionResult when no custom result is configured", async () => {
    const provider = new MockVisionProvider();

    const result = await provider.identify({
      buffer: Buffer.from("fake-image"),
      mimeType: "image/jpeg",
    });

    expect(visionResultSchema.safeParse(result).success).toBe(true);
  });

  it("returns the configured VisionResult", async () => {
    const configured: VisionResult = {
      category: "footwear",
      brand: "Vantor",
      modelName: "Hoop Pro",
      colorway: "Red/White",
      confidenceLevel: "high",
      reasoning: "Distinctive red and white leather upper with perforated toe box.",
      topCandidates: ["Vantor Hoop Pro", "Vantor Court Low"],
    };

    const provider = new MockVisionProvider(configured);

    const result = await provider.identify({
      buffer: Buffer.from("fake-image"),
      mimeType: "image/png",
    });

    expect(result).toEqual(configured);
  });
});
