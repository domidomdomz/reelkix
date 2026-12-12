# reelkix — Real-Device Mobile QA Checklist

Use this checklist to verify the deployed application on a physical mobile device over HTTPS before marking Phase 5 complete.

## Test Session Metadata

| Field | Value |
| --- | --- |
| **Date** | `YYYY-MM-DD` |
| **Tester** | |
| **Client URL (HTTPS)** | `https://...` |
| **API URL (HTTPS)** | `https://...` |
| **Device & OS** | e.g. iPhone 15 (iOS 18) / Pixel 8 (Android 15) |
| **Browser** | e.g. Safari / Chrome Mobile |

## Pre-Flight Checks

- [ ] `GET <API_URL>/api/health` returns `200 OK`
- [ ] `GET <API_URL>/api/health/ready` returns `200 OK`
- [ ] Client loads over HTTPS with a valid TLS certificate (required for mobile camera access via `getUserMedia`)
- [ ] No uncaught console errors or failed network requests on initial page load

---

## Flow 1: Browse, Search, and Filter the Public Catalogue (`/`)

**Steps:**
1. Open `/` on the physical phone.
2. Scroll through the product grid and verify images, model names, factory names, and prices render cleanly on a mobile viewport.
3. Enter a search query (e.g., brand or model name) and confirm the list filters as expected.
4. Apply category/factory filters and clear them.
5. Tap a product card to open `/products/:id` and verify the product detail view renders properly.

**Expected Result:**
- Responsive mobile layout with no horizontal overflow.
- Search and filter results update accurately with no console or network errors.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Flow 2: Camera Toggle and Gallery Upload on `/scan`

**Steps:**
1. Tap **Scan Item** in the header to navigate to `/scan`.
2. Grant camera permission when prompted by the mobile browser.
3. Verify the rear (environment) camera preview starts, then toggle to the front (user) camera and back to the rear camera.
4. Capture a photo of a sneaker or apparel item and submit it for identification.
5. Confirm a quotation is created and redirects to `/q/:code` (with an `RKX-...` code).
6. Return to `/scan`, use the **Gallery / File Upload** option to select an existing photo from the phone, and submit it.

**Expected Result:**
- Both front and back cameras work over HTTPS without permission or stream errors.
- Both camera capture and gallery upload produce a valid quotation at `/q/:code`.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Flow 3: QR Code Scan to Open `/q/:code`

**Steps:**
1. Open an existing quotation page (`/q/:code`) on a desktop screen or second device so the QR code is visible.
2. Point the physical phone's native camera app (or QR scanner) at the quotation's QR code.
3. Tap the scanned link to open `/q/:code` in the phone's browser.

**Expected Result:**
- The QR code resolves to the live HTTPS URL `/q/:code`.
- The quotation details (unique `RKX-...` ID, status, item image, model/factory/price or pending notice) load without requiring authentication.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Flow 4: Copy Quote Summary and Share to Social Media

**Steps:**
1. On `/q/:code` on the physical phone, tap **Copy Summary** (or the copy button).
2. Paste into a notes app or chat input to verify the copied text includes the quotation code, item details, and shareable link.
3. Tap the social media share / link buttons (e.g., Facebook / Instagram) and confirm they open the configured reelkix social destinations cleanly.

**Expected Result:**
- Clipboard copy succeeds over HTTPS with visual confirmation.
- Social links open properly without broken URLs or blocked popups.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Flow 5: Admin Login, Manual Pricing, and Public Quotation Update (`/admin`)

**Steps:**
1. Navigate to `/admin` (redirects to `/admin/login`) and sign in with an admin account.
2. Open `/admin/quotations` and locate a `pending_review` quotation (e.g., from Flow 2).
3. Enter a manual price and save/price the quotation.
4. Refresh or reopen the corresponding public `/q/:code` page on the phone.

**Expected Result:**
- Admin authentication succeeds and persists across `/admin/*` routes.
- Pricing the pending quotation updates its status and price.
- The public `/q/:code` page reflects the updated status and price immediately with no console or network errors.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Flow 6: Add Product to Catalogue from a Quotation (`/admin/quotations` → `/admin/products`)

**Steps:**
1. In `/admin/quotations`, select a quotation and trigger **Add to Catalogue** (create product from quotation).
2. Verify AI-detected fields are pre-filled, keep the customer's uploaded photo, and submit.
3. Repeat with a second quotation, this time uploading a replacement product image before submitting.
4. Confirm both new products appear in `/admin/products` and on the public catalogue (`/`).

**Expected Result:**
- Both products are created without error, with the expected images stored and rendered on the public catalogue.

- **Status:** `[ ] Pass` / `[ ] Fail`
- **Notes:**

---

## Verification Summary

- [ ] All 5 core mobile HTTPS flows pass without console or network errors.
- [ ] Admin catalogue-from-quotation flow (Flow 6) passes.
- [ ] Any failures found were fixed in separate commits and re-verified above.
