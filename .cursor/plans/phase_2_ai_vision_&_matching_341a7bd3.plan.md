---
name: Phase 2 AI Vision & Matching
overview: Build the image storage adapter, Gemini VisionProvider with Zod validation and mock fallback, pg_trgm product matcher, IP rate-limited scan endpoint, and mobile-friendly camera/gallery scan UI.
todos:
  - id: phase2-shared-vision-schemas
    content: "Task 2.1: Add visionResultSchema and scanResponseSchema in shared/ with unit tests"
    status: pending
  - id: phase2-storage-adapter
    content: "Task 2.2: Implement StorageAdapter interface with LocalDisk and R2/S3-compatible adapters"
    status: pending
  - id: phase2-vision-provider
    content: "Task 2.3: Implement VisionProvider interface, GeminiVisionProvider, and MockVisionProvider with Zod validation"
    status: pending
  - id: phase2-product-matcher
    content: "Task 2.4: Add pg_trgm migration and implement ProductMatcher service with unit tests"
    status: pending
  - id: phase2-scan-endpoint
    content: "Task 2.5: Implement POST /api/vision/scan with file-type validation and IP rate limiting"
    status: pending
  - id: phase2-image-compress
    content: "Task 2.6: Add client-side image compression helper (fitWithin + compressImage) with unit tests"
    status: pending
  - id: phase2-scan-ui
    content: "Task 2.7: Build mobile-friendly ScanPage with front/back camera switcher and gallery fallback"
    status: pending
---

# Phase 2: AI Vision Scan & Product Matching

> **For agentic workers:** Follow `superpowers:subagent-driven-development` or `superpowers:executing-plans`. Expand each task into bite-sized TDD steps before coding, referencing [docs/PLAN.md](docs/PLAN.md).

**Goal:** Customers capture a photo with their front/back camera or pick from their gallery; the server identifies the item via a `VisionProvider` (Google Gemini free tier) and matches it against `products`.

**Downstream (Phase 4 Task 4.7):** `visionResultSchema` fields (`category`, `brand`, `modelName`, `colorway`, `topCandidates`) and the stored customer image URL are later reused to pre-fill “create product from quotation” in the back-office. Keep those contracts stable.

**Architecture:** `vision` module owns `VisionProvider`, `ProductMatcher`, and `POST /api/vision/scan`. It depends on `storage` and `catalogue` only through their service interfaces.

**Tech Stack Additions:** `@fastify/multipart`, `@fastify/rate-limit`, `file-type`, `@google/genai`, `@aws-sdk/client-s3`.

## Data Flow

```mermaid
flowchart LR
  ScanUI["client/ /scan (Camera + Compress)"] -->|POST /api/vision/scan| RateLimit["IP Rate Limit & file-type Check"]
  RateLimit --> Storage["StorageAdapter (Local / R2)"]
  RateLimit --> Vision["VisionProvider (Gemini / Mock)"]
  Vision -->|Zod-validated JSON| Matcher["ProductMatcher (Aliases + pg_trgm)"]
  Matcher --> Result["Identification + Match Result"]
```

## Tasks

### Task 2.1: Shared Vision Schemas
- **Files:** [shared/src/schemas/vision.ts](shared/src/schemas/vision.ts), [shared/src/schemas/vision.test.ts](shared/src/schemas/vision.test.ts), [shared/src/index.ts](shared/src/index.ts)
- **Produces:** `visionResultSchema` (`category`, `brand`, `modelName`, `colorway`, `confidenceLevel`: `high | medium | low`, `reasoning` max 500 chars, `topCandidates` max 3), `scanResponseSchema`.
- **TDD:** Test valid sample, reject `"95%"` confidence, reject >3 `topCandidates`.

