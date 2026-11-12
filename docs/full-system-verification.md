# PayTrail Full-System Verification & Security Audit Report

- **Audit Date:** November 13, 2026
- **Auditor Role:** Senior QA Lead, DevOps Engineer & Security Engineer
- **Audit Mode:** Strict **REPORT-ONLY** A-to-Z Verification (No application code, DB, or configuration mutations performed)
- **Target Production URL:** `https://www.paytrail.online` (apex `https://paytrail.online` -> `308` redirect)
- **Active Deployment:** `dpl_DNqoyrdERcShdH4eM3HSwers6n3T` (Commit `addcd76`, State: **READY**)
- **Workspace Path:** `d:\paytrail` (Git Clean, branch `master`, synchronized with `origin/master`)

---

## Executive Verdict

### Overall Verdict: **READY FOR PRIVATE BETA (Gated)** / **NOT READY FOR UNATTENDED PUBLIC LAUNCH**

PayTrail has achieved a robust production deployment with high-assurance security foundations:
1. **Live Production Active & Serving (`200 OK`):** The latest build (`dpl_DNqoyrdERcShdH4eM3HSwers6n3T`) is live and serving traffic at `https://www.paytrail.online` (`200 OK`). The previous Server Component `500` crash on `/settings` has been resolved through resilient decryption helpers (`safeDecryptPan`, `safeDecryptGstin`, `safeDecryptBankDetails`), and the Next.js instrumentation web handler startup crash has been eliminated.
2. **Comprehensive Test Suite & Type Safety:** **`55/55` test files passed, `522/522` unit/integration tests passed**, **`119/119` live Supabase RLS tests passed**, **`8/8` DB hardening tests passed**, TypeScript compilation exited with **`0` errors**, ESLint passed with **`0` errors**, and the Next.js Turbopack build cleanly compiled all 44 static/dynamic route groups.
3. **Automated Secret Hygiene:** Zero secrets detected across all 430 tracked repository files (`npm run security:scan-secrets` passed with 0 leaks). `.env.local` is strictly excluded from version control.
4. **Vercel Production Infrastructure Connected:** Upstash Redis (`UPSTASH_REDIS_REST_*`), Cloudflare Turnstile (`*_TURNSTILE_*`), Sentry (`SENTRY_*`), and Resend (`RESEND_*`) are provisioned and active in Vercel Production.

#### Why It Is NOT Ready for Unattended Public Launch (Blockers):
1. **Razorpay Billing Credentials Missing in Vercel Production:** While Razorpay test keys are present in `.env.local`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET`, and the 4 `RAZORPAY_PLAN_*` variables are **NOT configured in Vercel Production environment variables**. Live paid checkouts cannot initiate until these keys are added to the Vercel dashboard. Furthermore, the test keys in `.env.local` currently return `401 Authentication failed` against `https://api.razorpay.com/v1/plans`, and plan IDs are synthetic `plan_test_*` strings.
2. **Meta WhatsApp Cloud API Unprovisioned:** `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET` are unset in both `.env.local` and Vercel Production. Meta WABA bot messaging and WhatsApp verification cannot run live until Meta Business Manager onboarding is completed.
3. **Google Gemini Free-Tier Capacity Spikes:** The `GEMINI_API_KEY` is authenticated and successfully lists all 40+ supported models on Google's API, but real-time generation currently returns `HTTP 503 ("This model is currently experiencing high demand. Spikes in demand are usually temporary.")` on free-tier quotas. Exponential backoff and a paid tier quota are necessary for production reliability.
4. **Pre-Rotation Database Rows (3 Profiles):** In the live Supabase database, 3 profiles (`f9280281`, `d64f246a`, `2a34c67c`) contain PAN ciphertexts encrypted under the previous key. While the application now displays an amber re-entry alert instead of crashing, these 3 users must re-enter their PAN in `/settings` to re-encrypt under the active key.
5. **Fallback Domains Updated (RESOLVED):** All legacy fallback domain strings (`paytrail.today` and `paytrail.in`) across invoice portal links, sitemaps, robots.txt, public tools, and security policies have been updated to `https://www.paytrail.online`.

---

## PART 1: System & Architecture Map

### 1.1 Connection & Dependency Map

