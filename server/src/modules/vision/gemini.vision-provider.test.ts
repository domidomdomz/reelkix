import { describe, expect, it, vi } from "vitest";
import type { VisionResult } from "@reelkix/shared";
import {
  GeminiVisionProvider,
  type GeminiClient,
} from "./gemini.vision-provider.js";
import { VisionParseError, type VisionLogger } from "./vision.provider.js";

const VALID_RESULT: VisionResult = {
  category: "footwear",
  brand: "Vantor",
  modelName: "Hoop Pro",
  colorway: "Red/White",
  confidenceLevel: "high",
  reasoning: "High-top basketball silhouette with red overlays.",
  topCandidates: ["Vantor Hoop Pro", "Vantor Dunk High"],
};

function createStubLogger(): VisionLogger {
  return {
    info: vi.fn(),
    error: vi.fn(),
  };
}

describe("GeminiVisionProvider", () => {
  it("parses valid JSON response from Gemini and logs latency", async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify(VALID_RESULT),
    });
    const client: GeminiClient = { models: { generateContent } };
    const logger = createStubLogger();

    const provider = new GeminiVisionProvider({
      client,
      model: "gemini-3.5-flash-lite",
      logger,
    });

    const buffer = Buffer.from("jpeg-bytes");
    const result = await provider.identify({ buffer, mimeType: "image/jpeg" });

    expect(result).toEqual(VALID_RESULT);
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-3.5-flash-lite",
        config: { responseMimeType: "application/json" },
        contents: expect.arrayContaining([
          {
            inlineData: {
              data: buffer.toString("base64"),
              mimeType: "image/jpeg",
            },
          },
        ]),
      }),
    );
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-3.5-flash-lite",
        confidenceLevel: "high",
        latencyMs: expect.any(Number),
      }),
      expect.any(String),
    );
  });

  it("throws VisionParseError on malformed JSON", async () => {
    const client: GeminiClient = {
      models: {
        generateContent: vi.fn().mockResolvedValue({ text: "{not valid json" }),
      },
    };
    const logger = createStubLogger();
    const provider = new GeminiVisionProvider({ client, logger });

    await expect(
      provider.identify({ buffer: Buffer.from("img"), mimeType: "image/jpeg" }),
    ).rejects.toBeInstanceOf(VisionParseError);

    expect(logger.error).toHaveBeenCalled();
  });

  it("throws VisionParseError when response text is empty", async () => {
    const client: GeminiClient = {
      models: {
        generateContent: vi.fn().mockResolvedValue({ text: "" }),
      },
    };
    const logger = createStubLogger();
    const provider = new GeminiVisionProvider({ client, logger });

    await expect(
      provider.identify({ buffer: Buffer.from("img"), mimeType: "image/jpeg" }),
    ).rejects.toBeInstanceOf(VisionParseError);
  });

  it("throws VisionParseError when JSON fails Zod validation (missing required field)", async () => {
    const { modelName: _omitted, ...missingModelName } = VALID_RESULT;
    void _omitted;
    const client: GeminiClient = {
      models: {
        generateContent: vi.fn().mockResolvedValue({
          text: JSON.stringify(missingModelName),
        }),
      },
    };
    const logger = createStubLogger();
    const provider = new GeminiVisionProvider({ client, logger });

    await expect(
      provider.identify({ buffer: Buffer.from("img"), mimeType: "image/jpeg" }),
    ).rejects.toBeInstanceOf(VisionParseError);

    expect(logger.error).toHaveBeenCalled();
  });

  it("logs and rethrows when the Gemini client rejects", async () => {
    const networkError = new Error("Gemini API unavailable");
    const client: GeminiClient = {
      models: {
        generateContent: vi.fn().mockRejectedValue(networkError),
      },
    };
    const logger = createStubLogger();
    const provider = new GeminiVisionProvider({ client, logger });

    await expect(
      provider.identify({ buffer: Buffer.from("img"), mimeType: "image/jpeg" }),
    ).rejects.toThrow("Gemini API unavailable");

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        err: networkError,
        latencyMs: expect.any(Number),
      }),
      expect.any(String),
    );
  });
});
