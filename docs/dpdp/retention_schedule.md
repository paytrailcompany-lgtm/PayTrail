# Data Retention & Erasure Schedule (DPDP Act, 2023 Sec 8(7) & 12(3))

> **Document Status**: Technical Implementation & Legal Placeholder Schedule  
> **Statutory Foundations**: Section 8(7) (Purpose limitation & erasure upon purpose fulfillment), Section 12(3) (Data Principal Right to Erasure), and statutory tax retention under Income Tax Act, 1961 (Sec 44AA) & CGST Act, 2017 (Sec 36).  
> **Product**: PayTrail SaaS (`paytrail.today`)  
> **Technical Engine**: [lib/dpdp/retention_config.ts](file:///d:/paytrail/lib/dpdp/retention_config.ts) & [lib/dpdp/erasure-engine.ts](file:///d:/paytrail/lib/dpdp/erasure-engine.ts)  
> **Last Verification Run**: 2026-11-28  

---

## 1. Statutory Retention Principles

Under Section 8(7) of the Digital Personal Data Protection Act, 2023:
> *"A Data Fiduciary shall erase, and cause its Data Processor to erase, personal data, upon the Data Principal withdrawing her consent or as soon as it is reasonable to assume that the specified purpose is no longer being served, whichever is earlier..."*

PayTrail implements an automated, tiered retention and erasure engine that balances data minimization with statutory record-keeping mandates.

---

## 2. Retention Matrix by Data Category

| Data Category | Technical Location | Purpose of Processing | Retention Period | Legal Basis & Reference | Erasure / Minimization Mechanism |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Creator Identity & Financials** | `profiles` (`full_name`, `pan`, `gstin`, `bank_details`, `address`) | Account administration, invoice issuance, payout routing | Duration of active subscription + 14-day deletion grace period | Consent (Sec 6) / Contractual necessity | Irreversible anonymization (`DELETED_USER_...`), salted hashing of identifiers, deletion of bank details |
| **Commercial Tax Invoices** | `invoices`, `statutory_tax_archives` | Statutory accounting, audit trail, tax defense | **8 Years** (Statutory Hold) | Income Tax Act, 1961 Sec 44AA & CGST Act, 2017 Sec 36 | Archived to restricted `statutory_tax_archives` table; non-statutory commercial context deleted |
| **Brand Contact Coordinates** | `contacts` (`name`, `email`, `phone`) | Sending payment reminders on behalf of creators | Linked deals duration + 365 days post-deal closure | Creator Warranty + Legitimate Use (Sec 7) | Hard delete on creator erasure or global opt-out request |
| **WhatsApp Deal Extraction Sessions** | `whatsapp_deal_sessions` | Transcribing audio/text deal terms into invoices | **7 Days** post-extraction | Ephemeral processing | Automated cron purge ([lib/dpdp/erasure-engine.ts](file:///d:/paytrail/lib/dpdp/erasure-engine.ts)) |
| **Public Data Requests** | `external_data_requests` | Verification of statutory opt-out, access, or erasure | **365 Days** post-completion | Compliance with DPDP Act enforcement | Hard delete of verification hashes; masked audit trail retained |
| **Contact Inquiries & Support Tickets** | `contact_inquiries`, `grievance_tickets` | Resolving customer support inquiries & grievances | **180 Days** post-resolution | Legitimate Business Use | Automated cron purge of message text |
| **Security Audit Logs** | `audit_log`, `admin_blocked_attempts` | Perimeter security, intrusion detection, compliance proof | **3 Years** | CERT-In Directions (April 2022) | Immutable ledger; user identifiers scrubbed via `anonymize_audit_log_user` RPC on erasure |
| **Rate Limit Counters & IP Coordinates** | Upstash Redis | DDoS defense and brute-force protection | Rolling **60 to 300 Seconds** | Legitimate security safeguard (Sec 8(5)) | Ephemeral TTL in-memory expiration |

---

## 3. Automated Safe Cleanup Jobs

The automated erasure cron ([app/api/cron/dpdp-erasure/route.ts](file:///d:/paytrail/app/api/cron/dpdp-erasure/route.ts)) runs on a scheduled cadence and executes idempotent purges for safe, non-commercial data categories:

```
[ POST /api/cron/dpdp-erasure ]  (Guarded by CRON_SECRET constant-time auth)
               |
               +---> 1. Process Overdue Account Deletions (Grace Period Expired > 14 days)
               |        - Archive invoices to statutory_tax_archives
               |        - Irreversibly anonymize profiles
               |        - Purge contacts, reminders, deals, link pages
               |        - Scrub audit_log identifiers via RPC
               |        - Emit signed deletion certificate
               |
               +---> 2. Purge Stale WhatsApp Deal Sessions (Age > 7 days)
               |
               +---> 3. Purge Resolved Abuse & Spam Inquiries (Age > 180 days)
```

---

## 4. Inactive Account Handling Policy

> [!IMPORTANT]
> **Owner Safety Lock**: Inactive-account automated deletion is **OFF by default** in PayTrail. No creator account will ever be automatically purged solely due to inactivity without explicit owner configuration.

When enabled by the owner:
1. **Notice Phase 1 (90 days prior)**: Creator receives an email notification alerting them that their account has been inactive for 180 days and will be scheduled for dormancy.
2. **Notice Phase 2 (14 days prior)**: Creator receives a final warning email with a 1-click link to log in and keep their account active.
3. **Execution Phase**: If no login occurs, non-statutory data is archived/erased following the standard statutory erasure pipeline.
