# PayTrail Personal Data Inventory & Data Map (DPDP Phase 0 Audit)

> **Document Version:** 1.0.0 (Phase 0 Baseline Audit)  
> **Applicable Regulation:** Digital Personal Data Protection Act, 2023 (DPDP Act, 2023) & DPDP Rules, 2025  
> **Target Status:** Designed to Support DPDP Act, 2023 Compliance  
> **Notice:** *AUDIT REPORT ONLY — NOT LEGAL ADVICE.*

---

## 1. Executive Summary of Personal Data Footprint

PayTrail operates as a **Data Fiduciary** for Indian content creators and businesses. It also processes personal data of third parties (brand contacts and client finance managers) entered directly by creators to facilitate invoice tracking and milestone payment reminders.

### Key Metrics:
- **Total Database Tables Audited:** 37 tables
- **Storage Buckets Audited:** 1 private bucket (`invoices`)
- **Data Subject Classes:**
  1. **Creator / Registered User:** Creators signing up for invoicing and payment tracking.
  2. **Brand Contact (Third Party):** Corporate/agency representatives whose details are entered by creators.
  3. **Payer / Brand Sponsor:** Payers viewing invoices or completing payments.
  4. **Public Visitor:** Individuals submitting contact forms or accessing public tools.

---

## 2. Personal Data Field-by-Field Inventory Table

