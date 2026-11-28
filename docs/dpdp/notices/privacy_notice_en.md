# PayTrail Statutory Privacy Notice (English Draft)

> **Document Status**: Draft Notice for Legal Review (DPDP Act, 2023 Sec 5 & 6)  
> **Notice Version**: 1.0.0  
> **Effective Date**: November 28, 2026  
> **Audience**: Legal Counsel representing PayTrail  
> **Notice**: *DRAFT FOR LEGAL REVIEW — Prepared by Engineering to reflect real product data flows.*  

---

## 1. Plain-Language Summary (Section 5 Statutory Notice)

Before registering or providing personal data, here is an honest summary of what data PayTrail collects, why, who it is shared with, and how your privacy is protected under India's Digital Personal Data Protection Act, 2023.

### What We Collect
- **Creator Account Data**: Your name, email, password (hashed by Supabase), business name, and creator handle.
- **Tax & Banking Data**: If you choose to configure commercial invoicing, your Permanent Account Number (PAN), Goods & Services Tax ID (GSTIN), bank account numbers, IFSC codes, and UPI IDs. All financial coordinates are encrypted at rest using AES-256-GCM.
- **Third-Party Brand Contacts**: Brand manager names, emails, phone numbers, and roles entered by you for dispatching reminders.
- **Deal & Invoice Coordinates**: Commercial agreements, deliverable terms, payment due dates, and transaction amounts.

### Why We Collect It (Purpose)
- To operate your creator deal pipeline and track milestones.
- To generate statutory, GST/TDS-compliant invoices.
- To dispatch automated payment follow-up reminders via email and WhatsApp on your behalf.
- To comply with statutory financial record-keeping mandates (Income Tax Act, 1961 Sec 44AA & CGST Act, 2017 Sec 36).

### Who We Share With (Sub-Processors)
- **Supabase**: Managed database hosted in AWS `ap-south-1` (Mumbai, India).
- **Razorpay**: RBI-authorized payment aggregator (India) for subscription billing and payment reconciliation.
- **Meta Platforms**: WhatsApp Cloud API for payment reminder dispatches.
- **Resend**: Transactional email delivery for payment reminders and security OTPs.
- **Google Cloud**: Google Gemini API for ephemeral AI script generation and deal extraction (PII automatically stripped).
- **Upstash**: Ephemeral Redis rate limiting and brute-force protection.
- **Sentry**: Error telemetry with all PII and cookies scrubbed.
- **We NEVER sell your personal data or broker it to advertising networks.**

### Retention & Erasure
- **Account Data**: Retained for the duration of your active account plus a 14-day cancellable deletion grace period.
- **Statutory Invoices**: Retained for **8 years** under statutory legal hold (Sec 44AA Income Tax Act & Sec 36 CGST Act).
- **WhatsApp Audio/Transcripts**: Automatically purged after **7 days**.
- **Contact Inquiries**: Automatically purged after **180 days**.

### Your Statutory Rights (Section 11, 12, 13)
- **Right to Access (Sec 11)**: Download a complete summary of all your data (JSON & CSV) via the logged-in Privacy Center (`/privacy-center`).
- **Right to Correction (Sec 12(1))**: Edit your profile and tax details at any time in Settings.
- **Right to Erasure (Sec 12(3))**: Request complete account erasure via the Privacy Center.
- **Right to Nominate (Sec 14)**: Nominate an individual to exercise your privacy rights in the event of death or incapacity.
- **Right to Grievance Redressal (Sec 13)**: Submit a ticket directly to the designated Grievance Officer.

### Grievance Redressal Officer Contact
- **Name**: PayTrail Grievance Redressal Officer
- **Email**: `grievance@notifications.paytrail.today`
- **Address**: Bangalore, Karnataka, India
- **Response Commitment**: Within 72 hours of ticket generation.
