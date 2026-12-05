# PayTrail Incident Response Playbook

## Severity Levels
- **SEV-1 (Critical)**: Site down, auth broken, payment webhook failing, or suspected data/secret leak.
- **SEV-2 (High)**: Email/cron delays, Gemini AI outages, elevated 5xx rate (>1%).
- **SEV-3 (Medium)**: Non-blocking UI bug, single-user support escalation.

## 1. Site Outage / Elevated 5xx
1. Check `https://www.paytrail.online/api/health` and **Vercel Dashboard → Logs / Observability**.
2. Check **Sentry** for top new exceptions and **Supabase Dashboard → Database Health**.
3. If caused by a recent deploy, execute **Instant Rollback** in Vercel ([rollback.md](file:///d:/paytrail/docs/launch/rollback.md)).

## 2. Payment or Webhook Failure
1. Search the user's `ref_...` incident ID in **Vercel Logs** / **Sentry**.
2. Inspect **Razorpay Dashboard → Webhooks → Logs** for failed deliveries (`401` = `RAZORPAY_WEBHOOK_SECRET` mismatch; `500` = DB/migration issue).
3. Verify `subscription_payments` and `subscriptions` rows in Supabase. Never manually mark a user paid without confirming payment capture in Razorpay Dashboard.
4. Once fixed, use **Razorpay Dashboard → Resend Webhook** (idempotent via `processed_webhooks`).

## 3. Suspected Data Leak or Secret Exposure
1. Immediately rotate the exposed secret ([rollback.md](file:///d:/paytrail/docs/launch/rollback.md#4-key-rotation-sop)).
2. Log the incident in `/admin/breach-register` (`dpdp_breach_incidents`).
3. Follow [docs/dpdp/breach_runbook.md](file:///d:/paytrail/docs/dpdp/breach_runbook.md) and consult legal counsel before sending DPBI / CERT-In / user notifications.

## 4. WhatsApp Number Ban / Meta WABA Error
1. Confirm email fallback is active for affected creator reminders.
2. Check `/admin/whatsapp` and `whatsapp_connections` (`status = 'error'`).
3. Pause outbound WhatsApp templates until Meta Business Manager account health is restored.