| # | Location | Data Subject | Category | Purpose | Source | Assumed Legal Basis | Access Roles | Encryption / Masking | Retention Today | Data Minimisation Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `profiles.id` | User | Identity | Unique account identifier | System (UUID v4) | Contractual Necessity | User, Admin, Supabase | Plaintext (UUID) | Duration of account | **Essential** |
| 2 | `profiles.full_name` | User | Identity | Legal name for tax invoicing and account identity | User entered | Contractual Necessity | User, Brand Contact (on invoice), Admin | Plaintext | Duration of account | **Essential** |
| 3 | `profiles.handle` | User | Identity / Profile | Public URL handle (`paytrail.online/u/{handle}`) | User entered | Consent | Public, User, Admin | Plaintext | Duration of account | **Essential** |
| 4 | `profiles.business_name` | User | Commercial | Legal/trade name printed on tax invoices | User entered | Contractual Necessity | User, Brand Contact (on invoice), Admin | Plaintext | Duration of account | **Essential** |
| 5 | `profiles.pan` | User | Statutory Tax | Section 194J/194C TDS deduction & GST compliance | User entered | Legal Obligation (Income Tax Act) | User, Brand Contact (on invoice), Admin (Masked) | **Encrypted** (AES-256-GCM) | Duration of account + statutory tax window | **Essential** (Statutory) |
| 6 | `profiles.gstin` | User | Statutory Tax | GST calculation and tax invoice compliance | User entered | Legal Obligation (CGST Act) | User, Brand Contact (on invoice), Admin (Masked) | **Encrypted** (AES-256-GCM) | Duration of account + statutory tax window | **Essential** (Statutory) |
| 7 | `profiles.address` | User | Identity / Tax | Business address printed on B2B invoices | User entered | Contractual Necessity | User, Brand Contact (on invoice), Admin | Plaintext | Duration of account | **Essential** |
| 8 | `profiles.upi_id` | User | Financial | Payout destination for brand settlements | User entered | Contractual Necessity | User, Brand Contact (on invoice), Admin | Plaintext | Duration of account | **Essential** |
| 9 | `profiles.bank_details` | User | Financial | Bank account, IFSC, and beneficiary name for payouts | User entered | Contractual Necessity | User, Brand Contact (on invoice), Admin (Masked) | **Encrypted** (AES-256-GCM) | Duration of account | **Essential** |
| 10 | `profiles.whatsapp_number_encrypted` | User | Communication | WhatsApp reminder engine & voice note deal logging | User entered | Consent | User, Meta WABA, Admin | **Encrypted** (AES-256-GCM) | Duration of account | **Essential** (Optional feature) |
| 11 | `profiles.whatsapp_number_hash` | User | Technical | Blind lookup for webhook deal routing | System (HMAC-SHA256) | Legitimate Use | System only | **Hashed** (HMAC-SHA256) | Duration of account | **Essential** |
| 12 | `contacts.name` | Brand Contact | Identity (Third Party) | Addressing payment reminder notices | Creator entered | Unknown / Creator Responsibility | Creator, Admin, Resend, Meta | Plaintext | Until deleted by Creator | **Needs Review** (Notice required) |
| 13 | `contacts.email` | Brand Contact | Communication (Third Party) | Sending automated payment follow-ups & invoice links | Creator entered | Unknown / Creator Responsibility | Creator, Admin, Resend | Plaintext | Until deleted by Creator | **Needs Review** (Notice required) |
| 14 | `contacts.phone` | Brand Contact | Communication (Third Party) | WhatsApp automated payment reminders | Creator entered | Unknown / Creator Responsibility | Creator, Admin, Meta WABA | Plaintext | Until deleted by Creator | **Needs Review** (Notice required) |
| 15 | `contacts.role` | Brand Contact | Employment (Third Party) | Filtering finance vs marketing vs manager contacts | Creator entered | Legitimate Use | Creator, Admin | Plaintext | Until deleted by Creator | **Essential** |
| 16 | `deals.campaign_name` | User / Brand | Commercial | Tracking commercial agreements | Creator entered | Contractual Necessity | Creator, Admin | Plaintext | Until deleted by Creator | **Essential** |
| 17 | `deals.deliverables` | User / Brand | Commercial | Scope of creator engagement | Creator entered | Contractual Necessity | Creator, Admin | Plaintext | Until deleted by Creator | **Essential** |
| 18 | `deals.notes` | User / Brand | Commercial | Private notes regarding deal negotiations | Creator entered | Contractual Necessity | Creator only | Plaintext | Until deleted by Creator | **Essential** |
| 19 | `invoices.invoice_number` | User / Brand | Financial | Unique statutory tax invoice serial number | System generated | Legal Obligation (CGST Act) | Creator, Brand Contact, Admin | Plaintext | Mandatory Tax Retention | **Essential** (Statutory) |
| 20 | `invoices.line_items` | User / Brand | Financial | Itemized deliverables, rates, and values | Creator entered | Contractual Necessity | Creator, Brand Contact, Admin | Plaintext | Mandatory Tax Retention | **Essential** (Statutory) |
| 21 | `invoices.pdf_url` | User / Brand | Financial Document | Storage URI of rendered tax invoice PDF | System generated | Legal Obligation | Creator, Brand Contact (via token) | Signed URL / Private Bucket | Mandatory Tax Retention | **Essential** (Statutory) |
| 22 | `storage.invoices` (Bucket) | User / Brand | Financial Document | Rendered PDF files containing name, PAN, bank details | System generated | Legal Obligation | Creator, Authenticated Brand Portal | Private bucket, RLS protected | Mandatory Tax Retention | **Essential** (Statutory) |
| 23 | `audit_log.user_id` | User | Security Audit | Tracking security and administrative actions | System generated | Legal Obligation (Security Safeguards) | Owner-Admin only | Plaintext (UUID) | 180 days (Policy default) | **Essential** |
| 24 | `audit_log.ip_address` | User | Technical Identifier | Forensic security tracing and fraud defense | System derived | Legal Obligation (Security Safeguards) | Owner-Admin only | **PLAINTEXT (Unmasked)** | 180 days | **Needs Remediation** (Salted Hash proposed) |
| 25 | `audit_log.user_agent` | User | Technical Identifier | Identifying client browser/device for anomalies | System derived | Legal Obligation (Security Safeguards) | Owner-Admin only | Plaintext | 180 days | **Essential** |
| 26 | `audit_log.metadata` | User / Brand | Telemetry | Contextual details of data mutation | System generated | Legal Obligation (Security Safeguards) | Owner-Admin only | JSON (Partially redacted) | 180 days | **Needs Review** (Strict PII scrubbing) |
| 27 | `admin_blocked_attempts.ip_address` | Visitor | Technical Identifier | Detecting stealth 404 admin probing | System derived | Security Safeguard / Defense | Owner-Admin only | **PLAINTEXT (Unmasked)** | Indefinite | **Needs Remediation** (Salted Hash & TTL) |
| 28 | `support_inquiries.name` | Visitor / User | Identity | Responding to customer support requests | Visitor entered | Consent | Support Staff / Owner, Resend | Plaintext | Indefinite | **Needs TTL** (e.g. 90 days after close) |
| 29 | `support_inquiries.email` | Visitor / User | Communication | Email address for ticket resolution | Visitor entered | Consent | Support Staff / Owner, Resend | Plaintext | Indefinite | **Needs TTL** (e.g. 90 days after close) |
| 30 | `support_inquiries.message` | Visitor / User | Communication | User inquiry content | Visitor entered | Consent | Support Staff / Owner | Plaintext | Indefinite | **Needs TTL** (e.g. 90 days after close) |
| 31 | `creator_whatsapp_accounts.phone` | User | Communication | Phone number for voice logging & bot alerts | User entered | Consent | User, Meta Graph API | Plaintext (E.164) | Until account unlinked | **Needs Encryption** (AES-256-GCM) |
| 32 | `whatsapp_deal_sessions.phone` | User | Communication | Identifying creator sending WhatsApp voice deal | Meta Webhook | Consent | System, Creator | Plaintext (E.164) | 24 hours (TTL enforced) | **Essential** |
| 33 | `whatsapp_deal_sessions.transcript_snippet` | User / Brand | Voice Data | Extracted deal speech text (200 chars max) | Gemini AI | Consent | System, Creator | Plaintext snippet | 24 hours (TTL enforced) | **Essential** (Audio binary discarded) |
| 34 | `invoice_portal_activities.ip_hash` | Payer | Technical Identifier | Forensic approval logging for invoice settlement | System derived | Legitimate Use | Creator, Admin | **Hashed** (SHA-256) | Duration of invoice | **Essential** |
| 35 | `creator_waba_connections.encrypted_access_token` | User | Security Credential | Meta Cloud API System User token for reminders | User entered | Consent | System, Meta API | **Encrypted** (AES-256-GCM) | Until disconnected | **Essential** |
| 36 | `whatsapp_reminder_logs.recipient_phone` | Brand Contact | Communication (Third Party) | WhatsApp message delivery tracking | Creator entered | Legitimate Use | Creator, Admin, Meta | Plaintext (E.164) | Duration of deal | **Needs Review** (Masked after dispatch) |
| 37 | `whatsapp_reminder_logs.recipient_name` | Brand Contact | Identity (Third Party) | Message personalization verification | Creator entered | Legitimate Use | Creator, Admin | Plaintext | Duration of deal | **Essential** |
| 38 | `billing_profiles.full_name` | User | Commercial / Billing | Invoicing creator for PayTrail Pro subscription | User entered | Contractual Necessity | Creator, Razorpay, Admin | Plaintext | Statutory Tax Window | **Essential** (Statutory) |
| 39 | `billing_profiles.email` | User | Commercial / Billing | Dispatching Razorpay payment receipts | User entered | Contractual Necessity | Creator, Razorpay, Resend | Plaintext | Statutory Tax Window | **Essential** (Statutory) |
| 40 | `billing_profiles.phone` | User | Commercial / Billing | Billing communication | User entered | Contractual Necessity | Creator, Razorpay, Admin | Plaintext | Statutory Tax Window | **Essential** (Statutory) |
| 41 | `billing_profiles.billing_address` | User | Commercial / Billing | State / address for GST place of supply derivation | User entered | Legal Obligation (GST Act) | Creator, Razorpay, Admin | Plaintext | Statutory Tax Window | **Essential** (Statutory) |
| 42 | `billing_profiles.gstin` | User | Commercial / Tax | B2B GST credit claim for subscription fee | User entered | Legal Obligation (GST Act) | Creator, Razorpay, Admin | Plaintext | Statutory Tax Window | **Essential** (Statutory) |
| 43 | `subscriptions.razorpay_customer_id` | User | Financial Identifier | Gateway tokenized customer reference | Razorpay API | Contractual Necessity | System, Razorpay, Admin | Plaintext | Duration of subscription | **Essential** |
| 44 | `email_log.recipient_email` | Brand Contact / User | Communication | Idempotency log for email dispatch | System derived | Legitimate Use | System, Admin | Plaintext | 90 days | **Essential** |
| 45 | `whatsapp_verifications.number_encrypted` | User | Security / Identity | Temporary phone number verification | User entered | Consent | System | **Encrypted** (AES-256-GCM) | 10 minutes (TTL enforced) | **Essential** |
| 46 | `client-storage.paytrail_locale` | Visitor / User | Preference | UI language selection (`en`, `hi`, `hinglish`) | User selected | Legitimate Use | Browser / Client only | Plaintext (`localStorage` + Cookie) | 1 year | **Essential** |
| 47 | `client-storage.theme` | Visitor / User | Preference | Light / dark mode selection | User selected | Legitimate Use | Browser / Client only | Plaintext (`localStorage`) | Persistent | **Essential** |
| 48 | `sentry.telemetry` (EU Cloud) | User | Diagnostic Error | Application crash reports | System derived | Legitimate Use | Sentry (Germany EU) | **Scrubbed** (All PII & credentials denied) | 30 days | **Essential** |
| 49 | `whatsapp_connections.phone_number_id` | User | Technical Identifier | Meta WhatsApp Business phone number identifier | User entered | Consent | User, Meta Graph API, Admin | Plaintext | Until disconnected | **Essential** |
| 50 | `whatsapp_connections.waba_id` | User | Technical Identifier | Meta WhatsApp Business Account ID | User entered | Consent | User, Meta Graph API, Admin | Plaintext | Until disconnected | **Essential** |
| 51 | `whatsapp_connections.display_phone_number` | User | Communication / Sender Identity | Creator registered business WhatsApp number | User entered | Consent | User, Brand Contact, Admin | Plaintext (Masked in Admin UI) | Until disconnected | **Essential** |
| 52 | `whatsapp_connections.verified_name` | User | Identity | Meta-verified business display name | Meta Graph API | Consent | User, Brand Contact, Admin | Plaintext | Until disconnected | **Essential** |
| 53 | `whatsapp_connections.consent_acknowledged_at` | User | Consent Record | Section 6 statutory consent timestamp for third-party reminders | User entered | Consent | System, Admin | Plaintext (ISO Timestamp) | Until account deleted | **Essential** (Compliance) |
| 54 | `whatsapp_connection_secrets.encrypted_access_token` | User | Security Credential | Permanent Meta System User Token for utility reminders | User entered | Consent | `service_role` only (Zero client access) | **Encrypted** (AES-256-GCM) | Until disconnected or rotated | **Essential** (Credential) |
| 55 | `whatsapp_connection_secrets.encrypted_app_secret` | User | Security Credential | Meta App Secret for inbound webhook signature verification | User entered | Consent | `service_role` only (Zero client access) | **Encrypted** (AES-256-GCM) | Until disconnected or rotated | **Essential** (Credential) |
| 56 | `whatsapp_connection_secrets.webhook_verify_token` | User | Security Credential | Constant-time handshake verification token | System generated | Consent | `service_role` only (Zero client access) | Plaintext (Random Hex) | Until disconnected | **Essential** (Technical) |
| 57 | `whatsapp_reminder_logs.connection_id` | User | Technical Reference | Foreign key reference to `whatsapp_connections.id` | System generated | Legitimate Use | Creator, Admin | Plaintext (UUID) | Duration of deal | **Essential** |
| 58 | `whatsapp_reminder_logs.cost_type` | User | Commercial / Billing | Direct Meta billing vs platform attribution (`creator_direct`) | System generated | Legitimate Use | Creator, Admin | Plaintext | Duration of deal | **Essential** |
| 59 | `global_suppression_list.identifier_hash` | Brand Contact / Creator | Technical Identifier | Salted blind index of opted-out phone numbers and emails | Inbound STOP / User Opt-Out | Statutory Duty (Sec 6 & 12) | System only | **Hashed** (HMAC-SHA256) | Permanent suppression | **Essential** |

