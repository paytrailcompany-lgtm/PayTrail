# PayTrail Application Security Audit & Hardening Report (Phase 1 & Phase 2)

- **Phase 1 Audit Date**: 2026-11-10 | **Phase 2 Remediation & Group F Sweep**: 2026-11-10
- **Repository**: `d:/paytrail` (Baseline `b50b579`; updated in Phase 2 Groups A–F, uncommitted local workspace awaiting owner review)
- **Stack**: Next.js 16.4.6 (App Router / `proxy.ts`), React 19.3.1, TypeScript 5.9.3, Supabase (Postgres, Auth, Storage), Vercel, Resend, Razorpay, Meta WhatsApp Cloud API, Google Gemini API, Sentry
- **Scope**:
  - **Phase 1**: Read-only security audit across all 18 areas (Section 1 below preserves the unmodified Phase 1 baseline findings).
  - **Phase 2 (Groups A–F)**: Codebase & migration hardening across secrets/env, auth/admin/RLS/multi-tenant isolation, input/output & nonce CSP, distributed rate limiting/Turnstile/CORS/headers, error/webhook/exposure/dependency cleanup, and final verification. External dashboard actions and key rotations remain in the **Manual Steps for Owner** checklist below.

---

## Executive Summary & Launch Verdict

### **Current Status (Post-Group F): `CODEBASE & LIVE DB MIGRATION HARDENED — CONDITIONAL ON OWNER DASHBOARD ACTIONS`**
*(Historical Phase 1 Baseline Verdict was `NOT READY`.)*

