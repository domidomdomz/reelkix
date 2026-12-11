import { visionResultSchema, type VisionResult } from "@reelkix/shared";
import { VISION_IDENTIFY_PROMPT } from "./vision-prompt.js";
import {
  VisionParseError,
  type VisionIdentifyInput,
  type VisionLogger,
  type VisionProvider,
} from "./vision.provider.js";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export interface GeminiModelsClient {
  generateContent(params: {
    model: string;
    contents: Array<{
      inlineData?: { data: string; mimeType: string };
      text?: string;
    }>;
    config?: {
      responseMimeType?: string;
    };
  }): Promise<{ text?: string }>;
}

export interface GeminiClient {
  models: GeminiModelsClient;
}

export interface GeminiVisionProviderOptions {
  client: GeminiClient;
  model?: string;
  logger?: VisionLogger;
}

export class GeminiVisionProvider implements VisionProvider {
  private readonly client: GeminiClient;
  private readonly model: string;
  private readonly logger?: VisionLogger;

  constructor(options: GeminiVisionProviderOptions) {
    this.client = options.client;
    this.model = options.model ?? DEFAULT_GEMINI_MODEL;
    this.logger = options.logger;
  }

  async identify(input: VisionIdentifyInput): Promise<VisionResult> {
    const start = performance.now();
    let rawText: string | undefined;

    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: [
          {
            inlineData: {
              data: input.buffer.toString("base64"),
              mimeType: input.mimeType,
            },
          },
          { text: VISION_IDENTIFY_PROMPT },
        ],
        config: {
          responseMimeType: "application/json",
        },
      });

      rawText = response.text;
    } catch (err) {
      const latencyMs = Math.round(performance.now() - start);
      this.logger?.error(
        { err, model: this.model, latencyMs },
        "Gemini vision request failed",
      );
      throw err;
    }

    const latencyMs = Math.round(performance.now() - start);

    if (!rawText || rawText.trim().length === 0) {
      this.logger?.error(
        { model: this.model, latencyMs },
        "Gemini vision returned empty response",
      );
      throw new VisionParseError("Gemini vision returned an empty response", {
        rawText,
      });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch (cause) {
      this.logger?.error(
        { err: cause, model: this.model, latencyMs },
        "Gemini vision returned invalid JSON",
      );
      throw new VisionParseError("Gemini vision returned invalid JSON", {
        cause,
        rawText,
      });
    }

    const validated = visionResultSchema.safeParse(parsedJson);
    if (!validated.success) {
      this.logger?.error(
        { err: validated.error, model: this.model, latencyMs },
        "Gemini vision output failed schema validation",
      );
      throw new VisionParseError(
        "Gemini vision output failed schema validation",
        {
          cause: validated.error,
          rawText,
        },
      );
    }

    this.logger?.info(
      {
        model: this.model,
        latencyMs,
        confidenceLevel: validated.data.confidenceLevel,
      },
      "Gemini vision identification completed",
    );

    return validated.data;
  }
}
