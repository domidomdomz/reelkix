---
name: Phase 3 Quotations & QR Code
overview: Implement collision-safe RKX quotation generation with price snapshotting, public quotation lookup, scan integration, and a shareable /q/:code page with QR code and social media CTAs.
todos:
  - id: phase3-shared-quotation-schemas
    content: "Task 3.1: Add quotation Zod schemas and types in shared/ with unit tests"
    status: pending
  - id: phase3-quotations-service
    content: "Task 3.2: Implement RKX code generator and QuotationsService with price snapshotting and 48h expiry"
    status: pending
  - id: phase3-quotations-routes
    content: "Task 3.3: Add POST /api/quotations and GET /api/quotations/:code routes and integrate with /api/vision/scan"
    status: pending
  - id: phase3-quotation-ui
    content: "Task 3.4: Build /q/:code QuotationPage with QR code, copy summary, and social media CTAs, and wire from catalogue and scan"
    status: pending
  - id: phase3-preferred-size
    content: "Enhancement: optional customer preferred size (text, max 50 chars) captured before Request quote / Get Quotation, stored on quotations.preferred_size, shown on /q/:code and in the copy summary, never changes price"
    status: completed
---

# Phase 3: Quotations, Unique ID & QR Code

> **For agentic workers:** Follow `superpowers:subagent-driven-development` or `superpowers:executing-plans`. Expand each task into bite-sized TDD steps before coding, referencing [docs/PLAN.md](docs/PLAN.md).

**Goal:** Every catalogue "Request quote" action and every AI scan creates a persisted quotation with a unique `RKX-XXXXX` code, snapshotted pricing, a public `/q/:code` page, a scannable QR code, and one-tap copy/share to reelkix social media.

**Downstream (Phase 4 Task 4.7):** Admin Quotations UI can create a catalogue product from a quotation, pre-filling from `aiResult` / quote snapshot fields and optionally reusing `customerImageUrl` or uploading a replacement. Persist those fields on every scan-created quotation.

**Architecture:** `quotations` module owns its repository and exposes `QuotationsService` (`createFromProduct`, `createFromScan`, `getByCode`, `updateManualQuote`). Other modules call only this service interface.

**Tech Stack Additions:** `qrcode.react` (client).

## Tasks

### Task 3.1: Shared Quotation Schemas
- **Files:** [shared/src/schemas/quotation.ts](shared/src/schemas/quotation.ts), [shared/src/schemas/quotation.test.ts](shared/src/schemas/quotation.test.ts), [shared/src/index.ts](shared/src/index.ts)
- **Produces:** `quotationPublicSchema`, `createQuotationFromProductSchema`.
- **TDD:** Reject unknown status and non-UUID `productId`.

### Task 3.2: Code Generator & Quotations Service
- **Files:** [server/src/modules/quotations/code-generator.ts](server/src/modules/quotations/code-generator.ts), [server/src/modules/quotations/quotations.repository.ts](server/src/modules/quotations/quotations.repository.ts), [server/src/modules/quotations/quotations.service.ts](server/src/modules/quotations/quotations.service.ts), [server/src/modules/quotations/code-generator.test.ts](server/src/modules/quotations/code-generator.test.ts), [server/src/modules/quotations/quotations.service.test.ts](server/src/modules/quotations/quotations.service.test.ts)
- **Produces:** `generateQuotationCode()` (`/^RKX-[A-HJ-NP-Z2-9]{5}$/`), `QuotationsService` with collision retry (up to 5x), 48h expiry, and immutable price snapshots.
- **TDD:** Verify code format & uniqueness, confirm product price edits do not mutate past quotes, and confirm expired quotes return `EXPIRED`.

### Task 3.3: Quotation Routes & Scan Integration
- **Files:** [server/src/modules/quotations/quotations.routes.ts](server/src/modules/quotations/quotations.routes.ts), [server/src/modules/quotations/quotations.routes.test.ts](server/src/modules/quotations/quotations.routes.test.ts), [server/src/modules/vision/vision.service.ts](server/src/modules/vision/vision.service.ts), [server/src/app.ts](server/src/app.ts)
- **Produces:** `POST /api/quotations`, `GET /api/quotations/:code`, and `quotation: { code, status }` in scan responses.
- **TDD:** Create from catalogue (`201`), unknown product (`404`), unknown code (`404`), unmatched scan creates `PENDING_QUOTE`.

### Task 3.4: Public Quotation Page & QR Code
- **Files:** [client/src/pages/QuotationPage.tsx](client/src/pages/QuotationPage.tsx), [client/src/components/QuoteQr.tsx](client/src/components/QuoteQr.tsx), [client/src/components/StatusPill.tsx](client/src/components/StatusPill.tsx), [client/src/lib/quote-summary.ts](client/src/lib/quote-summary.ts), [client/src/lib/quote-summary.test.ts](client/src/lib/quote-summary.test.ts), [client/src/pages/ProductDetailPage.tsx](client/src/pages/ProductDetailPage.tsx), [client/src/pages/ScanPage.tsx](client/src/pages/ScanPage.tsx)
- **Produces:** `/q/:code` page with QR code, snapshotted quote card, copy summary button, and FB/IG CTA buttons (`VITE_FB_URL`, `VITE_IG_URL`).
- **Verify:** Both catalogue and scan flows navigate to `/q/:code`; QR code scans on a phone; `npm run typecheck && npm run lint && npm test` pass.

### Enhancement: Optional Preferred Size

**Why:** Some products have a different price per size, so the customer's size preference is captured before the quote is requested. It is optional and never changes the price.

- **Shared:** `preferredSizeInputSchema` (trim, max 50, blank becomes `null`); `preferredSize` on `quotationPublicSchema`; `preferredSize` on `createQuotationFromProductSchema`; `requestQuotationBodySchema`. Files: [shared/src/schemas/quotation.ts](shared/src/schemas/quotation.ts), [shared/src/schemas/quotation.test.ts](shared/src/schemas/quotation.test.ts).
- **Database:** `quotations.preferred_size` (`text`, nullable). Migration [server/drizzle/0006_curved_whistler.sql](server/drizzle/0006_curved_whistler.sql). Run `npm run db:migrate` on each environment.
- **Server:** `createFromProduct(productId, preferredSize?)` and `requestManualQuote(code, { preferredSize? })` save the size, and a blank or missing value never overwrites a saved one. `POST /api/quotations/:code/request` accepts an optional body. Files: [server/src/modules/quotations/quotations.service.ts](server/src/modules/quotations/quotations.service.ts), [server/src/modules/quotations/quotations.routes.ts](server/src/modules/quotations/quotations.routes.ts), and their tests.
- **Client:** shared `PreferredSizeField` on [ProductDetailPage.tsx](client/src/pages/ProductDetailPage.tsx) ("Request quote") and [ScanPage.tsx](client/src/pages/ScanPage.tsx) ("Get Quotation", now a button that saves the size, then navigates, for both `SCANNED` and `QUOTED` matches). `QuotationPage` shows a `Preferred size` row, and `buildQuoteSummary` adds `Preferred Size:` when set.
- **Verify:** `buildQuoteSummary` tests cover the line; quotation service and route tests cover storage, blank handling, and the optional request body; `npm run typecheck && npm run lint && npm test` pass.