All `[CRITICAL-01..03]`, `[HIGH-01..10]`, `[MEDIUM-01..07]`, and `[LOW-01..03]` code, dependency, header, webhook, RPC, and RLS issues identified in Phase 1 have been remediated in the repository, and the database hardening migration ([`db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql`](file:///d:/paytrail/db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql)) has been applied and verified live (`119/119` core RLS + `8/8` Group B hardened checks passing against `https://vtanunddnletdcemnxya.supabase.co`). Remaining production prerequisites are external dashboard/env steps owned by the project administrator (Section: *Updated Manual Steps for Owner*).

While PayTrail already has strong security building blocks in several areas (three-layer Stealth 404 + TOTP MFA on `/admin` UI pages, singleton `owner_identity`, AES-256-GCM encryption module architecture, HTML escaping in most transactional emails, parameterized Supabase PostgREST queries on most endpoints, private `invoices` storage bucket, and 99/99 existing `test:rls` assertions passing), this audit identified **Critical and High-severity launch blockers** that allow unauthenticated or low-privilege attackers to:

1. **Take full admin bypass over the entire database & storage**: A **live `SUPABASE_SERVICE_ROLE_KEY`** (`sb_s***`, 41 chars) is committed in `.env.example` and across multiple commits in git history on both `master` and `origin/main`.
2. **Destroy any creator's account PII, contacts, reminders, and WhatsApp history unauthenticated (`anon`)**: The `SECURITY DEFINER` function `public.anonymize_and_deactivate_creator_account(target_user_id)` lacks `SET search_path`, caller authorization (`auth.uid() = target_user_id`), and `REVOKE EXECUTE` — proven live via unauthenticated PostgREST RPC call (`HTTP 204`) wiping a throwaway victim profile when no `draft` deals exist.
3. **Decrypt encrypted financial fields offline**: `DEV_FALLBACK_KEY` (`d49e***`, 64 hex chars) is committed verbatim in `lib/security/encryption.ts:9` AND matches `ENCRYPTION_KEY` in `.env.local`; weak static fallback HMAC salts also exist in `lib/whatsapp/verification.ts:40` and `lib/security/portal-token.ts:29`.
4. **Bypass CAPTCHA / bot protection in production**: `verifyTurnstileToken` in `lib/security/turnstile.ts:41-48` accepts `'test_turnstile_pass'` and `'XXXX.'` tokens with **no `NODE_ENV !== 'production'` check**, and `app/portal/[token]/actions.ts:117-120` checks `if (!isHuman)` on an `{ success: boolean }` object (always truthy) while skipping verification when `turnstileToken` is omitted.
5. **Mark invoices paid for arbitrary/fractional amounts via Razorpay webhook** (`app/api/webhooks/razorpay/route.ts`) or read hidden `upi_id` + `user_id` of any creator with an active `/u/[handle]` page directly from PostgREST as `anon`, plus exhaust other users' Viral Studio AI quota via `rpc('increment_studio_usage')`.

---

## 18-Area Security Audit Summary

| # | Area | Status | Evidence & Key Verdict |
|---|---|---|---|
| 1 | API Keys Hidden | **FAIL** | Live `SUPABASE_SERVICE_ROLE_KEY` in `.env.example:7`; `DEV_FALLBACK_KEY` in `lib/security/encryption.ts:9`; fallback HMAC salts; Gemini `?key=` query param; 8 `lib/` server-secret modules missing `import 'server-only'`. `.next/static` (87 files): `0` `.map` files, `0` API keys (`OWNER_EMAIL` value matched 6 chunks because it matches `NEXT_PUBLIC_SUPPORT_EMAIL`). |
| 2 | Env Variables | **FAIL** | `58` unique `process.env.*` vars found (`8` missing from `.env.example`, `5` unused in `.env.example`, `25` unset/placeholder in `.env.local`). Zero global startup Zod env validation. `.gitignore` correctly ignores `.env*` (`!.env.example`), except `.env.example` contains a real secret. |
| 3 | Admin Routes Protected | **PARTIAL** | All 11 `/admin/*` pages call `getVerifiedAdminContext()`; `owner_identity` locked down. Gaps: unauth `/admin*` returns `307 /login?redirectTo=%2Fnot-found` instead of plain `404`; `exitViewAsSessionAction` has no auth check; `pt-view-as` cookie is unsigned JSON & View-As write-lock missing in 6+ action files; PostgREST `.or()` injection in `admin/users/page.tsx:29`; missing Zod in `actions-platform.ts` & `users/actions.ts`. |
| 4 | Proper Authentication | **PARTIAL** | Supabase Auth handles PKCE/OAuth/MFA; open redirects prevented (`validateSafeRedirect`); cookies `sameSite: lax` + `secure` in prod; server actions verify `supabase.auth.getUser()`. Gaps: no password reset flow/page; `signupAction` allows email enumeration for non-owner addresses; trusts leftmost `x-forwarded-for`. |
| 5 | Users Access Only Their Own Data | **FAIL** | `npm run test:rls`: `99/99 Passed`; `invoices` storage bucket isolates folders properly. Live two-user & anon test proved: (a) `anon` executes `anonymize_and_deactivate_creator_account` (`204`); (b) User B increments User A quota via `increment_studio_usage` (`200`); (c) `anon` reads `upi_id` (`show_upi=false`) & `user_id` on `creator_link_pages`; (d) `lib/whatsapp/message-handler.ts:333` searches/falls back to any `brands` row using `service_role`. |
| 6 | Sanitize Forms & Inputs | **PARTIAL** | Deal/invoice money stored in integer paise; zero `child_process`/raw SQL concatenation. Gaps: `brandSchema.website` accepts `javascript://comment?%0aalert(1)` (`new URL("https://javascript://...")` passes); `getPaidSettingsSchema.avatarUrl` lacks protocol validation; `admin/users/page.tsx:29` `.or()` operator injection; missing Zod in admin actions; zero `.strict()` Zod schemas. |
| 7 | Block XSS | **PARTIAL** | Zero unsafe `innerHTML`/`document.write` sinks (`dangerouslySetInnerHTML` used only for 3 static JSON-LD scripts). Gaps: `lib/security/admin-alerts.ts:106-154` interpolates unescaped strings into HTML email; `brand.website` click-XSS (`href={brand.website}`); CSP allows `'unsafe-inline' 'unsafe-eval'` in `script-src` and `'unsafe-inline'` in `style-src`. |
| 8 | Rate Limiting | **FAIL** | Upstash Redis unset in `.env.local`. Live 8-request burst to `/api/contact` bypassed fail-closed protection (`isSensitive: hasUpstash`) and returned `400` instead of `429`. `rateLimitWhatsAppVerification` also downgrades `isSensitive`. Turnstile test bypass active in `NODE_ENV=production` + broken truthy check in `/portal/[token]/actions.ts`. `/portal/*` failed closed (`429`) when Upstash missing locally. |
| 9 | CORS & CSRF | **PASS** | Local `next start` probe with `Origin: https://evil.example` on `/api/contact`, `/api/webhooks/razorpay`, `/api/webhooks/whatsapp`, `/auth/callback`, `/` returned `Access-Control-Allow-Origin: null` and `Access-Control-Allow-Credentials: null`. Server Actions enforce Next.js Origin check; cookies use `SameSite=Lax`. (`Origin` check still recommended explicitly on `/api/contact` JSON POST). |
| 10 | Security Headers | **FAIL** | HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` present. Gaps: `X-Powered-By: Next.js` exposed on `200` responses; `COOP`/`CORP` headers absent; CSP allows `'unsafe-inline' 'unsafe-eval'` and omits `https://challenges.cloudflare.com`; missing `Cache-Control: no-store` config for `/portal/*`, `/checkout`, `/settings/*`, `/admin*`. |
| 11 | Debug Mode Off | **PARTIAL** | `NODE_ENV=production` clean in build/`next start`, 0 source maps in `.next/static`, Sentry event scrubber wired, error boundaries mask raw errors. Gaps: `/design-system` publicly renders `200` in prod; `lib/resend.ts:297-302` uses `console.log` with recipient email & amount in mock fallback. |
| 12 | Dependencies Updated | **PARTIAL** | `npm audit --omit=dev --json`: `0` vulnerabilities across `165` prod packages. `npm audit`: `12` dev-toolchain vulnerabilities (`2 low, 10 moderate` in `shadcn`, `@shadcn/registry`, `deepmerge`, `minimatch`, `ts-morph`, `typescript-eslint`). `npm outdated`: `14` outdated packages (`next 16.4.4 -> 16.4.6`, `react 19.3.0 -> 19.3.1`, `@supabase/supabase-js 2.118.0 -> 2.119.0`). |
| 13 | Unused Packages Removed | **FAIL** | Unused prod dependencies: `cn@^0.5.2`, `react-hook-form@^7.91.0`, `@hookform/resolvers@^7.0.1` (`0` imports). Unused dev dependency: `@playwright/test@^1.64.1` (`scripts/` imports `playwright`). Lockfile scan: `fsevents@2.3.3` has `hasInstallScript: true`. Root `schema.sql` (51 KB) is an outdated duplicate of `db/schema.sql` (92 KB). `package-lock.json` is committed. |
| 14 | Exposed Files | **PARTIAL** | `/.env`, `/.env.local`, `/.env.example`, `/.git/config`, `/package.json`, `/schema.sql`, `/db/schema.sql`, `/docs/admin-security.md` return `307`; `.js.map` returns `404`. Gaps: `/design-system` returns `200`; `public/images/README.md` (`200`, internal AI prompts/docs) & Next.js template SVGs exist in `public/`; root `schema.sql` present in repo; `robots.txt` disallows `/admin` (minor route hint). |
| 15 | Database Secured | **FAIL** | All 32 `public` tables in `db/schema.sql` enable RLS; `owner_identity` has `FORCE RLS` + `REVOKE ALL`; `invoices` bucket private. Failures: unguarded `SECURITY DEFINER` RPCs (`anonymize_and_deactivate_creator_account`, `increment_studio_usage`) & missing `SET search_path` on 5 functions; `admin_blocked_attempts` INSERT allows `TO authenticated`; `audit_log` allows `user_id IS NULL` INSERT; `support_inquiries` & `link_page_abuse_reports` allow direct `anon` INSERT (`201`); `creator_link_pages` leaks `upi_id` & `user_id` to `anon`. |
| 16 | Passwords Hashed | **PASS** | Passwords handled solely by Supabase Auth (verified `0` plaintext storage/logging/comparison in `app/` and `lib/`). Portal tokens use CSPRNG + SHA-256 + `timingSafeEqual` + expiration; WhatsApp 6-digit OTPs use HMAC-SHA256 + single-use status + 15-min expiration (needs fallback key removal from `verification.ts:40`). |
| 17 | Secrets in Git History | **FAIL** | `SUPABASE_SERVICE_ROLE_KEY` (`sb_s***`) committed in `.env.example` across blobs `690450a7`, `058c65e5`, `2031d2de`, `11d7e5a1` (6 commits, `master` & `origin/main`). Hardcoded `ENCRYPTION_KEY` (`d49e***`) committed in `lib/security/encryption.ts` since `3e2cd62`. No local pre-commit secret hook installed. |
| 18 | Full Security Audit | **FAIL** | `tsc`, ESLint (`0` errors / `219` warnings), Vitest (`49` files / `472` tests), `test:rls` (`99/99`), `npm run build`, local `next start` probes executed cleanly. Webhook flaws in `razorpay/route.ts` (skips `x-razorpay-event-id`, `amount`, `currency`, invoice state); `/api/cron/whatsapp-cleanup` omitted from `vercel.json`. Official `gitleaks` CLI & Docker OWASP ZAP baseline **NOT RUN** (see UNVERIFIED section). |

---

## Detailed Findings

### Group 1: Launch Blockers (Critical & High)

#### [CRITICAL-01] Live `SUPABASE_SERVICE_ROLE_KEY` Committed in `.env.example` & Git History
- **Area**: 1 (API Keys Hidden), 17 (Secrets in Git History)
- **What is wrong**: `.env.example:7` contains a real, active Supabase secret key (`sb_s***`, 41 chars) matching `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` for project `https://vtanunddnletdcemnxya.supabase.co` (verified live by `npm run test:rls`). Git history scan found this key in blobs `690450a7`, `058c65e5`, `2031d2de`, and `11d7e5a1` across commits `21b5664`, `2b6db0d` (`origin/main`), `b675d78`, `fc21d7c`, `eff7e3c`, and `b50b579` (`master` / `origin/master`).
- **How an attacker could use it**: Anyone with repo access or git history can initialize a Supabase client with full `service_role` privileges, bypassing all Postgres RLS policies, reading/modifying all creator PANs, bank details, invoices, WABA tokens, and storage PDFs, and managing Auth users.
- **How to reproduce**:
  - `Select-String -Path d:/paytrail/.env.example -Pattern "SUPABASE_SERVICE_ROLE_KEY"` shows `sb_s***`.
  - Git history scan (`audit_phase1_static.mjs` across 35 commits / 1,389 objects) reported `EXACT .env.local SECRET MATCH (SUPABASE_SERVICE_ROLE_KEY)` in `.env.example`.
- **Exact fix**:
  1. **Owner must rotate the Supabase secret key immediately** in Supabase Dashboard (see *Manual Steps for Owner*), then update `.env.local` and Vercel env vars.
  2. Replace line 7 in `.env.example` with a placeholder (`SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key`).
  3. Add pre-commit secret scanning (`gitleaks` / Husky hook) and update `.github/workflows/security-scan.yml` to fail on `sb_secret_` patterns. (History rewrite is **not** sufficient on its own and requires explicit owner approval.)

#### [CRITICAL-02] Unauthenticated `anon` Can Destroy Any Creator Account via `anonymize_and_deactivate_creator_account` RPC
- **Area**: 5 (Users Access Only Their Own Data), 15 (Database Secured)
- **What is wrong**: `public.anonymize_and_deactivate_creator_account(target_user_id UUID)` (`db/schema.sql:1245-1273`, `db/migrations/20261104_phase6_account_deletion.sql:7-45`) is defined as `SECURITY DEFINER`, omits `SET search_path = public, pg_temp`, performs **no caller check** (`auth.uid() = target_user_id`), and has **no `REVOKE EXECUTE FROM PUBLIC, anon, authenticated`**.
- **How an attacker could use it**: Using only the public `NEXT_PUBLIC_SUPABASE_ANON_KEY` (extracted from client JS bundles) and any victim's UUID (which `creator_link_pages.user_id` also exposes publicly via PostgREST), an **unauthenticated attacker** can wipe any creator's `contacts`, `reminders`, `reminder_rules`, and `whatsapp_messages`, overwrite their `profiles` (`full_name = 'Deactivated Creator'`, `address = '[REDACTED_PER_DPDP_ACT]'`), and erase `upi_id` and `bank_details`.
- **How to reproduce** (verified live on disposable throwaway test account):
  - Called `await anon.rpc('anonymize_and_deactivate_creator_account', { target_user_id: idA })`.
  - Observed live output: `status: 204 No Content`, and Victim `profiles` row mutated to `{"full_name":"Deactivated Creator","business_name":"Archived Studio","address":"[REDACTED_PER_DPDP_ACT]","upi_id":""}`.
  - Note: For accounts that happen to have a `status='draft'` deal, step 5 currently aborts on `deals_status_check` (`status: 400`), inadvertently rolling back only those victims.
- **Exact fix**: Add a migration that:
  1. Sets `SET search_path = public, pg_temp`.
  2. Enforces `IF auth.uid() IS DISTINCT FROM target_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;` (or restricts execution exclusively to `service_role` if called only from `privacy-actions.ts` server-side).
  3. Executes `REVOKE ALL ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) TO service_role;` (or `authenticated` if `auth.uid() = target_user_id` is enforced inside), and fixes `'cancelled'` deal status check mismatch if intended.

#### [CRITICAL-03] Hardcoded `ENCRYPTION_KEY` Fallback Committed in Source & Used in `.env.local`
- **Area**: 1 (API Keys Hidden), 15 (Database Secured), 17 (Secrets in Git History)
- **What is wrong**: `lib/security/encryption.ts:9` defines `const DEV_FALLBACK_KEY = 'd49e...'` (64 hex chars) committed in git since `3e2cd62`. Furthermore, `.env.local` currently uses this exact same `d49e...` key as `ENCRYPTION_KEY`. Additionally, `lib/security/portal-token.ts:29` falls back to `'paytrail_portal_ip_salt'`, and `lib/whatsapp/verification.ts:40` falls back to `'paytrail_phone_hmac_fallback_key'`.
- **How an attacker could use it**: Any environment using `.env.local`'s key or falling back to `DEV_FALLBACK_KEY` exposes every encrypted PAN, bank account number, IFSC, WABA access token, and verified WhatsApp number to offline AES-256-GCM decryption if DB rows or backups leak, and allows offline rainbow/brute-force reversal of 6-digit WhatsApp OTP `code_hash` / phone HMAC hashes.
- **How to reproduce**: `lib/security/encryption.ts:9,18-24` + `static_report.txt:111-117` confirming `EXACT .env.local SECRET MATCH (ENCRYPTION_KEY)` (`d49e***`).
- **Exact fix**:
  1. Remove `DEV_FALLBACK_KEY` (`lib/security/encryption.ts:9`) and fail closed (throw immediately on boot/call if `ENCRYPTION_KEY` is missing or invalid in all non-test environments, and require ephemeral runtime keys in tests).
  2. Remove static HMAC fallback strings in `lib/security/portal-token.ts:29` and `lib/whatsapp/verification.ts:40`.
  3. **Owner**: Generate a brand-new 32-byte hex `ENCRYPTION_KEY`, re-encrypt existing ciphertexts before cutting over in production if encrypted rows already exist in Supabase, and store the new key in Vercel & `.env.local`.

#### [HIGH-01] Turnstile Bot Protection Bypassed in Production + Portal Truthy-Object Bug
- **Area**: 6 (Sanitize Forms & Inputs), 8 (Rate Limiting)
- **What is wrong**:
  1. `lib/security/turnstile.ts:41-48` accepts `cleanToken === 'test_turnstile_pass' || cleanToken.startsWith('XXXX.')` with **no `NODE_ENV !== 'production'` guard**.
  2. `app/portal/[token]/actions.ts:117-120, 168-171, 238-241, 314-317` runs:
     ```ts
     const isHuman = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
     if (!isHuman) { ... }
     ```
     Since `verifyTurnstileToken` returns `{ success: boolean }`, `!isHuman` is **always `false`**! Moreover, verification is conditional on `if (parsed.data.turnstileToken)`, so **omitting `turnstileToken` skips verification completely**.
- **How an attacker could use it**: Bots can send unlimited forged `'test_turnstile_pass'` tokens or omit `turnstileToken` on brand approval portals (`/portal/[token]`) and public forms even when Cloudflare Turnstile keys are provisioned in production.
- **How to reproduce**: Inspect `lib/security/turnstile.ts:41-48` and `app/portal/[token]/actions.ts:117-120`. Calling `claimPaymentAction` with `turnstileToken: undefined` or `{ turnstileToken: 'test_turnstile_pass' }` passes bot verification in production.
- **Exact fix**:
  1. Restrict test token acceptance in `lib/security/turnstile.ts` strictly to `process.env.NODE_ENV !== 'production'` AND require `TURNSTILE_SECRET_KEY` in production (fail closed).
  2. Fix `app/portal/[token]/actions.ts` to check `if (!humanCheck.success)` and require `turnstileToken` unconditionally when Turnstile is enabled in production.

#### [HIGH-02] Cross-User Quota Exhaustion via Unguarded `increment_studio_usage` RPC
- **Area**: 5 (Users Access Only Their Own Data), 15 (Database Secured)
- **What is wrong**: `public.increment_studio_usage(p_user_id, p_feature, p_period_start, p_max_allowed)` (`db/schema.sql:1397-1426`, `db/migrations/20261104_phase8_viral_studio.sql:111-140`) is `SECURITY DEFINER` with no `SET search_path`, no `auth.uid() = p_user_id` check, and `EXECUTE` granted to `PUBLIC`/`authenticated`.
- **How an attacker could use it**: Any logged-in user can call `supabase.rpc('increment_studio_usage', { p_user_id: '<victim_uuid>', p_feature: 'captions', ... })` repeatedly via PostgREST to consume 100% of any victim creator's monthly Viral Studio AI quota (denial-of-service).
- **How to reproduce** (verified live): User B called `clientB.rpc('increment_studio_usage', { p_user_id: idA, p_feature: 'captions', p_period_start: '2026-11-01', p_max_allowed: 5 })` and received `status: 200`, `{"used":1,"success":true,"remaining":4}` against User A's quota.
- **Exact fix**: Add a migration setting `SET search_path = public, pg_temp`, enforcing `IF auth.uid() IS DISTINCT FROM p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;` (or revoking `EXECUTE` from `PUBLIC, anon, authenticated` and calling strictly via `service_role` in `studio/actions.ts`).

#### [HIGH-03] `creator_link_pages` Exposes Hidden `upi_id` (Even When `show_upi=false`) & `user_id` to Unauthenticated `anon`
- **Area**: 5 (Users Access Only Their Own Data), 15 (Database Secured)
- **What is wrong**: `db/schema.sql:1571-1573, 1594` grants `SELECT ON public.creator_link_pages TO anon` with policy `USING (is_enabled = TRUE)`. All columns, including `upi_id` (even when creator toggled `show_upi = FALSE`) and internal `user_id` UUID (usable directly with Finding `[CRITICAL-02]`), are directly queryable via Supabase REST API.
- **How an attacker could use it**: An unauthenticated attacker can enumerate every enabled creator page via `/rest/v1/creator_link_pages?select=user_id,handle,upi_id,show_upi` using `NEXT_PUBLIC_SUPABASE_ANON_KEY`, harvesting creator UUIDs and private UPI VPAs.
- **How to reproduce** (verified live): Seeded User A with `is_enabled: true, show_upi: false, upi_id: 'secretupi@okaxis'`. Executed `anon.from('creator_link_pages').select('handle, upi_id, show_upi, user_id').eq('handle', linkHandleA)` -> `status: 200 OK` returning `secretupi@okaxis` and `user_id`.
- **Exact fix**: Revoke broad `SELECT` from `anon` on `creator_link_pages` and expose public page data exclusively through either a restricted column grant + RLS/RPC/VIEW that nulls `upi_id` when `show_upi = false` and excludes `user_id`, OR read via `service_role` in `app/u/[handle]/page.tsx` projecting only safe public fields.

#### [HIGH-04] Razorpay Webhook Lacks Amount/Currency/Status Verification & Ignores `x-razorpay-event-id` Header
- **Area**: 18 (Full Security Audit — Webhooks), 5
- **What is wrong**: In `app/api/webhooks/razorpay/route.ts:42, 56-75`:
  1. `eventId` is computed as `payload.id || rzp_event_${payload.created_at || Date.now()}`. Razorpay uniquely identifies deliveries via the `x-razorpay-event-id` header, not `payload.id` (`event` payloads often omit top-level `id`), causing fallback to non-deterministic `Date.now()` so idempotency deduplication in `processed_webhooks` fails under retries.
  2. When handling `payment.captured` / `order.paid`, if `notes.invoice_id` is set, the handler updates `invoices.status = 'paid'` without verifying `paymentEntity.amount` (`>= invoice.total_paise`), `paymentEntity.currency === 'INR'`, or that the invoice isn't already `cancelled`/`paid`.
- **How an attacker could use it**: If an invoice payment order/link allows partial or test currency payment, or if a webhook replay lacks `payload.id`, Razorpay events could mark a higher-value invoice fully `paid` or execute duplicate side effects/emails.
- **How to reproduce**: Inspect `app/api/webhooks/razorpay/route.ts:42` and the `payment.captured` / `order.paid` branch for missing `amount` / `currency` / `x-razorpay-event-id` checks.
- **Exact fix**: Read `request.headers.get('x-razorpay-event-id')` first for deduplication, reject missing deterministic IDs cleanly, validate `paymentEntity.currency === 'INR'` and `Number(paymentEntity.amount) >= invoice.total_paise` (integer paise), verify invoice state transitions atomically, and add signature + edge-case tests.

#### [HIGH-05] Public Form Rate Limiting Fails Open in Production & Returns HTTP `400` Instead of `429`
- **Area**: 8 (Rate Limiting)
- **What is wrong**:
  1. `lib/security/ratelimit.ts:396-401`: `rateLimitWhatsAppVerification` passes `{ isSensitive: hasUpstash }`. When Upstash Redis env vars are absent in production, `hasUpstash` is `false`, flipping `isSensitive` to `false` and **silently downgrading to per-isolate in-memory fallback** instead of failing closed.
  2. `app/contact/actions.ts` sets `{ isSensitive: hasUpstash }` for contact rate limits (`submitContactInquiryAction`), and `app/api/contact/route.ts:24` returns **HTTP `400`** instead of **`429`** for rate-limited requests.
  3. Meanwhile, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are **unset** in `.env.local`; during local `next start` (`NODE_ENV=production`), `GET /portal/nonexistent_token_123` immediately returned **`429`** (fail-closed without Upstash) while `/api/contact` allowed 3 requests and then returned **`400`** via in-memory counter.
- **How an attacker could use it**: Across Vercel's multi-isolate serverless instances without Upstash Redis configured, attackers can bypass in-memory rate limits on public contact submissions (triggering Resend email quotas) and WhatsApp phone verification initiation.
- **How to reproduce**: Local `next start` burst test (`run_http_audit.mjs`): 8 rapid POSTs to `/api/contact` with `x-forwarded-for: 203.0.113.77` returned `[200, 200, 200, 400, 400, 400, 400, 400]` (HTTP `400`, never `429`, bypassing fail-closed). Inspect `lib/security/ratelimit.ts:396-401`.
- **Exact fix**:
  1. Provision Upstash Redis in Vercel (Development/Preview/Production) and `.env.local`.
  2. Remove `{ isSensitive: hasUpstash }` overrides; enforce fail-closed on sensitive endpoints via Upstash Redis, and return proper HTTP `429` (`Retry-After`) from API routes.

#### [HIGH-06] Missing Startup Environment Variable Validation + `.env.example` Drift
- **Area**: 2 (Env Variables)
- **What is wrong**: There is no startup Zod schema validating required server secrets and public variables on boot (`ENV` drift found `8` vars in code missing from `.env.example`: `APP_URL`, `GEMINI_MODEL`, `META_ACCESS_TOKEN`, `META_GRAPH_VERSION`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_TWITTER_URL`, `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER`, `SENTRY_DSN`; `5` unused Meta Embedded Signup vars in `.env.example`; and `25` unset/placeholder vars in `.env.local`). Because `OWNER_EMAIL` in `.env.local` has the same value as `NEXT_PUBLIC_SUPPORT_EMAIL`, that email string also appears in 6 client JS chunks.
- **How an attacker could use it**: Misconfigured or partially provisioned production/preview deployments boot silently with broken webhook verification, unconfigured rate limiting, placeholder Resend keys, or fallback behavior rather than failing fast at startup.
- **How to reproduce**: Run env inventory against codebase & `.env.example` (`static_report.txt:501-726`).
- **Exact fix**: Create `lib/env.ts` with `import 'server-only'` and a strict Zod schema validated on server boot in production (`process.env.NODE_ENV === 'production' && !process.env.SKIP_ENV_VALIDATION`), sync `.env.example` (with placeholders only!), and clearly separate private `OWNER_EMAIL` from public `NEXT_PUBLIC_SUPPORT_EMAIL` if desired.

#### [HIGH-07] Click-XSS (`javascript:` URI) via `brandSchema.website` & Unvalidated `avatarUrl`
- **Area**: 6 (Sanitize Forms & Inputs), 7 (Block XSS)
- **What is wrong**:
  1. `lib/validations/brand.ts:29-46` validates `website` by conditionally prepending `'https://'` before calling `new URL(url)`, **but stores and renders the raw un-prefixed `val`**. Because `new URL('https://javascript://comment?%0aalert(1)')` succeeds in JavaScript, `brandSchema` accepts `javascript://comment?%0aalert(1)` and `components/brands/brand-card.tsx:111` / `components/brands/brand-detail-header.tsx:57` render `<a href={brand.website}>` verbatim.
  2. `lib/validations/get-paid.ts:176-181` validates `avatarUrl` only as `.string().trim().max(500)` with no URL scheme/domain check before passing to `<Image src={page.avatar_url}>` (`components/get-paid/get-paid-client.tsx:159`).
- **How an attacker could use it**: A malicious user or compromised session injects `javascript://comment?%0aalert(1)` as a brand website (or arbitrary protocol into `avatarUrl`); combined with `'unsafe-inline'` in CSP, clicking the link triggers XSS in the browser context.
- **How to reproduce**: Verified in Node: `new URL('https://javascript://comment?%0aalert(1)').href` resolves to `'https://javascript//comment?%0aalert(1)'` without throwing, passing `brandSchema`.
- **Exact fix**: Enforce an explicit `https://` / `http://` protocol check AFTER normalizing/parsing `new URL(...)`, store the normalized `.href`, reject any other scheme in Zod AND add a safe-href helper (`sanitizeHttpUrl`) at render call sites. Restrict `avatarUrl` to HTTPS URLs from allowed storage/avatar hosts.

#### [HIGH-08] Direct Database Policy Holes on `audit_log`, `support_inquiries`, `link_page_abuse_reports`, & `admin_blocked_attempts`
- **Area**: 15 (Database Secured), 5, 8
- **What is wrong**: Live PostgREST insert tests (without `.select()`) confirmed three direct RLS/grant abuses:
  1. `audit_log` (`db/schema.sql:1086`): `WITH CHECK (auth.uid() = user_id OR user_id IS NULL)` allows any `authenticated` user to insert arbitrary `audit_log` rows with `user_id = NULL` (`HTTP 201 Created`).
  2. `support_inquiries` (`db/schema.sql:1493`): `FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL)` allows unauthenticated `anon` direct inserts via PostgREST (`HTTP 201 Created`), bypassing Honeypot, Turnstile, Zod, and Next.js rate limiting.
  3. `link_page_abuse_reports` (`db/schema.sql:1583, 1595`): `GRANT INSERT ... TO anon` + `WITH CHECK (TRUE)` allows unauthenticated `anon` table flooding (`HTTP 201 Created`), bypassing rate limits.
  4. `admin_blocked_attempts` (`db/schema.sql:1119`): Policy `"Service role can insert blocked attempts"` is scoped **`TO authenticated` (`WITH CHECK (TRUE)`)**, allowing any logged-in user to forge admin security blocked-attempt logs (`HTTP 201 Created`).
- **How an attacker could use it**: Spam/flood `support_inquiries` and `link_page_abuse_reports` directly against Supabase REST API, poison `audit_log` with false `user_id = NULL` system events, or fill `admin_blocked_attempts` with fake attacker alerts/noise.
- **How to reproduce** (verified live): Observed `status: 201 Created` on `anon` inserts into `support_inquiries` & `link_page_abuse_reports`, and `authenticated` User B inserts into `audit_log` (`user_id: null`) & `admin_blocked_attempts`.
- **Exact fix**: Remove `WITH CHECK (TRUE)` / `OR user_id IS NULL` client policies on those 4 tables, scope `admin_blocked_attempts` insert strictly `TO service_role`, and route `support_inquiries`, `link_page_abuse_reports`, and system `audit_log` inserts strictly through server actions using `createServiceClient()`.

#### [HIGH-09] HTML Email Injection / XSS in Owner Security Alerts
- **Area**: 7 (Block XSS)
- **What is wrong**: `lib/security/admin-alerts.ts:106-154` interpolates `${payload.title}`, `${payload.userAgent}`, `${payload.targetUser}`, `${payload.reason}`, and `${JSON.stringify(safeDetails)}` raw into an HTML email without `escapeHtml()`.
- **How an attacker could use it**: Any unauthenticated probe hitting `/admin` or triggering security alerts with a crafted `User-Agent` header (e.g., `<img src=x onerror=...>` or phishing HTML links) injects arbitrary HTML directly into the platform owner's admin alert email inbox.
- **How to reproduce**: Inspect `lib/security/admin-alerts.ts:106-154`; notice `escapeHtml` from `@/lib/security/sanitize` is not imported or called.
- **Exact fix**: Escape every interpolated string and detail value in `admin-alerts.ts` with `escapeHtml(...)` before building the HTML template.

#### [HIGH-10] Incomplete Admin View-As Protections & Unauthenticated `exitViewAsSessionAction`
- **Area**: 3 (Admin Routes Protected), 4 (Proper Authentication)
- **What is wrong**:
  1. `app/(admin)/admin/users/actions.ts:233-237`: `exitViewAsSessionAction` performs zero auth/owner check before deleting the cookie (low impact alone, breaks defense-in-depth).
  2. `lib/security/view-as.ts`: The `pt-view-as` cookie stores plain unsigned JSON rather than an HMAC-signed token (only mitigated by re-checking `OWNER_USER_ID` on read).
  3. `assertNotViewAsReadOnly()` is only enforced in `app/(dashboard)/deals/actions.ts` and `app/(dashboard)/invoices/actions.ts` — it is **missing** in `brands/actions.ts`, `deals/[id]/milestones/actions.ts`, `deals/[id]/payments/actions.ts`, `deals/[id]/reminders/actions.ts`, `settings/actions.ts`, `settings/billing/actions.ts`, `settings/get-paid/actions.ts`, `settings/privacy-actions.ts`, `settings/whatsapp/actions.ts`, `settings/integrations/whatsapp/actions.ts`, `studio/actions.ts`, and `onboarding/actions.ts`.
  4. **Service-role cross-tenant fallback in WhatsApp AI logger** (`lib/whatsapp/message-handler.ts:333-348`): Searches `brands` `.ilike('name', brandName)` **without** scoping to `created_by`, and on miss falls back to `.from('brands').select('id').limit(1)` under `createServiceClient()`, potentially associating another creator's private brand record with a user's deal.
- **How an attacker could use it**: During an admin View-As support inspection, mutating settings/PII/payments bypasses the documented View-As Read-Only Lock; in WhatsApp voice-note deal creation, matching `.limit(1)` links an arbitrary brand ID from another tenant (`created_by`) instead of a user-scoped/global verified brand.
- **How to reproduce**: `git grep -n "assertNotViewAsReadOnly" app/` returns matches only in `deals/actions.ts` and `invoices/actions.ts`. See `lib/whatsapp/message-handler.ts:333-348`.
- **Exact fix**: Enforce `assertNotViewAsReadOnly()` consistently across **all** dashboard mutating actions, HMAC-sign `pt-view-as`, guard `exitViewAsSessionAction`, and scope `message-handler.ts` brand lookup strictly to verified public brands (`created_by IS NULL`) or `created_by = userId` (never `.limit(1)` across private brands).

---

### Group 2: Should Fix Soon (Medium)

#### [MEDIUM-01] Unauthenticated `/admin*` & `/api/admin*` Redirects (`307`) Instead of Plain `404`
- **Area**: 3 (Admin Routes Protected)
- **What is wrong**: Probing `/admin`, `/admin/overview`, `/admin/support`, `/api/admin/users` (including with forged `x-middleware-subrequest` or `x-forwarded-for: 127.0.0.1`) against local `next start` returned **`307 Temporary Redirect` -> `Location: /login?redirectTo=%2Fnot-found`** instead of a plain HTTP **`404`**.
- **How an attacker could use it**: Distinguishes `/admin` and `/api/admin/*` from normal missing routes by redirecting to `/login?redirectTo=%2Fnot-found` and violates Requirement #3 ("Non-owners must get a plain 404 on admin paths"). Also `robots.txt` explicitly lists `Disallow: /admin`.
- **How to reproduce**: Local `next start` probe (`run_http_audit.mjs`): `GET /admin` and `GET /api/admin/users` -> `status: 307`, `location: /login?redirectTo=%2Fnot-found`.
- **Exact fix**: In `lib/supabase/middleware.ts`, when `isAdminPath(pathname)` fails owner verification (including when logged out!), immediately return `NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 })` (for UI) or plain `NextResponse('Not Found', { status: 404 })` (for `/api/admin/*`) **before** the unauthenticated `/login` redirect check, and remove `/admin` hint from `robots.txt`.

#### [MEDIUM-02] Security Headers & Cache Policy Gaps (`X-Powered-By`, CSP `unsafe-inline`/`unsafe-eval`, Missing `COOP`/`CORP`/`no-store`)
- **Area**: 10 (Security Headers), 7 (Block XSS)
- **What is wrong**: Local `next start` header capture on `/`, `/contact`, `/login` showed:
  1. `x-powered-by: Next.js` header present (`poweredByHeader: false` missing in `next.config.ts`).
  2. `Content-Security-Policy` uses `'unsafe-inline' 'unsafe-eval'` in `script-src`, `'unsafe-inline'` in `style-src`, and lacks `https://challenges.cloudflare.com` in `script-src` / `frame-src` (which breaks Cloudflare Turnstile widget once enabled!).
  3. `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` are absent (`null`).
  4. `next.config.ts` does not enforce `Cache-Control: no-store, max-age=0` on sensitive routes (`/admin/:path*`, `/portal/:path*`, `/checkout/:path*`, `/settings/:path*`, `/invoices/:path*`).
- **How an attacker could use it**: `'unsafe-inline'` & `'unsafe-eval'` weaken XSS defense-in-depth; missing Turnstile CSP origin breaks bot protection; missing `no-store` risks caching sensitive financial/portal pages on shared proxies/browsers.
- **How to reproduce**: `GET http://127.0.0.1:3099/` response headers in `steps/12172/output.txt:5-7`.
- **Exact fix**: Set `poweredByHeader: false` in `next.config.ts`, add `Cross-Origin-Opener-Policy: same-origin` & `Cross-Origin-Resource-Policy: same-origin` (or `cross-origin` only on public OG assets), add `Cache-Control: private, no-store, max-age=0` headers on sensitive routes, add `https://challenges.cloudflare.com` for Turnstile, and move `script-src` to nonce/hash-based CSP in Report-Only first during Phase 2.

#### [MEDIUM-03] PostgREST Filter Operator Injection & Missing Zod in Admin Actions
- **Area**: 3 (Admin Routes Protected), 6 (Sanitize Forms & Inputs)
- **What is wrong**:
  1. `app/(admin)/admin/users/page.tsx:28-30`: Constructs `.or(\`full_name.ilike.${term},handle.ilike.${term},business_name.ilike.${term}\`)` where `term = %${q.trim()}%` without escaping PostgREST `.or()` syntax delimiters (`,`, `(`, `)`).
  2. `app/(admin)/admin/actions-platform.ts` (`saveStudioGuideAction`, `saveStudioHookAction`) and `app/(admin)/admin/users/actions.ts` (`overrideCustomerPlanAction`, `toggleFreezeAccountAction`) lack full Zod schema validation (e.g., UUID format on `userId`, length limits on `reason`).
- **How an attacker could use it**: Even behind owner auth, malformed characters in admin search (`q`) break or manipulate the PostgREST query filter, and unvalidated inputs could persist oversized/malformed records.
- **How to reproduce**: Inspect `app/(admin)/admin/users/page.tsx:28-30` and `app/(admin)/admin/actions-platform.ts`.
- **Exact fix**: Strip/escape PostgREST filter control characters before `.or(...)` interpolation and add strict Zod validation to every admin server action.

#### [MEDIUM-04] Missing `SET search_path` on 5 `SECURITY DEFINER` Functions
- **Area**: 15 (Database Secured)
- **What is wrong**: Beyond `anonymize_and_deactivate_creator_account` and `increment_studio_usage`, three more `SECURITY DEFINER` functions in `db/schema.sql` lack `SET search_path = public, pg_temp`:
  - `public.handle_updated_at()` (`db/schema.sql:30`)
  - `public.prevent_unauthorized_plan_update()` (`db/schema.sql:457`)
  - `public.increment_link_page_views(p_handle TEXT)` (`db/schema.sql:1565`, callable by `anon, authenticated`)
- **How an attacker could use it**: Without a pinned `search_path`, a `SECURITY DEFINER` function is vulnerable to schema/search-path shadowing attacks if any untrusted role can create objects earlier in `search_path`.
- **How to reproduce**: `audit_sql.mjs` output (`sql_report.txt:195-204`).
- **Exact fix**: Alter/recreate all `SECURITY DEFINER` functions with `SET search_path = public, pg_temp`.

#### [MEDIUM-05] Missing Password Reset Flow & Account Enumeration in Signup
- **Area**: 4 (Proper Authentication)
- **What is wrong**:
  1. `app/(auth)/login/page.tsx` and `app/(auth)/actions.ts` have **no "Forgot Password / Reset Password" flow** or `/auth/reset-password` route (only `signupAction`, `loginAction`, `logoutAction`, and `/auth/callback`).
  2. `app/(auth)/actions.ts:212` masks `"already registered"` messages only for `OWNER_EMAIL`, returning raw Supabase `error.message` (e.g., `"User already registered"`) for normal users, enabling email enumeration.
  3. Both auth actions extract client IP from the leftmost `x-forwarded-for` entry (`forwardedFor.split(',')[0].trim()`), which outside trusted proxy overwrites is spoofable for rate limiting. Also `loginSchema` allows passwords without forcing minimum rules only at signup (reasonable for login, ensure Supabase enforces min policy server-side).
- **How an attacker could use it**: Attackers can probe `signupAction` to confirm whether target creator emails have PayTrail accounts, and users locked out of passwords have no self-service reset route.
- **How to reproduce**: Inspect `app/(auth)/actions.ts:189-225` and `app/(auth)/` directory routes.
- **Exact fix**: Return a uniform generic response on signup conflicts for **all** emails, implement Supabase PKCE `resetPasswordForEmail` + `/auth/update-password` flow, and prefer Vercel `x-real-ip` / rightmost trusted hop before falling back to `x-forwarded-for`.

#### [MEDIUM-06] Missing `import 'server-only'` Guards & Gemini API Key Passed in URL Query String
- **Area**: 1 (API Keys Hidden), 11 (Debug Mode Off)
- **What is wrong**:
  1. `lib/ai/gemini.ts:76` and `lib/ai/whatsapp-extractor.ts:60` call Gemini REST endpoint using `?key=${apiKey}` query string rather than the `x-goog-api-key` HTTP header.
  2. 8 server-side `lib/` modules reading non-`NEXT_PUBLIC_` server env vars lack `import 'server-only'`: `lib/resend.ts`, `lib/security/portal-token.ts`, `lib/security/ratelimit.ts`, `lib/security/turnstile.ts`, `lib/whatsapp/client.ts`, `lib/whatsapp/business-client.ts`, `lib/whatsapp/verification.ts`, and `lib/whatsapp/verification-handler.ts`.
  3. `lib/resend.ts:297-302` calls `console.log` printing `recipient.name <recipient.email>` and payment amount when `RESEND_API_KEY` is missing (bypassing redacted `lib/logger.ts`).
- **How an attacker could use it**: Query string API keys appear in HTTP proxy/APM logs and stack errors; accidental client-component import of unguarded server files could leak secret names/logic into browser chunks; raw `console.log` bypasses PII redaction.
- **How to reproduce**: See `lib/ai/gemini.ts:76`, `lib/resend.ts:297-302`, and `git grep -n "server-only"`.
- **Exact fix**: Move Gemini key to `x-goog-api-key` header, add `import 'server-only'` at top of all server-only files, and route mock fallback logging in `lib/resend.ts` through redacted `logger`.

#### [MEDIUM-07] Outdated Duplicate `schema.sql` at Repo Root, Exposed `/design-system`, & Public `public/images/README.md`
- **Area**: 14 (Exposed Files), 11 (Debug Mode Off)
- **What is wrong**:
  1. `d:/paytrail/schema.sql` (51 KB, legacy schema) duplicates and diverges from `d:/paytrail/db/schema.sql` (92 KB).
  2. `/design-system` compiles and serves `HTTP 200` in the production build (`app/design-system/page.tsx`).
  3. `/images/README.md` (`public/images/README.md`) serves `HTTP 200` over HTTPS, exposing internal design documentation, image prompts, and component path references (`app/(dashboard)/onboarding/page.tsx`, etc.).
- **How an attacker could use it**: Gives attackers architectural/component path reconnaissance via `/images/README.md` and `/design-system`, and risks developers applying stale `schema.sql` permissions (`GRANT SELECT ON brands` vs newer migrations).
- **How to reproduce**: `next start` probe: `GET /design-system` -> `200`; inspected `public/images/README.md`.
- **Exact fix**: Delete root `schema.sql` (keep `db/schema.sql` as single source of truth), gate or remove `/design-system` from production builds (`notFound()` when `NODE_ENV === 'production'`), and move `public/images/README.md` into `docs/`.

---

### Group 3: Nice to Have (Low)

#### [LOW-01] `whatsapp-cleanup` Cron Route Omitted from `vercel.json`
- **Area**: 18 (Full Security Audit — Cron)
- **What is wrong**: `app/api/cron/whatsapp-cleanup/route.ts` exists and verifies `CRON_SECRET` (`401` on invalid/missing secret), but `vercel.json` only schedules `/api/cron/reminders` (`"30 3 * * *"`).
- **How an attacker could use it**: Stale/expired `whatsapp_verifications` OTP rows & encrypted phone numbers accumulate indefinitely beyond their TTL instead of being purged automatically.
- **How to reproduce**: Compare `vercel.json` (lines 1-8) with `app/api/cron/whatsapp-cleanup/route.ts`.
- **Exact fix**: Add a scheduled entry for `/api/cron/whatsapp-cleanup` to `vercel.json` crons.

#### [LOW-02] Unused Dependencies (`cn`, `react-hook-form`, `@hookform/resolvers`, `@playwright/test`), Template SVGs, & Dev-Only `npm audit` Advisories
- **Area**: 12 (Dependencies Updated), 13 (Unused Packages Removed)
- **What is wrong**:
  1. `package.json` declares unused packages with 0 imports: `cn@^0.5.2`, `react-hook-form@^7.91.0`, `@hookform/resolvers@^7.0.1` (`dependencies`), and `@playwright/test@^1.64.1` (`devDependencies`, while `scripts/` uses `playwright`).
  2. `npm audit` reports `12` moderate/low dev-toolchain vulnerabilities in `shadcn`, `@shadcn/registry`, `deepmerge`, `minimatch`, `ts-morph`, `typescript-eslint` (`0` in `165` prod packages).
  3. `next` (`16.4.4 -> 16.4.6`), `react`/`react-dom` (`19.3.0 -> 19.3.1`), `@supabase/supabase-js` (`2.118.0 -> 2.119.0`), `tailwindcss` (`4.3.4 -> 4.3.5`), `lucide-react` (`1.66.0 -> 1.70.0`), `playwright` (`1.64.1 -> 1.65.0`) have newer versions.
  4. `public/` still contains unused Next.js template SVGs (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).
- **How an attacker could use it**: Unnecessary supply-chain surface area and patch-level bug/security exposure on Next.js/React/Supabase client versions.
- **How to reproduce**: Observed via `audit_deps.mjs`, `git grep`, `npm audit`, and `npm outdated --json`.
- **Exact fix**: Remove unused packages one batch at a time with full `npm test && npm run build`, apply non-breaking patch upgrades (`next`, `react`, `react-dom`, `@supabase/supabase-js`, etc.), remove unused template SVGs, and review `eslint`/`shadcn` upgrades cleanly without `npm audit fix --force`.

#### [LOW-03] Zod Schemas Omit `.strict()` & Explicit Origin Verification on `/api/contact` JSON POST
- **Area**: 6 (Sanitize Forms & Inputs), 9 (CORS / CSRF)
- **What is wrong**: No Zod schema in `lib/validations/` uses `.strict()` (currently mitigated only because actions manually pick fields before DB writes). Additionally, `app/api/contact/route.ts` does not explicitly verify the `Origin`/`Referer` header against `NEXT_PUBLIC_APP_URL`.
- **How an attacker could use it**: Future code edits spreading `parsed.data` could introduce mass assignment; third-party sites can initiate cross-origin simple JSON-less/text form POSTs or credentialed cross-site requests if future cookies are used.
- **How to reproduce**: `git grep -n "\.strict()" lib/ app/` returned `0` matches; read `app/api/contact/route.ts`.
- **Exact fix**: Add `.strict()` on critical Zod schemas (billing, profile, onboarding, portal, contact) and validate `Origin` on JSON API endpoints where appropriate.

---

## UNVERIFIED / NOT RUN Checks & Exact Reasons

1. **Docker `gitleaks` & OWASP ZAP Baseline Scan — `NOT RUN`**:
   - **Reason**: `gitleaks` and `trufflehog` CLIs are not installed locally, and the local Docker Desktop daemon is not running (`docker info` exited with `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`), preventing containerized `gitleaks` or `ghcr.io/zaproxy/zaproxy:stable` baseline scans.
   - **Mitigation used**: Ran custom Node git-history + `.env.local` secret-match scanner across all 35 commits / 1,389 git objects (`audit_phase1_static.mjs`) and dynamic HTTP header/CORS/admin/exposed-file/rate-limit probe suite (`run_http_audit.mjs`) against local `next start`.
2. **Vercel Production / Preview / Development Environment Variable Separation — `UNVERIFIED`**:
   - **Reason**: Read-only local filesystem audit has access only to `.env.local` and `.env.example`; live Vercel project Environment Variables dashboard could not be inspected.
3. **Supabase Dashboard Configuration (Auth, SSL, Backups, Security Advisors) — `UNVERIFIED`**:
   - **Reason**: No Supabase Management API PAT or dashboard access available; cannot verify live Postgres SSL enforcement (`pg_hba`/Network Restrictions), Point-in-Time Recovery (PITR) backups, Auth Email Confirmation toggle, Leaked Password Protection (HaveIBeenPwned), JWT expiration settings, or Supabase Security Advisor UI warnings.
4. **Live Provider Webhook & Email Delivery Settings — `UNVERIFIED`**:
   - **Reason**: `RESEND_API_KEY` is a placeholder in `.env.local`, and `WHATSAPP_*`, `TURNSTILE_*`, `UPSTASH_*`, `SENTRY_DSN` are unset locally; live Razorpay webhook URL/events, Meta WABA app secret/subscriptions, Resend DNS verification (`notifications.paytrail.today`), and live Upstash failover could not be exercised end-to-end against third-party dashboards.

---

## Manual Steps for Owner Checklist

Complete these dashboard/secret actions personally (never share secrets in chat or commit them to git):

### 1. Supabase (Urgent — Service Role Key Leaked in Git)
1. Open **Supabase Dashboard** -> Project `vtanunddnletdcemnxya` -> **Project Settings** -> **API Keys**.
2. **Rotate / Revoke the exposed `service_role` / secret key (`sb_s***`) immediately** and copy the newly generated secret key into Vercel (Production & Preview) and your local `.env.local` (never `.env.example`).
3. Navigate to **Authentication** -> **Providers / Sign In & Security**:
   - Confirm **Enable Email Confirmations** is **ON** (`Confirm email`).
   - Enable **Prevent signups with leaked passwords** (HaveIBeenPwned check).
   - Set **Minimum password length >= 8** and complexity requirements matching signup (`A-Z` + `0-9`).
   - Verify **Site URL** and **Redirect URLs** list ONLY your real domains (`https://paytrail.today/**` / `https://*.vercel.app` only if intentional, removing wildcards).
   - Confirm **Session timeout / Refresh Token rotation** is enabled.
4. Navigate to **Database** -> **Settings / Network & Backups**:
   - Confirm **Enforce SSL on incoming connections** is enabled, and restrict direct Postgres IP allowlists if direct DB connections aren't needed outside Vercel.
   - Verify automated **Daily Backups / PITR** are enabled on your Supabase plan.
5. Open **Advisors** -> **Security Advisor** and export/share any remaining warnings after Phase 2 SQL migrations run.
6. Also generate and set a fresh **DB `ENCRYPTION_KEY`** (see step 2 below): run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` locally, and plan a one-time maintenance script in Phase 2 to re-encrypt any existing encrypted rows in `profiles` (`pan_encrypted`, `bank_details`), `creator_waba_connections` (`access_token_encrypted`), and `whatsapp_verifications` (`number_encrypted`) before removing the old key.

### 2. Vercel Environment Variables
1. Open **Vercel Dashboard** -> PayTrail Project -> **Settings** -> **Environment Variables**.
2. Maintain **distinct keys** for **Production**, **Preview**, and **Development** (never reuse production keys in Preview/Dev).
3. Ensure ALL required secrets are populated cleanly in Vercel:
   - `SUPABASE_SERVICE_ROLE_KEY` (newly rotated!)
   - `ENCRYPTION_KEY` (newly generated 64-hex CSPRNG, NOT `d49e...`!)
   - `OWNER_USER_ID`, `OWNER_EMAIL`, `OWNER_NOTIFY_EMAIL`, `SUPPORT_REPLY_EMAIL`
   - `CRON_SECRET` (`openssl rand -hex 32`)
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (provision from Upstash Console)
   - `TURNSTILE_SECRET_KEY` & `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (provision from Cloudflare Turnstile for your production domain)
   - `RESEND_API_KEY` & `RESEND_FROM_EMAIL` (`PayTrail Support <billing@notifications.paytrail.today>`)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_*`
   - `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`
   - `GEMINI_API_KEY`, `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`

### 3. Cloudflare Turnstile, Upstash Redis, & Resend
1. **Upstash Console**: Create a Redis database in the same region as your Vercel functions (`ap-south-1` / Mumbai) and copy `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.
2. **Cloudflare Dashboard -> Turnstile**: Create a widget bound strictly to your production domain (and optionally `localhost` for a separate dev widget) so `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` enforce real bot checks.
3. **Resend Dashboard**: Confirm `notifications.paytrail.today` DKIM/SPF/DMARC DNS records show **Verified**, generate a scoped **Sending-only API key** (not full admin if unneeded), and test contact delivery once configured.

### 4. Razorpay, Meta WhatsApp, & GitHub
1. **Razorpay Dashboard**: Confirm Webhook URL points to `https://<your-prod-domain>/api/webhooks/razorpay` with your `RAZORPAY_WEBHOOK_SECRET` and subscribed events (`subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `payment.captured`, `order.paid`).
2. **Meta Developer Dashboard -> WhatsApp**: Ensure App Secret matches `WHATSAPP_APP_SECRET`, webhook callback points to `https://<your-prod-domain>/api/webhooks/whatsapp`, and rotate tokens if ever tested publicly.
3. **GitHub Repository Settings -> Security**: Enable **Secret scanning** and **Push protection** (free for public repos / GitHub Advanced Security), and review any existing alerts after rotating `SUPABASE_SERVICE_ROLE_KEY`.

---

## Automated Verification Run Ledger (Phase 1)

| Check | Command | Observed Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | Exit `0` (`0` errors) |
| ESLint | `npm run lint` | Exit `0` (`0` errors, `219` `@typescript-eslint/no-unused-vars` warnings) |
| Unit / Integration Tests | `npm test` (`vitest run`) | Exit `0` (`49` files passed, `472` tests passed) |
| Existing RLS Suite | `npm run test:rls` (`node scripts/test-rls.mjs`) | Exit `0` (`99/99` Passed, `0` Failed) |
| Production Bundle | `npm run build` | Exit `0` (`42/42` static pages, `.next/static` `87` files, `0` `.map` files) |
| Production Dependencies Audit | `npm audit --omit=dev --json` | Exit `0` (`0` vulnerabilities across `165` prod deps) |
| Full Dependencies Audit | `npm audit` | Exit `1` (`12` dev-toolchain vulns: `2 low`, `10 moderate` across `803` total deps) |
| Outdated Packages | `npm outdated --json` | Exit `1` (`14` outdated packages listed in `[LOW-02]`) |
| Live Multi-User + RPC Isolation | `test_live_isolation.mjs` & `test_rpc_and_inserts.mjs` | Proved `storage.invoices` isolated, `profiles.plan` locked, **AND** confirmed `anonymize_and_deactivate_creator_account` (`204`), `increment_studio_usage` (`200`), `creator_link_pages` `upi_id` leak (`200`), and PostgREST insert gaps (`201`) |
| Local `next start` HTTP Probes | `run_http_audit.mjs` on `127.0.0.1:3099` | Recorded headers (`X-Powered-By` present, `COOP`/`CORP` absent), CORS `null`, `/admin*` `307`, `/portal/*` `429`, `/api/contact` burst `400` in-memory, `/design-system` `200`, `.env*`/`.git`/`schema.sql` `307` |

---

## Phase 2 Remediation Ledger & Final Group F Audit (2026-11-10)

### 1. Remediation Status of Phase 1 Findings

| Finding | Severity | Remediation Implemented (Code / Migration / Tests) | Verification Proof |
|---|---|---|---|
| `[CRITICAL-01]` | Critical | Redacted `.env.example`, added startup Zod schema (`lib/env.ts` + `instrumentation.ts`), added `scripts/scan-secrets.mjs`, `.gitleaks.toml`, `.githooks/pre-commit`, and `.github/workflows/security-scan.yml` | `npm run security:scan-secrets`: `436 tracked file(s)` with `0 secret leaks`; `lib/env.test.ts`; **Owner must still rotate historical key in Supabase** |
| `[CRITICAL-02]` | Critical | Migration `20261110_phase2_group_b_rls_and_rpc_hardening.sql` pins `SET search_path`, checks `auth.uid() = target_user_id`, revokes `PUBLIC/anon/authenticated` execute (`GRANT` `service_role` only) | `npm run test:rls:hardened` live on Supabase: `Anon CANNOT invoke anonymize_and_deactivate_creator_account`, `User B CANNOT invoke ... on User A` (`PASS`) |
| `[CRITICAL-03]` | Critical | Removed hardcoded `DEV_FALLBACK_KEY` in `lib/security/encryption.ts` and static HMAC fallbacks in `lib/security/portal-token.ts` & `lib/whatsapp/verification.ts`; fails closed when missing/revoked; `lib/env.ts` blocks compromised key fingerprint | `lib/security/encryption.test.ts` (`9/9`), `lib/security/portal-token.test.ts` (`6/6`), `lib/env.test.ts`, live `next start` with local `.env.local` failed boot `500` on revoked `ENCRYPTION_KEY`; **Owner must set fresh key in prod & `.env.local`** |
| `[HIGH-01]` | High | Restricted Turnstile test tokens in `lib/security/turnstile.ts` strictly to `NODE_ENV !== 'production'`, required secret fail-closed in prod, fixed `!humanCheck.success` bug in `app/portal/[token]/actions.ts` | `lib/security/turnstile.test.ts` (`4/4`), `test/abuse-cors-headers.test.ts` |
| `[HIGH-02]` | High | Migration pins `search_path` and revokes `increment_studio_usage` execution from `PUBLIC/anon/authenticated`; called server-side via `service_role` (`app/(dashboard)/studio/actions.ts`) | `npm run test:rls:hardened` live on Supabase: `User B CANNOT increment User A studio quota via RPC` (`PASS`) |
| `[HIGH-03]` | High | Revoked broad `anon` `SELECT` on `creator_link_pages` in Group B migration; public profile (`app/u/[handle]/page.tsx`) reads via `service_role` projecting only safe public fields and masking `upi_id` when `show_upi = false` | `npm run test:rls:hardened` live on Supabase: `Anon CANNOT query creator_link_pages hidden upi_id or user_id` (`PASS`), `test/two-user-isolation.test.ts` (`7/7`) |
| `[HIGH-04]` | High | Hardened `app/api/webhooks/razorpay/route.ts`: uses `x-razorpay-event-id` -> `payload.id` -> SHA-256 of `rawBody`, validates `'INR'` currency, integer paise `amount >= total_paise`, `cancelled`/`paid` state, and `pending_checkout` authority | `test/webhook-and-exposure.test.ts` (`11/11`) |
| `[HIGH-05]` | High | Removed `{ isSensitive: hasUpstash }` bypasses across `lib/security/ratelimit.ts`, `app/contact/actions.ts`, `app/api/contact/route.ts`; enforces fail-closed `429` (`Retry-After`) in prod without Upstash | `lib/security/ratelimit.test.ts`, `test/abuse-cors-headers.test.ts`, live `next start` `/portal/nonexistent_token_123` -> `429` |
| `[HIGH-06]` | High | Added Zod startup validation (`lib/env.ts` / `instrumentation.ts`) & synchronized `.env.example` (`0` codebase vars missing from `.env.example`) | `lib/env.test.ts`, env inventory check (`CODE_ENV_VARS_COUNT: 52`, `MISSING_FROM_EXAMPLE: []`), local `next start` fails `500` when required prod vars are invalid/missing |
| `[HIGH-07]` | High | Added `sanitizeHttpUrl` & protocol enforcement in `lib/validations/brand.ts`, `lib/validations/get-paid.ts`, `brand-card.tsx`, `brand-detail-header.tsx`, `get-paid-client.tsx` | `lib/security/sanitize.test.ts` (`8/8`), `lib/validations/brand.test.ts` (`6/6`), `test/input-output-safety.test.ts` |
| `[HIGH-08]` | High | Group B migration removes unsafe `anon`/`authenticated` direct-insert policies on `support_inquiries`, `link_page_abuse_reports`, `admin_blocked_attempts`, and `audit_log` (`user_id IS NULL`); inserts route through server actions | `npm run test:rls:hardened` (`8/8 passed`) live on Supabase |
| `[HIGH-09]` | High | Applied `escapeHtml(...)` across all interpolated strings/JSON details in `lib/security/admin-alerts.ts` | `lib/security/admin-alerts.test.ts` (`7/7`) |
| `[HIGH-10]` | High | Signed `pt-view-as` cookie with HMAC (`lib/security/view-as.ts`), added owner check to `exitViewAsSessionAction`, enforced `assertNotViewAsReadOnly()` across all dashboard mutating actions, scoped `lib/whatsapp/message-handler.ts` brand lookup cleanly | `lib/security/view-as.test.ts` (`6/6`), `lib/whatsapp/message-handler.test.ts` (`7/7`), `test/admin-security-comprehensive.test.ts` |
| `[MEDIUM-01]` | Medium | Updated `lib/supabase/middleware.ts` so all non-owner/unauthenticated requests to `/admin*` and `/api/admin/*` receive immediate wire HTTP `404` (`NextResponse.rewrite('/not-found', { status: 404 })`) instead of `307`; removed `/admin` from `app/robots.ts` | `test/route-access-matrix.test.ts` (`50/50`), live `next start` probes with forged headers -> `404` (`loc=null`) |
| `[MEDIUM-02]` | Medium | Added `poweredByHeader: false`, `COOP`, `CORP`, `no-store` headers (`next.config.ts`), nonce/`'strict-dynamic'` CSP (`lib/security/csp.ts`, zero `'unsafe-inline'`/`'unsafe-eval'` in `script-src`, includes `https://challenges.cloudflare.com`), nonce plumbed through `app/layout.tsx` | `lib/security/csp.test.ts` (`3/3`), live `next start` header check on `/` (`x-powered-by: null`, nonce present) & `/admin*` (`no-store`) |
| `[MEDIUM-03]` | Medium | Escaped PostgREST filter characters in `app/(admin)/admin/users/page.tsx` and added strict Zod validation to admin actions (`actions-platform.ts`, `users/actions.ts`) | `test/input-output-safety.test.ts`, `npx tsc --noEmit` |
| `[MEDIUM-04]` | Medium | Group B migration pinned `SET search_path = public, pg_temp` on all 5 `SECURITY DEFINER` functions | `npm run test:rls` (`119/119`), `npm run test:rls:hardened` (`8/8`) |
| `[MEDIUM-05]` | Medium | Added uniform anti-enumeration signup responses, Supabase PKCE reset flow (`app/(auth)/forgot-password`, `app/(auth)/update-password`), and `getTrustedClientIp` helper | Auth route/action unit tests (`npm test`) & `npx tsc --noEmit` |
| `[MEDIUM-06]` | Medium | Added `import 'server-only'` guards across server secret modules, moved Gemini API key from query string to `x-goog-api-key` header (`lib/ai/gemini.ts`, `lib/ai/whatsapp-extractor.ts`), replaced PII `console.log` in `lib/resend.ts` with redacted `logger` | `lib/ai/gemini.test.ts`, `test/webhook-and-exposure.test.ts` |
| `[MEDIUM-07]` | Medium | Deleted root `schema.sql`, moved `public/images/README.md` to `docs/images-README.md`, gated `/design-system` behind `NODE_ENV=production` `404` (page + middleware rewrite + nav/footer/sitemap hiding), blocked repo/config/map paths in middleware (`404`) | `test/webhook-and-exposure.test.ts` (`11/11`), live `next start` probes (`404` on `/design-system`, `/schema.sql`, `/db/schema.sql`, `/.env`, `/.git/config`, `/package.json`, `/images/README.md`) |
| `[LOW-01]` | Low | Added `/api/cron/whatsapp-cleanup` (`"0 4 * * *"`) to `vercel.json` | `vercel.json` updated; live `/api/cron/whatsapp-cleanup` POST without Bearer token -> `401` |
| `[LOW-02]` | Low | Migrated UI `cn` imports to `@/lib/utils`; removed unused `cn`, `react-hook-form`, `@hookform/resolvers`, `@playwright/test` and starter SVGs; upgraded `next@16.4.6`, `eslint-config-next@16.4.6`, `react@19.3.1`, `react-dom@19.3.1`, `@supabase/supabase-js@2.119.0`, `lucide-react@1.71.0`, `tailwindcss@4.3.5`, `@tailwindcss/turbopack@4.3.5`, `playwright@1.65.0`; ran non-breaking `npm audit fix` | `npm audit --omit=dev` (`0` vulnerabilities); `npm audit` remaining `12` advisories (`2 low, 10 moderate`) are strictly dev-only inside `shadcn` / `typescript-eslint` requiring `--force` breaking upgrade (`skipped`) |
| `[LOW-03]` | Low | Added `.strict()` validation on Zod input schemas and explicit `verifyAllowedOrigin` CSRF/CORS guards on public API routes (`lib/security/cors.ts`, `app/api/contact/route.ts`, `app/api/webhooks/whatsapp/route.ts`) | `test/abuse-cors-headers.test.ts`, live `next start` `Origin: https://evil.example` -> `403`, `acao=null` |

### 2. Group F Post-Hardening 18-Area Matrix

| # | Area | Post-Group-F Status | Verified Evidence |
|---|---|---|---|
| 1 | API Keys Hidden | **PASS** *(code)* / **OWNER ACTION PENDING** *(prod key rotation)* | `0` hardcoded secrets in `src`; `.next/static` (`111` files, `0` secret prefix hits); `import 'server-only'` guards in place; historical key rotation remains in Owner Checklist |
| 2 | Env Variables | **PASS** *(code)* / **OWNER ACTION PENDING** *(prod env fill)* | Startup Zod validation (`lib/env.ts`) verified failing closed locally; `52` code vars matched cleanly against `62` `.env.example` entries (`0` missing; `APP_URL` used in `lib/security/cors.ts`, `RAZORPAY_PLAN_*` dynamically in `lib/razorpay.ts`, 5 Meta Embedded Signup placeholders unused) |
| 3 | Admin Routes Protected | **PASS** | `/admin`, `/admin/support`, `/api/admin/users` return wire HTTP `404` under unauth/forged headers; TOTP MFA + signed admin session + single-owner DB isolation verified |
| 4 | Proper Authentication | **PASS** *(code)* / **UNVERIFIED** *(Supabase Auth settings UI)* | PKCE reset flow implemented, uniform anti-enumeration signup, trusted IP extraction, HttpOnly/SameSite/Secure cookies; Supabase Dashboard toggles require owner verification |
| 5 | Users Access Only Their Own Data | **PASS** | Live `npm run test:rls` (`119/119`), live `npm run test:rls:hardened` (`8/8`), storage bucket isolation, Vitest two-user tests (`test/two-user-isolation.test.ts` `7/7`) |
| 6 | Sanitize Forms & Inputs | **PASS** | Server Zod schemas + `.strict()`, integer paise validation, safe HTTP URL checks (`brandSchema`, `avatarUrl`), PostgREST filter escaping (`npx tsc --noEmit`, `test/input-output-safety.test.ts`) |
| 7 | Block XSS | **PASS** | Escaped HTML in email alerts (`admin-alerts.test.ts`), safe URL hrefs, nonce-based `'strict-dynamic'` CSP (`0` `'unsafe-inline'`/`'unsafe-eval'` in `script-src`) verified in live `next start` response |
| 8 | Rate Limiting | **PASS** *(code)* / **OWNER ACTION PENDING** *(Upstash provisioning)* | Fail-closed Upstash limiters + Turnstile prod enforcement verified (`test/abuse-cors-headers.test.ts`, `lib/security/turnstile.test.ts`, live `/portal/*` -> `429`) |
| 9 | CORS & CSRF | **PASS** | Foreign `Origin: https://evil.example` -> `403` on `/api/contact` & `/api/webhooks/whatsapp`, `401` on Razorpay webhook, `Access-Control-Allow-Origin: null`, `Access-Control-Allow-Credentials: null` |
| 10 | Security Headers | **PASS** | HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP: same-origin`, `CORP: same-origin`, absent `X-Powered-By`, `Cache-Control: no-store` on sensitive paths verified live |
| 11 | Debug Mode Off | **PASS** | `NODE_ENV=production` build clean, `0` `.map` files in `.next/static`, `/design-system` returns HTTP `404`, redacted `logger` used in `lib/resend.ts`, cron errors masked in prod |
| 12 | Dependencies Updated | **PASS** *(prod)* / **DEV-ONLY LOW/MOD REMAINING** | `npm audit --omit=dev`: `0` vulnerabilities; core runtime packages upgraded safely (`next@16.4.6`, `react@19.3.1`, `@supabase/supabase-js@2.119.0`); `12` dev-only audit warnings in `shadcn`/`typescript-eslint` skipped avoiding `--force` breaking changes |
| 13 | Unused Packages Removed | **PASS** | Removed `cn`, `react-hook-form`, `@hookform/resolvers`, `@playwright/test`; deleted root `schema.sql` & starter SVGs; `package-lock.json` updated |
| 14 | Exposed Files | **PASS** | Root `schema.sql` & starter SVGs removed; `public/images/README.md` moved to `docs/`; middleware returns `404` on `/design-system`, `/.env*`, `/.git/*`, `*.sql`, `*.map`, `/package.json`, `/docs/*`; `robots.txt` & `sitemap.xml` clean |
| 15 | Database Secured | **PASS** *(migrations & RLS)* / **UNVERIFIED** *(DB SSL/PITR/Advisor UI)* | Live `npm run test:rls` (`119/119`) & `npm run test:rls:hardened` (`8/8`) pass against `https://vtanunddnletdcemnxya.supabase.co` |
| 16 | Passwords Hashed | **PASS** | Supabase Auth handles password hashing exclusively; CSPRNG + SHA-256/HMAC-SHA256 portal tokens & OTPs verified (`0` fallback salts) |
| 17 | Secrets in Git History | **PARTIAL** | Prevention active (`scripts/scan-secrets.mjs` `0` leaks across `436` tracked files, `.gitleaks.toml`, CI workflow); local `.githooks` needs `git config core.hooksPath .githooks`; **historical commits still hold old key until rotated (and optionally history-rewritten by owner)** |
| 18 | Full Security Audit | **PASS (Local & Live DB)** / **UNVERIFIED (Docker ZAP & Gitleaks CLI)** | All local static, unit, RLS, production build, and live `next start` baseline HTTP probes executed and observed passing; Docker daemon unavailable locally for containerized ZAP/Gitleaks |

### 3. Final Group F Automated Verification Ledger (Post-Final-Edit)

| Check | Command | Observed Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | Exit `0` (`0` errors) |
| ESLint | `npm run lint` | Exit `0` (`0` errors, `215` pre-existing `@typescript-eslint/no-unused-vars` warnings) |
| Repo Secret Policy Scan | `npm run security:scan-secrets` | Exit `0` (`Scanned 436 tracked file(s) with 0 secret leaks`) |
| Unit & Security Test Suite | `npm test` | Exit `0` (`55 passed (55)` files, `518 passed (518)` tests) |
| Live Core RLS & Isolation | `npm run test:rls` | Exit `0` (`119/119 Passed (0 Failed)` against `https://vtanunddnletdcemnxya.supabase.co`) |
| Live Group B DB Hardening | `npm run test:rls:hardened` | Exit `0` (`8/8 passed, 0 failed` against `https://vtanunddnletdcemnxya.supabase.co`) |
| Prod Dependencies Audit | `npm audit --omit=dev` | Exit `0` (`found 0 vulnerabilities`) |
| Full Dependencies Audit | `npm audit --json` | `12` dev-toolchain vulns (`2 low, 10 moderate, 0 high, 0 critical`) in `shadcn` / `typescript-eslint` |
| Production Bundle | `npm run build` | Exit `0` (`Next.js 16.4.6 (Turbopack)`, `44/44` static pages, `111` files in `.next/static`, `0` `.map` files, `0` secret prefix hits) |
| Live `next start` Security Sweep | Ephemeral `NODE_ENV=production` env on `127.0.0.1:3099` | Nonce CSP (`0` `unsafe-inline`/`unsafe-eval` in `script-src`), HSTS, COOP, CORP, `X-Powered-By: null`; `/admin*` `404` + `no-store`; foreign `Origin` -> `403`/`401` (`acao=null`); `/portal/*` -> `429`; `/design-system`, `/.env*`, `/.git/config`, `/schema.sql`, `/db/schema.sql`, `/package.json`, `/.map`, starter SVGs -> `404` |
| Docker ZAP / Gitleaks CLI | `docker ps`, `gitleaks`, `trufflehog`, `zap.bat` | **NOT RUN**: CLIs absent locally; Docker Desktop daemon unreachable (`open //./pipe/dockerDesktopLinuxEngine`) |

### 4. Updated Remaining Owner Actions Before Production Launch

*(Group B SQL migration [`db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql`](file:///d:/paytrail/db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql) is confirmed **applied and passing live**.)*

1. **Rotate Exposed `SUPABASE_SERVICE_ROLE_KEY` & Generate Fresh `ENCRYPTION_KEY`**: Follow Section *Manual Steps for Owner -> 1. Supabase* and update Vercel env vars (`Production`, `Preview`, `Development` kept separate) + local `.env.local` (required so local `next start` passes `validateServerEnvOnStartup`). If production DB already stores encrypted PII/tokens encrypted under the revoked key, re-encrypt those rows before removing the old key.
2. **Set Live Domain & Provider Keys in Vercel**: Ensure `NEXT_PUBLIC_APP_URL` is your live `https://...` domain (not `http://localhost:3000` so static `sitemap.xml`/`robots.txt` build with your domain), populate Upstash Redis (`ap-south-1`), Cloudflare Turnstile production widget keys, scoped Resend key (`notifications.paytrail.today`), Razorpay webhook (`x-razorpay-event-id` + events), Meta WABA webhook/app secret, and verify Vercel Cron Jobs (`/api/cron/reminders` + `/api/cron/whatsapp-cleanup`).
3. **Activate Local Pre-Commit Hook & Optional Docker Baseline Scans**: Run `git config core.hooksPath .githooks` locally (currently unset) so `npm run security:scan-secrets --staged` runs automatically before every commit; optionally start Docker Desktop and run `gitleaks detect` + OWASP ZAP baseline against your staging URL, and complete Supabase Auth/Backups/Security Advisor UI verification.
4. **Stage, Review, Commit & Deploy**: All Phase 2 hardening changes remain uncommitted locally per instructions. Review `git status` / `git diff`, test end-to-end on Vercel Preview after rotating keys, then commit and deploy to Production.

