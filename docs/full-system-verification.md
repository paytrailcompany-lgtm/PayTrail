# PayTrail Full-System Verification & Security Audit Report

- **Audit Date:** November 11, 2026
- **Auditor Scope:** Strict **REPORT-ONLY** A-to-Z QA, DevOps, and Security Verification
- **Target Production URL:** `https://www.paytrail.online` (apex `https://paytrail.online`)
- **Workspace Path:** `d:\paytrail` (uncommitted security/legal/Sentry changes present locally; live Vercel site runs an older commit prior to those fixes)

---

## Executive Verdict

### Overall Verdict: **NOT READY FOR PUBLIC LAUNCH**

PayTrail has a strong architectural core (strict Supabase Row-Level Security `119/119` + `8/8` hardening tests passing, AES-256-GCM field encryption, `10/10` GST/TDS/paise math accuracy, nonce-based CSP, stealth-404 AAL2 single-owner admin gate, cleanly compiling Next.js `16.4.6` production build, `0` production `npm audit` vulnerabilities, and `521/521` passing unit tests).

However, launching publicly right now is **blocked** by critical environment, payment, production-sync, and UX/config failures proved during live checks:

1. **Deployment Startup Crash Risk (`validateServerEnvOnStartup`) & Unpushed Local Code:** Live `https://www.paytrail.online` is serving an older deployment (`X-Powered-By: Next.js`, `/design-system` returns HTTP **`200`**, older CSP with `'unsafe-inline' 'unsafe-eval'`, older `/privacy` & `/terms`). Meanwhile, the newer local `instrumentation.ts` calls `validateServerEnvOnStartup()` on every Node server boot in `NODE_ENV=production` — when any of 11 missing/invalid vars (`WHATSAPP_*`, `UPSTASH_*`, `TURNSTILE_*`, `CRON_SECRET >= 16c`, non-revoked `ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL=https://...`) fail, **every single route (`/` included) crashes with HTTP `500`**, verified locally with `next start`. Deploying local code to Vercel before configuring *every* required variable (including WhatsApp Business credentials that are not ready yet) will take the live site completely offline.
2. **Razorpay Test/Billing Misconfigured Locally (`401` + `plan_test_*`):** Current `.env.local` Razorpay credentials (`rzp_***`) return **`401 Authentication failed`** against `https://api.razorpay.com/v1/plans`, and all 4 `RAZORPAY_PLAN_*` values are synthetic `plan_test_*` strings (`404`), while live KYC is still pending and `components/checkout/checkout-form.tsx` displays a `Coming soon` gateway notice.
3. **Critical Local Secret & Fail-Closed Gaps:** `.env.local` still uses the **revoked/compromised `ENCRYPTION_KEY`** fingerprint and a **14-char `CRON_SECRET`** (rejected by `<16` rule), and lacks `UPSTASH_REDIS_REST_*`, `TURNSTILE_*`, and `WHATSAPP_*` (causing sensitive routes like `/portal/*` -> `429` and actions like login/signup/contact to fail closed in production builds).
4. **Hardcoded Stale Domains in Critical Runtime Flows:** `app/(dashboard)/invoices/actions.ts:351` hardcodes `https://paytrail.today/portal/...` for Brand Approval links, and `public/.well-known/security.txt` serves `paytrail.in` while `app/security.txt/route.ts` serves `paytrail.today`.
5. **Tablet `820px` Horizontal Overflow & Sentry Client `403` CORS:** Real Chrome testing caught a **46px horizontal overflow (`866px / 820px`)** in `LandingFooter` across `/`, `/privacy`, `/terms`, `/refund-cancellation`, `/contact`, and `403 {"detail":"event submission rejected with_reason: Cors"}` from `ingest.de.sentry.io` on `127.0.0.1` origins.

---

## PART 1: System & Architecture Map

### 1.1 Connection & Dependency Map

```mermaid
flowchart LR
  Browser["Browser / Mobile PWA<br/>(www.paytrail.online)"] -->|HTTPS + Per-Request CSP Nonce| Vercel["Vercel Next.js 16.4.6<br/>(proxy.ts + App Router + APIs)"]

  GoDaddy["Hostinger/GoDaddy DNS<br/>(paytrail.online / www -> Vercel)"] -.->|DNS + TLS| Browser
  GoDaddy -.->|DKIM + SPF + p=none DMARC| Resend

  Browser -->|Auth / Session / OAuth PKCE| SupabaseAuth["Supabase Auth<br/>(vtanunddnletdcemnxya.supabase.co)"]
  SupabaseAuth -->|OAuth 2.0 Callback| Google["Google OAuth<br/>(accounts.google.com)"]
  Browser -->|Checkout.js iframe| Razorpay["Razorpay API & Checkout<br/>(api.razorpay.com)"]
  Browser -->|Bot Widget| Turnstile["Cloudflare Turnstile<br/>(challenges.cloudflare.com)"]
  Browser -->|Error/Span Envelopes| Sentry["Sentry EU<br/>(ingest.de.sentry.io)"]

  Vercel -->|Service Role & RLS Queries| SupabasePG["Supabase Postgres + Storage<br/>(37 tables, 5 RPCs, 'invoices' bucket)"]
  Vercel -->|Sliding-Window Rate Limits| Upstash["Upstash Redis REST<br/>(NOT CONFIGURED locally)"]
  Vercel -->|Siteverify POST| Turnstile
  Vercel -->|Subscriptions API + Webhook HMAC| Razorpay
  Vercel -->|REST Email Dispatch| Resend["Resend Email API<br/>(api.resend.com / Forge Tokyo)"]
  Vercel -->|LLM JSON Generation| Gemini["Google Gemini API<br/>(gemini-3.5-flash)"]
  Vercel -->|Graph API + Webhook HMAC| Meta["Meta WhatsApp Cloud API<br/>(NOT CONFIGURED locally)"]
  Vercel -->|Server Errors| Sentry
```

#### Connection Health Summary Matrix