### Task 2.2: Storage Adapter
- **Files:** [server/src/shared/storage/storage.interface.ts](server/src/shared/storage/storage.interface.ts), [server/src/shared/storage/local-disk.storage.ts](server/src/shared/storage/local-disk.storage.ts), [server/src/shared/storage/s3-compatible.storage.ts](server/src/shared/storage/s3-compatible.storage.ts), [server/src/shared/storage/storage.factory.ts](server/src/shared/storage/storage.factory.ts)
- **Produces:** `StorageAdapter.uploadImage({ buffer, mimeType, prefix }) -> { key, url }`. In local mode, `@fastify/static` serves `server/uploads/` at `/uploads/` so returned URLs load in the browser.
- **TDD:** Local adapter writes to `uploads/` and returns a URL; unsupported MIME type throws; `GET /uploads/<key>` returns the image; traversal keys like `../secret` return `404`.
- **TDD:** Verify local disk write + URL generation and unsupported MIME rejection; test R2 adapter with stubbed S3 client.

### Task 2.3: VisionProvider, Gemini Adapter & Mock
- **Files:** [server/src/modules/vision/vision.provider.ts](server/src/modules/vision/vision.provider.ts), [server/src/modules/vision/gemini.vision-provider.ts](server/src/modules/vision/gemini.vision-provider.ts), [server/src/modules/vision/mock.vision-provider.ts](server/src/modules/vision/mock.vision-provider.ts), [server/src/modules/vision/vision-prompt.ts](server/src/modules/vision/vision-prompt.ts)
- **Produces:** `VisionProvider.identify({ buffer, mimeType }) -> Promise<VisionResult>`, `VisionParseError`, structured Pino logs for Gemini latency and errors.
- **TDD:** Verify mock output, Gemini valid JSON parsing with stubbed client, and `VisionParseError` on malformed JSON.

### Task 2.4: Product Matcher with `pg_trgm`
- **Files:** Custom Drizzle migration (`CREATE EXTENSION IF NOT EXISTS pg_trgm;`), [server/src/modules/vision/product-matcher.service.ts](server/src/modules/vision/product-matcher.service.ts), [server/src/modules/vision/product-matcher.service.test.ts](server/src/modules/vision/product-matcher.service.test.ts)
- **Produces:** `ProductMatcher.match(result) -> Promise<{ product: Product; score: number } | null>` (normalized alias match = `1`, else `pg_trgm` similarity >= `0.45`).
- **TDD:** Exact alias match, fuzzy model/colorway match, and unrelated item returning `null`.

### Task 2.5: Scan Endpoint & Abuse Protection
- **Files:** [server/src/modules/vision/vision.service.ts](server/src/modules/vision/vision.service.ts), [server/src/modules/vision/vision.routes.ts](server/src/modules/vision/vision.routes.ts), [server/src/modules/vision/vision.routes.test.ts](server/src/modules/vision/vision.routes.test.ts)
- **Produces:** `POST /api/vision/scan` (max 5MB, `file-type` byte check, 10 req/hour per IP with structured warning logs on rate-limit hits).
- **TDD:** Reject text file (`400`), oversized file (`413`), return `200` on valid JPEG with mock provider, return `429` on 11th request.

### Task 2.6: Client Image Compression Helper
- **Files:** [client/src/lib/image-compress.ts](client/src/lib/image-compress.ts), [client/src/lib/image-compress.test.ts](client/src/lib/image-compress.test.ts)
- **Produces:** `fitWithin(width, height, maxSide)` and `compressImage(file, maxSide = 1280)`.
- **TDD:** `fitWithin(4000, 3000, 1280)` -> `{ width: 1280, height: 960 }`; smaller images not upscaled.

### Task 2.7: Mobile Scan Page
- **Files:** [client/src/pages/ScanPage.tsx](client/src/pages/ScanPage.tsx), [client/src/hooks/useCamera.ts](client/src/hooks/useCamera.ts), [client/src/lib/api.ts](client/src/lib/api.ts), [client/src/App.tsx](client/src/App.tsx)
- **Produces:** `/scan` route with front/back `getUserMedia` camera toggle, native gallery fallback, preview, and AI result card.
- **Verify:** Works with `MockVisionProvider` locally and with Gemini over HTTPS tunnel on a phone; `npm run typecheck && npm run lint && npm test` pass.
