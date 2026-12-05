# PayTrail Go-Live Runbook & Staged Rollout Plan

## 1. Pre-Flight Freeze & Backup
1. **Code Freeze**: Stop non-critical feature changes on `master`.
2. **Database Backup**: In **Supabase Dashboard → Project Settings → Backups**, verify automatic backups are active and take a manual backup/snapshot before running migrations.
3. **Apply Migration**: Run `db/migrations/20261205_razorpay_payments_and_subscription_hardening.sql` in Production Supabase SQL Editor.

## 2. Production Environment & Integration Switch
1. **Vercel Production Env Vars**: Set `RAZORPAY_KEY_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, Live `RAZORPAY_WEBHOOK_SECRET`, and the 4 Live Plan IDs (`plan_U8LN...`).
2. **Razorpay Live Webhook**: Add `https://www.paytrail.online/api/webhooks/razorpay` in Razorpay Live Dashboard with the exact Live `RAZORPAY_WEBHOOK_SECRET` and all 10 payment/subscription events.
3. **Deploy**: Merge verified release branch to `master` (or promote verified Vercel deployment).

## 3. Post-Deploy Production Smoke Tests
- [ ] `GET https://www.paytrail.online/api/health` → `200 OK`
- [ ] `GET https://www.paytrail.online/admin` (logged out) → `404`
- [ ] `GET https://www.paytrail.online/api/cron/reminders` (no auth) → `401`
- [ ] Signup / Login / Google OAuth → lands on `/dashboard`
- [ ] Free plan deal & invoice creation → PDF + UPI QR renders cleanly
- [ ] **1 Small Real Live Payment & Refund**: Subscribe to Basic Monthly, confirm `/checkout/success`, verify `subscription_payments` + `subscriptions` in Supabase, confirm 1 welcome email received, then issue a refund in Razorpay Dashboard and confirm `refund.processed` updates status to `refunded`.
- [ ] Privacy export (`/privacy-center`) downloads JSON archive.
- [ ] Confirm Sentry receives test event with PII scrubbed and uptime monitor alerts are active.

## 4. Staged Rollout & 72-Hour Post-Launch Watchlist
- **Stage 1 (Days 1–3)**: Private beta of **20–50 invited creators**. Review Sentry errors, Vercel 5xx logs, Razorpay webhook delivery rate, Resend bounce rate, and support tickets daily.
- **Pause Signups Thresholds** (trigger rollback / disable signups immediately if any occur):
  - Any cross-tenant data leak or auth bypass
  - Webhook failure rate > 2% or unactivated paid subscriptions
  - Sustained API 5xx rate > 1%
  - Upstash rate-limiter fail-closed alerts firing in Production
- **Stage 2 (Day 4+)**: Open public promotion only if all 72-hour metrics stay green.
