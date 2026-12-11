import { describe, expect, it } from "vitest";
import { createVisionProvider, VisionParseError } from "./vision.provider.js";
import { MockVisionProvider } from "./mock.vision-provider.js";
import { GeminiVisionProvider } from "./gemini.vision-provider.js";

describe("createVisionProvider", () => {
  it("returns MockVisionProvider when VISION_PROVIDER is mock", () => {
    const provider = createVisionProvider({
      VISION_PROVIDER: "mock",
    });

    expect(provider).toBeInstanceOf(MockVisionProvider);
  });

  it("returns GeminiVisionProvider when VISION_PROVIDER is gemini with API key", () => {
    const provider = createVisionProvider({
      VISION_PROVIDER: "gemini",
      GEMINI_API_KEY: "test-api-key",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
    });

    expect(provider).toBeInstanceOf(GeminiVisionProvider);
  });

  it("throws when VISION_PROVIDER is gemini without GEMINI_API_KEY", () => {
    expect(() =>
      createVisionProvider({
        VISION_PROVIDER: "gemini",
      }),
    ).toThrow(/GEMINI_API_KEY/);
  });
});

describe("VisionParseError", () => {
  it("sets name to VisionParseError and preserves rawText", () => {
    const err = new VisionParseError("Invalid JSON", { rawText: "{bad" });
    expect(err.name).toBe("VisionParseError");
    expect(err.message).toBe("Invalid JSON");
    expect(err.rawText).toBe("{bad");
  });
});
