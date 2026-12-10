# One10 Brands Marketing (`tackle.fit`) — Custom REST API, Admin Panel & HAIDER AI Backend

Production-ready **Node.js + TypeScript + Express + Prisma + PostgreSQL** backend engineered specifically for [https://tackle.fit](https://tackle.fit) (**One10 Brands Marketing**) and the **HAIDER** AI agent.

## Features

- **100% Compatible with Existing `tackle.fit/contact` Form:**
  - `POST /api/contact/challenge` — DB-backed, one-time anti-spam challenge UUID (atomic replay protection)
  - `POST /api/contact` — Exact `tackle.fit` payload validation (`fullName`, `businessName`, `email`, `whatsapp`, `service`, `budget`, `description`, `website` honeypot, `challengeId`), hashed IP spam metadata, optional Resend email notification
- **Dedicated Quote Requests Workflow (`/api/quotes`):**
  - Multi-service quote intake with auto-generated reference codes (`QTE-YYYY-XXXXXX`), scope/budget/timeline storage, and admin quoting workflow (`quotedAmount`, `currency`, status tracking)
- **Dynamic Services & Website CMS (`/api/services`, `/api/faqs`, `/api/portfolio`, `/api/site-settings`):**
  - Pre-seeded with all **12 real One10 Brands Marketing services** (`digital-marketing`, `meta-ads`, `google-ads`, `whatsapp-marketing`, `email-marketing`, `website-development`, `seo`, `crm-development`, `lead-generation`, `branding-design`, `social-media`, `digital-growth`), FAQs, and site settings — zero fake portfolio data
- **HAIDER AI Agent Backend (`/api/haider/*`):**
  - `GET /api/haider/context` — Real-time business knowledge feed (live services, FAQs, published portfolio, contact info)
  - `POST /api/haider/chat` — **Multi-provider LLM engine** supporting **OpenAI**, **Google Gemini** (free tier available), and **Groq** (free tier available), automatically selecting whichever key is configured in `.env`, with PostgreSQL conversation history
  - `POST /api/haider/leads` — Saves leads or quote requests directly from HAIDER chats into PostgreSQL
- **Secure Admin Authentication & One10 Studio Admin Panel (`/admin`):**
  - `bcryptjs` password hashing, short-lived JWT access tokens + rotated HttpOnly refresh tokens, RBAC (`SUPER_ADMIN`, `ADMIN`, `EDITOR`), scoped API keys, and audit logs
  - Ready-to-use dark-theme Admin Dashboard (`/admin`) matching One10's `#090909` + `#d71920` branding

---

## Quick Start (Local Development)

### 1. Configure Environment
```bash
cp .env.example .env
```
Edit `.env` and set:
- `DATABASE_URL` (Neon, Supabase, Railway, or local PostgreSQL via `docker compose up -d`)
- Strong random `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `IP_HASH_SALT`
- Your preferred `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- Optional AI provider key for HAIDER (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `GROQ_API_KEY`)
- Optional `RESEND_API_KEY` for email notifications

### 2. Push Schema & Seed Real One10 Data
```bash
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

### 3. Start the Server
```bash
npm run dev
```
- **API Root:** `http://localhost:4000/`
- **Admin Panel:** `http://localhost:4000/admin`
- **API Docs:** `http://localhost:4000/api/docs`
- **OpenAPI 3.1 JSON:** `http://localhost:4000/api/openapi.json`
- **Health Check:** `http://localhost:4000/health`

---

## Running Real PostgreSQL Tests

The test suite spins up a genuine embedded PostgreSQL 16 server, pushes the Prisma schema, seeds One10 data, and tests every endpoint end-to-end:

```bash
npm test
npm run typecheck
npm run build
```

---

## Connecting Existing `tackle.fit` (Next.js on Vercel)

1. Deploy this backend to **Render**, **Railway**, **Fly.io**, or a VPS with a managed PostgreSQL database (**Neon** or **Supabase**).
2. Set `CORS_ORIGINS="https://tackle.fit,https://www.tackle.fit"` on the backend.
3. Copy `integration/tackle-fit-client.ts` into your Next.js project (`src/lib/tackle-fit-client.ts`) and set `NEXT_PUBLIC_API_URL="https://your-api-domain.com"` in Vercel Environment Variables.
4. Point HAIDER's knowledge loader to `GET /api/haider/context`, chat handler to `POST /api/haider/chat`, and lead capture form to `POST /api/haider/leads`.
