---
name: Phase 5 Polish & Free-Tier Deploy
overview: Add GitHub Actions CI with Postgres 16 service, write portfolio-grade README and hygiene checks, deploy on free-tier hosting, and verify all 6 flows (including create product from quotation) on a physical phone / admin session over HTTPS.
todos:
  - id: phase5-ci
    content: "Task 5.1: Add .github/workflows/ci.yml running typecheck, lint, and test with Postgres 16 service"
    status: pending
  - id: phase5-readme-hygiene
    content: "Task 5.2: Write portfolio-grade README.md with architecture diagram, setup steps, and git hygiene audit"
    status: pending
  - id: phase5-free-tier-deploy
    content: "Task 5.3: Deploy DB (Neon/Supabase), Storage (R2/Supabase), Server (Render/Koyeb), and Client (Vercel/CF Pages)"
    status: pending
  - id: phase5-mobile-qa
    content: "Task 5.4: Create docs/QA-CHECKLIST.md and verify all 6 end-to-end flows (incl. create product from quotation) over HTTPS"
    status: pending
---

# Phase 5: Portfolio Polish & Free-Tier Deployment

> **For agentic workers:** Follow `superpowers:subagent-driven-development` or `superpowers:executing-plans`. Expand each task into bite-sized steps before executing, referencing [docs/PLAN.md](docs/PLAN.md).

**Goal:** Prepare the repository for your personal GitHub portfolio (green CI, clear README, high `is-agentic.com` score) and deploy the full stack on free-tier platforms with HTTPS verified on a real phone.

## Tasks

### Task 5.1: GitHub Actions CI & Security Scanning
- **Files:** [.github/workflows/ci.yml](.github/workflows/ci.yml)
- **Details:** Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm audit --audit-level=high` on push and PRs with a `postgres:16-alpine` service container (`TEST_DATABASE_URL` and `DATABASE_URL` configured). Enable GitHub Dependabot alerts and secret scanning.
- **Verify:** Push a branch to your GitHub repo and confirm all CI jobs pass.

### Task 5.2: README & Repository Hygiene
- **Files:** [README.md](README.md), [AGENTS.md](AGENTS.md), `docs/screenshots/*.png`
- **Details:** Document problem statement, Mermaid architecture diagram, local setup (`docker compose up -d`, `db:migrate`, `db:seed`, `npm run dev`), and screenshots. Audit `git ls-files` to ensure no `.env`, API keys, or real inventory files are tracked.
- **Verify:** A fresh clone following only `README.md` reaches a running app.

### Task 5.3: Free-Tier Production Deployment
- **Files:** [server/render.yaml](server/render.yaml) (or Render config docs), [client/vercel.json](client/vercel.json) (SPA rewrite to `/index.html`)
- **Details:**
  - Provision PostgreSQL on Neon or Supabase and run migrations + generic seed.
  - Provision Cloudflare R2 or Supabase Storage (`STORAGE_DRIVER=r2`).
  - Deploy `server/` to Render or Koyeb (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGIN`, `SENTRY_DSN`, storage keys) and verify `GET /api/health` and `GET /api/health/ready` return `200`.
  - Deploy `client/` to Vercel or Cloudflare Pages (`VITE_API_URL`, `VITE_SENTRY_DSN`, `VITE_FB_URL`, `VITE_IG_URL`).
  - Configure free-tier monitoring: Sentry (`@sentry/node` + `@sentry/react`) for error tracking and UptimeRobot or Better Stack pinging `/api/health`.
  - Document Render free-tier cold starts (15–30s) in `README.md`.

### Task 5.4: Real-Device Mobile Verification
- **Files:** [docs/QA-CHECKLIST.md](docs/QA-CHECKLIST.md)
- **Details:** On a physical phone / admin session over HTTPS, verify and record pass/fail for:
  1. Browse, search, and filter the public catalogue.
  2. Front/back camera toggle and gallery upload on `/scan`.
  3. Scan a quotation's QR code with the phone camera to open `/q/:code`.
  4. Copy quote summary and share to social media.
  5. Log in at `/admin`, price a pending quotation, and confirm `/q/:code` updates.
  6. From a quotation, add a product to the catalogue with AI-pre-filled fields (customer photo reused once; replacement upload once).
- **Verify:** All 6 flows pass without console or network errors.
