# reelkix — MVP Product & Technical Specification

## 1. Goals
1. Let customers browse reelkix's sneakers and apparel without creating an account.
2. Let customers snap or upload a photo of a shoe/apparel item to identify it via AI Vision and get an instant quotation (if in the catalogue) or a pending quotation (for manual admin pricing).
3. Generate a unique Quotation ID (`RKX-...`) and QR code that customers can share with reelkix's social media accounts to proceed with ordering.
4. Provide a role-restricted back-office for `admin` and `super_admin` users.
5. Run entirely on free-tier platforms for MVP while maintaining high engineering quality (clean modular monolith, strong typing, tests, CI-ready, high `is-agentic.com` score).

## 2. Out of Scope (MVP)
- Online payments / checkout gateway
- Customer accounts / login
- Automated social media DM bots
- Inventory stock-count reservation

---

## 3. User Roles & Permissions

| Role | Access |
| :--- | :--- |
| **Customer (Anonymous)** | Browse/filter public catalogue, scan/upload photo, view own quotation via unique URL/ID/QR. |
| **Admin** | Login to back-office; CRUD products; view pending quotations; set manual price/factory/availability on quotations; update quotation status; create a catalogue product from a quotation (pre-filled from AI Vision, with optional reuse or replace of the customer photo). |
| **Super Admin** | Everything Admin can do + create/deactivate Admin accounts and manage shop settings (e.g., social links, quote expiry duration). |

---

## 4. Core User Flows

### Flow A: Public Catalogue
1. Customer visits `/catalogue` (or `/`).
2. Can search by keyword and filter by `category` (Shoes, Apparel, Sunglasses, etc.), `condition_type` (UA, Authentic), `brand`, and `price` range.
3. Clicking a product shows full details: photos, model name, colorway, factory/batch name, available size range (factory-produced range, e.g. `US7 - US13`, `EU36 - EU45`, `S - XXL`; not inventory stock), price, category, an optional **Preferred size** input, and a **"Request Quote"** button that pre-fills a quotation.

### Flow B: Visual Scan & Quotation
1. Customer visits `/scan` on mobile or desktop.
2. Customer chooses:
   - **Camera** (in-app `getUserMedia` with front/back toggle over HTTPS, or native mobile camera fallback), OR
   - **Gallery / Folder upload** (`<input type="file" accept="image/*" />`).
3. Client compresses the image (e.g., max 1280px, WebP/JPEG, <1MB) before upload.
4. Backend applies IP rate limiting, uploads the image to object storage, and calls `VisionProvider.identify(image)`.
5. `VisionProvider` returns structured JSON (validated with Zod):
   ```json
   {
     "category": "shoes",
     "brand": "Nike",
     "model_name": "Air Jordan 1 Retro High OG",
     "colorway": "Chicago",
     "confidence_level": "high",
     "reasoning": "High-top silhouette with red overlays, white mid-panel, black Swoosh.",
     "top_candidates": ["Air Jordan 1 Retro High OG Chicago", "Air Jordan 1 Mid Chicago"]
   }
   ```
6. Backend matches the AI output against `products` using normalized aliases + PostgreSQL trigram similarity (`pg_trgm`).
7. **Branch 1 — Match Found:**
   - Creates a `quotation` with status `QUOTED`, snapshotting `model_name`, `factory_name`, and `price`.
8. **Branch 2 — No Match Found:**
   - Creates a `quotation` with status `PENDING_QUOTE`, storing the AI identification result and customer photo URL so an Admin can manually price it.
9. The scan result shows the AI identification and a **Get Quotation** button. Before pressing it, the customer may enter an optional **Preferred size** (see below). Pressing it saves the size, moves an unmatched `SCANNED` quotation to `PENDING_QUOTE`, and redirects the customer to `/q/:code` (e.g., `/q/RKX-8492A`), which displays:
   - Uploaded photo + AI identification & confidence level (`High` / `Medium` / `Low`)
   - Matched quote (Model, Factory, Price) OR *"Pending manual quote from reelkix"*
   - Preferred size, when one was given
   - Unique Quotation ID + scannable QR code (encoding the `/q/:code` URL)
   - One-tap **"Copy Quote Summary"** and **"Send to reelkix Social Media"** buttons.

**Preferred size (Flows A and B):** Some products have a different price per size, so the customer's size preference is captured before the quote is requested. It is optional and free text (e.g., `US 10`, `EU 44`, `L`), trimmed, and limited to 50 characters. A blank value is stored as `null`. It is stored on the quotation and shown to the customer on `/q/:code` and in **Copy Quote Summary** as `Preferred Size: …`. It never changes the quoted price, and admins see it in the back-office.