---

## 3. Data Minimisation & Remediation Flags

1. **`audit_log.ip_address` & `admin_blocked_attempts.ip_address`:**
   - *Current State:* Stored as raw IPv4/IPv6 strings.
   - *DPDP Analysis:* Raw IP addresses constitute digital identifiers. Because PayTrail retains audit logs for 180 days, storing raw IPs without a hashing salt creates unnecessary breach blast-radius.
   - *Proposed Remediation:* Replace with salted cryptographic HMAC hash `hmac_sha256(ip, salt)` while preserving autonomous subnet/country geo-lookup.
2. **`contacts` (Third-Party Brand Reps):**
   - *Current State:* Creators enter external brand managers' personal emails and direct phone numbers without a formal declaration or consent verification.
   - *DPDP Analysis:* Under Section 6 and Section 4 of DPDP Act 2023, personal data may only be processed for a lawful purpose for which consent has been given or for certain legitimate uses.
   - *Proposed Remediation:* Require an explicit affirmative warranty from the creator at contact creation, include a clear sender identification footer in all notices, and build a public suppression portal (`/data-request`).
3. **`support_inquiries` Table:**
   - *Current State:* Contact form inquiries are retained indefinitely with name, email, and message.
   - *Proposed Remediation:* Implement an automatic retention cleanup job archiving/deleting inquiries older than 90 days.