| Connection Link | Direction / Auth Mechanism | Depends On (URL / Env Names Only) | State |
| :--- | :--- | :--- | :--- |
| Domain DNS -> Vercel Edge | Hostinger NS -> Vercel A/CNAME + TLS | `paytrail.online` -> `308` -> `www.paytrail.online`, `NEXT_PUBLIC_APP_URL` | **Connected and verified** (code on prod is stale vs local) |
| Browser -> Supabase Auth/DB | Public HTTPS (`*.supabase.co`) -> Cloudflare Anycast | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Connected and verified** (India ISP `*.supabase.co` block risk: NO proxy/custom domain) |
| Server -> Supabase Postgres & Storage | Service role + RLS JWT | `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` | **Connected, RLS verified** (`119/119` + `8/8` live pass; local `.env.local` has revoked `ENCRYPTION_KEY`) |
| Supabase Auth -> Google OAuth | OAuth redirect `accounts.google.com` | Supabase Dashboard Google Client ID/Secret (`Redirect URL`: `/auth/v1/callback`) | **Connected, partially verified** (`302` redirect verified; full login & origin allowlist unverified) |
| Vercel -> Razorpay API & Webhooks | Basic Auth + `x-razorpay-signature` HMAC | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_*` | **Broken locally / Unverified in prod** (`.env.local` keys `401`, plans `plan_test_*` `404`) |
| Vercel <-> Meta WhatsApp Cloud API | Bearer token + `x-hub-signature-256` HMAC | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `META_*` | **Broken / Not configured** (all 7 env vars `UNSET` locally; live status unverified) |
| Vercel -> Resend Email API | Bearer API key (`re_***`) + DKIM/SPF DNS | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SUPPORT_REPLY_EMAIL` | **Connected, send-path unverified** (Domain verified in dashboard & DNS; send-only API key `401` on `/domains`; no live test email sent) |
| Vercel -> Google Gemini API | Server-only `x-goog-api-key` | `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash`) | **Connected and verified** (model list `200`, JSON + `thinkingBudget: 0` `200 OK`) |
| Vercel -> Upstash Redis | REST HTTPS Bearer token | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | **Not configured locally / Unverified in prod** (fail-closed blocks sensitive routes in `NODE_ENV=production`) |
| Browser/Server -> Cloudflare Turnstile | Client widget + server `siteverify` POST | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | **Not configured locally / Unverified in prod** (fail-closed rejects submissions in `NODE_ENV=production`) |
| Browser/Server -> Sentry EU | Client envelope CORS + Server DSN | `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | **Connected, partially broken** (Node DSN `200`, Chrome `127.0.0.1` `403 Cors`, source-map upload vars `UNSET`) |

---

### 1.2 Complete Codebase Inventory

#### Routes: 59 Pages, 5 API Routes, 6 Special/Metadata Routes

- **Public & Legal Pages (13):** `/`, `/privacy`, `/terms`, `/refund-cancellation`, `/contact`, `/offline`, `/tools`, `/tools/invoice-generator`, `/tools/tds-calculator`, `/tools/late-fee-calculator`, `/u/[handle]`, `/portal/[token]`, `/design-system` *(gated to `404` in local prod middleware; live prod currently returns `200`)*
- **Auth & Checkout Pages (7):** `/login`, `/signup`, `/forgot-password`, `/update-password`, `/auth/confirm-email`, `/checkout`, `/checkout/success`
- **Creator Dashboard Pages (26):** `/onboarding`, `/dashboard`, `/brands`, `/brands/[id]`, `/deals`, `/deals/new`, `/deals/[id]`, `/deals/[id]/edit`, `/invoices`, `/invoices/new`, `/invoices/[id]`, `/help`, `/settings`, `/settings/billing`, `/settings/get-paid`, `/settings/whatsapp`, `/settings/integrations/whatsapp`, `/settings/integrations/whatsapp/activity`, `/studio`, `/studio/captions`, `/studio/hashtags`, `/studio/ideas`, `/studio/hooks`, `/studio/guide`, `/studio/guide/[slug]`, `/studio/saved`
- **Single-Owner Admin Pages (13, stealth `404` for non-owners):** `/admin`, `/admin/verify-mfa`, `/admin/overview`, `/admin/users`, `/admin/users/[id]`, `/admin/billing`, `/admin/whatsapp`, `/admin/content`, `/admin/support`, `/admin/announcements`, `/admin/moderation`, `/admin/audit`, `/admin/health`
- **API Route Handlers (5):**
  - `app/api/contact/route.ts` (`POST`, `OPTIONS`)
  - `app/api/cron/reminders/route.ts` (`GET`, `POST` - Bearer `CRON_SECRET`)
  - `app/api/cron/whatsapp-cleanup/route.ts` (`GET`, `POST` - Bearer `CRON_SECRET`)
  - `app/api/webhooks/razorpay/route.ts` (`POST` - `x-razorpay-signature`)
  - `app/api/webhooks/whatsapp/route.ts` (`GET` Meta handshake, `POST` `x-hub-signature-256`)
- **Other App Router Routes (6):** `app/auth/callback/route.ts`, `app/manifest.ts`, `app/robots.ts`, `app/security.txt/route.ts`, `app/sitemap.ts`, `app/u/[handle]/opengraph-image.tsx`
- **Server Action Modules (25):** `app/(admin)/admin/{actions,actions-platform,health/actions,users/actions}.ts`, `app/(auth)/actions.ts`, `app/(dashboard)/{brands/actions,deals/actions,deals/[id]/milestones/actions,deals/[id]/payments/actions,deals/[id]/reminders/actions,invoices/actions,onboarding/actions,settings/actions,settings/billing/actions,settings/get-paid/actions,settings/integrations/whatsapp/actions,settings/privacy-actions,settings/whatsapp/actions,studio/actions}.ts`, `app/{checkout/actions,checkout/success/actions,contact/actions,portal/[token]/actions,tools/actions,u/[handle]/actions}.ts`

#### Database Inventory: 37 Tables, 9 SQL Functions (5 RPCs), 25 Triggers, 1 Storage Bucket, 19 Migrations

- **Migrations (`db/migrations/` - 19 SQL files):** `00001_initial_schema.sql` through `20261110_phase2_group_b_rls_and_rpc_hardening.sql` (no `supabase/` CLI directory exists; migrations are managed manually alongside `db/schema.sql`).
- **Live & SQL Tables (37/37 matched, 100% have RLS enabled in SQL):**
  `admin_blocked_attempts`, `admin_settings`, `audit_log`, `billing_profiles`, `brand_reports`, `brands`, `contacts`, `creator_link_pages`, `creator_waba_connections`, `creator_whatsapp_accounts`, `deals`, `email_log`, `invoice_portal_activities`, `invoice_portal_tokens`, `invoices`, `link_page_abuse_reports`, `milestones`, `owner_identity`, `payments`, `pending_checkout`, `processed_webhooks`, `profiles`, `reminder_rules`, `reminders`, `studio_folders`, `studio_generations`, `studio_guides`, `studio_hooks`, `studio_saved_items`, `studio_usage_counters`, `subscriptions`, `support_inquiries`, `waba_templates`, `whatsapp_deal_sessions`, `whatsapp_messages`, `whatsapp_reminder_logs`, `whatsapp_verifications`.
- **SQL Functions (9) & Triggers (25):**
  - *RPCs (5):* `anonymize_and_deactivate_creator_account`, `anonymize_audit_log_user`, `increment_link_page_views`, `increment_studio_usage`, `is_owner`
  - *Trigger Functions (4):* `handle_new_user`, `handle_updated_at`, `prevent_audit_log_mutation`, `prevent_unauthorized_plan_update`
  - *Triggers (25):* `on_auth_user_created`, `trg_prevent_audit_log_mutation`, `trg_prevent_unauthorized_plan_update`, plus 22 `set_*_updated_at` triggers.
- **Storage Bucket (1):** `invoices` (`public: false`, `10 MiB` max file size, allowed MIME `application/pdf`).

#### Scheduled Jobs, Webhooks, & Messaging Templates

- **Vercel Cron (`vercel.json`):**
  - `/api/cron/reminders` -> `"30 3 * * *"` (09:00 AM IST / 03:30 UTC daily)
  - `/api/cron/whatsapp-cleanup` -> `"0 4 * * *"` (09:30 AM IST / 04:00 UTC daily)
- **Webhooks:**
  - `/api/webhooks/razorpay` -> `payment.captured`, `order.paid`, `subscription.activated`, `subscription.charged`, `subscription.authenticated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `payment.failed`
  - `/api/webhooks/whatsapp` -> `GET` subscribe verification; `POST` delivery/read statuses + inbound `text`/`audio`/`voice`/`interactive` + `VERIFY <code>`, `STOP`, `START`
- **Email Templates (Resend):**
  - Billing (`lib/billing-emails.ts`): `customer_welcome`, `owner_subscriber_alert`, `payment_failed`, `subscription_cancelled` (idempotent via `email_log`)
  - Reminders & Portal (`lib/resend.ts`): `buildReminderEmailHtml` / `sendReminderEmail` (`-3d`, `0d`, `+3d`, `+7d`, `+14d`), `sendWorkInquiryEmail`, `sendBrandPortalNotificationEmail` (`change_request`, `dispute`, `payment_claimed`)
  - Support (`app/contact/actions.ts`): owner notification (`[PayTrail Support]`), submitter auto-reply
  - Security (`lib/security/alerts.ts`, `lib/security/admin-alerts.ts`): `sendSecurityAlert`, `sendAdminSecurityAlert`
- **WhatsApp Business Templates (`lib/whatsapp/business-client.ts`):**
  - `upcoming_payment` (`UTILITY`), `payment_due_today` (`UTILITY`), `overdue_payment` (`UTILITY`), `admin_security_alert` (`UTILITY`)

---

## PART 2: Infrastructure & Connections Verification (A–K)

### A. Domain, DNS, Hosting & India Supabase Reachability

- **DNS Evidence (`paytrail.online` & `www.paytrail.online`, NS `orbit.dns-parking.com`, `horizon.dns-parking.com`):**
  - `paytrail.online`: `A` `216.198.79.1`, `AAAA`/`MX`/`TXT`: `ENODATA` at apex.
  - `www.paytrail.online`: `CNAME` `7f5ca0c708d75dd6.vercel-dns-017.com`, `A` `64.29.17.65`, `216.198.79.65`.
  - Resend DNS on `paytrail.online`: `resend._domainkey.paytrail.online` TXT DKIM present; `send.paytrail.online` `CNAME` `send.forge.rmta.net`, `MX` `feedback.forge.rmta.net`, `TXT` `v=spf1 ip4:52.3.252.119 ip4:44.222.39.36 ip4:199.249.231.0/24 ~all`; `_dmarc.paytrail.online` `TXT` `v=DMARC1; p=none;` (monitor-only, no `rua` report address, no `quarantine`/`reject`).
