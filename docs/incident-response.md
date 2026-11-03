# PayTrail Incident Response & Key Rotation Playbook
**Classification**: Internal Security Runbook  
**Compliance Baseline**: Digital Personal Data Protection (DPDP) Act 2023, CERT-In Cyber Security Directions (2022), RBI Payment Aggregator Guidelines.

---

## 1. Incident Severity Classification Matrix

| Level | Definition | Examples | Response SLA | Reporting Required |
| :--- | :--- | :--- | :--- | :--- |
| **P0 (Critical)** | Active data exfiltration, system-wide compromise, or unauthorized access to unencrypted PAN / Bank coordinates. | Database leak, service-role key compromise, unauthorized mass data export. | **Immediate (< 15 mins)** | CERT-In (within 6 hrs), DPBI, Affected Users |
| **P1 (High)** | Tampering with financial records, webhook forgery, or privilege escalation. | Forged payment confirmation, plan tampering bypass, broken tenant isolation. | **< 1 hour** | Internal Security Team, CERT-In (if confirmed intrusion) |
| **P2 (Medium)** | DDoS attempt, localized brute-force spike, or third-party service outage. | Rate limit trigger flood (> 100/min), WhatsApp API failure, email reminder failure. | **< 4 hours** | Internal Engineering Team |
| **P3 (Low)** | Non-exploitable vulnerability, minor configuration discrepancy. | Outdated dependency without known active exploit, missing cosmetic header. | **< 24 hours** | Internal Backlog |

---

## 2. Emergency Notification & Escalation Chain

### 2.1 Internal Notification Chain
1. **Incident Commander**: `security-lead@paytrail.in` / Urgent hotline
2. **Technical Lead**: `eng-lead@paytrail.in`
3. **Legal & Compliance Officer**: `legal@paytrail.in`
4. **Slack War Room**: `#incident-war-room` (Automated alert bridge)

### 2.2 External Regulatory & Partner Reporting
- **CERT-In (Indian Computer Emergency Response Team)**:
  - Mandatory incident notification within **6 hours** of determination under CERT-In Directions 2022.
  - Incident submission portal: `https://www.cert-in.org.in` | Email: `incident@cert.in`
- **Data Protection Board of India (DPBI)**:
  - Form and manner prescribed under DPDP Act 2023 Section 8(6).
- **Payment & Cloud Partners**:
  - **Razorpay Risk Team**: `merchantsupport@razorpay.com`
  - **Supabase Security**: `security@supabase.io`
  - **Vercel Security**: `security@vercel.com`

---

## 3. Zero-Downtime Secret Rotation Procedures

### 3.1 Application-Level Encryption Key (`ENCRYPTION_KEY`)
PayTrail uses versioned AES-256-GCM ciphertexts prefixed with `v1:`, allowing seamless dual-key rotation.

1. **Generate New Key**:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. **Deploy Dual-Key Scheme**:
   - Set `ENCRYPTION_KEY_V2=<new-key>` in Vercel / environment.
   - Keep current `ENCRYPTION_KEY` active.
   - Update `lib/security/encryption.ts` to write new records using `v2:` while falling back to `v1:` for reading existing records.
3. **Run In-Place Background Migration**:
   - Execute batch script to read `profiles` where `pan_encrypted` or `bank_details_encrypted` starts with `v1:`, decrypt with `ENCRYPTION_KEY`, and re-encrypt with `ENCRYPTION_KEY_V2`.
4. **Decommission Old Key**:
   - Promote `ENCRYPTION_KEY_V2` to `ENCRYPTION_KEY`.
   - Remove deprecated key from environment.

---