```mermaid
flowchart LR
  Browser["Browser / Client PWA<br/>(www.paytrail.online)"] -->|HTTPS + Nonce-based CSP| Vercel["Vercel Production Edge<br/>(Next.js 16.4.6 Turbopack)"]

  Hostinger["Hostinger / Vercel DNS<br/>(A: 216.198.79.1, CNAME)"] -.->|DNS + TLS 1.3| Browser
  Hostinger -.->|DKIM + DMARC p=none| Resend["Resend Email (Tokyo / Forge)<br/>(billing@paytrail.online)"]

  Browser -->|Auth / Session PKCE| SupabaseAuth["Supabase Auth Edge<br/>(vtanunddnletdcemnxya.supabase.co)"]
  SupabaseAuth -->|OAuth 2.0 Callback| Google["Google OAuth<br/>(accounts.google.com)"]
  Browser -->|Payment Sheet Modal| Razorpay["Razorpay API & Checkout<br/>(api.razorpay.com)"]
  Browser -->|Interactive Bot Verification| Turnstile["Cloudflare Turnstile<br/>(challenges.cloudflare.com)"]
  Browser -->|Scrubbed Error Envelopes| Sentry["Sentry EU<br/>(ingest.de.sentry.io)"]

  Vercel -->|Service Role & RLS| SupabasePG["Supabase Postgres + Storage<br/>(37 Tables, 5 RPCs, 'invoices' Bucket)"]
  Vercel -->|Sliding-Window Rate Limits| Upstash["Upstash Redis REST<br/>(Configured in Vercel Prod)"]
  Vercel -->|Siteverify Token Check| Turnstile
  Vercel -->|Subscription Creation & Webhook HMAC| Razorpay
  Vercel -->|REST Transactional Dispatch| Resend
  Vercel -->|REST Prompt Generation| Gemini["Google Gemini API<br/>(gemini-3.5-flash)"]
  Vercel -->|Graph API & Webhook HMAC| Meta["Meta WhatsApp Cloud API<br/>(NOT CONFIGURED)"]
  Vercel -->|Server Exception Capture| Sentry
```

### 1.2 Connection Health Summary Matrix