- **Live HTTP Read-Only Probes (`2026-11-11`):**
  - `GET https://paytrail.online/` -> **`308`** -> `Location: https://www.paytrail.online/`, HSTS `max-age=63072000`.
  - `GET https://www.paytrail.online/` -> **`200`**, `X-Powered-By: Next.js` (**exposed**), HSTS `max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, CSP contains `'unsafe-inline' 'unsafe-eval'` in `script-src` and lacks `https://challenges.cloudflare.com` and `https://*.ingest.de.sentry.io`.
  - `GET https://www.paytrail.online/design-system` -> **`200`** (**CRITICAL**: internal showcase publicly exposed on live prod; local `lib/supabase/middleware.ts` fixes this to `404` when deployed).
  - `GET https://www.paytrail.online/privacy` & `/terms` -> **`200`**, serving older `"Version 1.0 (India Launch)"` / `"November 2026"` pages (unpushed local pages have `"November 11, 2026"`).
  - `GET https://www.paytrail.online/admin`, `/api/cron/reminders`, `/api/cron/whatsapp-cleanup` -> `404`, `401`, `401`.
  - `GET https://www.paytrail.online/robots.txt` & `/sitemap.xml` -> `200` referencing `https://www.paytrail.online` (proves `NEXT_PUBLIC_APP_URL` IS set to `https://www.paytrail.online` on live Vercel Production).
  - `GET https://www.paytrail.online/.well-known/security.txt` -> serves `paytrail.in` (`public/.well-known/security.txt`), conflicting with `GET https://www.paytrail.online/security.txt` which serves `paytrail.today` (`app/security.txt/route.ts`).
- **Vercel Deployment & Env Separation:** **UNVERIFIED** (`vercel`, `vc`, `gh` CLIs are not installed locally; Vercel Dashboard env vars for Preview vs Production cannot be inspected from CLI).
- **Supabase-Blocked-in-India Risk:** `vtanunddnletdcemnxya.supabase.co` resolves to raw Cloudflare Anycast IPs (`172.64.149.246`, `104.18.38.10`) and returned `401` on `/auth/v1/health` from the test network. **No custom Supabase domain (`auth.paytrail.online`) or Next.js `/supabase` reverse proxy is configured.** Indian ISPs (Jio/Airtel/ACT) have intermittently DNS-blocked `*.supabase.co`, which would break client browser auth/OAuth/session refresh (`createBrowserClient`) in India unless proxied or put on a custom domain.

---

### B. Environment Variables Audit (67 Total Keys; Zero Secrets Printed)

**Local `validateEnvSchema` under `NODE_ENV=production` (`tsx --conditions react-server`):** **THROWS** and refuses to start with `.env.local`, rejecting **11 variables**:
`NEXT_PUBLIC_APP_URL` (http localhost), `ENCRYPTION_KEY` (revoked compromised fingerprint), `CRON_SECRET` (`14c` < `16c` minimum), `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.

When `npx next start` ran with unmodified `.env.local`, `instrumentation.ts` failed on every boot and returned **HTTP `500 Internal Server Error`** on all 45 tested routes.

| Variable Name | In Code | In `.env.example` | `.env.local` State | Notes / Format Issues |
| :--- | :---: | :---: | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes | `SET` (40c) | Valid HTTPS Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Yes | `SET` (46c) | Non-placeholder token |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Yes | `SET` (41c) | Server-only, non-placeholder |
| `NEXT_PUBLIC_APP_URL` | Yes | Yes | `SET_LOCALHOST` | Fails prod HTTPS check (`http://localhost:3000`); live prod uses `www.paytrail.online` |
| `APP_URL` | Yes | Yes | `UNSET` | Fallback in verification scripts / optional |
| `ENCRYPTION_KEY` | Yes | Yes | **`REVOKED_COMPROMISED`** | Matches `COMPROMISED_ENCRYPTION_KEY_SHA256` — **must rotate** |
| `OWNER_USER_ID` | Yes | Yes | `SET` (36c) | UUID format |
| `OWNER_EMAIL`, `OWNER_NOTIFY_EMAIL`, `SUPPORT_REPLY_EMAIL` | Yes | Yes | `SET` (25c each) | Non-placeholder email |
| `CRON_SECRET` | Yes | Yes | **`SET (14c_TOO_SHORT)`** | Fails `lib/env.ts` `>=16` char prod requirement |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Yes | Yes | `UNSET` | Fail-closed blocks sensitive routes/actions in prod |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Yes | Yes | `UNSET` | Fail-closed blocks public forms/portal actions in prod |
| `RAZORPAY_KEY_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Yes | Yes | `SET_RZP_TEST` | Test prefix (`rzp_***`), **401 auth failed** on live API |
| `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Yes | Yes | `SET` (25c / 24c) | `RAZORPAY_KEY_SECRET` rejected `401` by Razorpay API |
| `RAZORPAY_PLAN_BASIC_MONTHLY`, `_YEARLY`, `_PRO_MONTHLY`, `_PRO_YEARLY` | Yes | Yes | `SET_SYNTHETIC_PLAN_TEST` | All 4 are fake `plan_test_*` strings (`404` on Razorpay API) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Yes | Yes | `SET` (36c / 42c) | Valid `re_***` key; `RESEND_FROM_EMAIL` updated to `billing@paytrail.online` locally |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Yes | Yes | `SET` (53c / 16c) | Live `gemini-3.5-flash` verified (`200 OK`) |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `META_ACCESS_TOKEN`, `META_GRAPH_VERSION`, `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Yes | Yes | `UNSET` | First 4 **required at boot in prod** by `lib/env.ts` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Yes | Yes | `SET` (12c) | Public Click-to-Chat number |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN` | Yes | Yes | `SET` (`ingest.de.sentry.io`) | DSN works for Node; browser CORS `403` on non-allowlisted origins |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Yes | Yes | `UNSET` | Needed at build time for Sentry source maps |
| `NEXT_PUBLIC_PRODUCT_NAME`, `NEXT_PUBLIC_BUSINESS_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_HOURS`, `NEXT_PUBLIC_RESPONSE_TIME_NOTE` | Yes | Yes | `SET` | Brand & support contact info |
| `NEXT_PUBLIC_INSTAGRAM_URL`, `_LINKEDIN_URL`, `_FACEBOOK_URL`, `_X_URL`, `_REDDIT_URL` | Yes | Yes | `SET` | Social profile links |
| `NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_SUPPORT_PHONE_E164`, `NEXT_PUBLIC_YOUTUBE_URL`, `NEXT_PUBLIC_TWITTER_URL`, `ADMIN_ALLOWED_IPS`, `OWNER_WHATSAPP_PHONE` | Yes | Yes | `UNSET` | Optional overrides |
| `NEXT_PUBLIC_BUSINESS_ADDRESS`, `NEXT_PUBLIC_GSTIN`, `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME`, `NEXT_PUBLIC_GRIEVANCE_EMAIL` | Yes | Yes | `UNSET` | Legal/statutory fields pending owner confirmation |
| `META_APP_ID`, `META_APP_SECRET`, `META_EMBEDDED_SIGNUP_CONFIG_ID`, `NEXT_PUBLIC_META_APP_ID`, `NEXT_PUBLIC_META_CONFIG_ID` | **No** | Yes | `UNSET` | Unused Meta Embedded Signup placeholders in `.env.example` |
| `CI` | Yes | No | `UNSET` | CI runner flag (`playwright.config` / Sentry) |
| `VERCEL_OIDC_TOKEN` | No | No | `SET` (1074c) | Vercel runtime-injected token |

*(Vercel Preview & Vercel Production environment variable sets are **UNVERIFIED** because `vercel` CLI is absent locally.)*

---

### C. Supabase Verification

- **Project Reachability:** Live `https://vtanunddnletdcemnxya.supabase.co` reachable; `GET /rest/v1/` with `service_role` returned **`200`** exposing exactly **37 tables** and **5 RPCs** matching `db/schema.sql` + 19 migrations (`db/migrations/`).
- **Schema & RLS Alignment:**
  - Zero missing tables between SQL files (`37`) and live OpenAPI (`37`). Every table in SQL has `ENABLE ROW LEVEL SECURITY`.
  - Unauthenticated REST OpenAPI `GET /rest/v1/` with anon key returned **`401`**.
  - Direct anon `POST /rest/v1/rpc/is_owner` returned **`401` (`42501 permission denied for function is_owner`)**, and `increment_studio_usage`, `anonymize_and_deactivate_creator_account`, `anonymize_audit_log_user`, `increment_link_page_views` returned `404 PGRST202` to `anon` (proving `20261110_phase2_group_b_rls_and_rpc_hardening.sql` is applied live).
  - Live automated RLS suites against disposable seeded users: **`npm run test:rls` = `119/119 passed`**, **`npm run test:rls:hardened` = `8/8 passed`**, cleaned up automatically.
