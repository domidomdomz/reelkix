import type { ScanResponse } from "@reelkix/shared";
import { describe, expect, it } from "vitest";
import { beginScanSuccess, finishScanSuccess } from "./scan-state";

const sample: ScanResponse = {
  identification: {
    category: "footwear",
    brand: "Nike",
    modelName: "Kobe 5",
    colorway: "Black Mamba",
    confidenceLevel: "high",
    reasoning: "Clear side profile match.",
    topCandidates: ["Nike Kobe 5"],
  },
  match: null,
  quotation: { code: "RKX-TEST", status: "SCANNED" },
};

describe("scan-state", () => {
  it("beginScanSuccess parks data in completing", () => {
    expect(beginScanSuccess(sample)).toEqual({
      status: "completing",
      data: sample,
    });
  });

  it("finishScanSuccess promotes completing to ready", () => {
    const completing = beginScanSuccess(sample);
    expect(finishScanSuccess(completing)).toEqual({
      status: "ready",
      data: sample,
    });
  });

  it("finishScanSuccess is a no-op for other statuses", () => {
    expect(finishScanSuccess({ status: "scanning" })).toBeNull();
    expect(finishScanSuccess({ status: "idle" })).toBeNull();
  });
});
