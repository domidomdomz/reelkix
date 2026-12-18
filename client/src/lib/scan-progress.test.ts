import { describe, expect, it } from "vitest";
import {
  SCAN_COMPLETE_MS,
  SCAN_PROGRESS_HOLD,
  SCAN_PROGRESS_RAMP_MS,
  scanProgressDuringComplete,
  scanProgressDuringIdentify,
} from "./scan-progress";

describe("scanProgressDuringIdentify", () => {
  it("starts at 0", () => {
    expect(scanProgressDuringIdentify(0)).toBe(0);
  });

  it("eases toward the hold target by the ramp duration", () => {
    const mid = scanProgressDuringIdentify(SCAN_PROGRESS_RAMP_MS / 2);
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(SCAN_PROGRESS_HOLD);
    expect(scanProgressDuringIdentify(SCAN_PROGRESS_RAMP_MS)).toBeCloseTo(
      SCAN_PROGRESS_HOLD,
      5,
    );
  });

  it("holds at the target after the ramp", () => {
    expect(scanProgressDuringIdentify(SCAN_PROGRESS_RAMP_MS + 5000)).toBe(
      SCAN_PROGRESS_HOLD,
    );
  });
});

describe("scanProgressDuringComplete", () => {
  it("reaches 1 by the complete duration", () => {
    expect(scanProgressDuringComplete(0.9, 0)).toBeCloseTo(0.9, 5);
    expect(scanProgressDuringComplete(0.9, SCAN_COMPLETE_MS)).toBe(1);
  });

  it("clamps above 1", () => {
    expect(scanProgressDuringComplete(0.9, SCAN_COMPLETE_MS + 100)).toBe(1);
  });
});