- **Storage Bucket (`invoices`):** Verified live via `listBuckets()`: `public: false`, `file_size_limit: 10485760` (`10 MB`), `allowed_mime_types: ["application/pdf"]`. Cross-tenant and anonymous storage read/write denial passed in `test:rls`. *(Note: Invoice UI currently uses `window.print()`, so `lib/storage.ts` `uploadInvoicePdf`/`createInvoiceSignedUrl` is `CODE-ONLY` and not invoked by any UI action.)*
- **Auth Settings (`GET /auth/v1/settings`):** `external.email: true`, `external.google: true`, `disable_signup: false`, `mailer_autoconfirm: false`, `saml_enabled: false`.
- **Auth Redirect URL Allowlist & Backups (PITR/Daily):** **UNVERIFIED** (requires Supabase Dashboard access; see Manual Checks).

---

### D. Google OAuth Login

- **Status:** **`CODE-ONLY`** / **`UNVERIFIED`** (OAuth redirect endpoint `LIVE-VERIFIED` at Supabase edge; full browser login flow `NOT RUN`).
- **Evidence:** `GET https://vtanunddnletdcemnxya.supabase.co/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fwww.paytrail.online%2Fauth%2Fcallback` returned HTTP **`302`** redirecting to `accounts.google.com` with `client_id=2721...`, `redirect_uri=https://vtanunddnletdcemnxya.supabase.co/auth/v1/callback`, `scope=email profile`.
- **Code Behavior Verified:** `components/auth/google-button.tsx:23-28` calls `supabase.auth.signInWithOAuth` redirecting to `${window.location.origin}/auth/callback`; `app/auth/callback/route.ts` exchanges `code` for session, sanitizes `next`, and routes un-onboarded creators to `/onboarding`.
- **Bugs Found:**
  1. **Broken `?redirectTo=` Preservation (`app/(auth)/login/page.tsx`):** Middleware redirects logged-out visitors on `/checkout?plan=pro` to `/login?redirectTo=%2Fcheckout...`, and `loginAction` reads `formData.get('redirectTo')`, **but `LoginPage` never renders a hidden `redirectTo` field**, and `GoogleSignInButton` ignores `?redirectTo=`. Logged-out users signing in from `/checkout` land on `/dashboard` instead of returning to checkout.
  2. Google Cloud Authorized JavaScript Origins (`https://www.paytrail.online`, `https://paytrail.online`) and Supabase Dashboard `Redirect URLs` allowlist are **UNVERIFIED** without console access.

---

### E. Razorpay Subscriptions & Webhooks

- **Status:** **`BROKEN`** (local `.env.local` credentials & plan IDs), **`TEST-VERIFIED`** (signature/webhook replay unit logic & math), **`UNVERIFIED`** (live/test checkout E2E and Vercel keys).
- **Evidence:**
  - Read-only `GET https://api.razorpay.com/v1/plans?count=20` with `.env.local` `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (`rzp_***`) returned **`401 Authentication failed`**.
  - All 4 configured plan variables (`RAZORPAY_PLAN_BASIC_MONTHLY`, `_YEARLY`, `_PRO_MONTHLY`, `_PRO_YEARLY`) in `.env.local` are synthetic `plan_test_*` values (`404` on `/v1/plans/{id}`).
  - Pricing in `lib/plans.ts`: `Free ₹0`, `Basic ₹399/mo` (`₹3,990/yr`), `Pro ₹799/mo` (`₹7,990/yr`), `pricesIncludeGst: false`, `gstRatePercent: 18` -> GST-inclusive checkout totals in `calculateSubscriptionPrice`: Basic ₹471/mo (₹4,708/yr), Pro ₹943/mo (₹9,428/yr).
  - Webhook security (`app/api/webhooks/razorpay/route.ts`): `POST` without valid `x-razorpay-signature` returned **`401`** in local prod server test; handles replay idempotency via `processed_webhooks`, currency `INR` + underpayment rejection, `subscription.activated`/`charged`/`halted`/`cancelled`, and `payment.failed`.
- **Bugs & Gaps Found:**
  1. **Mock Fallback Hazard (`lib/razorpay.ts:24-25` & `app/checkout/actions.ts:171`):** If `RAZORPAY_KEY_ID` omits `placeholder`/`mock` (like current `.env.local`), `isMockMode()` is `false` so `createRazorpaySubscription()` hits Razorpay and throws `401`. Conversely, `getRazorpayPlanId()` silently falls back to synthetic `plan_test_*` strings if any plan env var is missing.
  2. **Plan-Price Drift Risk:** `createRazorpaySubscription()` sends `plan_id` to Razorpay without checking whether Razorpay's plan `item.amount` equals `calculateSubscriptionPrice().totalAmountINR * 100` (GST-inclusive). If someone creates ₹399/₹799 plans in Razorpay without 18% GST baked in, Razorpay will bill ₹399 while PayTrail's webhook rejects or expects ₹471 (`expectedMinPaise`)!
  3. **Post-Cancellation Period-End Downgrade Gap (`app/api/webhooks/razorpay/route.ts:435-462`):** When a user cancels before cycle end (`cancel_at_period_end: true`, `hasRemainingPeriod: true`), `subscription.cancelled` leaves `profiles.plan` active until `current_period_end`, **but no cron job downgrades `profiles.plan` back to `'free'` once `current_period_end` passes** if Razorpay does not re-fire `subscription.completed`.

---

### F. WhatsApp (Meta Cloud API)

- **Status:** **`NOT CONFIGURED`** locally (`WHATSAPP_*` and `META_*` are `UNSET` in `.env.local`); **`TEST-VERIFIED`** (code logic in mocked unit suite); **`UNVERIFIED`** against live Meta Graph API / Vercel env.
- **Evidence:**
  - Live/local test check: `GET /api/webhooks/whatsapp` returned **`403`**, `POST /api/webhooks/whatsapp` with missing `WHATSAPP_APP_SECRET` (`local .env.local` in test: **`500 Endpoint unconfigured`**; **`401 Invalid signature`** when secret present with invalid HMAC).
  - Verified in code: `lib/whatsapp/business-client.ts` defines 4 `UTILITY` templates (`upcoming_payment`, `payment_due_today`, `overdue_payment`, `admin_security_alert`), `lib/whatsapp/message-handler.ts` handles `VERIFY <code>`, `STOP` (`is_opted_out = true`), `START` (`is_opted_out = false`), deal voice/text extraction, and quota gating (`Free` blocked, `Basic 20/mo`, `Pro 300/mo`); `app/api/cron/whatsapp-cleanup/route.ts` expires OTPs after 10 min.
  - Because `WHATSAPP_*` variables are absent locally and Meta WABA onboarding is incomplete, Graph API phone number match, token scopes, approved template statuses in Meta Business Manager, live template sends, and live inbound webhook receipt are **`UNVERIFIED` / `NOT RUN`**.
- **Bug Found:** `lib/whatsapp/message-handler.ts:75` sends unlinked users the hardcoded stale domain `https://paytrail.today/settings/whatsapp`.

---

### G. Email (Resend)

- **Status:** DNS DKIM/SPF/`p=none` DMARC + Resend Forge dashboard domain verification + restricted API key auth = **`LIVE-VERIFIED`**; End-to-end live inbox delivery of all templates = **`NOT RUN` / `UNVERIFIED`** (mocked unit tests **`TEST-VERIFIED`**).
- **Evidence:**
  - DNS verified: RSA DKIM (`resend._domainkey.paytrail.online`), SPF (`send.paytrail.online`), DMARC (`v=DMARC1; p=none;`). Resend dashboard screenshot shows `paytrail.online` Verified with Forge Enabled (Tokyo `ap-northeast-1`, Hostinger).
  - `GET https://api.resend.com/domains` with `.env.local` `RESEND_API_KEY` returned `401 {"message":"This API key is restricted to only send emails","name":"restricted_api_key"}` — confirming good least-privilege key scoping.
  - `RESEND_FROM_EMAIL` in `.env.local` is `PayTrail Support <billing@paytrail.online>` (not `@gmail.com`). `lib/billing-emails.ts` & `lib/resend.ts` wire `replyTo` to `siteConfig.supportEmail`, and `lib/billing-emails.ts` logs `idempotency_key` in `email_log` to prevent duplicates.
  - **Not Run Notice:** Actual test sends via Resend to owner/test inbox were `NOT RUN` per strict non-mutation rules (sending real emails writes to `email_log`, Resend dashboard Logs, and external inboxes).