### 3.2 Supabase Service Role Key & Anon Key
1. Open [Supabase Dashboard](https://supabase.com/dashboard) -> Select Project -> **Settings** -> **API**.
2. Under **Project API keys**, click **Generate new secret key** (Service Role).
3. Update `SUPABASE_SERVICE_ROLE_KEY` in Vercel Production Environment Variables.
4. Trigger an immediate redeployment in Vercel without build cache.
5. Verify application functionality (milestone reminders, audit logs).
6. Delete or revoke the previous key in Supabase Dashboard.

---

### 3.3 Razorpay Webhook Secret & API Keys
1. Log in to [Razorpay Dashboard](https://dashboard.razorpay.com/) -> **Settings** -> **Webhooks**.
2. Click on the active webhook -> **Edit**.
3. Generate a new high-entropy secret (32+ alphanumeric characters).
4. **Zero-Downtime Transition**:
   - PayTrail's `verifyRazorpaySignature` can accept a list or candidate secret fallback.
   - Update `RAZORPAY_WEBHOOK_SECRET` in Vercel Environment Variables.
   - Save the matching secret in Razorpay Dashboard.
5. In Razorpay **API Keys**:
   - Generate a new Key Pair (`rzp_live_...`).
   - Update `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in Vercel.
   - After testing successful checkout flow, revoke old key pair.

---

### 3.4 WhatsApp Cloud API System User Token
1. Access [Meta Business Manager](https://business.facebook.com/) -> **System Users**.
2. Select `PayTrail Automation System User`.
3. Click **Generate New Token**:
   - Select App: `PayTrail Production`
   - Permissions: `whatsapp_business_messaging`, `whatsapp_business_management`.
   - Expiration: `Never` (for System User).
4. Update `WHATSAPP_ACCESS_TOKEN` in Vercel.
5. Meta tokens remain valid until revoked: test message delivery, then click **Revoke** on the old token in Business Manager.

---

### 3.5 Resend API Key
1. Go to [Resend Dashboard](https://resend.com/api-keys).
2. Click **Create API Key**:
   - Name: `PayTrail Production (Rotated)`
   - Permission: `Sending access` (Limit to verified domain `mail.paytrail.in`).
3. Update `RESEND_API_KEY` in Vercel.
4. Redeploy application.
5. Delete the obsolete key in Resend dashboard.

---

### 3.6 Upstash Redis REST Token
1. Open [Upstash Console](https://console.upstash.com/) -> Select Redis Database.
2. Under **Details**, locate **REST API**.
3. Upstash provides a **Rotate Token** button with a dual-token grace period:
   - Both current and new tokens remain active simultaneously for 24 hours.
4. Copy the new token to `UPSTASH_REDIS_REST_TOKEN` in Vercel.
5. Redeploy application.
6. Return to Upstash console to finalize and expire the legacy token.

---

### 3.7 Cron Scheduling Secret (`CRON_SECRET`)
1. Generate a 32-character hex string: `openssl rand -hex 32`.
2. Update `CRON_SECRET` in Vercel Project Settings.
3. Update scheduled invocation headers in Vercel Cron or GitHub Actions workflow.
4. Redeploy application.

---

## 4. Emergency Token & Session Revocation

If an administrative or creator account is compromised:

### 4.1 Invalidate Individual User Sessions
Run via Supabase Privileged CLI or SQL Editor:
```sql
-- Force terminate all sessions for target user
DELETE FROM auth.refresh_tokens WHERE user_id = '<COMPROMISED_USER_UUID>';
DELETE FROM auth.sessions WHERE user_id = '<COMPROMISED_USER_UUID>';
```

### 4.2 Nuclear Option: Terminate All Active Sessions System-Wide
In the event of a compromised JWT signing key:
1. In Supabase Dashboard -> **Authentication** -> **Settings** -> **JWT Settings**.
2. Click **Generate New JWT Secret**.
3. *Immediate effect*: Every single JWT token issued across all users is instantly invalidated. All active sessions are terminated, forcing re-authentication.

---

## 5. Affected User Breach Notification Runbook (DPDP Act 2023)

In accordance with Section 8(6) of the Digital Personal Data Protection Act 2023, if personal data compromise occurs:

### Mandatory Notice Information Checklist:
1. Description of the nature and scope of the personal data breach.
2. Approximate number of data principals affected.
3. Potential consequences and risks to affected creators.
4. Immediate containment measures implemented by PayTrail.
5. Recommended protective steps for users (e.g., updating bank account instructions, verifying PAN linking).
6. Official contact coordinates of the Data Protection Officer (`dpo@paytrail.in`).

### User Notification Template
```markdown
Subject: [URGENT] Security Notice Regarding Your PayTrail Account Data

Dear PayTrail Creator,

We are writing to inform you of a security incident that may have involved information associated with your account. We take the privacy and security of your financial and personal data with the utmost seriousness.

What Happened:
On [DATE], our automated monitoring systems identified unauthorized access to [SPECIFIC_COMPONENT]. Within [X] minutes of discovery, our security team contained the incident, revoked all compromised credentials, and initiated full forensic analysis.

What Information Was Involved:
Our forensic investigation confirmed that the affected records included:
- [List exact data elements: e.g., Profile Name, Business Email]
- [CONFIRMATION OF ENCRYPTION: e.g., Your Permanent Account Number (PAN) and Bank Account coordinates remain encrypted at rest with AES-256-GCM and were NOT exposed in plain text.]

What We Have Done:
- Immediately revoked and regenerated all infrastructure and database credentials.
- Rotated cryptographic keys and invalidated all active login sessions.
- Reported the incident to the Indian Computer Emergency Response Team (CERT-In) and the Data Protection Board of India in accordance with statutory obligations.

What You Should Do:
- When you next log in to PayTrail, you will be prompted to verify your password and credentials.
- Please review your recent invoice records and settlement banking coordinates under Settings to confirm accuracy.

For Inquiries:
You may contact our dedicated Data Protection Officer directly at dpo@paytrail.in or via our secure portal at https://paytrail.in/security.

Sincerely,  
Security & Trust Team  
PayTrail Technologies India
```

