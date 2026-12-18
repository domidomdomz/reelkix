# Scan Overlay Animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a Waink-inspired scan overlay (neutral brackets, cyan→magenta beam + ring, reelkix mark) on the Scan page preview while AI identification runs.

**Architecture:** Presentation-only React overlay on the existing preview container. A pure progress helper drives the ring (ease to ~90%, hold, complete to 100% on success). `ScanPage` gains a short `completing` state so results appear only after the finish animation (skipped under reduced motion). No API or vision changes.

**Tech Stack:** React 19, TypeScript, Tailwind CSS 4, Vitest, `renderToStaticMarkup` (existing client test style)

**Spec:** `docs/superpowers/specs/2026-12-18-scan-overlay-animation-design.md`

## Global Constraints

- Hybrid colors only: neutral brackets; cyan → magenta on beam and ring
- Progress eases to ~90% over ~2.5–3.5s, holds until API returns, completes to 100% on success (~200–300ms); no fake complete on error
- Center mark is a static reelkix sneaker asset (not the full mini scan-GIF)
- Overlay mounts only during identify (after capture/upload); not on live camera before capture
- `prefers-reduced-motion: reduce`: static brackets + mark; skip complete animation; keep status text
- Do not change compress / `scanImage` / match / quotation behavior
- Follow existing client tests: Vitest + `renderToStaticMarkup` where possible; extract pure helpers for logic
- After substantive work: `npm run typecheck`, `npm test`, `npm run lint` from repo root

---

## File map

| File | Responsibility |
| --- | --- |
| `client/public/reelkix-mark.svg` | Static sneaker mark for the overlay center |
| `client/src/lib/scan-progress.ts` | Pure progress math (ramp → hold → complete) |
| `client/src/lib/scan-progress.test.ts` | Unit tests for progress helper |
| `client/src/components/ScanOverlay.tsx` | Brackets, beam, ring, mark; owns uncontrolled ramp + complete callback |
| `client/src/components/ScanOverlay.test.tsx` | Markup / a11y / reduced-motion structure tests |
| `client/src/index.css` | Keyframes for beam sweep + mark radiate (+ reduced-motion overrides) |
| `client/src/pages/ScanPage.tsx` | Wire overlay; `completing` state; status text under preview |

---

### Task 1: Progress helper + mark asset

**Files:**
- Create: `client/src/lib/scan-progress.ts`
- Create: `client/src/lib/scan-progress.test.ts`
- Create: `client/public/reelkix-mark.svg`

**Interfaces:**
- Produces:
  - `SCAN_PROGRESS_RAMP_MS = 3000`
  - `SCAN_PROGRESS_HOLD = 0.9`
  - `SCAN_COMPLETE_MS = 250`
  - `easeOutCubic(t: number): number`
  - `scanProgressDuringIdentify(elapsedMs: number, rampMs?: number, hold?: number): number` — clamps `0…hold`, eases over `rampMs`
  - `scanProgressDuringComplete(startProgress: number, elapsedMs: number, completeMs?: number): number` — eases `startProgress…1`

- [ ] **Step 1: Write the failing tests**

Create `client/src/lib/scan-progress.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -w client -- src/lib/scan-progress.test.ts`

Expected: FAIL (module not found / cannot resolve `./scan-progress`)

- [ ] **Step 3: Implement the helper**

Create `client/src/lib/scan-progress.ts`:

```ts
export const SCAN_PROGRESS_RAMP_MS = 3000;
export const SCAN_PROGRESS_HOLD = 0.9;
export const SCAN_COMPLETE_MS = 250;

export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

export function scanProgressDuringIdentify(
  elapsedMs: number,
  rampMs: number = SCAN_PROGRESS_RAMP_MS,
  hold: number = SCAN_PROGRESS_HOLD,
): number {
  if (elapsedMs <= 0) return 0;
  if (elapsedMs >= rampMs) return hold;
  return hold * easeOutCubic(elapsedMs / rampMs);
}

export function scanProgressDuringComplete(
  startProgress: number,
  elapsedMs: number,
  completeMs: number = SCAN_COMPLETE_MS,
): number {
  const start = Math.min(1, Math.max(0, startProgress));
  if (elapsedMs <= 0) return start;
  if (elapsedMs >= completeMs) return 1;
  const t = easeOutCubic(elapsedMs / completeMs);
  return start + (1 - start) * t;
}
```