- **Bugs Found:**
  1. **Stale Default Senders & Links Across Email Modules:**
     - `lib/billing-emails.ts:429` falls back to `billing@notifications.paytrail.in`; `:112,251` fall back to `https://paytrail.in`.
     - `lib/security/admin-alerts.ts:232` falls back to `notifications@paytrail.in`.
     - `lib/resend.ts:80-81,362,477,484-485` fall back to `notifications@paytrail.today` / `https://paytrail.today`.
     - `app/contact/actions.ts:169,186` falls back to `onboarding@resend.dev` (Resend sandbox) and links `https://paytrail.today/admin/support`.
     - `app/(admin)/admin/actions-platform.ts:281` falls back to `billing@notifications.paytrail.today`.

---

### H. AI (Gemini)

- **Status:** API Connectivity + Model + `thinkingBudget: 0` JSON Response = **`LIVE-VERIFIED`**; Full Studio Quota/Save/UI E2E = **`TEST-VERIFIED` (unit)** / **`UNVERIFIED` (browser UI)**.
- **Evidence:**
  - `GEMINI_API_KEY` (`53c`) is server-only (`lib/ai/gemini.ts` imports `'server-only'`; never prefixed `NEXT_PUBLIC_`).
  - `GET https://generativelanguage.googleapis.com/v1beta/models` -> **`200`** (`50` models available; `gemini-3.5-flash` present).
  - Stateless `POST .../models/gemini-3.5-flash:generateContent` with `responseMimeType: 'application/json'` and `thinkingConfig: { thinkingBudget: 0 }` matching `lib/ai/gemini.ts:101-105` -> **`200 OK`**, `finishReason: "STOP"`, `text: "{\"ideas\":[\"test1\"]}"`.
  - No mock fallback in `lib/ai/gemini.ts` (throws `AiServiceError` cleanly if unconfigured or failing), logs estimated token cost into `studio_generations`, enforces atomic RPC `increment_studio_usage` (`service_role` only after Group B migration) + sliding rate limits (`15/min` IP, `10/min` user).

---

### I. Rate Limiting & Upstash Redis

- **Status:** **`NOT CONFIGURED`** locally (`UPSTASH_*` `UNSET`); fail-closed architecture = **`TEST-VERIFIED`** (unit & local `next start` harness); live Upstash = **`UNVERIFIED`**.
- **Evidence (`lib/security/ratelimit.ts`):**
  - When `UPSTASH_REDIS_REST_URL` / `TOKEN` are missing or fail network resolution in `NODE_ENV=production`, sensitive endpoints (`auth:`, `reminders:`, `invoices:`, `checkout:`, `portal:`, `admin:`, `mfa:`, `studio:`, `inquiry_`, `wa_verify:`, `waba:`) **fail closed** (`success: false`) and attempt to dispatch a `RATE_LIMITER_MISCONFIGURED` admin alert (`15-minute` cooldown).
  - Verified in local `next start` harness (`UPSTASH` offline): `/portal/<token>` returned **`429`**, `/admin` returned **`404`**.

---

### J. Sentry Monitoring & Source Maps

- **Status:** Node DSN = **`LIVE-VERIFIED`** (`200 {}`); Browser CORS = **`BROKEN` for unallowlisted origins (`403 Cors`)**; Source Map Upload = **`NOT CONFIGURED` locally**.
- **Evidence:**
  - SDK integrated via `instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `next.config.ts`, and `app/global-error.tsx`. PII/secret scrubber (`lib/security/sentry-scrubber.ts`) strips headers, PAN/GSTIN/UPI/cookies/tokens (`TEST-VERIFIED` `6/6` tests).
  - Direct probe to `ingest.de.sentry.io` with `Origin: https://www.paytrail.online` returned **`200 {}`**, **HOWEVER** real headless Chrome running on `http://127.0.0.1:3099` received **`403 {"detail":"event submission rejected with_reason: Cors"}`** across pages. Sentry Project Allowed Domains must be checked to ensure `https://www.paytrail.online`, `https://paytrail.online` (and `*.vercel.app` previews if wanted) are permitted cleanly, or `tunnelRoute` enabled in `next.config.ts`.
  - `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` are `UNSET` locally (`UNVERIFIED` in Vercel), preventing source-map uploads during local builds, and live production CSP on `www.paytrail.online` lacks `https://*.ingest.de.sentry.io` in `connect-src` (local `lib/security/csp.ts:45` includes it).

---

### K. Scheduled Cron Jobs

- **Status:** Auth Gate (`401` without `Bearer CRON_SECRET`) = **`LIVE-VERIFIED`** on `www.paytrail.online` & local prod build; End-to-End Execution = **`NOT RUN` / `UNVERIFIED`**.
- **Evidence:**
  - `GET https://www.paytrail.online/api/cron/reminders` -> **`401`**; `GET https://www.paytrail.online/api/cron/whatsapp-cleanup` -> **`401`**.
  - Same `401` verified on local `next start` harness.
  - **Blocker:** `CRON_SECRET` in `.env.local` is only **14 characters**, failing `lib/env.ts`'s `>=16` char minimum in production. Also Vercel Cron only executes reliably on configured Vercel Production deployments when `CRON_SECRET` is synced in Vercel Env Vars.

---

## PART 3: Core Feature Verification Matrix

Every feature assessed against the 7 strict status labels:

| Feature / Area | Code Built | Config / Connected | E2E Proof | Status | Notes & Evidence |
| :--- | :---: | :---: | :--- | :--- | :--- |
| Email/Password Auth, Signup, Confirm, Reset | Yes | Supabase live | Redirects `307` in prod build (`TEST-VERIFIED`); `app/(auth)/actions.ts` | **`TEST-VERIFIED`** | Missing `?redirectTo=` hidden field in `login/page.tsx`; confirmation enforced in `NODE_ENV=production` |
| Google OAuth Login | Yes | Supabase `302` live | `302` to `accounts.google.com` verified; browser sign-in not run | **`CODE-ONLY`** | Verify Google Cloud origins & Supabase redirect allowlist |
| Onboarding & Encrypted KYC (`PAN`/`GSTIN`/Bank/UPI) | Yes | Local key **revoked** | `lib/security/encryption.test.ts` `9/9`, `onboarding/actions.ts` | **`BROKEN`** *(local)* | Rotate `ENCRYPTION_KEY` in `.env.local` & re-encrypt any existing dev rows |
| Brands, Contacts, Deals, Milestones, Payments, Auto-Status | Yes | RLS live | `test:rls` DB CRUD `PASS`, `status-derivation.test.ts` `9/9`, `actions` verified in code | **`TEST-VERIFIED`** | Interactive authenticated browser CRUD UI `NOT RUN` (blocked by offline Upstash fail-closed in prod build) |
| Tax Invoices (GST/TDS/Paise), UPI QR & Print PDF | Yes | Print-to-PDF browser | **10/10** GST/TDS/paise cases passed (`tsx`); `invoice-math.test.ts` `6/6` | **`TEST-VERIFIED`** | Private `invoices` Storage bucket exists live, `lib/storage.ts` unused by UI (`window.print()`) |
| Brand Approval Portal (`/portal/[token]`) | Yes | Turnstile + Upstash missing | Rate-limited `429` in local prod harness; `portal-token.test.ts` `6/6` | **`BROKEN`** *(config)* | Generates hardcoded **`https://paytrail.today/portal/...`** (`invoices/actions.ts:351`) & fails closed without Upstash/Turnstile |
| Automated Payment Reminders Engine (`-3d..+14d`, Finance Routing, Quiet Hours) | Yes | Cron auth live `401` | `reminder-engine.test.ts` `15/15`; cron auth `401` verified live | **`CODE-ONLY`** | Full scheduled run & email/WABA delivery `UNVERIFIED` / `NOT RUN` |
| Subscription Checkout & Plan Limits | Yes | Razorpay `.env.local` `401`/`404` | `lib/plans.test.ts` `16/16`, webhook `401` bad sig, `14/14` billing security tests | **`BROKEN`** | Invalid `.env.local` Razorpay keys + `plan_test_*` IDs; live KYC incomplete; post-cancel expiry downgrade cron missing |
| Viral Studio (AI Ideas, Captions, Hashtags, Quota) | Yes | Gemini live `200` | `gemini-3.5-flash` `200` live + `studio-access.test.ts` `12/12` | **`CODE-ONLY`** | DB-authenticated browser E2E not run; depends on Upstash in prod |
| Viral Guide & Hook Library + Folders/Saved | Yes | Supabase live | RLS `PASS`, fallback static libraries in `lib/studio-content/` | **`CODE-ONLY`** | Browser UI E2E not run |
| Public Get-Paid Pages (`/u/[handle]` & Inquiry) | Yes | Supabase live | Page renders public profile; Work Inquiry needs Turnstile/Upstash/Resend | **`BROKEN`** *(soft-404)* | `/u/nonexistent` returns HTTP **`200`** instead of `404`; UI text displays `paytrail.today/u/` |
| Free Public Tools (`/tools`, Invoice Gen, TDS Calc, Late Fee) | Yes | Static/Client | Rendered in Chrome at `390/820/1280` with zero overflow & `calculateCreatorTds` passing | **`TEST-VERIFIED`** | Live prod has older deployment; `/tools/invoice-generator` print banner links to `paytrail.in/signup` |
| Public Contact Desk (`/contact`, `/api/contact`) | Yes | Turnstile/Upstash missing locally | Chrome render OK at `390`/`1280`; `contact.test.ts` `10/10` | **`CODE-ONLY`** | Overflows at `820px` tablet; live form submit `NOT RUN` (fails closed without Turnstile/Upstash) |
| Legal Pages (`/privacy`, `/terms`, `/refund-cancellation`) | Yes | Public `200` | Local prod render `200`; live `www.paytrail.online` serves **old** `/privacy` & `/terms` | **`TEST-VERIFIED`** | Older prod copy live; `820px` footer overflows; `businessAddress`/`GSTIN`/`GrievanceOfficer` unset; `refund-cancellation` OG URL is `paytrail.today` |
| Single-Owner Admin Console (`/admin/*` + AAL2 MFA) | Yes | Stealth `404` live | Live prod & local prod return **`404`**; `test/owner-singleton.test.ts` & `admin-guard.test.ts` pass | **`CODE-ONLY`** *(UI)* | Owner interactive TOTP MFA + View-As E2E `NOT RUN` (requires owner TOTP 2FA) |
| Theme Support (`system`/`light`/`dark`) | Yes | LocalStorage + DB col | Verified `.dark` class toggle across `390/820/1280` in Chrome with 0 hydration errors | **`TEST-VERIFIED`** | DB sync when logged in is `CODE-ONLY` |
| Multilingual i18n (`en`, `hi`, `hi-en`) | Yes | Cookie + DB col | `lib/i18n/i18n.test.ts` `7/7`; `review-registry.json` approved 4 keys | **`TEST-VERIFIED`** | `review-registry.json` notes CA tax term verification `"Pending Tax Terms Verification"` |
| PWA (`manifest.webmanifest`, `sw.js`, `/offline`) | Yes | Local `200` | `manifest.webmanifest`, `/offline`, and icons served `200`; `sw.js` registered on mount | **`TEST-VERIFIED`** | Static byte sizes note: `icon-192.png` & `icon-512.png` are identical 83,185-byte files |
| Coming Soon: `Income Proof Certificates` | Placeholder | None | Marked `'Coming soon'` in `lib/plans.ts:444-451` | **`NOT BUILT`** | Roadmap item only |
| Coming Soon: `Brand Payment Reliability Score` | UI card only | None | `features-grid-section.tsx`, `brands/[id]/page.tsx`, `plans.ts:503` | **`NOT BUILT`** | UI teaser only |
| Coming Soon: `AI Dispute & Negotiation Drafter` | Teaser only | None | `features-grid-section.tsx:98`, `plans.ts:512` | **`NOT BUILT`** | Teaser only |
| Coming Soon: `Direct Gateway Checkout Activation` notice | Banner in checkout | Razorpay KYC pending | `components/checkout/checkout-form.tsx:497-520` | **`NOT BUILT`** | Fallback banner during gateway onboarding |

### 10/10 Hand-Verified Indian GST, TDS, & Paise Precision Results (`lib/invoice-math.ts`)

All 10 test cases passed via `npx tsx` against `calculateInvoiceTotals` (CBDT Circular 23/2017: TDS computed strictly on taxable subtotal excluding GST):

1. `₹50,000` + `18%` IGST + `10%` Sec 194J TDS -> Subtotal `5000000p`, IGST `900000p`, Total `5900000p`, TDS `500000p`, Expected Payout `5400000p` (**PASS**)
2. `₹50,000` Intra-State `18%` (`9% CGST + 9% SGST`) + `10%` TDS -> CGST `450000p`, SGST `450000p`, IGST `0p`, Payout `5400000p` (**PASS**)
3. Odd Paise Split `₹333.33` (`33333p`) @ `5%` Intra-State + `2%` TDS -> Tax `1667p` -> CGST `834p` + SGST `833p` (exact sum), TDS `667p`, Payout `34333p` (**PASS**)
4. GST-Unregistered `₹35,000` + `0%` GST + `1%` Sec 194C TDS -> Tax `0p`, TDS `35000p`, Payout `3465000p` (**PASS**)
5. Below Threshold `₹25,000` + `18%` IGST + `0%` TDS -> Total `2950000p`, TDS `0p`, Payout `2950000p` (**PASS**)
6. Multi-Line (`3×₹30,000 + ₹30,000 = ₹1,20,000`) + `18%` IGST + `10%` TDS -> Subtotal `12000000p`, Tax `2160000p`, Payout `12960000p` (**PASS**)
7. Corporate Sec 194J(a)/194C `2%` TDS + `₹1,00,000` Intra-State `18%` -> CGST `900000p`, SGST `900000p`, TDS `200000p`, Payout `11600000p` (**PASS**)
8. `12%` GST + `10%` TDS on `₹75,550` -> Subtotal `7555000p`, Tax `906600p`, Total `8461600p`, TDS `755500p`, Payout `7706100p` (**PASS**)
9. Empty line items (`[]`) -> All `0p` (**PASS**)
10. High-Value `₹15,00,000` (`150000000p`) Intra-State `18%` + `10%` TDS -> Total `177000000p`, TDS `15000000p`, Payout `162000000p` (**PASS**)

Plus NPCI URI check: `upi://pay?pa=creator@okaxis&pn=Rohit%20Studio&am=54000.00&cu=INR&tn=Invoice%20INV-2026-001` (**PASS**).

---

## PART 4: Code Quality, Security, Browser & SEO Checks

- **TypeScript (`npx tsc --noEmit`):** Exited **`0`** (clean).
- **ESLint (`npm run lint`):** Exited **`0`** (**`0` errors, `214` warnings** — unused imports/vars cleanup debt).
- **Unit & Integration Tests (`npm test` via Vitest):** **`55/55` test files passed, `521/521` tests passed**. *(Note: third-party APIs/Resend/Razorpay/WhatsApp are mocked in unit tests).*
- **Production Build (`npm run build`):** Exited **`0`** (`Next.js 16.4.6 Turbopack`), compiling all 59 pages, 5 APIs, 6 special routes, and `Proxy (Middleware)`.
- **Dependency Vulnerabilities:**
  - `npm audit --omit=dev`: **`0` vulnerabilities** (`info:0, low:0, moderate:0, high:0, critical:0`).
  - `npm audit` (all deps): `12` devDependency-only issues (`2 low`, `10 moderate`: `@shadcn/registry`, `shadcn`, `typescript-eslint`, `minimatch`, `deepmerge`, `ts-morph`).
- **Secret Leak & Git History Scan:**
  - `npm run security:scan-secrets`: **`PASSED` (`437` tracked files scanned, `0` secret leaks)**.
  - Git history scan: `ENV_OR_KEY_FILES_IN_GIT_HISTORY: [".env.example"]`, zero `paytrail-super-secret` commits, **however `.env.local` on disk still contains the revoked `ENCRYPTION_KEY`**.
- **Playwright Browser Verification (Real Chrome, local `next start` prod harness):**
  - **`0` uncaught runtime `pageerror`s, `0` React hydration errors, `0` mobile (`390px`) overflows, `0` desktop (`1280px`) overflows** across all 13 public/auth/tool routes tested in **both Light and Dark mode**.
  - **`20/20` unique crawled internal links** returned `200` (or `307 -> /login` for protected CTAs).
  - **Caught Bugs:**
    1. **Tablet `820px` Horizontal Overflow (`866px / 820px`, `854px / 820px`)** on `/`, `/privacy`, `/terms`, `/refund-cancellation`, `/contact`: caused by `LandingFooter` bottom contact/social row (`SupportEmailLink` pill + social buttons inside `inline-flex items-center gap-1.5`) overflowing the `md` breakpoint grid column (`right: 866px`).
    2. **Sentry Browser `403 Cors`** on every page load from `127.0.0.1:3099`.
    3. **`/u/[handle]` Soft-404 HTTP `200`** instead of HTTP `404` on unknown handles.