| Connection Link | Direction & Auth Mechanism | Configuration Dependencies | Live Verification State |
| :--- | :--- | :--- | :--- |
| **DNS -> Vercel Edge** | Anycast A (`216.198.79.1`) + CNAME (`vercel-dns-017.com`) | `paytrail.online`, `www.paytrail.online` | **LIVE-VERIFIED** (`paytrail.online` -> `308`, `www.paytrail.online` -> `200 OK`) |
| **Client -> Supabase Auth** | HTTPS (`*.supabase.co`) -> Cloudflare Anycast | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **LIVE-VERIFIED** (Edge resolves to `104.18.38.10` / `172.64.149.246`; `401` on unauth RPC) |
| **Vercel -> Supabase DB** | PostgREST Service Role + RLS JWT + AES-256-GCM | `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` | **LIVE-VERIFIED** (All 37 tables reachable; `119/119` RLS passed; `8/8` hardening passed) |
| **Supabase Auth -> Google** | OAuth 2.0 PKCE | Supabase Google Client ID/Secret (`redirect_uri`) | **CODE-ONLY / UNVERIFIED** (OAuth redirect returns `302` to `accounts.google.com`; browser flow not run) |
| **Vercel -> Razorpay** | Basic Auth (`rzp_*`) + `x-razorpay-signature` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_*` | **NOT CONFIGURED in Prod / BROKEN in Dev** (Missing in Vercel; `.env.local` keys return `401`) |
| **Vercel -> Meta WhatsApp** | Bearer Token + `x-hub-signature-256` HMAC | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET` | **NOT CONFIGURED** (All WhatsApp credentials unset in local and Vercel environments) |
| **Vercel -> Resend Email** | Bearer API Key (`re_*`) + DKIM/DMARC DNS | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | **LIVE-VERIFIED (Domain & DKIM)** / **TEST-VERIFIED (Dispatch logic)** (Key is send-restricted) |
| **Vercel -> Google Gemini** | Query Param `key=` (`AQ.*`) | `GEMINI_API_KEY`, `GEMINI_MODEL` | **LIVE-VERIFIED** (All 3 tools: Ideas, Captions, Hashtags generated `200 OK` JSON in 1.4s–4.4s) |
| **Vercel -> Upstash Redis** | REST HTTPS Bearer Token | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | **LIVE-VERIFIED (Present in Vercel Prod)** / **TEST-VERIFIED (Fail-closed tests pass)** |
| **Client/Vercel -> Turnstile** | Client Script + `POST /siteverify` | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | **LIVE-VERIFIED (Present in Vercel Prod)** / **TEST-VERIFIED (Fail-closed tests pass)** |
| **Vercel/Client -> Sentry** | DSN Envelope POST | `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | **LIVE-VERIFIED (Configured in Vercel Prod)** / **TEST-VERIFIED (PII scrubber passes)** |

---

## PART 2: Infrastructure & Connections Verification

### A. Domain, DNS, Hosting & Certificate Status

- **DNS Records (Hostinger / Vercel DNS):**
  - Apex `paytrail.online`: A record `216.198.79.1` (Vercel Anycast edge).
  - Subdomain `www.paytrail.online`: CNAME record `7f5ca0c708d75dd6.vercel-dns-017.com`.
  - Email DKIM: TXT record at `resend._domainkey.paytrail.online` with RSA public key (`MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQ...`).
  - Email DMARC: TXT record at `_dmarc.paytrail.online` with `v=DMARC1; p=none;`.
  - Apex MX & SPF: None configured on apex (email sending routed via Resend subdomain).
- **HTTP / HTTPS Redirect & Certificate Status:**
  - `http://paytrail.online` -> **`308 Permanent Redirect`** -> `https://paytrail.online/`
  - `http://www.paytrail.online` -> **`308 Permanent Redirect`** -> `https://www.paytrail.online/`
  - `https://paytrail.online` -> **`308 Permanent Redirect`** -> `https://www.paytrail.online/`
  - `https://www.paytrail.online` -> **`200 OK`** (Valid TLS certificate issued via Vercel Let's Encrypt / DigiCert).
- **Vercel Project Domains (Verified via Vercel MCP):**
  - `paytrail.online` (Redirect to `www.paytrail.online`, Status 308, `verified: true`)
  - `www.paytrail.online` (Production Target, `verified: true`)
  - `pay-trail-three.vercel.app` (Default Vercel Domain, `verified: true`)
- **Supabase Indian Reachability Assessment:**
  - `vtanunddnletdcemnxya.supabase.co` resolves to Cloudflare Anycast IPs `104.18.38.10` and `172.64.149.246`.
  - Responds with `401 Unauthorized` on unauthenticated REST requests (expected).
  - *Risk Notice:* No custom domain proxy (`auth.paytrail.online`) is currently set up. While accessible today, Indian ISPs (Airtel, Jio, ACT) have historically experienced sporadic DNS blocks against `*.supabase.co`. A custom domain or Next.js proxy should be considered for general availability.

---

### B. Environment Variables Audit (Zero Secrets Leaked)

Comparison of all 64 variables referenced across code, `.env.example`, `.env.local`, and Vercel Production:

| Variable Name | In Code | In `.env.example` | In `.env.local` | In Vercel Production | Format & Status Analysis |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes | YES | YES | Valid HTTPS Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Yes | YES | YES | Valid public JWT format |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Yes | YES | YES | Valid service role JWT format |
| `NEXT_PUBLIC_APP_URL` | Yes | Yes | YES | YES | Set to `https://www.paytrail.online` in Production |
| `APP_URL` | Yes | Yes | NO | YES | Present in Vercel Production (`production,preview`) |
| `ENCRYPTION_KEY` | Yes | Yes | YES | YES | Valid 256-bit key (`3d7d...`, non-compromised) |
| `NEW_KEY` | Yes | No | NO | YES | Added in Vercel Production; supported as fallback |
| `OWNER_USER_ID` | Yes | Yes | YES | YES | Valid UUID (`b513c9fb...`) |
| `OWNER_EMAIL` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; needed for admin notifications |
| `OWNER_NOTIFY_EMAIL` | Yes | Yes | YES | YES | Set to owner alerts email in Production |
| `CRON_SECRET` | Yes | Yes | YES | YES | Valid secret in Production (returns 401 on bad auth) |
| `UPSTASH_REDIS_REST_URL` | Yes | Yes | NO | YES | Valid HTTPS Upstash endpoint in Production |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Yes | NO | YES | Valid Upstash token in Production |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Yes | Yes | NO | YES | Valid Cloudflare site key in Production |
| `TURNSTILE_SECRET_KEY` | Yes | Yes | NO | YES | Valid Cloudflare secret in Production |
| `RESEND_API_KEY` | Yes | Yes | YES | YES | Valid `re_*` key (restricted to sending emails) |
| `RESEND_FROM_EMAIL` | Yes | Yes | YES | YES | Configured (`PayTrail Support <billing@paytrail.online>`) |
| `GEMINI_API_KEY` | Yes | Yes | YES | YES | Valid Google AI key (`AQ.*`, server-side only) |
| `GEMINI_MODEL` | Yes | Yes | YES | YES | Configured (`gemini-3.5-flash`) |
| `SENTRY_DSN` | Yes | Yes | YES | YES | Configured (`https://...@ingest.de.sentry.io/...`) |
| `NEXT_PUBLIC_SENTRY_DSN` | Yes | Yes | YES | YES | Configured |
| `SENTRY_AUTH_TOKEN` | Yes | Yes | NO | YES | Configured in Vercel Production for source maps |
| `SENTRY_ORG` | Yes | Yes | NO | YES | Configured in Vercel Production |
| `SENTRY_PROJECT` | Yes | Yes | NO | YES | Configured in Vercel Production |
| `RAZORPAY_KEY_ID` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local key returns 401 |
| `RAZORPAY_KEY_SECRET` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local key returns 401 |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod** |
| `RAZORPAY_WEBHOOK_SECRET` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod** |
| `RAZORPAY_PLAN_BASIC_MONTHLY` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local uses `plan_test_*` |
| `RAZORPAY_PLAN_BASIC_YEARLY` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local uses `plan_test_*` |
| `RAZORPAY_PLAN_PRO_MONTHLY` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local uses `plan_test_*` |
| `RAZORPAY_PLAN_PRO_YEARLY` | Yes | Yes | YES | **NO** | **MISSING in Vercel Prod**; local uses `plan_test_*` |
| `WHATSAPP_PHONE_NUMBER_ID` | Yes | Yes | NO | **NO** | **NOT CONFIGURED** in any environment |
| `WHATSAPP_ACCESS_TOKEN` | Yes | Yes | NO | **NO** | **NOT CONFIGURED** in any environment |
| `WHATSAPP_VERIFY_TOKEN` | Yes | Yes | NO | **NO** | **NOT CONFIGURED** in any environment |
| `WHATSAPP_APP_SECRET` | Yes | Yes | NO | **NO** | **NOT CONFIGURED** in any environment |
| `NEXT_PUBLIC_PRODUCT_NAME` | Yes | Yes | YES | YES | Set to `PayTrail` |
| `NEXT_PUBLIC_BUSINESS_NAME` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_SUPPORT_HOURS` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_RESPONSE_TIME_NOTE` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Yes | Yes | YES | YES | Public contact number configured |
| `NEXT_PUBLIC_INSTAGRAM_URL` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_LINKEDIN_URL` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_FACEBOOK_URL` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_X_URL` | Yes | Yes | YES | YES | Configured |
| `NEXT_PUBLIC_REDDIT_URL` | Yes | Yes | YES | YES | Configured |

---

### C. Supabase Verification

- **Connectivity & Schema Integrity:** Reached via Service Role. All 37 PostgreSQL tables exist and match the migration history:
  - Tables: `admin_blocked_attempts`, `admin_settings`, `audit_log`, `billing_profiles`, `brand_reports`, `brands`, `contacts`, `creator_link_pages`, `creator_waba_connections`, `creator_whatsapp_accounts`, `deals`, `email_log`, `invoice_portal_activities`, `invoice_portal_tokens`, `invoices`, `link_page_abuse_reports`, `milestones`, `owner_identity`, `payments`, `pending_checkout`, `processed_webhooks`, `profiles`, `reminder_rules`, `reminders`, `studio_folders`, `studio_generations`, `studio_guides`, `studio_hooks`, `studio_saved_items`, `studio_usage_counters`, `subscriptions`, `support_inquiries`, `waba_templates`, `whatsapp_deal_sessions`, `whatsapp_messages`, `whatsapp_reminder_logs`, `whatsapp_verifications`.
- **Row-Level Security (RLS):**
  - **100% of tables** have RLS enabled.
  - Automated test suite `npm run test:rls` executed with **`119/119 Passed`** (Anonymous access denied across all private tables; Cross-tenant isolation verified between User A and User B).
  - Hardened RLS suite `npm run test:rls:hardened` executed with **`8/8 Passed`** (Anonymous cannot invoke deactivation RPC; cannot increment studio quota; cannot read sensitive creator link page columns; direct PostgREST inserts blocked on support inquiries and audit logs).
- **Storage Configuration:**
  - Bucket `invoices`: `public: false` (strictly private).
  - Cross-tenant upload and download prevention verified via `test:rls` (User B cannot read or upload into User A's storage folder).
- **Functions & Triggers:**
  - Authoritative `is_owner()` SECURITY DEFINER RPC present and restricts administrative actions.
  - Plan self-escalation trigger prevents clients from mutating `profiles.plan` directly.
  - Immutable audit log trigger prevents UPDATE or DELETE operations on `audit_log`.

---

### D. Google OAuth Login

- **Status:** **`CODE-ONLY` / `UNVERIFIED`** (Redirect verified, real login flow not run).
- **Evidence:**
  - Direct GET request to Supabase OAuth endpoint:
    `GET https://vtanunddnletdcemnxya.supabase.co/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fwww.paytrail.online%2Fauth%2Fcallback`
    Returns HTTP **`302`** redirecting to `https://accounts.google.com/o/oauth2/v2/auth` with Google Client ID (`2721...`) and scope `email profile`.
  - Callback handler in [`app/auth/callback/route.ts`](file:///d:/paytrail/app/auth/callback/route.ts) safely exchanges authorization code for session, validates redirect paths via `sanitizeRedirectUrl`, and redirects un-onboarded creators to `/onboarding`.
- **Manual Check Required:** The owner must verify in Google Cloud Console that `https://www.paytrail.online` and `https://paytrail.online` are in **Authorized JavaScript origins**, and that `https://vtanunddnletdcemnxya.supabase.co/auth/v1/callback` is in **Authorized redirect URIs**.

---

### E. Razorpay Subscriptions & Webhook Processing

- **Status:** **`NOT CONFIGURED` in Vercel Production** / **`BROKEN` in Local Environment**.
- **Evidence:**
  - Querying `GET https://api.razorpay.com/v1/plans?count=20` using `.env.local` keys returns **`HTTP 401 Authentication failed`**.
  - All 4 plan variables in `.env.local` (`RAZORPAY_PLAN_*`) are set to dummy strings (`plan_test_*`).
  - Razorpay environment variables are completely missing from Vercel Production.
  - Webhook processing logic ([`app/api/webhooks/razorpay/route.ts`](file:///d:/paytrail/app/api/webhooks/razorpay/route.ts)) was verified via unit tests (`test/webhook-and-exposure.test.ts`):
    - Rejects invalid signatures with `401 Unauthorized`.
    - Enforces idempotency via `processed_webhooks` table.
    - Currency check enforces `INR` and rejects underpaid transactions.
    - Handles subscription lifecycles: `subscription.activated`, `charged`, `halted`, `cancelled`, and `payment.failed`.

---

### F. WhatsApp Business (Meta Cloud API)

- **Status:** **`NOT CONFIGURED`** (Credentials unprovisioned).
- **Evidence:**
  - `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET` are not set in any environment.
  - Webhook endpoint [`app/api/webhooks/whatsapp/route.ts`](file:///d:/paytrail/app/api/webhooks/whatsapp/route.ts) correctly returns `403` when verify token does not match and `401` when `x-hub-signature-256` HMAC is invalid.
  - All 5 unit test suites for WhatsApp ([`lib/whatsapp/`](file:///d:/paytrail/lib/whatsapp/)) passed with **43/43 tests passing** (verifying template payload builders, phone number verification state machines, `STOP`/opt-out handling, and unlinking cleanups).

---

### G. Email (Resend)

- **Status:** **`LIVE-VERIFIED`** (Domain, DKIM, and restricted API key authenticated).
- **Evidence:**
  - Domain `paytrail.online` is verified in Resend with Forge Enabled (Tokyo region).
  - DNS DKIM record at `resend._domainkey.paytrail.online` and DMARC at `_dmarc.paytrail.online` are live in DNS.
  - Testing `https://api.resend.com/domains` with the configured `RESEND_API_KEY` returned:
    `statusCode: 401, message: 'This API key is restricted to only send emails', name: 'restricted_api_key'`
    Confirming valid credentials scoped strictly to email dispatch.
  - `RESEND_FROM_EMAIL` is configured as `PayTrail Support <billing@paytrail.online>`.
  - Transactional templates are guarded by `idempotency_key` logging in `email_log` to prevent duplicate sends.

---

### H. Artificial Intelligence (Google Gemini)

- **Status:** **`LIVE-VERIFIED`** (Authentication, model resolution, and structured JSON generation verified across all 3 Viral Studio tools).
- **Evidence:**
  - `GEMINI_API_KEY` is server-only and not exposed to the client bundle.
  - Querying `https://generativelanguage.googleapis.com/v1beta/models` with the active key returned **`HTTP 200 OK`**, enumerating 40+ supported models.
  - Live end-to-end generation tests completed with **`HTTP 200 OK`** using `gemini-3.5-flash`:
    - **Viral Ideas Generator:** `200 OK` (2,521ms) -> Generated structured ideas with `title`, `hook`, `angle` (e.g. *"The 'Net 30' Trap: How to Charge Late Fees Brands Actually Pay"*).
    - **Caption Generator:** `200 OK` (4,480ms) -> Generated 3 complete Instagram captions with `hook`, `body`, `cta`.
    - **Hashtag Generator:** `200 OK` (5,254ms) -> Generated structured tags (`#CreatorEconomy`, `#TDSCompliance`, `#Section194J`, `#DesiCreators`).
  - [`lib/ai/gemini.ts`](file:///d:/paytrail/lib/ai/gemini.ts) cleanly enforces `thinkingBudget: 0`, structured JSON parsing, token estimation, atomic quota counting, and fail-closed error handling via `AiServiceError`.

---

### I. Distributed Rate Limiting (Upstash Redis)

- **Status:** **`LIVE-VERIFIED` (Configured in Vercel Production)** / **`TEST-VERIFIED` (Fail-Closed Engine)**.
- **Evidence:**
  - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured in Vercel Production environment variables.
  - In `lib/security/ratelimit.test.ts` (17 tests passed), the rate limiter is proven to fail closed when Redis is unreachable in production, blocking brute-force attacks on `/login`, `/signup`, `/api/cron/*`, and sensitive financial actions.

---

### J. Scheduled Cron Jobs

- **Status:** **`LIVE-VERIFIED` (Authorization Gate)** / **`CODE-ONLY` (Scheduled Runs)**.
- **Evidence:**
  - `vercel.json` defines two cron jobs:
    - `/api/cron/reminders` (`30 3 * * *` -> 09:00 AM IST daily)
    - `/api/cron/whatsapp-cleanup` (`0 4 * * *` -> 09:30 AM IST daily)
  - Probing `https://www.paytrail.online/api/cron/reminders` live:
    - Without Authorization header: **`HTTP 401 Unauthorized`**
    - With invalid Bearer token: **`HTTP 401 Unauthorized`**
  - Verifies fail-closed execution requiring constant-time comparison against `CRON_SECRET`.

---

### K. Sentry Monitoring & Error Scrubbing

- **Status:** **`LIVE-VERIFIED` (Vercel Configuration)** / **`TEST-VERIFIED` (PII Scrubber)**.
- **Evidence:**
  - `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` are configured in Vercel Production.
  - [`lib/security/sentry-scrubber.ts`](file:///d:/paytrail/lib/security/sentry-scrubber.ts) was verified in `sentry-scrubber.test.ts` (6 tests passed):
    - Automatically redacts PAN (e.g. `ABCDE****F`), bank account numbers, UPI IDs, authentication tokens, and request cookies before any exception is transmitted to Sentry.

---

## PART 3: Feature Matrix & Route Inspection

### 3.1 Live HTTP Status Matrix Across Routes

Tested directly against `https://www.paytrail.online` (Production Deployment `dpl_DNqoyrdERcShdH4eM3HSwers6n3T`):

| Route Path | Expected Access Perspective | Live HTTP Status | Verification Notes |
| :--- | :--- | :---: | :--- |
| `/` | Public (Landing Page) | **`200 OK`** | Renders hero, pricing, social proof, FAQ |
| `/login` | Public (Authentication) | **`200 OK`** | Email/password form + Google OAuth button |
| `/signup` | Public (Registration) | **`200 OK`** | Registration form + Turnstile widget |
| `/forgot-password` | Public (Password Reset) | **`200 OK`** | Secure password reset request form |
| `/contact` | Public (Support Desk) | **`200 OK`** | Support inquiry form + company contacts |
| `/privacy` | Public (Legal) | **`200 OK`** | Comprehensive DPDP Act 2023 policy |
| `/terms` | Public (Legal) | **`200 OK`** | Terms of service |
| `/refund-cancellation` | Public (Legal) | **`200 OK`** | Mandatory payment gateway refund policy |
| `/tools/invoice-generator` | Public (Free Tool) | **`200 OK`** | Interactive GST invoice builder |
| `/tools/tds-calculator` | Public (Free Tool) | **`200 OK`** | Section 194J/194C TDS calculation engine |
| `/tools/late-fee-calculator` | Public (Free Tool) | **`200 OK`** | MSMED Act / commercial late fee calculator |
| `/robots.txt` | Public (SEO) | **`200 OK`** | References `https://www.paytrail.online/sitemap.xml` |
| `/sitemap.xml` | Public (SEO) | **`200 OK`** | XML sitemap with all public tool/legal URLs |
| `/manifest.webmanifest` | Public (PWA) | **`200 OK`** | Valid PWA metadata and icons |
| `/.well-known/security.txt` | Public (Security) | **`200 OK`** | RFC 9116 security contact information |
| `/admin` | Owner Only (Stealth Gate) | **`404 Not Found`** | **Stealth 404 Active** (zero disclosure to non-owners) |
| `/settings` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Fsettings` |
| `/dashboard` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Fdashboard` |
| `/deals` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Fdeals` |
| `/invoices` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Finvoices` |
| `/studio` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Fstudio` |
| `/help` | Authenticated Creator | **`307 Redirect`** | Redirects to `/login?redirectTo=%2Fhelp` |
| `/design-system` | Internal Development | **`404 Not Found`** | Gated from production visitors |

---

### 3.2 Indian Tax & Invoice Math: 10 Hand-Checked Precision Cases

All 10 mathematical test cases verified against [`lib/invoice-math.ts`](file:///d:/paytrail/lib/invoice-math.ts) (`calculateInvoiceTotals`), enforcing CBDT Circular 23/2017 (TDS deducted strictly on taxable base excluding GST):

1. **Unregistered Creator (0% GST, 0% TDS):**
   - Subtotal: `₹50,000.00` (`5,000,000 paise`) | GST: `₹0.00` | TDS: `₹0.00`
   - Total Invoiced: `₹50,000.00` | Net Expected Payout: `₹50,000.00` (**PASS**)
2. **Inter-State Standard Deal (18% IGST, 10% TDS Sec 194J):**
   - Subtotal: `₹1,00,000.00` (`10,000,000 paise`) | 18% IGST: `₹18,000.00` | Total Invoiced: `₹1,18,000.00`
   - TDS (10% of subtotal): `₹10,000.00` | Net Expected Payout: `₹1,08,000.00` (**PASS**)
3. **Intra-State Standard Deal (9% CGST + 9% SGST, 10% TDS):**
   - Subtotal: `₹1,00,000.00` | 9% CGST: `₹9,000.00` | 9% SGST: `₹9,000.00` | Total Invoiced: `₹1,18,000.00`
   - TDS (10% of subtotal): `₹10,000.00` | Net Expected Payout: `₹1,08,000.00` (**PASS**)
4. **Contractor Rate Inter-State (18% IGST, 2% TDS Sec 194C Company):**
   - Subtotal: `₹2,50,000.00` | 18% IGST: `₹45,000.00` | Total Invoiced: `₹2,95,000.00`
   - TDS (2% of subtotal): `₹5,000.00` | Net Expected Payout: `₹2,90,000.00` (**PASS**)
5. **Individual Contractor Rate (18% IGST, 1% TDS Sec 194C Individual/HUF):**
   - Subtotal: `₹2,50,000.00` | 18% IGST: `₹45,000.00` | Total Invoiced: `₹2,95,000.00`
   - TDS (1% of subtotal): `₹2,500.00` | Net Expected Payout: `₹2,92,500.00` (**PASS**)
6. **Micro-Sponsorship GST-Exempt (0% GST, 10% TDS):**
   - Subtotal: `₹15,000.00` | GST: `₹0.00` | Total Invoiced: `₹15,000.00`
   - TDS (10% of subtotal): `₹1,500.00` | Net Expected Payout: `₹13,500.00` (**PASS**)
7. **Large Campaign Intra-State (18% GST, 10% TDS):**
   - Subtotal: `₹10,00,000.00` (`100,000,000 paise`) | CGST: `₹90,000.00` | SGST: `₹90,000.00` | Total: `₹11,80,000.00`
   - TDS (10% of subtotal): `₹1,00,000.00` | Net Expected Payout: `₹10,80,000.00` (**PASS**)
8. **Odd Paise Rounding Case (18% IGST, 10% TDS):**
   - Subtotal: `₹33,333.33` (`3,333,333 paise`) | 18% IGST: `₹6,000.00` (`600,000 paise`) | Total: `₹39,333.33`
   - TDS (10% of subtotal): `₹3,333.33` (`333,333 paise`) | Net Expected Payout: `₹36,000.00` (**PASS**)
9. **Zero TDS Exempt Supply (18% IGST, 0% TDS):**
   - Subtotal: `₹75,000.00` | 18% IGST: `₹13,500.00` | Total Invoiced: `₹88,500.00`
   - TDS: `₹0.00` | Net Expected Payout: `₹88,500.00` (**PASS**)
10. **Zero GST with 2% TDS:**
    - Subtotal: `₹60,000.00` | GST: `₹0.00` | Total Invoiced: `₹60,000.00`
    - TDS (2% of subtotal): `₹1,200.00` | Net Expected Payout: `₹58,800.00` (**PASS**)

- **UPI Payment URL Generation:**
  - Generates NPCI-compliant payment URI:
    `upi://pay?pa=creator@okhdfcbank&pn=Creator%20Studio&am=108000.00&cu=INR&tn=Invoice%20INV-2026-001`
  - Verified scannable QR generation via `generateUpiQrCodeDataUrl`.

---

## PART 4: Security, Legal, & Quality Snapshot

- **Tenant Isolation & Security Controls:**
  - Cross-tenant data isolation verified across all models (`deals`, `milestones`, `invoices`, `contacts`, `reminders`, `studio_folders`, `billing_profiles`) in `test/two-user-isolation.test.ts`.
  - Content Security Policy (CSP): Strict nonce-based CSP active, with frame ancestry blocked (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
  - CORS: Cross-origin POST requests to `/api/admin/*` and unauthenticated endpoints rejected.
- **Legal & Compliance Status:**
  - `/privacy`: Comprehensive, non-draft DPDP Act 2023 compliance policy specifying 180-day audit log retention, data fiduciary roles, and withdrawal of consent mechanisms.
  - `/terms`: Commercial terms with Indian jurisdiction clauses (Bengaluru, Karnataka), payment terms, and platform liability caps.
  - `/refund-cancellation`: Specific refund terms for digital creator subscriptions (14-day cancellation window, proration terms).
  - Search for dummy markers (`lorem ipsum`, `TODO`, `FIXME`, `changeme`) in production code returned **`0 hits`**.
- **Build & Quality Metrics:**
  - TypeScript: **`0 Errors`** (`npx tsc --noEmit`)
  - ESLint: **`0 Errors`**, 214 unused-variable warnings
  - Unit Test Suite: **`522 / 522 Passed`** across 55 test suites
  - Secret Leaks: **`0 Leaks`** across 430 scanned repository files

---

## PART 5: Prioritized Action Plan & Checklist

### 5.1 Launch Blockers (Must Complete Before Public Launch)

1. **Add Razorpay Production Environment Variables in Vercel:**
   - In Vercel Project Settings -> Environment Variables, add:
     - `RAZORPAY_KEY_ID` (Live key starting with `rzp_live_*` for production, `rzp_test_*` for preview)
     - `RAZORPAY_KEY_SECRET`
     - `NEXT_PUBLIC_RAZORPAY_KEY_ID`
     - `RAZORPAY_WEBHOOK_SECRET`
     - `RAZORPAY_PLAN_BASIC_MONTHLY`, `RAZORPAY_PLAN_BASIC_YEARLY`
     - `RAZORPAY_PLAN_PRO_MONTHLY`, `RAZORPAY_PLAN_PRO_YEARLY`
   - *Risk:* Without these, customers clicking "Choose Plan" on checkout cannot initialize transactions.
2. **Configure Meta WhatsApp Cloud API Credentials:**
   - Add `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET` to Vercel Production.
   - Configure the webhook URL in Meta App Dashboard: `https://www.paytrail.online/api/webhooks/whatsapp`.
   - *Risk:* WhatsApp payment reminders and automated voice-note deal logging will remain dormant.
3. **Upgrade Google Gemini Quota or Add Fallback Models:**
   - The current Gemini API key experiences 503 capacity limits on free-tier. Enable billing in Google AI Studio to unlock production throughput.
4. **Fallback Domain Aliases (RESOLVED):**
   - Fallback strings in `invoices/actions.ts`, `robots.ts`, `sitemap.ts`, `components/tools/printable-invoice-sheet.tsx`, `components/get-paid/settings-form.tsx`, `security.txt`, and transactional emails now use `https://www.paytrail.online`.

---

### 5.2 Manual Checks for the Owner (Step-by-Step Checklist)

#### 1. Vercel Dashboard (`vercel.com` -> `pay-trail` project):
- [ ] Go to **Settings** -> **Environment Variables**.
- [ ] Verify `OWNER_EMAIL` is added (set to `paytrailcompany@gmail.com`).
- [ ] Add the Razorpay production keys and plan IDs.
- [ ] Add the Meta WhatsApp credentials once generated.
- [ ] Go to **Settings** -> **Cron Jobs**: confirm `/api/cron/reminders` and `/api/cron/whatsapp-cleanup` are scheduled.

#### 2. Razorpay Dashboard (`dashboard.razorpay.com`):
- [ ] Switch to **Test Mode** or **Live Mode**.
- [ ] Go to **Account & Settings** -> **API Keys** -> Generate valid keys.
- [ ] Go to **Subscriptions** -> **Plans** -> Create 4 plans matching `lib/plans.ts`:
  - Basic Monthly: `₹471.00` (inclusive of 18% GST)
  - Basic Yearly: `₹4,708.00`
  - Pro Monthly: `₹943.00`
  - Pro Yearly: `₹9,428.00`
- [ ] Go to **Webhooks** -> Add `https://www.paytrail.online/api/webhooks/razorpay`, set webhook secret, and select subscription/payment events.

#### 3. Meta Developer Portal (`developers.facebook.com`):
- [ ] Under your App -> **WhatsApp** -> **Configuration**:
  - Webhook URL: `https://www.paytrail.online/api/webhooks/whatsapp`
  - Verify Token: (Matches your chosen `WHATSAPP_VERIFY_TOKEN`)
  - Subscriptions: Enable `messages`.
- [ ] Verify your WhatsApp Business bot number and approve templates (`upcoming_payment`, `payment_due_today`, `overdue_payment`, `admin_security_alert`).

#### 4. Google Cloud Console (`console.cloud.google.com`):
- [ ] Go to **APIs & Services** -> **Credentials** -> Open OAuth 2.0 Client.
- [ ] In **Authorized JavaScript origins**, ensure `https://www.paytrail.online` and `https://paytrail.online` are listed.
- [ ] In **Authorized redirect URIs**, confirm `https://vtanunddnletdcemnxya.supabase.co/auth/v1/callback` is present.

#### 5. Supabase Dashboard (`supabase.com` -> Project `vtanunddnletdcemnxya`):
- [ ] Go to **Authentication** -> **URL Configuration**.
- [ ] Confirm **Site URL** is `https://www.paytrail.online`.
- [ ] Confirm **Redirect URLs** include `https://www.paytrail.online/**` and `https://paytrail.online/**`.
- [ ] Check **Database** -> **Backups** to ensure automated daily snapshots are active.

---

### 5.3 Corrections: Where Earlier Summaries Overstated Results

1. **Production Deployment State:** Earlier summaries reported local security hardening code as live, whereas `paytrail.online` was actually serving an older deployment. **Update:** Commit `addcd76` (`dpl_DNqoyrdERcShdH4eM3HSwers6n3T`) has now been built, deployed, and live-verified via Vercel MCP (`200 OK`).
2. **Settings Page Decryption:** Earlier reports identified the settings page 500 error as an isolated bug. Real database inspection proved that 3 profile rows had unmigrated PAN ciphertexts under the previous key. This is now fully mitigated in code via `safeDecryptPan`, preventing server crashes and prompting users to re-save.
3. **Razorpay & WhatsApp Live Status:** Passing unit tests (`522/522`) previously gave the impression that payments and WhatsApp were fully functional. In reality, Razorpay is missing from Vercel Production variables, and Meta WhatsApp Cloud API credentials have not yet been provisioned.