- [ ] **Step 4: Add the static mark asset**

Create `client/public/reelkix-mark.svg` — simple white line-art sneaker on transparent background (viewBox `0 0 64 64`), suitable as a small center mark. Do **not** include brackets, beam, or red rec-dot from the chat GIF. Example path (adjust for visual balance if needed):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <path
    stroke="#fff"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    d="M10 40c2-8 8-14 18-16 6-1 12 0 18 3l6 3c2 1 4 4 3 7-1 2-3 3-6 3H22c-6 0-10-2-12-5z"
  />
  <path
    stroke="#fff"
    stroke-width="2.2"
    stroke-linecap="round"
    d="M18 28c4-6 10-9 18-8M14 44h32"
  />
</svg>
```

If the user later supplies a cleaner static PNG/SVG export of their brand sneaker, replace this file without changing component code (`/reelkix-mark.svg`).

- [ ] **Step 5: Re-run helper tests**

Run: `npm test -w client -- src/lib/scan-progress.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add client/src/lib/scan-progress.ts client/src/lib/scan-progress.test.ts client/public/reelkix-mark.svg
git commit -m "$(cat <<'EOF'
Add scan progress helper and reelkix mark asset.

EOF
)"
```

---

### Task 2: `ScanOverlay` component

**Files:**
- Create: `client/src/components/ScanOverlay.tsx`
- Create: `client/src/components/ScanOverlay.test.tsx`
- Modify: `client/src/index.css`

**Interfaces:**
- Consumes: `scanProgressDuringIdentify`, `scanProgressDuringComplete`, `SCAN_COMPLETE_MS`, `SCAN_PROGRESS_HOLD` from `../lib/scan-progress`; asset `/reelkix-mark.svg`
- Produces:

```ts
export type ScanOverlayProps = {
  /** When true, finish ring to 100% then call onComplete (skipped if reducedMotion). */
  completing?: boolean;
  onComplete?: () => void;
  /** Controlled 0–1 progress; omit for internal ramp. */
  progress?: number;
  /** Force reduced-motion behavior (tests / SSR). Default: matchMedia. */
  reducedMotion?: boolean;
};
```

- [ ] **Step 1: Write the failing component tests**

Create `client/src/components/ScanOverlay.test.tsx`:

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScanOverlay } from "./ScanOverlay";

describe("ScanOverlay", () => {
  it("renders brackets, beam, ring, mark, and status region hooks", () => {
    const html = renderToStaticMarkup(<ScanOverlay progress={0.45} reducedMotion />);
    expect(html).toContain('data-testid="scan-overlay"');
    expect(html).toContain('data-testid="scan-bracket"');
    expect(html).toContain('data-testid="scan-beam"');
    expect(html).toContain('data-testid="scan-ring"');
    expect(html).toContain('src="/reelkix-mark.svg"');
    expect(html).toContain('aria-hidden="true"');
  });

  it("exposes progress on the ring for assistive tech when animated", () => {
    const html = renderToStaticMarkup(
      <ScanOverlay progress={0.9} reducedMotion={false} />,
    );
    expect(html).toContain('aria-valuenow="90"');
    expect(html).toContain('role="progressbar"');
  });

  it("hides the moving beam under reduced motion", () => {
    const html = renderToStaticMarkup(<ScanOverlay progress={0.5} reducedMotion />);
    expect(html).toContain('data-reduced-motion="true"');
    expect(html).not.toContain("scan-beam-animate");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -w client -- src/components/ScanOverlay.test.tsx`

Expected: FAIL (cannot resolve `./ScanOverlay`)

- [ ] **Step 3: Add CSS keyframes**

Append to `client/src/index.css` (keep the existing `@import "tailwindcss";`):

