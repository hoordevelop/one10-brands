# Cursor Integration Guide — One10 Brands Marketing (`tackle.fit`) Custom REST API

This archive contains the complete, production-ready, PostgreSQL-tested REST API + Studio Admin Panel built specifically for `https://tackle.fit` (**One10 Brands Marketing**).

## Important Rules for Integration
1. **Do NOT disturb the existing `tackle.fit` visual design or layout** (`#090909` dark theme, `#d71920` red accent, `Big Shoulders` + `Outfit` fonts).
2. **Do NOT break or overwrite the existing free HAIDER AI agent route (`/api/haider/*`)** on `tackle.fit` unless the owner explicitly asks to move HAIDER onto this backend.
3. **Zero dummy data:** All 12 real One10 services, FAQs, `/about`, `/privacy`, `/terms`, and site settings are seeded via `prisma/seed.ts`.

---

## What Is Inside This Package
- `prisma/schema.prisma` — Complete PostgreSQL schema (13 models: `AdminUser`, `RefreshToken`, `ApiKey`, `FormChallenge`, `Service`, `Inquiry`, `QuoteRequest`, `PortfolioItem`, `Faq`, `Testimonial`, `PageContent`, `SiteSetting`, `AiChatSession`, `AiChatMessage`, `AuditLog`)
- `prisma/seed.ts` — Seeds initial admin + all 12 real One10 services + FAQs + `/about`, `/privacy`, `/terms` + site controls
- `src/` — TypeScript + Express + Zod + Prisma REST API:
  - `GET /api/website/bootstrap` — Single-call full website payload (brand, hero, announcement bar, maintenance mode, section toggles, contact/social links, SEO, GA4/GTM/Meta Pixel, 12 services, Why One10, 5-stage process, portfolio, testimonials, home FAQs, pages)
  - `GET/PATCH /api/website/controls` — Visual website controls
  - `POST /api/contact/challenge` & `POST /api/contact` — 100% exact contract matching existing `tackle.fit/contact` form
  - `GET/PATCH/DELETE /api/contact/inquiries` + `GET /api/contact/inquiries/export.csv`
  - `POST /api/quotes` + Admin `GET/PATCH/DELETE /api/quotes` + `GET /api/quotes/export.csv`
  - `GET/POST/PATCH/DELETE /api/services` (and `/api/services/:slug`)
  - `GET/POST/PATCH/DELETE /api/pages` (`/about`, `/privacy`, `/terms`, custom pages)
  - `GET/POST/PATCH/DELETE /api/portfolio`, `/api/faqs`, `/api/testimonials`, `/api/site-settings`
  - `POST /api/auth/login`, `/refresh`, `/logout`, `/change-password`, `GET /api/auth/me`
  - `GET /api/admin/overview`, `/api-keys`, `/audit-logs`
  - `GET /api/docs` & `GET /api/openapi.json`
- `public/admin/` — Ready-to-use One10 Studio Admin Panel served at `/admin`
- `integration/next.config.rewrites.mjs` — Drop-in Next.js rewrites that proxy website API routes to this backend while keeping `/api/haider/*` untouched
- `integration/tackle-fit-client.ts` — Typed TypeScript client for Next.js App Router pages/components
- `render.yaml` & `Dockerfile` & `docker-compose.yml` — Production deployment configs
- `tests/api.integration.test.ts` — Full E2E test suite verified against real PostgreSQL 16.7

---

## Step-by-Step Attachment Plan for Cursor
1. **Place Backend Folder:** Place this `tackle-fit-api` folder in the repository (e.g. `backend/` or as a dedicated sibling service repo for Render/Railway/Fly.io).
2. **Deploy Backend Service (or Run Locally):**
   - Set environment variables from `.env.example` (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `IP_HASH_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS="https://tackle.fit,https://www.tackle.fit"`).
   - Run:
     ```bash
     npm install
     npx prisma generate
     npx prisma db push
     npm run prisma:seed
     npm run build
     npm start
     ```
3. **Wire Existing `tackle.fit` Next.js Frontend Without Breaking UI:**
   - Add `BACKEND_API_URL` (server-side) and `NEXT_PUBLIC_API_URL` to Vercel Environment Variables.
   - Merge `integration/next.config.rewrites.mjs` into `next.config.*` so `/api/contact*`, `/api/quotes*`, `/api/services*`, `/api/website*`, `/api/pages*`, `/api/portfolio*`, `/api/faqs*`, `/api/testimonials*`, `/api/site-settings*`, `/api/auth*`, and `/api/admin*` proxy cleanly to the deployed API (keeping existing `/api/haider/*` intact).
   - Copy `integration/tackle-fit-client.ts` into the Next.js project (`src/lib/tackle-fit-client.ts`) and connect:
     - Homepage & Layout -> `tackleFitApi.getWebsiteBootstrap()` (hero, announcement banner, maintenance mode, section visibility, WhatsApp/email/social links, SEO, analytics)
     - `/services` & `/services/[slug]` -> `tackleFitApi.getServices()` / `tackleFitApi.getServiceBySlug(slug)`
     - `/work` -> `tackleFitApi.getPortfolio()`
     - `/faq` -> `tackleFitApi.getFaqs()`
     - `/about`, `/privacy`, `/terms` -> `tackleFitApi.getPageBySlug(slug)`
     - `/contact` -> Already compatible with `POST /api/contact/challenge` and `POST /api/contact`!
     - Add a clean Quote Request modal/section wired to `tackleFitApi.submitQuoteRequest(...)` matching One10's existing `#090909` / `#d71920` styling.
   - Point the footer `/admin` link (or reverse-proxy `/admin/:path*`) to `${BACKEND_API_URL}/admin`.
4. **Verify:** Run `npm run build` on both backend and Next.js frontend and verify `/health`, `/api/website/bootstrap`, `/contact`, `/quotes`, and `/admin` login work end-to-end.
