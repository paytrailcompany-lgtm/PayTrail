# Data Breach Response Runbook & Statutory Intimation SOP

> **Document Classification**: Confidential Incident SOP  
> **Statutory Foundations**: Section 8(6) of the Digital Personal Data Protection Act, 2023, DPDP Rules, 2025, and Section 70B of the Information Technology Act, 2000 (CERT-In Directions)  
> **Authority**: Data Fiduciary Owner / Lead Security Engineer  
> **Product**: PayTrail SaaS (`paytrail.today`)  
> **Last Updated**: 2026-11-28  

---

## 1. Statutory Mandates & Reporting Timelines

Under Section 8(6) of the DPDP Act, 2023:
> *"In the event of a personal data breach, the Data Fiduciary shall give the Board and each affected Data Principal, intimation of such breach in such form and manner as may be prescribed."*

### Applicable Timelines & Legal Placeholders
- **CERT-In (Cyber Security Incident)**: Mandatory intimation within **6 hours** of noticing or being brought to notice (CERT-In Directions, April 2022).
- **Data Protection Board of India (DPBI)**: Mandatory intimation within the timeframe prescribed under the DPDP Rules, 2025 (**Placeholder: 72 hours / as specified in rules**; see `docs/dpdp/lawyer_questions.md` Question 10).
- **Affected Data Principals**: Prompt notification following containment, detailing the nature of the breach, affected personal data categories, mitigation taken, and safety advice.

> [!IMPORTANT]
> **Zero Automatic Transmission Policy**: The PayTrail incident management system compiles draft notices for review within the Owner Admin Portal (`/admin/breach-register`). **No notification is ever transmitted automatically to regulatory bodies or users without explicit owner authorization and legal review.**

---

## 2. Severity Classification Matrix

| Level | Severity | Definition & Impact Criteria | Target Containment | Escalation |
| :--- | :--- | :--- | :--- | :--- |
| **SEV-1** | **Critical** | Confirmed unauthorized exfiltration or exposure of sensitive financial coordinates (PAN, Bank Account Details, UPI IDs, Passwords) impacting multiple users, or complete database compromise. | < 2 Hours | Owner + Legal Counsel + Incident Response Team |
| **SEV-2** | **High** | Potential unauthorized access or exposure of identity coordinates (Full Name, Email, Phone, Brand Contacts, Invoices) without confirmed bulk exfiltration. | < 6 Hours | Owner + Security Lead |
| **SEV-3** | **Medium** | Isolated credential compromise of a single creator account, anomalous rate-limit bypass attempt, or localized configuration anomaly without systemic data exposure. | < 24 Hours | Owner |
| **SEV-4** | **Low** | Probing or port scanning detected and blocked at perimeter, failed admin login attempt blocked by MFA, or internal simulation drill. | < 72 Hours | Security Log Review |

---

## 3. Incident Lifecycle & Containment SOP

```
   [ Detection ]  --->  [ Triage & Classification ]  --->  [ Immediate Containment ]
         |                         |                              |
         v                         v                              v
  Sentry / Logger         SEV-1 / SEV-2 / SEV-3           Revoke Sessions & Keys
         |                         |                              |
         v                         v                              v
[ Forensic Preservation ] -> [ Compile Drafts in Admin ] -> [ Owner Review & Intimation ]
```

### Phase 1: Detection & Triage
1. **Identify Detection Vector**:
   - Sentry error spike or unhandled exception alerts.
   - Admin security alerts (email/WhatsApp) from `lib/security/admin-alerts.ts`.
   - Upstash rate limit breach alerts or firewall attack mode triggers.
   - User or brand contact security report submitted via `security@paytrail.today` or `/contact`.
2. **Log Incident in Admin Portal**:
   - Navigate to `/admin/breach-register`.
   - Click **Record Incident / Tabletop Drill**.
   - Input incident title, severity, estimated affected count, and data categories.
   - System automatically logs the incident, assigns code (`INC-YYYY-XXXXXX`), and generates draft regulatory notices.

### Phase 2: Immediate Containment Protocol
1. **Isolate Affected Systems**:
   - If an ongoing attack is identified, arm the application Kill Switch in `/admin/moderation` or enable Cloudflare Attack Mode.
2. **Revoke Active Sessions**:
   - Force session termination across Supabase Auth if session token compromise is suspected:
     ```sql
     -- Terminate active refresh tokens for compromised accounts
     DELETE FROM auth.refresh_tokens WHERE user_id = '<target_user_id>';
     ```
3. **Execute Provider Key Rotation** (See Section 4).