```css
@keyframes reelkix-scan-sweep {
  0% {
    top: 6%;
    opacity: 0;
  }
  8% {
    opacity: 1;
  }
  92% {
    opacity: 1;
  }
  100% {
    top: 94%;
    opacity: 0;
  }
}

@keyframes reelkix-scan-radiate {
  from {
    transform: scale(1);
    opacity: 0.85;
  }
  to {
    transform: scale(1.45);
    opacity: 0;
  }
}

.scan-beam-animate {
  animation: reelkix-scan-sweep 1.25s ease-in-out infinite;
}

.scan-mark-radiate::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 1.5px solid rgb(255 255 255 / 0.9);
  animation: reelkix-scan-radiate 1.25s ease-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .scan-beam-animate {
    animation: none;
  }

  .scan-mark-radiate::before {
    animation: none;
    opacity: 0;
  }
}
```

- [ ] **Step 4: Implement `ScanOverlay`**

Create `client/src/components/ScanOverlay.tsx`:

```tsx
import { useEffect, useRef, useState } from "react";
import {
  SCAN_COMPLETE_MS,
  SCAN_PROGRESS_HOLD,
  scanProgressDuringComplete,
  scanProgressDuringIdentify,
} from "../lib/scan-progress";

export type ScanOverlayProps = {
  completing?: boolean;
  onComplete?: () => void;
  progress?: number;
  reducedMotion?: boolean;
};

function usePrefersReducedMotion(forced?: boolean): boolean {
  const [prefers, setPrefers] = useState(false);
  useEffect(() => {
    if (forced !== undefined) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefers(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [forced]);
  return forced ?? prefers;
}

export function ScanOverlay({
  completing = false,
  onComplete,
  progress: controlledProgress,
  reducedMotion: reducedMotionProp,
}: ScanOverlayProps) {
  const reducedMotion = usePrefersReducedMotion(reducedMotionProp);
  const [internalProgress, setInternalProgress] = useState(0);
  const identifyStartedAt = useRef<number | null>(null);
  const completeStartedAt = useRef<number | null>(null);
  const completeStartProgress = useRef(SCAN_PROGRESS_HOLD);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const isControlled = controlledProgress !== undefined;
  const progress = isControlled ? controlledProgress : internalProgress;

  useEffect(() => {
    if (isControlled) return;
    if (reducedMotion) {
      setInternalProgress(completing ? 1 : SCAN_PROGRESS_HOLD);
      if (completing) onCompleteRef.current?.();
      return;
    }

    let frame = 0;
    const tick = (now: number) => {
      if (completing) {
        if (completeStartedAt.current === null) {
          completeStartedAt.current = now;
          completeStartProgress.current = internalProgress || SCAN_PROGRESS_HOLD;
        }
        const elapsed = now - completeStartedAt.current;
        const next = scanProgressDuringComplete(
          completeStartProgress.current,
          elapsed,
        );
        setInternalProgress(next);
        if (elapsed >= SCAN_COMPLETE_MS) {
          onCompleteRef.current?.();
          return;
        }
      } else {
        completeStartedAt.current = null;
        if (identifyStartedAt.current === null) identifyStartedAt.current = now;
        const elapsed = now - identifyStartedAt.current;
        setInternalProgress(scanProgressDuringIdentify(elapsed));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // internalProgress intentionally omitted: read via ref-style start capture on completing edge
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ramp loop; completing/reducedMotion/isControlled are the triggers
  }, [completing, reducedMotion, isControlled]);

  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div
      data-testid="scan-overlay"
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="pointer-events-none absolute inset-0 z-10"
      aria-hidden="true"
    >
      <div className="absolute inset-[8%] sm:inset-[10%]">
        {(["tl", "tr", "br", "bl"] as const).map((corner) => (
          <span
            key={corner}
            data-testid="scan-bracket"
            className={[
              "absolute h-7 w-7 border-neutral-100 sm:h-9 sm:w-9",
              corner === "tl" && "top-0 left-0 rounded-tl-md border-t-2 border-l-2",
              corner === "tr" && "top-0 right-0 rounded-tr-md border-t-2 border-r-2",
              corner === "br" && "right-0 bottom-0 rounded-br-md border-r-2 border-b-2",
              corner === "bl" && "bottom-0 left-0 rounded-bl-md border-b-2 border-l-2",
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ))}

        {!reducedMotion && (
          <div
            data-testid="scan-beam"
            className="scan-beam-animate absolute right-[6%] left-[6%] h-0.5 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, #48f6ff 0%, #b6adff 50%, #ff78c6 100%)",
              boxShadow: "0 0 16px #48f6ffaa, 0 -12px 28px 4px #75d5ff55",
            }}
          />
        )}
      </div>

      <div className="absolute top-3 right-3 sm:top-4 sm:right-4">
        <div className="relative grid place-items-center">
          <svg
            data-testid="scan-ring"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            width="64"
            height="64"
            viewBox="0 0 64 64"
            className="drop-shadow-sm"
          >
            <defs>
              <linearGradient id="reelkix-scan-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#48f6ff" />
                <stop offset="50%" stopColor="#b6adff" />
                <stop offset="100%" stopColor="#ff78c6" />
              </linearGradient>
            </defs>
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="#151d38"
              stroke="#ffffff55"
              strokeWidth="3"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="url(#reelkix-scan-ring)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 32 32)"
            />
          </svg>
          <span className="pointer-events-none absolute inset-[26%] text-white">
            {/* viewfinder glyph */}
            <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                d="M3 8V5h3M21 8V5h-3M3 16v3h3M21 16v3h-3"
              />
            </svg>
          </span>
        </div>
      </div>

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className={[
            "scan-mark-radiate relative h-12 w-12 overflow-hidden rounded-[28%] sm:h-14 sm:w-14",
            "bg-gradient-to-br from-[#00cbd7] via-[#8682ff] to-[#fc60b1]",
            "shadow-[0_3px_14px_#07132770,inset_0_0_0_1px_#ffffff80]",
          ].join(" ")}
        >
          <img
            src="/reelkix-mark.svg"
            alt=""
            className="h-full w-full object-contain p-2"
            draggable={false}
          />
        </div>
      </div>
    </div>
  );
}
```

