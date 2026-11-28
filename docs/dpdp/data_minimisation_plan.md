# PayTrail Data Minimisation & Field Deprecation Plan

> **Regulatory Standard:** Digital Personal Data Protection Act, 2023 (Section 4 & Section 8(7))  
> **Target Enforcement:** 13 May 2027 (Internal Compliance Target: 31 March 2027)  
> **Status:** Active Technical Migration  
> **Rule:** *Do NOT drop database columns immediately. Mark as deprecated, stop collecting unnecessary personal data in UI forms, and schedule column removal for the pre-enforcement maintenance window.*

---

## 1. Overview of Data Minimisation Principle

Section 4 and Section 6 of the DPDP Act, 2023 mandate that a Data Fiduciary shall process personal data only:
1. For a purpose that is lawful and explicitly specified,
2. For which the Data Subject has given consent or under legitimate use, and
3. Limited to the personal data that is strictly necessary for that specified purpose.

During the Phase 0 audit of PayTrail's 37 database tables, the engineering team identified several fields where personal data or raw network identifiers were collected beyond statutory necessity.

---

## 2. Deprecation Schedule & Field Inventory

| Field / Location | Data Category | Current State | Risk / Statutory Analysis | Deprecation Action & Remediation | Enforcement Timeline |
|---|---|---|---|---|---|
| `audit_log.ip_address` | Raw Network Identifier | Plaintext IPv4/IPv6 address | Section 8(5) Security Safeguard: Raw IP storage creates forensic exposure in security log leaks. | **DEPRECATED:** Replaced by `lib/dpdp/hashing.ts` (`hashIpForAudit`). New audit events use keyed HMAC-SHA256 salted hashes. Raw column retained for backward compatibility; scheduled for drop in Q1 2027. | Q1 2027 |
| `admin_blocked_attempts.ip_address` | Raw Network Identifier | Plaintext IP | Unmasked visitor IP retained indefinitely on stealth probe attempts. | **DEPRECATED:** Replaced with salted IP hash. Automated TTL retention purging entries older than 90 days. Column drop in Q1 2027. | Q1 2027 |
| `whatsapp_reminder_logs.recipient_phone` | Third-Party PII | Plaintext E.164 phone | Reminder logs retain raw mobile numbers indefinitely after message delivery. | **MASKED:** Plaintext phone retained only during active message dispatch; masked in UI and admin telemetry as `+91******10`. | Immediate |
| `support_inquiries` (contact form) | Visitor Contact Data | Retained indefinitely | General pre-sales and support questions retained indefinitely with name and email. | **180-Day TTL:** Automated erasure engine purges inquiries older than 180 days post-resolution. | Immediate |
| `whatsapp_deal_sessions.raw_transcript` | Voice Data | Cached speech text | Conversational deal extraction logs speech text. | **7-Day TTL:** Raw speech text discarded immediately; temporary session snippet auto-purged after 7 days by erasure engine. | Immediate |

---

## 3. UI Form Minimisation Check

- [x] **Signup (`app/(auth)/signup/page.tsx`):** Only collects email, password, and name. No secondary phone numbers or addresses collected at signup.
- [x] **Brand Contact Creation (`components/brands/contact-dialog.tsx`):** Phone/WhatsApp is strictly optional. Only name, role, and work email are required for invoice routing. Mandatory creator warranty checkbox enforced.
- [x] **Invoicing Forms (`components/invoices/`):** Collects only mandatory statutory tax details (PAN, GSTIN, and business address) required under Income Tax Act Sec 194J and CGST Act Sec 31.
- [x] **Public Data Request Portal (`app/data-request/page.tsx`):** Masked inputs and blind hashed lookups to prevent user enumeration.

---

## 4. Column Drop Migration Plan (Target: February 2027)

Prior to the 13 May 2027 enforcement deadline, a dedicated migration `20270201_dpdp_drop_deprecated_minimisation_columns.sql` will:
1. Verify that all legacy log queries have been updated to reference hashed fields.
2. Nullify legacy raw IP columns.
3. Drop `audit_log.ip_address` and `admin_blocked_attempts.ip_address`.