### Phase 3: Evidence Preservation
1. **Preserve Database State**: Take an immediate manual snapshot of the database in the Supabase Dashboard (*Database* -> *Backups* -> *Create Backup*).
2. **Capture Audit Ledger**: Export the immutable security audit log for the incident window:
   ```bash
   # Export audit logs for incident window
   npx tsx scripts/export-audit-ledger.ts --since="2027-01-01T00:00:00Z"
   ```
3. **Save Edge & Vercel Logs**: Export deployment runtime logs and Sentry event traces for forensic inspection.

---

## 4. Provider-by-Provider Key Rotation SOP

When an incident involves potential token or secret leakage, execute rotations in the following order:

### 1. Supabase (Database & Authentication)
- **Service Role Key**:
  1. Go to *Supabase Dashboard* -> *Settings* -> *API*.
  2. Under *Project API Keys*, click *Generate New Secret* for `service_role`.
  3. Update `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables.
  4. Redeploy the application.
- **JWT Secret**:
  1. Go to *Settings* -> *API* -> *JWT Settings*.
  2. Re-generate JWT Secret (Note: Invalidates all active user sessions; users will need to re-login).

### 2. Application Encryption Key (`ENCRYPTION_KEY`)
- If field-level key compromise is suspected:
  1. Generate new 256-bit symmetric key (`openssl rand -hex 32`).
  2. Run the database re-encryption migration script to decrypt fields encrypted with old key and re-encrypt with new key.
  3. Register the compromised key's fingerprint in `COMPROMISED_ENCRYPTION_KEY_SHA256` in [lib/security/encryption.ts](file:///d:/paytrail/lib/security/encryption.ts).

### 3. Razorpay (Payment Gateway)
- **API Key & Secret**:
  1. Go to *Razorpay Dashboard* -> *Settings* -> *API Keys*.
  2. Click *Regenerate Key*.
  3. Update `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in Vercel.
- **Webhook Secret**:
  1. Go to *Settings* -> *Webhooks*.
  2. Edit active webhook, update secret, and sync `RAZORPAY_WEBHOOK_SECRET`.

### 4. Meta WhatsApp Cloud API
- **System User Access Token**:
  1. Open *Meta Business Manager* -> *System Users*.
  2. Generate new token for PayTrail System User with `whatsapp_business_messaging` permissions.
  3. Update `WHATSAPP_ACCESS_TOKEN` in Vercel.

### 5. Resend (Email Infrastructure)
- **API Key**:
  1. Go to *Resend Dashboard* -> *API Keys*.
  2. Create new key with Sending permissions.
  3. Update `RESEND_API_KEY` in Vercel and delete the old key.

### 6. Upstash Redis
- **REST Token**:
  1. Open *Upstash Console* -> *Redis Database*.
  2. Click *Reset Password / Tokens*.
  3. Update `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

### 7. Stored User Credentials Compromise (BYO WhatsApp Secrets)
- **Incident Trigger**: Potential exposure of `whatsapp_connection_secrets`, unauthorized database access, or compromise of the platform `ENCRYPTION_KEY`.
- **Severity Classification**:
  - **SEV-1 (Critical)**: Master `ENCRYPTION_KEY` compromised; all stored creator access tokens potentially decipherable.
  - **SEV-2 (High)**: Exposure of individual connection secrets or isolated creator tokens.
- **Target Containment**: < 1 Hour.

#### Immediate Containment Protocol:
1. **Trigger Emergency Platform Kill Switch**:
   Execute emergency revocation via Admin Portal (`/admin/whatsapp`) or direct database procedure:
   ```sql
   -- 1. Sever all active connections immediately
   UPDATE public.whatsapp_connections 
   SET status = 'revoked', 
       last_error = 'EMERGENCY_SECURITY_REVOCATION: Stored credentials purged due to potential key exposure.'
   WHERE status != 'revoked';

   -- 2. Hard-purge all encrypted credentials from storage
   DELETE FROM public.whatsapp_connection_secrets;
   ```
2. **Automatic Downstream Channel Failover**:
   The reminder engine (`app/api/cron/reminders/route.ts`) immediately detects `status = 'revoked'` (or missing secret) and routes 100% of pending payment reminders to **Email fallback (Resend)**. No reminders are dropped.
3. **Master Key Rotation (`ENCRYPTION_KEY`)**:
   - Generate a new 256-bit symmetric key (`openssl rand -hex 32`).
   - Register the old key fingerprint in `revokedKeyFingerprints` within `lib/security/encryption.ts` to fail closed against the revoked key.
   - Update `ENCRYPTION_KEY` in Vercel environment variables and redeploy.
4. **Creator Advisory & Token Invalidation Notice (Within 24 Hours)**:
   - Dispatch Template B (Security Notice) via Resend to all creators who maintained active connections:
     - Informs creators that their connection was severed as a statutory security precaution.
     - Instructs creators to visit **Meta Business Manager > Users > System Users**, revoke their existing token, and generate a new token once PayTrail gives the all-clear.
5. **Regulatory Intimation (DPBI)**:
   - Draft incident record in `/admin/breach-register` detailing that credentials were encrypted with AES-256-GCM and purged upon detection before any unauthorized messages could be dispatched.

---

## 5. Regulatory Intimation Templates

### Template A: Notice to Data Protection Board of India (DPBI)
*(Generated dynamically in `/admin/breach-register`)*
```text
FORM OF INTIMATION OF PERSONAL DATA BREACH
TO THE DATA PROTECTION BOARD OF INDIA
(Under Section 8(6) of the Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025)