**Implementer notes:**

- If the `useEffect` / `internalProgress` dependency warning is noisy, capture start progress in a ref when `completing` flips to `true` instead of reading state in the effect body.
- When `reducedMotion` and `completing`, call `onComplete` once (guard with a ref so Strict Mode does not double-fire results navigation).
- Keep the overlay `aria-hidden="true"`; live status text lives on `ScanPage` (`role="status"`). The ring still exposes `aria-valuenow` for structure tests and future use if the overlay is ever not hidden.

- [ ] **Step 5: Run component tests**

Run: `npm test -w client -- src/components/ScanOverlay.test.tsx`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add client/src/components/ScanOverlay.tsx client/src/components/ScanOverlay.test.tsx client/src/index.css
git commit -m "$(cat <<'EOF'
Add ScanOverlay with brackets, beam, ring, and mark.

EOF
)"
```

---

### Task 3: Wire `ScanPage` completing handoff

**Files:**
- Modify: `client/src/pages/ScanPage.tsx`
- Create: `client/src/pages/ScanPage.scan-state.test.ts` (pure transition helper tests — avoids needing a full page RTL harness)

**Interfaces:**
- Consumes: `ScanOverlay` from `../components/ScanOverlay`
- Extends page state:

```ts
type ScanState =
  | { status: "idle" }
  | { status: "scanning" }
  | { status: "completing"; data: ScanResponse }
  | { status: "ready"; data: ScanResponse }
  | { status: "error"; message: string };
```

- Produces (testable helper in the same file or tiny adjacent module):

```ts
// client/src/pages/scan-state.ts
export function beginScanSuccess(data: ScanResponse): Extract<ScanState, { status: "completing" }> {
  return { status: "completing", data };
}

export function finishScanSuccess(
  state: ScanState,
): Extract<ScanState, { status: "ready" }> | null {
  if (state.status !== "completing") return null;
  return { status: "ready", data: state.data };
}
```

- [ ] **Step 1: Write failing state-helper tests**

Create `client/src/pages/scan-state.ts` tests first via `client/src/pages/scan-state.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests — expect fail**

Run: `npm test -w client -- src/pages/scan-state.test.ts`