### Flow C: Back-Office Manual Quoting
1. Admin logs in at `/admin/login`.
2. Views the **Pending Quotations** queue (or scans/opens a customer's QR code).
3. Sees the customer's uploaded photo, AI identification, and the customer's preferred size (or `Not specified`).
4. Enters `model_name`, `factory_name`, `price`, and `admin_notes` (or marks `UNAVAILABLE`), changing status to `QUOTED`.
5. Customer refreshing `/q/:code` immediately sees the updated quotation.

### Flow D: Create Product from Quotation
1. Admin opens a quotation in the back-office Quotations page (typically a `PENDING_QUOTE` or unmatched scan that should join the catalogue).
2. Chooses **Add to catalogue** (or equivalent).
3. Product create form is pre-filled from the quotation's AI Vision result (`category`, `brand`, `model_name` → product name, `colorway`, and useful `aliases` from `top_candidates` / model text where available). Quoted snapshot fields (`quoted_model_name`, `quoted_factory_name`, `quoted_price_cents`) pre-fill when present.
4. For the product image, the admin may:
   - **Reuse** the customer's uploaded photo (`customer_image_url`) as a product `image_urls` entry, or
   - **Overwrite** by uploading a different photo (stored via object storage like other product images).
5. Admin completes any remaining required fields (e.g. `condition_type`, `factory_name`, `price`, `size_range`) and saves.
6. The new product appears in the public catalogue; the source quotation may optionally be linked via `matched_product_id` when that does not conflict with existing quote semantics.

---

## 5. Database Schema (PostgreSQL + Drizzle ORM)

### `users` (Back-Office Only)
- `id` (uuid, PK)
- `email` (text, unique, not null)
- `password_hash` (text, not null)
- `role` (enum: `admin` | `super_admin`, not null)
- `is_active` (boolean, default true)
- `created_at`, `updated_at` (timestamp)

### `products`
- `id` (uuid, PK)
- `sku` (text, unique, nullable) — e.g. `"DZ5485-612"` (optional for generic apparel/UA items)
- `name` (text, not null) — e.g. `"Air Jordan 1 High Chicago"`
- `brand` (text, not null)
- `category` (enum: `shoes` | `shirts` | `pants` | `sunglasses` | `apparel_other`, not null)
- `condition_type` (enum: `replica` [displayed as `UA`] | `authentic`, not null)
- `factory_name` (text, nullable) — e.g. `"LJR"`, `"GX"`, or `null` for authentic
- `colorway` (text, nullable)
- `size_range` (text, nullable) — factory-produced size range, e.g. `"US7 - US13"`, `"EU36 - EU45"`, `"S - XXL"` (informational, not inventory stock)
- `price_cents` (integer, not null)
- `currency` (text, default `'PHP'`)
- `aliases` (text[], default `'{}'`) — search/matching keywords
- `image_urls` (text[], default `'{}'`)
- `is_available` (boolean, default true)
- `created_at`, `updated_at` (timestamp)

### `quotations`
- `id` (uuid, PK)
- `code` (text, unique, not null) — e.g. `"RKX-8492A"`
- `status` (enum: `PENDING_QUOTE` | `QUOTED` | `UNAVAILABLE` | `EXPIRED`, not null)
- `source` (enum: `AI_SCAN` | `CATALOGUE`, not null)
- `customer_image_url` (text, nullable)
- `ai_result` (jsonb, nullable) — structured VisionProvider output
- `matched_product_id` (uuid, FK -> `products.id`, nullable)
- `quoted_model_name` (text, nullable) — snapshot
- `quoted_factory_name` (text, nullable) — snapshot
- `quoted_price_cents` (integer, nullable) — snapshot
- `preferred_size` (text, nullable) — customer's optional size preference (max 50 chars, trimmed; blank stored as `null`); set at quote creation or on the scan **Get Quotation** step; not a price snapshot
- `admin_notes` (text, nullable)
- `quoted_by_user_id` (uuid, FK -> `users.id`, nullable)
- `expires_at` (timestamp, nullable)
- `created_at`, `updated_at` (timestamp)

---

## 6. Free-Tier Hosting & Services
- **Frontend**: Vercel or Cloudflare Pages (free, automatic HTTPS for mobile camera)
- **Backend**: Render or Koyeb free tier (Node.js + Fastify)
- **Database**: Supabase or Neon free PostgreSQL
- **Storage**: Supabase Storage or Cloudflare R2 (10GB free)
- **AI Vision**: Google Gemini API (free tier via AI Studio)

## 7. Security & Abuse Prevention
- Register `@fastify/helmet` for standard HTTP security headers and lock CORS to `CORS_ORIGIN`.
- Rate limit `POST /api/vision/scan` by IP (10 requests/hour) and `POST /api/admin/auth/login` by IP (5 attempts/15 minutes).
- Validate uploaded image bytes (`file-type` check for `image/jpeg`, `image/png`, `image/webp`) and max file size (5MB).
- Protect `/api/admin/*` with argon2 password hashing, HttpOnly/SameSite=Lax/Secure JWT cookie auth, and RBAC middleware (`requireRole('admin' | 'super_admin')`).
- Use parameterized queries via Drizzle ORM and Zod input validation on all routes.
- Run `npm audit --audit-level=high` in CI and enable GitHub Dependabot & secret scanning.

## 8. Logging, Monitoring & Health Checks
- **Health Checks**: `GET /api/health` (liveness, `200 { status: "ok" }`) and `GET /api/health/ready` (DB readiness running `SELECT 1`, returning `200` or `503`).
- **Logging**: Fastify Pino structured logging with redaction for `req.headers.cookie`, `req.headers.authorization`, `*.password`, and `*.passwordHash`. Log structured events for failed admin logins, rate-limit hits, and Gemini API latency/errors.
- **Monitoring (Free Tier)**: Sentry for `client/` and `server/` error tracking; UptimeRobot or Better Stack pinging `/api/health`.