- **Mobile Lighthouse Audit:** **`NOT RUN`** (`lighthouse` CLI is not installed globally or in `node_modules/.bin`).
- **Stale Domain References Remaining in Workspace Code:**
  - `paytrail.today`: `54` matches (incl. **critical** `invoices/actions.ts:351` Brand Portal URL, `layout.tsx:76`, `contact/page.tsx:41`, `refund-cancellation/page.tsx:19`, `app/security.txt/route.ts`, `tools/*/page.tsx`, `u/[handle]/page.tsx`, `components/get-paid/settings-form.tsx`, `lib/resend.ts`).
  - `paytrail.in`: `37` matches (incl. `public/.well-known/security.txt`, `printable-invoice-sheet.tsx:376`, `lib/billing-emails.ts`, `lib/security/admin-alerts.ts`, `app/robots.ts:4`, `app/sitemap.ts:4`, `webhooks/razorpay/route.ts:366,514`).
  - `app.paytrail.com`: `1` match (`components/landing/product-preview-section.tsx:60`).
- **Legal Placeholders Requiring Owner Confirmation (`lib/site-config.ts` & Privacy/Terms):**
  - `NEXT_PUBLIC_BUSINESS_ADDRESS`, `NEXT_PUBLIC_GSTIN`, `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME`, `NEXT_PUBLIC_GRIEVANCE_EMAIL` are all `UNSET` locally (omitted conditionally in `/privacy`, `/terms`, `/contact`), and `NEXT_PUBLIC_SUPPORT_EMAIL` defaults to `paytrailcompany@gmail.com`.

---

## PART 5: Prioritized Findings & Manual Owner Checklist

### A. Launch Blockers (Must Fix Before Public Launch)

1. **DO NOT deploy uncommitted local code to Vercel until ALL `lib/env.ts` production variables are set (or temporarily relax non-launched integrations in `lib/env.ts`):**
   - *Why:* `validateServerEnvOnStartup()` throws HTTP `500` across the entire site if `WHATSAPP_*` (4 vars), `UPSTASH_*` (2 vars), `TURNSTILE_*` (2 vars), `CRON_SECRET >= 16c`, `NEXT_PUBLIC_APP_URL=https://...`, `ENCRYPTION_KEY` (unrevoked), or `RAZORPAY_*` are missing/invalid.
   - *Proposed Fix:* Either configure every variable in Vercel Production first, OR make `WHATSAPP_*` (and optionally Razorpay while in `Coming soon`/KYC wait) conditionally required only when feature flags are enabled instead of crashing `/`, `/privacy`, and `/login` at boot. Then commit & deploy local security/legal updates to replace the stale production deployment (`X-Powered-By: Next.js`, live `/design-system` `200`).
2. **Rotate Revoked `ENCRYPTION_KEY` & Extend `CRON_SECRET` (`>= 16` chars):**
   - *Proposed Fix:* Generate fresh keys (`openssl rand -hex 32` for `ENCRYPTION_KEY`, `openssl rand -base64 32` for `CRON_SECRET`), update `.env.local` and Vercel Production/Preview, and re-encrypt any existing encrypted DB columns (`profiles.pan`, `gstin`, `bank_details`, `creator_whatsapp_accounts.phone_encrypted`, `creator_waba_connections.access_token_encrypted`, `whatsapp_verifications.number_encrypted`) before serving traffic.
3. **Configure Upstash Redis (`UPSTASH_REDIS_REST_*`) & Cloudflare Turnstile (`*_TURNSTILE_*`) for Production:**
   - *Proposed Fix:* Create production Upstash Redis database & Cloudflare Turnstile widget (`www.paytrail.online`, `paytrail.online`), add real keys to Vercel Production/Preview + local test keys (`1x000...` allowed in dev), and verify `npm run build` + `POST /api/contact` + `/portal/[token]`.
4. **Fix Razorpay Credentials, Plans, Price-vs-GST Mismatch & Post-Cancel Downgrade:**
   - *Proposed Fix:* Obtain valid Razorpay Test & Live `key_id`/`key_secret` + create all 4 Plans in Razorpay (`₹471/mo`, `₹4,708/yr`, `₹943/mo`, `₹9,428/yr` GST-inclusive matching `calculateSubscriptionPrice()`), verify IDs via `GET /v1/plans/{id}` (`200`), add a check comparing Razorpay plan amount with `pricing.totalAmountINR * 100`, add a cron sweep to downgrade `profiles.plan` when `subscriptions.current_period_end < now()` for cancelled subscriptions, and remove silent `'plan_test_*'` fallback in prod.
5. **Replace Hardcoded `paytrail.today` Portal URL & Inconsistent `paytrail.in` / `paytrail.today` References:**
   - *Proposed Fix:* Update `app/(dashboard)/invoices/actions.ts:351` to use `process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online'`; align `public/.well-known/security.txt`, `app/security.txt/route.ts`, `app/contact/actions.ts:247`, `lib/whatsapp/message-handler.ts:75`, `app/layout.tsx:76`, `app/robots.ts:4`, `app/sitemap.ts:4`, `app/refund-cancellation/page.tsx:19`, `app/u/[handle]/page.tsx:46`, `lib/billing-emails.ts`, and `lib/resend.ts` to `www.paytrail.online` and `@paytrail.online` sender addresses.

### B. Should Fix Soon

6. **Protect Against Indian ISP `*.supabase.co` DNS Blocks:** Configure a Supabase Custom Domain (`auth.paytrail.online`) or Next.js rewrite proxy before scaling Indian creator traffic.
7. **Fix Tablet (`820px`) Horizontal Overflow in `LandingFooter`:** Adjust responsive flex wrapping / grid breakpoint (`md:col-span-*` -> `lg:col-span-*` or `flex-wrap` + `min-w-0`) in `components/landing/landing-footer.tsx` so `SupportEmailLink` and social icons do not overflow `820px` by 46px.
8. **Fix Login `?redirectTo=` Drop & Soft-404 on `/u/[handle]`:** Thread `?redirectTo=` into a hidden form field on `app/(auth)/login/page.tsx` and into `GoogleSignInButton`; resolve handle existence early or configure `dynamic`/metadata properly so unknown handles under `/u/[handle]` return HTTP `404` instead of `200`.
9. **Sentry CORS Allowed Domains + Source Maps + CSP:** Add `https://www.paytrail.online` and `https://paytrail.online` (plus preview origin or enable Next `tunnelRoute`) in Sentry Project Settings -> Allowed Domains, configure `SENTRY_AUTH_TOKEN` / `SENTRY_ORG` / `SENTRY_PROJECT` in Vercel for source maps, and deploy local `lib/security/csp.ts` (adds `ingest.de.sentry.io` and `challenges.cloudflare.com`).
10. **DMARC Enforcement & Statutory Business Details:** Upgrade `_dmarc.paytrail.online` from `p=none;` to `p=quarantine; rua=mailto:...` (and later `p=reject`), add branded `support@paytrail.online` forwarding instead of Gmail, and populate `NEXT_PUBLIC_BUSINESS_ADDRESS`, `NEXT_PUBLIC_GSTIN` (if GST-registered), and `NEXT_PUBLIC_GRIEVANCE_*`.
11. **Either Wire `invoices` Storage Bucket or Remove Unused Code:** Hook `uploadInvoicePdf`/`createInvoiceSignedUrl` to server-side PDF archival, or document print-to-PDF only.

### C. Nice to Have

12. Replace duplicate-byte `icon-192.png` with a genuine `192×192` PNG export from `512×512`.
13. Clean up `214` ESLint unused-import warnings, update `product-preview-section.tsx:60` (`app.paytrail.com`), remove unused `META_EMBEDDED_*` keys from `.env.example`, and complete CA review noted in `lib/i18n/review-registry.json`.

---

### D. Complete `UNVERIFIED` / `NOT RUN` Register

