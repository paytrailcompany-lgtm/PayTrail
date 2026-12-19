# PayTrail Incident Runbook

## 1. Quick Health Check
- Endpoint: `GET /api/health`
- Verify Vercel deployment status, Supabase DB connectivity, and Sentry error spikes.

## 2. Reminder Cron Failures (`/api/cron/reminders`)
1. Check Vercel Cron logs and Sentry for the failed execution timestamp.
2. Confirm `CRON_SECRET`, `RESEND_API_KEY`, and Supabase service-role env vars are present.
3. Verify idempotency: before re-running, confirm no duplicate `reminders` rows exist for the same `(milestone_id, scheduled_for, template)`.
4. If WhatsApp quota is exhausted or Meta API returns 4xx/5xx, ensure email fallback continues dispatching scheduled reminders.

## 3. Razorpay Webhook Failures (`/api/webhooks/razorpay`)
1. Verify `RAZORPAY_WEBHOOK_SECRET` matches the Razorpay dashboard webhook configuration.
2. Confirm signature check rejects invalid payloads (401/400).
3. Replay failed webhook events from the Razorpay dashboard — webhook handlers must remain idempotent by event/subscription ID.

## 4. Meta WhatsApp Webhook / Quality Issues (`/api/webhooks/whatsapp`)
1. Verify per-connection verify token and Meta app secret.
2. Check Meta WhatsApp Manager quality rating if templates are paused or flagged.
3. Confirm inbound `STOP` opt-out replies immediately mark the contact opted out and halt future WhatsApp reminders.

## 5. Daily Database Backup Verification Checklist
- Confirm Supabase automated daily backups are enabled on the production project.
- Periodically test restoring a recent backup into a **non-production staging** project.
- Never run destructive migrations against production without a tested rollback script (`DOWN` section).

## 6. Secret Rotation
- If any key (`ENCRYPTION_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`) is suspected exposed, rotate immediately in provider dashboard + Vercel env vars, redeploy, and record the incident in `/admin/breach-register` if personal data is affected.