---

## 4. Processing Flows & Data Lineage

### Flow 1: Creator Signup & Authentication
- **Pathways:** Email/Password (Supabase Auth) and Google OAuth (`/api/auth/callback`).
- **Data Ingress:** `email`, password (salted/hashed in Supabase), `full_name`, `avatar_url` (from Google OAuth).
- **Processing & Storage:** Stored in `auth.users` and initialized into `public.profiles` in Supabase (AWS Mumbai `ap-south-1`).
- **Client Artifacts:** `sb-*-auth-token` session cookies (HttpOnly, Secure, SameSite=Lax).
- **Sub-processors Involved:** Supabase (Auth/DB), Google (OAuth IdP).

### Flow 2: Creator Profile Onboarding & Tax Settings
- **Pathways:** `/onboarding` and `/settings`.
- **Data Ingress:** `full_name`, `handle`, `business_name`, `address`, `pan`, `gstin`, `upi_id`, `bank_details`.
- **Transformation:** Statutory tax identifiers (`pan`, `gstin`) and bank credentials (`bank_details`) are encrypted using authenticated AES-256-GCM (`lib/security/encryption.ts`) prior to SQL persistence.
- **Storage:** `public.profiles`.
- **Sub-processors Involved:** Supabase (PostgreSQL).

### Flow 3: Deals & Deliverables Lifecycle
- **Pathways:** `/deals`, `/deals/new`, `/deals/[id]`.
- **Data Ingress:** Deal title, brand name, scope/deliverables, agreed commercial value, payment milestones.
- **Storage:** `public.deals`, `public.deal_deliverables`. Strictly isolated by Supabase Row Level Security (`auth.uid() = user_id`).
- **Sub-processors Involved:** Supabase.