| Check / Flow | Reason It Could Not Be Verified Here |
| :--- | :--- |
| Vercel Production & Preview Env Vars & Build Logs | `vercel`, `vc`, `gh` CLIs not installed locally |
| Supabase Dashboard Auth Redirect URL Allowlist & PITR Backups | Requires authenticated Supabase Dashboard inspection |
| Google OAuth Real Sign-In & Google Cloud Origin Allowlist | Interactive OAuth consent screen & Google Cloud Console require owner login/2FA |
| Live/Test Razorpay Checkout UI -> Webhook -> Failed/Cancel/Duplicate E2E | `.env.local` keys returned `401`, plan IDs returned `404`, and live KYC pending |
| Meta WhatsApp Cloud API (`GET` phone/token/templates, test send, inbound `STOP`) | All 7 `WHATSAPP_*` / `META_*` env vars unset & Meta setup incomplete |
| Live Resend Inbox Delivery of Welcome/Reminder/Portal/Contact Templates | Restricted by Report-Only / non-mutation rules (`email_log` DB write + external inbox) |
| Authenticated Dashboard Browser E2E (Onboarding, Deals, Invoices, Studio, Admin MFA) | `next start` requires all prod env vars (offline Upstash fails closed on login/actions) |
| Live Cron Endpoint Execution (`/api/cron/reminders`, `whatsapp-cleanup`) | Tested auth gate `401`; triggering real run requires valid secret + DB/email writes |
| Production Sentry Error Ingestion & Source-Mapped Stack Traces | No runtime errors triggered against prod; `SENTRY_AUTH_TOKEN` unset |
| Mobile Lighthouse Score | `lighthouse` CLI not installed locally |

---

### E. Manual Checks for the Owner (Click Paths & 2FA Checklist)

1. **Vercel Dashboard (`vercel.com` -> `paytrail` project -> `Settings` -> `Environment Variables` & `Deployments`):**
   - Separate Production vs Preview variables cleanly (`NEXT_PUBLIC_APP_URL=https://www.paytrail.online` in Production; use `rzp_test_*` ONLY in Preview/Dev).
   - Verify all required variables from `lib/env.ts` exist before pushing local code! Confirm latest deployment after push serves `privacy` ("November 11, 2026"), `404` on `/design-system`, and removes `X-Powered-By`.
   - Check `Settings` -> `Cron Jobs`: verify `/api/cron/reminders` (`30 3 * * *` UTC) and `/api/cron/whatsapp-cleanup` (`0 4 * * *` UTC) are listed and check `Logs` after first scheduled run.
2. **Supabase Dashboard (`supabase.com` -> Project `vtanunddnletdcemnxya`):**
   - `Authentication` -> `URL Configuration`: verify `Site URL` = `https://www.paytrail.online` and `Redirect URLs` contains `https://www.paytrail.online/**` and `https://paytrail.online/**`.
   - `Database` -> `Backups`: verify automated daily backups or PITR is enabled (`Pro` plan check) and test restore procedure.
   - `Settings` -> `Custom Domains` (or Cloudflare Worker/Next rewrite): evaluate setting up `auth.paytrail.online` to mitigate Indian ISP `*.supabase.co` blocks.
3. **Google Cloud Console (`console.cloud.google.com` -> `APIs & Services` -> `Credentials` -> OAuth 2.0 Client `2721...`):**
   - Confirm **Authorized JavaScript origins** has `https://www.paytrail.online` & `https://paytrail.online` (and `http://localhost:3000` for dev) and **Authorized redirect URIs** has `https://vtanunddnletdcemnxya.supabase.co/auth/v1/callback`.
   - Run manual browser sign-in test on `/login` -> `Continue with Google` -> verify redirect back to `/onboarding` or `/dashboard`.
4. **Razorpay Dashboard (`dashboard.razorpay.com`):**
   - Switch between **Test Mode** and **Live Mode** -> `Account & Settings` -> `API Keys` to regenerate valid keys (`401` fix).
   - Go to `Subscriptions` -> `Plans`: create 4 plans with **GST-inclusive amounts** matching `lib/plans.ts` (`₹471/mo`, `₹4,708/yr`, `₹943/mo`, `₹9,428/yr`) and copy real `plan_...` IDs to `.env.local` & Vercel.
   - Go to `Webhooks`: point to `https://www.paytrail.online/api/webhooks/razorpay`, set `RAZORPAY_WEBHOOK_SECRET`, enable `payment.captured`, `order.paid`, `subscription.activated`, `charged`, `halted`, `cancelled`, `completed`, `payment.failed`, then run full Test-Mode payment + failure + cancel + duplicate webhook replay test.
5. **Meta Business Suite / Developers (`developers.facebook.com` -> App -> `WhatsApp` -> `API Setup` & `Configuration`):**
   - Complete WhatsApp onboarding -> copy `WHATSAPP_PHONE_NUMBER_ID`, system user `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, and configure webhook URL `https://www.paytrail.online/api/webhooks/whatsapp` + `WHATSAPP_VERIFY_TOKEN` subscribing to `messages`.
   - Under `WhatsApp Manager` -> `Message Templates`: create & get `APPROVED` status for `upcoming_payment`, `payment_due_today`, `overdue_payment`, `admin_security_alert` (`UTILITY`), then test `VERIFY <code>`, inbound message, and `STOP`/`START` against your own phone number.
6. **Upstash Console (`console.upstash.com`) & Cloudflare Dashboard (`dash.cloudflare.com` -> `Turnstile`):**
   - Provision Upstash Redis database -> add `UPSTASH_REDIS_REST_URL` & `TOKEN` to `.env.local`/Vercel.
   - Create Turnstile widget for `paytrail.online` & `www.paytrail.online` -> add Site Key & Secret Key to `.env.local`/Vercel.
7. **Sentry (`sentry.io` -> `Project Settings` -> `Security & Privacy` / `Allowed Domains` & `Auth Tokens`):**
   - Add `https://www.paytrail.online` and `https://paytrail.online` to `Allowed Domains` (stop `403 Cors`); generate `SENTRY_AUTH_TOKEN` and add `SENTRY_ORG` / `SENTRY_PROJECT` to Vercel.
8. **Resend Dashboard (`resend.com` -> `Logs` / `Webhooks`) & Domain DNS (`GoDaddy` / `Hostinger`):**
   - Test sending contact form + billing/reminder emails to `paytrailcompany@gmail.com` after configuring `RESEND_FROM_EMAIL`; monitor `_dmarc.paytrail.online` reports before moving `p=none` -> `p=quarantine;`.
9. **Accounts Requiring Owner 2FA (TOTP/Hardware Key — NOT SMS):**
   - PayTrail Owner Account (`/admin/verify-mfa` AAL2 TOTP — required by code)
   - Vercel, GitHub, Supabase, Google Cloud / Gmail (`paytrailcompany@gmail.com`), GoDaddy / Hostinger DNS registrar, Razorpay, Meta Business / Facebook Developer, Resend, Upstash, Cloudflare, Sentry, Google AI Studio.

---

### F. Honest Audit: Where Earlier Reports Overstated Results

1. **Claimed Production Security Hardening / Legal Pages Were Live:** Earlier responses focused on local code changes (`privacy`, `terms`, Phase 2 hardening, Sentry SDK), **without verifying what `https://www.paytrail.online` actually serves**. Live HTTP inspection in this audit proved production is still running the **unhardened older build** (`X-Powered-By: Next.js`, `/design-system` `200`, older CSP without `ingest.de.sentry.io`/`challenges.cloudflare.com`, older `/privacy` & `/terms`).
2. **`npm test` (`521/521`) Treated as E2E Service Proof:** Vitest suites extensively mock Supabase, Resend, Meta Graph API, and Razorpay — passing unit tests did not catch that `.env.local` Razorpay keys returned `401`, all 4 Razorpay plans are fake `plan_test_*` strings, or that `UPSTASH`/`TURNSTILE`/`WHATSAPP` were completely missing.
3. **`test:rls` Treated as App Flow Verification:** `test:rls` (`119/119`) and `test:rls:hardened` (`8/8`) prove Postgres/Storage isolation cleanly via direct REST/SDK calls, **not** end-to-end UI workflows, checkout webhooks, or email delivery.
4. **Startup Fail-Closed Env Enforcement Side-Effect Not Caught Before:** Testing `.env.local` under actual `next start` (`NODE_ENV=production`) revealed that `validateServerEnvOnStartup()` throws HTTP `500` on **every route** whenever any of the 11 unconfigured/invalid vars (`WHATSAPP_*`, `CRON_SECRET < 16c`, revoked `ENCRYPTION_KEY`, etc.) is missing — meaning pushing current local code before completing dashboard setup would down the live site.
5. **Responsive / Console / SEO Gaps Missed Without Fresh Real-Chrome Prod Audit:** Earlier passes did not catch the **`820px` tablet 46px horizontal overflow** in `LandingFooter`, **`/u/[handle]` soft-404 HTTP `200`**, or **Sentry `403 Cors`** rejections on `127.0.0.1` browsers.
