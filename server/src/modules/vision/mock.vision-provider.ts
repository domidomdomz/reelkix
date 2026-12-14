import { visionResultSchema, type VisionResult } from "@reelkix/shared";
import type { VisionIdentifyInput, VisionProvider } from "./vision.provider.js";

const DEFAULT_MOCK_RESULT: VisionResult = {
  category: "footwear",
  brand: "Vantor",
  modelName: "Hoop Pro",
  colorway: "Red/White",
  confidenceLevel: "high",
  reasoning: "Mock identification result for local development and testing.",
  topCandidates: ["Vantor Hoop Pro"],
};

export class MockVisionProvider implements VisionProvider {
  private readonly result: VisionResult;

  constructor(result: VisionResult = DEFAULT_MOCK_RESULT) {
    this.result = visionResultSchema.parse(result);
  }

  async identify(input: VisionIdentifyInput): Promise<VisionResult> {
    void input;
    return this.result;
  }
}