### Flow 4: Tax Invoice Generation & Storage
- **Pathways:** `/invoices/create`, `/invoices/[id]`.
- **Data Ingress:** Creator profile snapshot (Name, encrypted PAN, GSTIN, address, bank/UPI), Brand entity name, Brand contact person name/email/phone, milestone deliverables, amounts.
- **Processing:** Generated server-side into a formal GST-compliant PDF (`invoices.pdf_url`). Stored in private Supabase Storage bucket `invoices`.
- **Access Control:** Storage bucket is private; files are fetched strictly via short-lived signed URLs (15-minute TTL) or verified tokenized guest access.
- **Sub-processors Involved:** Supabase Storage.

### Flow 5: Payment Follow-ups & Bring-Your-Own WhatsApp Reminders
- **Pathways:** Daily automated cron (`/api/cron/reminders`), daily connection health check (`/api/cron/whatsapp-health`), and dynamic per-connection webhooks (`/api/webhooks/whatsapp/[connectionId]`).
- **Data Dispatched:** Brand contact `name`, `email`, `phone`, creator business name, outstanding milestone amount, signed invoice link.
- **Bring-Your-Own WhatsApp Architecture:**
  - Creators connect their own Meta WhatsApp Business Account (WABA) credentials via `Settings > Integrations > WhatsApp`.
  - Utility reminder templates (`pt_rem_upcoming_due`, `pt_rem_due_today`, `pt_rem_overdue_first`, `pt_rem_overdue_second`) are dispatched from the creator's registered business number and billed directly by Meta Platforms to the creator (`cost_type: 'creator_direct'`).
  - **Secret Storage Isolation:** API tokens and App Secrets are stored in `whatsapp_connection_secrets` with zero client-role privileges, encrypted with AES-256-GCM. Public metadata (`whatsapp_connections`) exposes only status, display phone number, and quality rating.
  - **DPDP Section 6 Opt-Out Compliance:** Inbound "STOP" keywords immediately halt WhatsApp reminders and add the phone hash to `global_suppression_list`. Inbound "START" restores opt-in status.
  - **Fail-Safe Email Fallback:** Email reminders via Resend (`api.resend.com`) serve as the default baseline. If a creator has no WABA connection, exceeds monthly quota, or Meta access token is revoked, reminders seamlessly dispatch via email so brand follow-ups are never interrupted.
