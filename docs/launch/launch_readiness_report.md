# PayTrail Public Launch Readiness Report (Phase 0 & Phase 1)

- **Audit Date:** 2026-12-05
- **Mode:** Strict Report-Only Verification (No production mutations, no Live Mode switches, no secrets printed)
- **Target Production URL:** `https://www.paytrail.online` (apex `https://paytrail.online` → `308` redirect)
- **Local Workspace:** `d:\paytrail` (Active branch: `feat/razorpay-test-integration` at `956227f`; remote `origin/master` at `9d558e8`)

---

## Overall Verdict: **NO-GO** (Fix Launch Blockers First)

PayTrail has strong security architecture and a passing Vitest suite (`78/78` files, `764/764` tests), **however** it is currently **NO-GO for public launch** due to unmerged Razorpay Live integration, pending Supabase migration, 5 ESLint errors, unverified live integrations (Google OAuth, WhatsApp Meta Cloud API, Sentry live scrub), leftover placeholder strings on the live landing page, and pending legal counsel review on DPDP notices.

---

## 1. Where Earlier Reports Overstated Results (Re-Verification)
1. [docs/security-and-qa-report.md](file:///d:/paytrail/docs/security-and-qa-report.md#L12) (Nov 8) declared **"READY FOR PRODUCTION LAUNCH"** despite Razorpay & Meta WhatsApp not being configured in Production and live landing-page placeholders still present.
2. [docs/security-and-qa-report.md](file:///d:/paytrail/docs/security-and-qa-report.md#L27) claimed **0 ESLint errors** — re-running `npx eslint app lib components --quiet` today found **5 ESLint errors** (`privacy-center/page.tsx:22`, `google-consent-modal.tsx:24,110`, `privacy-center-client.tsx:130,213`).
3. [docs/security-and-qa-report.md](file:///d:/paytrail/docs/security-and-qa-report.md#L87) claimed **0 vulnerabilities** in `npm audit --omit=dev` — re-running today reports **2 vulnerabilities** (1 moderate `glob`, 1 high `minimatch`) in production deps and **12 total** (10 moderate, 1 high, 1 critical) across all deps.
4. `instrumentation.ts:5-10` catches `validateServerEnvOnStartup()` errors with `console.error('[PayTrail Startup Notice]', ...)` rather than aborting startup, so missing production secrets log a warning instead of refusing to boot.

---

## 2. Launch-Scope Matrix (Phase 0 Summary)

| Feature | Recommended Scope | Status Label | Evidence |
|---|---|---|---|
| Email/Password Auth & Reset | Ready to launch | `TEST-VERIFIED` | `app/(auth)/*`, `lib/security/redirect.test.ts` (6/6) |
| Google OAuth Login | Ready after live test | `UNVERIFIED` | Code in `components/auth/google-button.tsx`; live OAuth consent screen & redirect URI unverified |
| Deals, Milestones & Status | Ready to launch | `TEST-VERIFIED` | `lib/status-derivation.test.ts` (9/9) |
| GST/TDS Invoices, PDF & UPI QR | Ready to launch | `TEST-VERIFIED` | `lib/invoice-math.test.ts` (6/6; prompt asks 10 hand-checked cases) |
| Email Reminders (Resend + Cron) | Ready to launch | `TEST-VERIFIED` / `LIVE-VERIFIED` (DKIM/DMARC) | `resend._domainkey.paytrail.online` TXT & `_dmarc.paytrail.online` (`p=none`); live inbox send `UNVERIFIED` |
| Razorpay Subscriptions & Billing | Ready after Live setup + migration | `TEST-VERIFIED` | Branch `feat/razorpay-test-integration` (`956227f`); Live keys & 4 Live Plans created; Production Vercel vars & migration pending |
| Viral Studio (Guides, Hooks, AI, Saved) | Ready *(fix quota text)* | `TEST-VERIFIED` | `lib/security/studio-access.test.ts` (12/12); `captions/page.tsx:43` (`30/mo`) & `hashtags/page.tsx:43` (`20/mo`) disagree with `lib/plans.ts` (`15/mo`, `10/mo`) |
| WhatsApp Reminders & BYO WABA | Behind feature flag | `TEST-VERIFIED` (mocked) / `NOT CONFIGURED` (Live) | `WHATSAPP_*` unset in `.env.local`; live Meta WABA unverified |
| Voice-Note Deal Logging | Behind feature flag | `TEST-VERIFIED` (mocked) | Falls back to `parseMockExtraction` if `GEMINI_API_KEY` missing |
| Brand Approval Portal (`/portal/[token]`) | Ready to launch | `TEST-VERIFIED` | `lib/security/portal-token.test.ts` (6/6) |
| Free Public Tools (`/tools/*`) & `/u/[handle]` | Ready to launch | `TEST-VERIFIED` | `lib/tools/tax-rates.test.ts` (6/6) |
| Owner-Only Admin Area (`/admin/*`) | Ready to launch | `TEST-VERIFIED` / `LIVE-VERIFIED` (404) | `curl https://www.paytrail.online/admin` → `404`; `test/admin-security-comprehensive.test.ts` |
| DPDP Privacy Center & Rights | Ready *(with legal-review banner)* | `TEST-VERIFIED` | `api/cron/dpdp-erasure` not scheduled in `vercel.json`; lawyer review pending |
| Brand Reliability Scores / AI Drafter / Income Proof | Mark as "Coming soon" | `NOT BUILT` | Marked `Coming soon` in `lib/plans.ts` & `features-grid-section.tsx` |

---

## 3. Infrastructure, Security & Quality Status Table

| Area | Check | Status | Evidence |
|---|---|---|---|
| **DNS & HTTPS** | `paytrail.online` A (`216.198.79.1`), `www` CNAME (`7f5ca0c708d75dd6.vercel-dns-017.com`), 308 redirect, TLS | `LIVE-VERIFIED` | `Resolve-DnsName`, `curl.exe -sI https://paytrail.online` → `308` → `https://www.paytrail.online/` (`200 OK`) |
| **Email DNS** | DKIM (`resend._domainkey.paytrail.online`), DMARC (`v=DMARC1; p=none;`), Apex MX/SPF | `LIVE-VERIFIED` (DKIM/DMARC `p=none`) / `NOT CONFIGURED` (Apex MX/SPF) | `Resolve-DnsName` output; DMARC is `p=none` (monitor-only) |
| **Security Headers** | CSP (nonce + `strict-dynamic`), HSTS (`63072000`), `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, `Referrer-Policy` | `LIVE-VERIFIED` | `curl.exe -sI https://www.paytrail.online` |
| **Exposed Files & Stealth Admin** | `/.env`, `/.git/HEAD`, `/package.json`, `/admin` | `LIVE-VERIFIED` (initial batch) | Initial `curl.exe` returned `404` (`404 - Lost Your Trail`); rapid follow-up burst triggered Vercel WAF `403` |
| **Cron Protection** | `/api/cron/reminders`, `/api/cron/dpdp-erasure` without `CRON_SECRET` | `LIVE-VERIFIED` | Returned `{"error":"Unauthorized: Missing or invalid cron authentication secret"}` (401) |
| **Cron Schedule** | `vercel.json` crons | `BROKEN` (partial) | `dpdp-erasure` route exists (`app/api/cron/dpdp-erasure/route.ts`) but is omitted from `vercel.json` |
| **Client Bundle Secrets** | Scan `.next/static/` for server secret values | `TEST-VERIFIED` (0 leaked values) | `1` variable-name reference in `1jpu442l90t48.js` (`env.ENCRYPTION_KEY`) from `lib/dpdp/hashing.ts` → `sentry-scrubber.ts` → `instrumentation-client.ts`; value is `undefined` in browser |
| **Git History Secrets** | `.env*` history & `npm run security:scan-secrets` | `TEST-VERIFIED` | `git log --all --full-history -- .env*` empty; `scan-secrets.mjs`: 574 files, 0 leaks |
| **TypeScript & Tests** | `npx tsc --noEmit` & `npm test` | `TEST-VERIFIED` | `tsc`: 0 errors; `vitest`: **78/78 files, 764/764 tests passed** |
| **ESLint** | `npx eslint app lib components --quiet` | `TEST-VERIFIED` | **0 errors** (Batch 1 resolved all 5 errors) |
| **Dependencies** | `npm audit` | `TEST-VERIFIED` (findings) | `--omit=dev`: 2 vulns (`glob` moderate, `minimatch` high); full: 12 vulns (10 mod, 1 high, 1 crit) |
| **Vercel Remote Env Vars** | Production vs Preview parity | `UNVERIFIED` | Vercel CLI logged out; Vercel MCP returned `invalid_grant` |
| **Playwright / Axe / Lighthouse / Load** | Browser E2E, WCAG, CLS, 50-VU load | `UNVERIFIED` | Playwright Chromium binary (`chromium_headless_shell-1254`) not installed locally |
| **Supabase Live RLS / Backups** | `scripts/test-rls.mjs`, PITR backups | `UNVERIFIED` | Skipped live mutation in Phase 1 report-only; backups not visible from CLI |
| **Live Integrations** | Google OAuth, Resend inbox, Upstash 429, Gemini live, Meta WABA, Sentry PII | `UNVERIFIED` | Not executed against live external services during read-only Phase 1 |

---

## 4. Prioritized Findings

### LAUNCH BLOCKERS (Must Fix Before Public Launch)
1. **Production Code & DB Migration Behind `master`**: `feat/razorpay-test-integration` (`956227f`) is not merged to `master`, and [20261205_razorpay_payments_and_subscription_hardening.sql](file:///d:/paytrail/db/migrations/20261205_razorpay_payments_and_subscription_hardening.sql) must be applied to Supabase before Razorpay checkout & webhooks work in Production.
2. **Vercel Production Razorpay Live Configuration**: Set all 8 Live Mode Razorpay variables (`RAZORPAY_KEY_ID` / `NEXT_PUBLIC_RAZORPAY_KEY_ID` `rzp_live_...`, Live `RAZORPAY_KEY_SECRET`, Live `RAZORPAY_WEBHOOK_SECRET`, and the 4 Live Plan IDs `plan_U8LN...`) in Vercel Production, and configure the Live webhook in Razorpay Dashboard.
3. **Leftover Live-Site Placeholders & Quota Mismatches**:
   - ~~[app/page.tsx:75](file:///d:/paytrail/app/page.tsx#L75): Remove `"PayTrail Official Landing Page • 12 Live Sections Built in Order • Ready for User Review"`.~~ *(Resolved in Batch 1)*
   - ~~[components/landing/product-preview-section.tsx:60](file:///d:/paytrail/components/landing/product-preview-section.tsx#L60): Change `https://app.paytrail.com/dashboard` → `https://www.paytrail.online/dashboard`.~~ *(Resolved in Batch 1)*
   - ~~[app/(dashboard)/studio/captions/page.tsx:43](file:///d:/paytrail/app/(dashboard)/studio/captions/page.tsx#L43) & [hashtags/page.tsx:43](file:///d:/paytrail/app/(dashboard)/studio/hashtags/page.tsx#L43): Fix `30/mo` & `20/mo` to match `lib/plans.ts` (`15/mo` & `10/mo`).~~ *(Resolved in Batch 1)*
   - Live HTML JSON-LD currently emits `paytrailcompany@gmail.com` and `919902761284` from `NEXT_PUBLIC_SUPPORT_EMAIL` / `NEXT_PUBLIC_SUPPORT_PHONE` — replace with dedicated business support contact details if personal.
4. ~~**ESLint Errors (5)** in `privacy-center/page.tsx`, `google-consent-modal.tsx`, and `privacy-center-client.tsx`.~~ *(Resolved in Batch 1: `0` errors)*
5. **DPDP Legal Counsel Review**: Legal review banners and `docs/dpdp/lawyer_questions.md` remain pending lawyer sign-off.

### FIX BEFORE LAUNCH WEEK
1. ~~Remove `"Initializing PayTrail..."` ([full-screen-loader.tsx:20](file:///d:/paytrail/components/ui/full-screen-loader.tsx#L20), [app/loading.tsx:4](file:///d:/paytrail/app/loading.tsx#L4)), dead `"Coming soon"` block in [checkout-form.tsx:501-506](file:///d:/paytrail/components/checkout/checkout-form.tsx#L501-L506), and `'customer@paytrail.in'` fallback in [webhooks/razorpay/route.ts:436](file:///d:/paytrail/app/api/webhooks/razorpay/route.ts#L436).~~ *(Resolved in Batch 1)*
2. ~~Add `/api/cron/dpdp-erasure` to [vercel.json](file:///d:/paytrail/vercel.json).~~ *(Resolved in Batch 1)*
3. ~~Fix `instrumentation.ts` / `lib/dpdp/hashing.ts` browser import chain so `ENCRYPTION_KEY` is never referenced in client chunks (`.next/static/chunks/1jpu442l90t48.js`).~~ *(Resolved in Batch 2: `lib/security/sentry-scrubber.ts` now uses Node `process.getBuiltinModule('node:crypto')` server-side only; Turbopack Edge/Browser `crypto` warning eliminated and `.next/static/` scan returns 0 matches)*
4. **Remaining Pre-Launch Manual/Local Checks**:
   - Install Playwright browser (`npx playwright install`), run `npm run test:rls` on staging, run Lighthouse + axe-core + 50-VU load smoke test locally, and verify Google OAuth + Resend test inbox + Sentry PII scrubbing.
   - Follow [docs/launch/go_live_runbook.md](file:///d:/paytrail/docs/launch/go_live_runbook.md), [docs/launch/rollback.md](file:///d:/paytrail/docs/launch/rollback.md), and [docs/launch/incident_playbook.md](file:///d:/paytrail/docs/launch/incident_playbook.md).

### FIX SOON
1. Upgrade DMARC from `p=none` to `p=quarantine` / `p=reject` after monitoring Resend delivery reports.
2. Address `npm audit --omit=dev` (`glob`, `minimatch`) via safe non-breaking lockfile updates.
3. Consider Supabase custom domain (`auth.paytrail.online`) to mitigate potential Indian ISP DNS blocks on `*.supabase.co`.

---

## 5. Manual Steps for Owner (Exact Click Paths)
- **Supabase** (`Dashboard → SQL Editor`): Run [20261205_razorpay_payments_and_subscription_hardening.sql](file:///d:/paytrail/db/migrations/20261205_razorpay_payments_and_subscription_hardening.sql); verify `Project Settings → Backups` (enable PITR/daily backups) and `Authentication → URL Configuration` (`Site URL = https://www.paytrail.online`, Redirect URLs include `https://www.paytrail.online/auth/callback`).
- **Vercel** (`Dashboard → paytrail → Settings → Environment Variables`): Verify Production vs Preview separation; set the 8 Live Razorpay vars in **Production** and 8 Test Razorpay vars in **Preview**; enable **Deployment Protection** on Preview deployments; enable 2FA on Vercel account.
- **Razorpay Live Dashboard** (`Account & Settings → Webhooks → + Add New Webhook`): Set URL `https://www.paytrail.online/api/webhooks/razorpay` with your Live `RAZORPAY_WEBHOOK_SECRET` and all 10 payment/subscription events.
- **Google Cloud Console** (`APIs & Services → OAuth consent screen` & `Credentials`): Confirm Publishing Status = **In production** and Authorized redirect URI includes `https://<supabase-ref>.supabase.co/auth/v1/callback`.
- **Resend & DNS**: Keep `resend._domainkey` DKIM active; verify `RESEND_FROM_EMAIL` domain matches `paytrail.online` (not `gmail.com`).
- **Meta / WhatsApp** (`developers.facebook.com`): Keep WhatsApp BYO behind feature flag until Meta Business Verification & WABA templates are approved.
- **GitHub / Sentry / Upstash**: Enable 2FA on all accounts, enable GitHub branch protection + Secret Scanning on `master`, verify Sentry alert rules & uptime monitor.
