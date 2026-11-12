# PayTrail Secret Rotate-and-Relocate Plan

Because real secrets and fallback cryptographic material were previously committed to git history, rewriting history alone cannot revoke already-exposed credentials. Follow these steps in order:

## 1. Rotate Compromised Credentials (Owner Dashboard Actions)

1. **Supabase `SUPABASE_SERVICE_ROLE_KEY`** (Exposed in `.env.example` across commits `21b5664`..`b50b579`):
   - Open Supabase Dashboard (`vtanunddnletdcemnxya`) -> **Project Settings -> API Keys**.
   - Revoke/rotate the exposed `sb_secret_` key.
   - Store the new key ONLY in:
     - Vercel Project -> Settings -> Environment Variables (separate values for Preview vs Production if using separate Supabase projects).
     - Local `.env.local` (ignored by git).
2. **Application `ENCRYPTION_KEY`** (Legacy key once hardcoded as `DEV_FALLBACK_KEY` in `lib/security/encryption.ts`):
   - Generate a fresh 256-bit key locally:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - **Important before cutover if production DB has encrypted columns**:
     - Encrypted fields exist in:
       - `public.profiles.pan` (masked/encrypted `v1:...`)
       - `public.profiles.gstin` (`v1:...`)
       - `public.profiles.bank_details` (`{ _encrypted: true, payload: "v1:..." }`)
       - `public.creator_waba_connections.encrypted_access_token` (`v1:...`)
       - `public.whatsapp_verifications.number_encrypted` & `number_hash` (`HMAC-SHA256` keyed with `ENCRYPTION_KEY`)
       - `public.profiles.whatsapp_number_encrypted` & `whatsapp_number_hash`
     - Re-encrypt existing rows cleanly during a short maintenance window using a one-off script that decrypts with `OLD_ENCRYPTION_KEY`, re-encrypts with `NEW_ENCRYPTION_KEY`, and recomputes `number_hash` / `whatsapp_number_hash` via HMAC-SHA256 before deploying `NEW_ENCRYPTION_KEY` to Vercel.
   - Active `ENCRYPTION_KEY` in `production` automatically rejects the revoked legacy fingerprint.
3. **Resend, Upstash Redis, Turnstile, Razorpay, Meta WhatsApp, Gemini, Cron**:
   - Store separate credentials in **Vercel Production**, **Vercel Preview**, and **Local Development** (`.env.local`).
   - Do not reuse `OWNER_EMAIL` as public `NEXT_PUBLIC_SUPPORT_EMAIL` if you wish to keep admin identity email off public contact pages/bundles.

## 2. Safeguards Added in Code (Phase 2 Group A)

- [`.env.example`](file:///d:/paytrail/.env.example) scrubbed of real keys/emails and synchronized with all environment variables read in code.
- [`lib/env.ts`](file:///d:/paytrail/lib/env.ts) + [`instrumentation.ts`](file:///d:/paytrail/instrumentation.ts) enforce strict Zod startup validation in production runtime (`validateServerEnvOnStartup`).
- [`lib/security/encryption.ts`](file:///d:/paytrail/lib/security/encryption.ts), [`lib/security/portal-token.ts`](file:///d:/paytrail/lib/security/portal-token.ts), and [`lib/whatsapp/verification.ts`](file:///d:/paytrail/lib/whatsapp/verification.ts) fail closed when `ENCRYPTION_KEY` is absent; hardcoded fallback keys/salts removed.
- [`lib/ai/gemini.ts`](file:///d:/paytrail/lib/ai/gemini.ts) and [`lib/ai/whatsapp-extractor.ts`](file:///d:/paytrail/lib/ai/whatsapp-extractor.ts) send `GEMINI_API_KEY` via `x-goog-api-key` header instead of URL query string.
- `import 'server-only';` guards enforced across server secret modules.
- [`scripts/scan-secrets.mjs`](file:///d:/paytrail/scripts/scan-secrets.mjs), [`.githooks/pre-commit`](file:///d:/paytrail/.githooks/pre-commit), [`.gitleaks.toml`](file:///d:/paytrail/.gitleaks.toml), and [`.github/workflows/security-scan.yml`](file:///d:/paytrail/.github/workflows/security-scan.yml) enforce automated pre-commit and CI secret scanning.