1. DATA FIDUCIARY DETAILS:
- Legal Entity: PayTrail Technologies Private Limited (Placeholder - Requires Legal Review)
- Registered Office: Bangalore, Karnataka, India
- Grievance Redressal Officer / DPO: K. K. Mah <grievance@notifications.paytrail.today>

2. INCIDENT IDENTIFIER & TIMELINE:
- Incident Code: [INCIDENT_CODE]
- Severity Classification: [SEV-1 / SEV-2]
- Time of Identification / Detection: [DETECTED_AT]
- Time of Containment: [CONTAINED_AT]

3. NATURE AND SCOPE OF PERSONAL DATA BREACH:
- Description: [ROOT_CAUSE]
- Categories of Personal Data Impacted: [DATA_CATEGORIES]
- Estimated Number of Affected Data Principals: [AFFECTED_COUNT]

4. TECHNICAL & ORGANIZATIONAL SAFEGUARDS ADOPTED:
- Immediate Containment Measures: [CONTAINMENT_ACTIONS]
- Remedial & Preventive Safeguards: [DECISIONS]

5. REMEDIAL GUIDANCE FOR DATA PRINCIPALS:
- Recommended advice provided to affected users regarding mitigation.

6. DECLARATION:
- Verified by Data Fiduciary Authorized Signatory: [PENDING OWNER SIGN-OFF]
```

### Template B: Notice to Affected Data Principals (Users)
```text
IMPORTANT SECURITY NOTICE CONCERNING YOUR PERSONAL DATA
PAYTRAIL DATA PROTECTION TEAM

Dear Creator / Partner,

We are writing to inform you about a security incident that may have involved some of your personal data on PayTrail. Protecting your information and maintaining transparency is our statutory duty under India's Digital Personal Data Protection Act, 2023.

WHAT HAPPENED?
On [DETECTED_AT], our security monitoring identified [TITLE]. Our security team contained the incident on [CONTAINED_AT].

WHAT DATA WAS INVOLVED?
According to our forensic review, the following categories of information were potentially exposed:
[DATA_CATEGORIES]

WHAT ACTIONS WE HAVE TAKEN:
[CONTAINMENT_ACTIONS]

WHAT YOU SHOULD DO:
1. Review your recent invoices, payment reminders, and bank receipts for any unusual activity.
2. If you notice any suspicious communication purporting to be from PayTrail, verify the sender domain. PayTrail will NEVER request your UPI PIN or banking passwords.
3. You can review and manage your privacy rights at any time in your logged-in Privacy Center (https://paytrail.today/privacy-center).

WHO TO CONTACT:
PayTrail Grievance Redressal Officer
Email: grievance@notifications.paytrail.today
Address: Bangalore, Karnataka, India
```

### Template C: CERT-In Incident Reporting Template (6-Hour Mandate)
```text
CYBER SECURITY INCIDENT REPORT TO CERT-IN
Reporting Timeline: Within 6 hours of confirmation (Directions under Sec 70B IT Act)

1. Name of Reporting Organization: PayTrail Technologies Private Limited
2. Contact Person / Role: Owner / Lead Security Engineer <owner@paytrail.today>
3. Nature / Type of Incident: [SEVERITY] - [TITLE]
4. Date and Time of Incident Detection: [DETECTED_AT]
5. Impacted Assets / URLs: https://paytrail.today / Supabase Infrastructure
6. Brief Description: [ROOT_CAUSE]
7. Containment Measures Executed: [CONTAINMENT_ACTIONS]
8. Number of Affected Systems / Users: [AFFECTED_COUNT]
9. Log Data / Forensic Preservation: Preserved in read-only audit archive.
```

---

## 6. Tabletop Simulation Drills

PayTrail conducts periodic simulated breach drills to test detection, containment, and notification readiness. Tabletop drills:
- Are marked with `is_drill = true` in the breach register.
- Automatically prefix all draft notices with `[EXERCISE / TABLETOP SIMULATION ONLY]`.
- Trigger owner alerts to verify dispatch pathways without disturbing users or external authorities.
