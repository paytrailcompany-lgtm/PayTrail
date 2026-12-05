# PayTrail Rollback Plan

## 1. Vercel Deployment Rollback (Target: < 2 minutes)
1. Open **Vercel Dashboard → `paytrail` → Deployments**.
2. Locate the last known healthy **Production** deployment (status: `Ready`).
3. Click **`...` → Instant Rollback** (or **Promote to Production**).
4. Verify `https://www.paytrail.online/api/health` returns `200 OK` and `https://www.paytrail.online/` loads cleanly.

## 2. Safe Database Migration Rollback
- All PayTrail launch migrations (including `20261205_razorpay_payments_and_subscription_hardening.sql`) are **additive and non-destructive**.
- **Do NOT run `DROP TABLE` on production data.** If a new column or constraint causes issues:
  1. Roll back the application deployment in Vercel first.
  2. In **Supabase SQL Editor**, only relax constraints (`ALTER TABLE ... DROP CONSTRAINT IF EXISTS ...`) or disable a problematic trigger—preserve all rows in `subscription_payments`, `subscriptions`, and `pending_checkout`.

## 3. Feature Kill Switches
- **Billing / Checkout**: Set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` temporarily or toggle checkout maintenance notice if Razorpay experiences an outage; existing active subscribers retain access.
- **WhatsApp Reminders & BYO WABA**: WhatsApp automatically falls back to **Resend Email** when `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_ACCESS_TOKEN` are unset or when a creator connection is paused/disconnected.
- **Cron Jobs**: Disable individual schedules in `vercel.json` or rotate `CRON_SECRET` in Vercel if an automated job misbehaves.

## 4. Key Rotation SOP
1. Generate a new key/secret in the affected provider dashboard (Razorpay, Supabase, Resend, Upstash, Gemini, Meta, or `ENCRYPTION_KEY`).
2. Update the variable in **Vercel Dashboard → Settings → Environment Variables (Production)**.
3. Trigger a **Redeploy** in Vercel so serverless functions pick up the new secret.
4. Revoke the old key in the provider dashboard and log the rotation in `/admin/audit`.
