# Technical & Organizational Security Measures Pack (DPDP Act, 2023 Sec 8(5))

> **Status**: Verified Technical Implementation Pack  
> **Target Statute**: Section 8(5) of the Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025  
> **Product**: PayTrail SaaS (`paytrail.today`)  
> **Scope**: Cryptographic architecture, tenant isolation, access controls, network safeguards, auditing, and operational verification  
> **Last Verification Run**: 2026-11-28  

---

## 1. Statutory Obligation Overview
Section 8(5) of the DPDP Act, 2023 mandates that every Data Fiduciary:
> *"shall protect personal data in its possession or under its control, including in respect of any processing undertaken by it or on its behalf by a data processor, by taking reasonable security safeguards to prevent personal data breach."*

This document provides technical evidence, test results, and operational SOPs proving reasonable security safeguards are deployed across PayTrail.

---

## 2. Cryptographic Safeguards

### 2.1 Encryption in Transit
- **Implementation**: Forced TLS 1.3 / TLS 1.2 across all endpoints (`https://paytrail.today`). HTTP Strict Transport Security (HSTS) enforced in `next.config.mjs` / Edge headers (`max-age=63072000; includeSubDomains; preload`).
- **External Webhooks**: Incoming webhooks from Razorpay and Meta WhatsApp Cloud API are signed via HMAC-SHA256 (`x-razorpay-signature` and `x-hub-signature-256`) and validated using `crypto.timingSafeEqual` in [lib/security/webhooks.ts](file:///d:/paytrail/lib/security/webhooks.ts).
- **Evidence**: Verified in test suite [lib/security/webhooks.test.ts](file:///d:/paytrail/lib/security/webhooks.test.ts) (5/5 PASS).

### 2.2 Encryption at Rest (Volume Level)
- **Database & Storage**: Managed by Supabase (PostgreSQL 15 on AWS/GCP ap-south-1). Underlying EBS volumes encrypted with AES-256 (AWS KMS-managed keys).
- **Verification Status**: `UNVERIFIED` (Requires owner confirmation in Supabase infrastructure console; see Owner Checklist in Section 10).

### 2.3 Field-Level Authenticated Encryption (Application Layer)
- **Implementation**: [lib/security/encryption.ts](file:///d:/paytrail/lib/security/encryption.ts) implements symmetric authenticated encryption using `aes-256-gcm`.
  - Key: 256-bit cryptographic key derived from `ENCRYPTION_KEY` environment secret.
  - IV: Cryptographically secure 96-bit unique IV (`crypto.randomBytes(12)`) per encryption operation.
  - Tag: 128-bit authentication tag appended to payload (`v1:<iv>:<tag>:<ciphertext>`).
  - Key Revocation Guard: Hard-coded detection of known revoked/compromised keys (`COMPROMISED_ENCRYPTION_KEY_SHA256`), failing closed if booted in production.
- **Fields Encrypted at Rest**:
  - `profiles.pan` (Permanent Account Number)
  - `profiles.gstin` (Goods and Services Tax ID)
  - `profiles.bank_details` (Account number, IFSC, beneficiary name serialized as encrypted JSON)
  - `creator_whatsapp_accounts.encrypted_access_token`
  - `statutory_tax_archives.creator_pan_encrypted`
- **Evidence**: Verified in [lib/security/encryption.test.ts](file:///d:/paytrail/lib/security/encryption.test.ts) (10/10 PASS).

---

## 3. Data Isolation & Tenant Access Control (Row Level Security)

### 3.1 Multi-Tenant Isolation
- **Architecture**: Row Level Security (RLS) is active on **all 38 tables** in the public schema. Every user query operates within `auth.uid() = user_id`.
- **Fail-Closed Default**: Tables explicitly deny anonymous, client-side, and cross-tenant queries.
- **Service Client Confinement**: The Supabase service role (`createServiceClient()`) is strictly restricted to server actions and cron routines requiring escalated permissions (e.g. daily reminder dispatches, erasure cascade execution).
- **Evidence**: Verified in [test/two-user-isolation.test.ts](file:///d:/paytrail/test/two-user-isolation.test.ts) (8/8 PASS) and [test/route-access-matrix.test.ts](file:///d:/paytrail/test/route-access-matrix.test.ts) (50/50 PASS).

---

## 4. Owner-Only Administration & Access Controls

### 4.1 Owner Singleton Architecture
- **Implementation**: Single-owner authorization model enforced in [lib/security/owner.ts](file:///d:/paytrail/lib/security/owner.ts). Non-owners requesting `/admin` receive an indistinguishable HTTP 404 rewrite (`notFound()`) to prevent reconnaissance and endpoint discovery.
- **Multi-Factor Authentication (AAL2)**: Admin session requires fresh multi-factor verification (`/admin/verify-mfa`). Admin cookies are encrypted and sealed with an HMAC signature (`lib/security/admin-session.ts`).
- **Evidence**: Verified in [test/admin-stealth-404.test.ts](file:///d:/paytrail/test/admin-stealth-404.test.ts) (10/10 PASS) and [test/admin-security-comprehensive.test.ts](file:///d:/paytrail/test/admin-security-comprehensive.test.ts) (10/10 PASS).

### 4.2 Data Masking in Administrative Views
- **Customer Coordinates**: Financial coordinates (PAN, Bank Account Numbers, UPI IDs) are masked (`maskPan`, `maskBankAccount`, `maskUpi`) in administrative displays. Decryption is gated behind explicit just-in-time reason prompts (`adminCustomerReasonSchema`) that append audit entries.

---

## 5. Denial-of-Service & Rate Limiting

### 5.1 Distributed Sliding Window Protection
- **Implementation**: [lib/security/ratelimit.ts](file:///d:/paytrail/lib/security/ratelimit.ts) powered by Upstash Redis.
- **Fail-Closed Semantics**: If Redis is unreachable in production on sensitive auth or payment endpoints, requests fail closed (`500 Service Unavailable`) rather than bypassing rate checks.
- **Perimeter Thresholds**:
  - Authentication (`/api/auth/*`): 5 requests / 60 seconds.
  - Payment Reminders: 10 dispatches / 60 seconds.
  - Invoices: 20 creations / 60 seconds.
  - Public Data Request Portal (`/data-request`): 3 requests / 300 seconds per IP and identifier hash.
- **Cloudflare Turnstile**: Zero-friction bot challenge guarding public data requests and contact inquiries.
- **Evidence**: Verified in [lib/security/ratelimit.test.ts](file:///d:/paytrail/lib/security/ratelimit.test.ts) (15/15 PASS) and [test/abuse-cors-headers.test.ts](file:///d:/paytrail/test/abuse-cors-headers.test.ts) (4/4 PASS).

---

## 6. Logging, Telemetry, and PII Scrubbing

### 6.1 Application Logger
- **Implementation**: [lib/logger.ts](file:///d:/paytrail/lib/logger.ts) sanitizes log objects, stripping keys matching `GENERIC_SECRET_KEY_NAMES` (passwords, tokens, cookies, PAN, GSTIN, UPI, brand contact phone/email).

### 6.2 Sentry Telemetry Scrubber
- **Implementation**: [lib/security/sentry-scrubber.ts](file:///d:/paytrail/lib/security/sentry-scrubber.ts) sanitizes Sentry error events:
  - Query parameters matching `SENSITIVE_QUERY_KEYS` are redacted.
  - Request headers (`authorization`, `cookie`, `x-hub-signature-256`) are wiped.
  - User objects retain only pseudonymous identifiers (`id`), stripping raw IP addresses and email coordinates.
- **Evidence**: Verified in [lib/security/sentry-scrubber.test.ts](file:///d:/paytrail/lib/security/sentry-scrubber.test.ts) (6/6 PASS).

---

## 7. Security Alerting Matrix

PayTrail dispatches real-time security alerts to the Data Fiduciary owner via Resend email and WhatsApp ([lib/security/admin-alerts.ts](file:///d:/paytrail/lib/security/admin-alerts.ts)):

| Trigger Event | Severity | Alert Channel | Throttling Window |
| :--- | :--- | :--- | :--- |
| **Failed Admin Authentication** | HIGH | Email + WhatsApp | 15-minute sliding aggregation |
| **Unauthorized Access Attempt** | HIGH | Email + WhatsApp | 15-minute sliding aggregation |
| **Kill Switch Armed / Disarmed** | CRITICAL | Email + WhatsApp | Immediate (Zero delay) |
| **Rate Limiter Outage / Bypass Attempt** | CRITICAL | Email + WhatsApp | Immediate |
| **Webhook Signature Mismatch (Repeated)** | MEDIUM | Sentry + Logger | In-memory count threshold |
| **DPDP Breach Incident Registered** | CRITICAL / HIGH | Email + WhatsApp | Immediate dispatch |

---

## 8. Vulnerability Management & Dependency Auditing

### 8.1 Automated Secret Scanning
- **Script**: `npm run security:scan-secrets` (`scripts/scan-secrets.mjs`) scans all 513 tracked repository files against patterns for Supabase keys, Razorpay secrets, Meta tokens, Resend keys, and RSA private keys.
- **Latest Result**: `[SECRET SCAN PASSED] Scanned 513 tracked file(s) with 0 secret leaks.`

### 8.2 Dependency Audit
- **Command**: `npm audit --audit-level=high`
- **Latest Result**: `0 vulnerabilities` of high or critical severity. (10 moderate development-only AST parser vulnerabilities in `minimatch` via `eslint` CLI; zero production runtime exposure).

---

## 9. Backups and Business Continuity

- **Database Backups**: Supabase automated daily snapshots with Point-In-Time-Recovery (PITR) WAL archiving.
- **Retention Period**: 7 days (Free/Pro tier default) or 30 days (Enterprise).
- **Verification Status**: `UNVERIFIED` (Requires manual test restore by owner in Supabase staging environment).

---

## 10. Manual Steps for Owner (Cloud Consoles)

The following external platform configurations cannot be validated via local code inspection and must be verified by the owner:

- [ ] **Supabase Physical Backup Verification**:
  1. Navigate to *Supabase Dashboard* -> *Settings* -> *Database* -> *Backups*.
  2. Confirm Point-in-Time Recovery (PITR) is enabled.
  3. Perform a test restore of a staging backup to a secondary project once per quarter.
- [ ] **Vercel DDoS Mitigation & Firewall**:
  1. Open *Vercel Dashboard* -> *Security* -> *Attack Mode*.
  2. Confirm automated DDoS mitigation is enabled.
- [ ] **Cloudflare / Domain DNSSEC**:
  1. Verify DNSSEC is enabled on the domain registrar (`paytrail.today`).
- [ ] **Multi-Factor Authentication (MFA)**:
  1. Ensure 2FA is active on the owner account across Supabase, Vercel, Resend, Razorpay, Meta Developer Console, and Google Cloud Console.
