# Scan Overlay Animation — Design

**Date:** 2026-12-18  
**Status:** Approved for planning  
**Scope:** Client-only presentation during AI item identification on `/scan`

## Goal

When a customer captures or uploads a photo on the Scan page, show a Waink / GTA VI–inspired scan overlay on the preview while the vision API runs: corner brackets, sweeping beam, progress ring, and a centered reelkix mark — without changing compress, API, or match behavior.

## Reference

[wainkinpublic.com](https://wainkinpublic.com) live scanner and landing tour use:

- Corner viewfinder brackets (cyan top / pink bottom in their UI)
- Horizontal cyan beam sweeping top → bottom while `.scanning`
- Circular hold/progress ring that fills during the scan hold
- Brand mark with radiate pulse on lock

reelkix adapts that language to a hybrid palette and a post-capture preview (not live AR silhouette detection).

## Decisions (locked)

| Topic | Choice |
| --- | --- |
| Feature set | Brackets + sweeping beam + progress ring + center pulse mark |
| Color | Hybrid: neutral brackets; cyan → magenta on beam and ring |
| Progress | Ease toward ~90% over ~2.5–3.5s, hold until API returns, then complete to 100% on success |
| Center mark | reelkix logo (asset to be added; prefer static sneaker frame/SVG so it does not fight the outer beam) |
| Approach | Overlay on existing preview image container (`ScanOverlay`); no full-bleed scanner stage |

## Current behavior

`ScanPage` sets `scanState` to `scanning` in `runScan`, shows the preview image, and a plain “Identifying item…” status box. No visual overlay exists today.

## Design

### Components & placement

- Add a `ScanOverlay` component rendered only while `scanState.status === "scanning"`.
- Mount it as an absolute layer on the existing preview image container (same rounded frame).
- Overlay contents:
  - Neutral L-brackets at four corners
  - Horizontal beam with cyan → magenta glow on a gentle loop while the overlay is up
  - Circular progress ring with the same spectrum stroke
  - Center mark: reelkix sneaker logo with a soft radiate pulse
- Replace the standalone “Identifying item…” box with a short `role="status"` line under (or adjacent to) the preview so assistive tech still announces progress.

### Timing & state

- Mount when `runScan` enters `scanning`.
- Progress: ease `0 → ~90%` over ~2.5–3.5s, then hold.
- On API success: keep the overlay visible, animate ring `90 → 100%` over ~200–300ms, then transition `scanState` to `ready` (and unmount the overlay). Implementation may use a brief local “completing” flag inside `ScanOverlay` or `ScanPage` so results do not appear before that finish animation; do not change the API response shape.
- On API error: dismiss the overlay immediately and show the error (no fake complete).
- Beam stays secondary to the ring (gentle loop).
- `prefers-reduced-motion: reduce`: static brackets + centered logo; no beam/ring motion; keep text status. On success, skip the complete animation and show results immediately.
- No changes to image compression, `scanImage` API, matching, or quotation flows — overlay is presentation only.

### Assets

- Add the reelkix mark under `client/public/` (preferred for a simple `<img src>`) or `client/src/assets/`.
- Source: user-provided mark from design chat. Prefer a **static** PNG/SVG sneaker frame extracted from or derived from that asset. Avoid embedding the full mini scan-GIF as the center mark (it already has brackets + sweep and would clash with the overlay).

### Files (expected)

- `client/src/components/ScanOverlay.tsx` (+ styles via Tailwind / small CSS module or shared keyframes as fits the repo)
- `client/src/pages/ScanPage.tsx` — wire overlay onto preview; status text tweak
- Logo asset under `client/public/` (or `client/src/assets/`)
- `client/src/components/ScanOverlay.test.tsx` (and/or ScanPage test updates)

### Tests

- Overlay present when scan status is `scanning`
- Overlay absent on `ready` and `error`
- Accessible status text remains while scanning

### Out of scope

- Live-camera overlay before capture
- Real object silhouettes / segmentation / neon outline of the shoe in the photo
- Full-bleed phone-style scanner stage
- AI/API/pipeline changes

## Success criteria

1. Capturing or uploading a photo shows the overlay on the preview through the scan; on success it completes the ring then shows results; on error it clears immediately.
2. Visual language matches the locked decisions (hybrid colors, brackets, beam, ring, center mark).
3. Progress eases to ~90%, completes on success, and does not fake-complete on error.
4. Reduced-motion users get a non-animated but clear scanning state.
5. Typecheck, lint, and existing + new tests pass.