- **Sub-processors Involved:** Meta Platforms Inc / Meta Platforms Ireland (WhatsApp Cloud API v22.0), Resend (Email), Vercel (Cron triggers), Orkes Cloud (Conductor telemetry).

### Flow 6: WhatsApp Voice Deal Logging & Conversational Webhook
- **Pathways:** `/api/whatsapp/webhook` (Meta Graph API).
- **Data Ingress:** Incoming audio voice notes or text messages from creators.
- **Routing:** Sender phone verified against blinded HMAC-SHA256 hash (`profiles.whatsapp_number_hash`).
- **AI Processing:** Voice audio stream downloaded from Meta CDN, sent to Google Gemini API (`models/gemini-2.5-flash`) for deal extraction.
- **Minimisation:** Raw audio buffer is discarded from memory immediately after transcription. Only a temporary 200-character snippet is cached in `whatsapp_deal_sessions` with an automatic 24-hour TTL.
- **Sub-processors Involved:** Meta Platforms, Google (Gemini API).

### Flow 7: PayTrail Pro Subscription Billing
- **Pathways:** `/pricing`, `/settings/billing`, `/api/billing/webhook`.
- **Data Ingress:** Creator `full_name`, `email`, `phone`, `billing_address`, `gstin`.
- **Processing:** Passed to Razorpay to instantiate subscription contracts. Webhooks verified with HMAC-SHA256 signature verification.
- **Storage:** Tokenized references (`razorpay_customer_id`, `razorpay_subscription_id`) stored in `subscriptions` and `billing_profiles`.
- **Sub-processors Involved:** Razorpay Software Pvt Ltd (Bangalore, India).

### Flow 8: Contact & Support Inquiries
- **Pathways:** `/contact`, `/api/support`.
- **Data Ingress:** Visitor `name`, `email`, `message`, Cloudflare Turnstile token.
- **Defense:** Rate-limited via Upstash Redis; bot-checked via Cloudflare Turnstile.
- **Storage:** Persisted in `support_inquiries`; notification dispatched to administrator via Resend.
- **Sub-processors Involved:** Cloudflare (Turnstile), Upstash (Redis), Resend, Supabase.

### Flow 9: Viral Studio AI Creative Generation
- **Pathways:** `/studio/hooks`, `/studio/captions`, `/studio/scripts`.
- **Data Ingress:** Creative prompt parameters (`niche`, `topic`, `tone`, target audience).
- **Privacy Analysis:** **Zero personal data transmitted.** Prompts contain only content strategy instructions.
- **Sub-processors Involved:** Google (Gemini API).

### Flow 10: Free Calculator & Generator Tools
- **Pathways:** `/tools/invoice-generator`, `/tools/rate-card`, `/tools/tds-calculator`, `/tools/gst-calculator`.
- **Processing:** Processed client-side in the user's browser. No personal data transmitted or persisted on PayTrail servers.

### Flow 11: Public Creator Profiles
- **Pathways:** `paytrail.online/u/{handle}`.
- **Data Exposed:** Public business name, portfolio links, service rate cards. Tax IDs (PAN/GSTIN) and banking details are completely stripped from public rendering.

### Flow 12: Brand Invoice Approval Portal
- **Pathways:** `/portal/invoice/[token]`.
- **Data Ingress:** Milestone approval acknowledgement, payment reference transaction ID, payment proof receipt upload.
- **Telemetry:** Activity logged in `invoice_portal_activities` using cryptographically hashed IP (`ip_hash`).

### Flow 13: Owner-Only Administration & Audit Logging
- **Pathways:** `/admin/*`, `/api/admin/*`.
- **Authentication:** Protected by `ADMIN_SECRET` / `x-admin-key`, session cookie, and owner email verification.
- **Audit:** Security events recorded in `audit_log` with user agent, action code, timestamp, and IP address.