Expected: FAIL (module not found)

- [ ] **Step 3: Implement `scan-state.ts`**

```ts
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
```

- [ ] **Step 4: Update `ScanPage.tsx`**

1. Import `ScanOverlay`, and `ScanState` / helpers from `./scan-state` (remove the local `ScanState` type).
2. In `runScan`, on success: `setScanState(beginScanSuccess(result))` instead of `{ status: "ready", data: result }`.
3. On error: unchanged immediate `{ status: "error", message }`.
4. Preview container becomes `relative` and hosts the overlay while scanning **or** completing:

```tsx
{(scanState.status === "scanning" || scanState.status === "completing") && (
  <ScanOverlay
    completing={scanState.status === "completing"}
    onComplete={() => {
      setScanState((prev) => finishScanSuccess(prev) ?? prev);
    }}
  />
)}
```

5. Wrap the preview `<img>` block:

```tsx
{previewUrl && (
  <div className="space-y-3">
    <div className="relative overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
      <img
        src={previewUrl}
        alt="Captured item preview"
        className="max-h-96 w-full object-contain"
      />
      {(scanState.status === "scanning" || scanState.status === "completing") && (
        <ScanOverlay
          completing={scanState.status === "completing"}
          onComplete={() => {
            setScanState((prev) => finishScanSuccess(prev) ?? prev);
          }}
        />
      )}
    </div>

    {(scanState.status === "scanning" || scanState.status === "completing") && (
      <p role="status" className="text-sm text-neutral-600">
        Identifying item…
      </p>
    )}

    {/* existing retry / reset buttons — keep as today */}
  </div>
)}
```

6. **Remove** the old standalone box:

```tsx
{scanState.status === "scanning" && (
  <p role="status" className="rounded-lg border ...">Identifying item…</p>
)}
```

7. Keep `scanState.status === "ready"` result card and error alert as they are today.
8. `handleReset` still sets `{ status: "idle" }`.

- [ ] **Step 5: Run focused tests**

Run:

```bash
npm test -w client -- src/pages/scan-state.test.ts src/components/ScanOverlay.test.tsx src/lib/scan-progress.test.ts
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add client/src/pages/ScanPage.tsx client/src/pages/scan-state.ts client/src/pages/scan-state.test.ts
git commit -m "$(cat <<'EOF'
Wire ScanOverlay into ScanPage with completing handoff.

EOF
)"
```

---

### Task 4: Verification

**Files:** none new (repo-wide checks)

- [ ] **Step 1: Typecheck**

Run: `npm run typecheck`

Expected: exit 0

- [ ] **Step 2: Tests**

Run: `npm test`

Expected: exit 0 (all workspaces)

- [ ] **Step 3: Lint**

Run: `npm run lint`

Expected: exit 0. Fix any new issues in overlay / scan-state files only.

- [ ] **Step 4: Manual smoke (optional but recommended)**

1. `npm run dev`
2. Open `/scan`, upload or capture a photo
3. Confirm brackets, beam, ring easing, center mark during identify
4. Confirm ring completes briefly then results appear
5. Force an error (e.g. offline) and confirm overlay disappears without completing
6. OS reduced-motion on: static brackets + mark, no beam, results appear immediately on success

- [ ] **Step 5: Commit verification fixes only if needed**

If lint/type fixes were required:

```bash
git add -u
git commit -m "$(cat <<'EOF'
Fix scan overlay verification issues.

EOF
)"
```

---

## Spec coverage checklist

| Spec requirement | Task |
| --- | --- |
| Brackets + beam + ring + center mark | Task 2 |
| Hybrid colors | Task 2 |
| Ease to ~90%, hold, complete on success | Tasks 1–3 |
| No fake complete on error | Task 3 |
| Static mark asset (not GIF) | Task 1 |
| Overlay on preview only | Task 3 |
| Status text `role="status"` | Task 3 |
| `prefers-reduced-motion` | Task 2–3 |
| No API/pipeline changes | All tasks |
| Tests for mount/absence/status | Tasks 2–3 (overlay present for scanning/completing; absent for ready/error via page state; status text on page) |
| typecheck / test / lint | Task 4 |
