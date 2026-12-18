import type { ScanResponse } from "@reelkix/shared";

export type ScanState =
  | { status: "idle" }
  | { status: "scanning" }
  | { status: "completing"; data: ScanResponse }
  | { status: "ready"; data: ScanResponse }
  | { status: "error"; message: string };

export function beginScanSuccess(
  data: ScanResponse,
): Extract<ScanState, { status: "completing" }> {
  return { status: "completing", data };
}

export function finishScanSuccess(
  state: ScanState,
): Extract<ScanState, { status: "ready" }> | null {
  if (state.status !== "completing") return null;
  return { status: "ready", data: state.data };
}
