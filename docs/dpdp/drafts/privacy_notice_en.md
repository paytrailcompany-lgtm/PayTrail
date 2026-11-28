# PayTrail Comprehensive Privacy Notice (English Draft)

> **Document Version:** 1.0.0 (DRAFT: Requires Formal Legal Review)  
> **Applicable Regulation:** Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025  
> **Status:** Draft for Legal Counsel  
> **Notice:** *THIS DOCUMENT IS PREPARED FOR LEGAL COUNSEL REVIEW. NOT FINAL LEGAL ADVICE.*

---

## 1. Introduction & Data Fiduciary Details

PayTrail India ("PayTrail", "we", "us", or "our") operates a creator invoicing, deal tracking, and automated payment follow-up SaaS platform.
With respect to personal data collected directly from creators, visitors, and commercial contacts, PayTrail acts as a **Data Fiduciary** under Section 2(i) of India's **Digital Personal Data Protection Act, 2023 (DPDP Act, 2023)**.

- **Entity Name:** PayTrail India
- **Registered Contact:** contact@paytrail.online
- **Website:** https://www.paytrail.online
- **Primary Processing Location:** AWS Mumbai (`ap-south-1`), India

---

## 2. Categories of Personal Data Collected & Processed

In accordance with the principle of data minimisation (Section 6(1)), PayTrail collects only data strictly necessary for our creator software:

1. **Creator Account & Identity Data:** Full legal name, business/creator display name, handle (`paytrail.online/u/{handle}`), email address, and hashed authentication credentials managed via Supabase Auth.
2. **Statutory Tax Identifiers:** Permanent Account Number (PAN) and Goods and Services Tax Identification Number (GSTIN). **All PAN and GSTIN entries are encrypted at the application layer using AES-256-GCM before database storage.**
3. **Financial & Payout Coordinates:** Bank account number, IFSC code, bank branch name, beneficiary name, and UPI Virtual Payment Address (`upi_id`). **Bank account details are encrypted using AES-256-GCM.**
4. **Deal & Deliverables Records:** Commercial deal names, deliverables, milestones, payment terms, and private notes.
5. **Third-Party Brand Contacts:** Brand representative names, corporate emails, and phone numbers entered by creators to deliver invoices and milestone payment reminders.
6. **Billing & Subscription Data:** Creator billing address, subscription ID, and payment transaction references processed by Razorpay.
7. **Communication & Voice Deal Data:** Encrypted WhatsApp phone numbers, blinded HMAC lookup hashes, and ephemeral voice note snippets processed via Google Gemini API (audio buffers are discarded immediately after transcription).

---

## 3. Lawful Grounds for Processing

We process personal data under two distinct grounds under the DPDP Act, 2023:
1. **Consent (Section 6):** For optional marketing emails, automated WhatsApp alerts, and AI creative tooling. Consent is unbundled, freely given, and withdrawable at any time.
2. **Contractual Necessity & Certain Legitimate Uses (Section 4 & Section 7):** To provide creator invoicing tools, calculate GST/TDS splits, generate tax invoices, authenticate users, and defend against cyber fraud.

---

## 4. Sub-Processors & Cross-Border Transfers

We engage the following third-party Data Processors under formal contracts pursuant to Section 8(2):
- **Supabase Inc.:** Primary database, authentication, and encrypted storage hosted in **AWS Mumbai, India (`ap-south-1`)**.
- **Razorpay Software Pvt. Ltd.:** Subscription billing and payment processing hosted in **India**.
- **Meta Platforms:** WhatsApp Cloud API for payment reminder delivery (US/EU cloud nodes).
- **Resend Inc.:** Transactional email infrastructure hosted in AWS US-East.
- **Google LLC:** Gemini API for ephemeral voice-to-deal parsing (no persistent storage).
- **Functional Software Inc. (Sentry):** Crash diagnostics hosted in **Frankfurt, Germany (EU)** with automated PII scrubbing.

Cross-border transfers comply with Section 16 of the DPDP Act, 2023.

---

## 5. Data Retention & Account Deletion (Section 8(7) & 12(3))

- **Active Accounts:** Data is retained for the duration of the creator's active account.
- **Account Deletion:** Users may trigger self-serve account deletion in the Privacy Center. All profile PII, unlinked contacts, reminder rules, and WhatsApp logs are permanently purged or anonymized.
- **Statutory Tax Retention Exception:** Under Section 44AA of the *Income-tax Act, 1961* and Section 36 of the *Central Goods and Services Tax (CGST) Act, 2017*, tax invoices and audit ledgers are preserved in a restricted compliance archive for a minimum of 7 to 8 years.

---

## 6. Rights of Data Principals (Sections 11–14)

1. **Right to Access (Section 11):** Download a comprehensive JSON or CSV archive of all stored personal data.
2. **Right to Correction (Section 12(1)):** Update or rectify profile, tax, or banking details in Settings.
3. **Right to Erasure (Section 12(3)):** Request account closure and data purging.
4. **Right to Grievance Redressal (Section 13):** Submit a grievance to our designated Grievance Officer.
5. **Right to Nominate (Section 14):** Designate a representative to exercise data rights in the event of death or incapacity.

---

## 7. Child Data Prohibition (Section 9)

PayTrail is strictly restricted to adult professionals aged **18 years or older**. Registration by individuals under 18 is prohibited. We do not knowingly process minors' personal data.

---

## 8. Designated Grievance Officer

- **Name:** Designated Grievance Officer
- **Email:** grievance@paytrail.online
- **Target Response Time:** Acknowledgement within 24 hours; resolution within 7 business days.
