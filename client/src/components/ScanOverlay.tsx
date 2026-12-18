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
  const internalProgressRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  const hasCalledCompleteRef = useRef(false);

  const isControlled = controlledProgress !== undefined;
  const progress = isControlled
    ? controlledProgress
    : reducedMotion
      ? completing
        ? 1
        : SCAN_PROGRESS_HOLD
      : internalProgress;

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!completing) {
      hasCalledCompleteRef.current = false;
    }

    if (isControlled) return;
    if (reducedMotion) {
      if (completing && !hasCalledCompleteRef.current) {
        hasCalledCompleteRef.current = true;
        onCompleteRef.current?.();
      }
      return;
    }

    let frame = 0;
    const tick = (now: number) => {
      if (completing) {
        if (completeStartedAt.current === null) {
          completeStartedAt.current = now;
          completeStartProgress.current =
            internalProgressRef.current || SCAN_PROGRESS_HOLD;
        }
        const elapsed = now - completeStartedAt.current;
        const next = scanProgressDuringComplete(
          completeStartProgress.current,
          elapsed,
        );
        internalProgressRef.current = next;
        setInternalProgress(next);
        if (elapsed >= SCAN_COMPLETE_MS) {
          if (!hasCalledCompleteRef.current) {
            hasCalledCompleteRef.current = true;
            onCompleteRef.current?.();
          }
          return;
        }
      } else {
        completeStartedAt.current = null;
        if (identifyStartedAt.current === null) identifyStartedAt.current = now;
        const elapsed = now - identifyStartedAt.current;
        const next = scanProgressDuringIdentify(elapsed);
        internalProgressRef.current = next;
        setInternalProgress(next);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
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
            !reducedMotion && "scan-mark-radiate",
            "relative h-12 w-12 rounded-[28%] sm:h-14 sm:w-14",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div
            className={[
              "relative h-full w-full overflow-hidden rounded-[28%]",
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
    </div>
  );
}
