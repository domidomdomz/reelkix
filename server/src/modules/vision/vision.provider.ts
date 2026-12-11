import { GoogleGenAI } from "@google/genai";
import type { VisionResult } from "@reelkix/shared";
import { GeminiVisionProvider } from "./gemini.vision-provider.js";
import { MockVisionProvider } from "./mock.vision-provider.js";

export interface VisionIdentifyInput {
  buffer: Buffer;
  mimeType: string;
}

export interface VisionProvider {
  identify(input: VisionIdentifyInput): Promise<VisionResult>;
}

export interface VisionLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

export class VisionParseError extends Error {
  public readonly rawText?: string;

  constructor(
    message: string,
    options?: { cause?: unknown; rawText?: string },
  ) {
    super(message, { cause: options?.cause });
    this.name = "VisionParseError";
    this.rawText = options?.rawText;
  }
}

export interface VisionProviderConfig {
  VISION_PROVIDER: "gemini" | "mock";
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

export function createVisionProvider(
  cfg: VisionProviderConfig,
  options?: { logger?: VisionLogger },
): VisionProvider {
  if (cfg.VISION_PROVIDER === "mock") {
    return new MockVisionProvider();
  }

  if (!cfg.GEMINI_API_KEY) {
    throw new Error("Gemini vision provider requires GEMINI_API_KEY");
  }

  const client = new GoogleGenAI({ apiKey: cfg.GEMINI_API_KEY });

  return new GeminiVisionProvider({
    client,
    model: cfg.GEMINI_MODEL,
    logger: options?.logger,
  });
}
