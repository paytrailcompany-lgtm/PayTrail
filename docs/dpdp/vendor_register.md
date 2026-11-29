# PayTrail Third-Party Vendor & Sub-Processor Register (DPDP Act, 2023 Sec 8(2) & Sec 16)

> **Document Status**: Finalized Phase 5 Technical Pack & DPA Execution Checklist  
> **Applicable Regulation**: Digital Personal Data Protection Act, 2023 (Section 8(2) & Section 16) & DPDP Rules, 2025  
> **Product**: PayTrail SaaS (`paytrail.today`)  
> **Notice**: *AUDIT & TECHNICAL PACK ONLY — NOT LEGAL ADVICE.*  
> **Last Verification Run**: 2026-11-28  

---

## 1. Statutory Mandates for Sub-Processors & Cross-Border Transfers

Under **Section 8(2)** of the DPDP Act, 2023:
> *"A Data Fiduciary may engage, appoint, use or involve a Data Processor to process personal data on its behalf only under a valid contract."*

Under **Section 16(1)** of the DPDP Act, 2023:
> *"The Central Government may, by notification, restrict the transfer of personal data by a Data Fiduciary for processing to such country or territory outside India as may be so notified."*

To support compliance, PayTrail maintains this comprehensive register of third-party cloud infrastructure and sub-processors, establishes data minimization boundaries, and mandates standard Data Processing Addenda (DPAs).

---

## 2. Complete Sub-Processor Inventory

| Vendor / Processor | Corporate Entity & Domicile | Purpose of Processing | Personal Data Shared | Primary Hosting Region | Cross-Border Transfer? | DPA Status | Statutory Mitigation & Contract Terms |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Supabase** | Supabase Inc. (USA / Singapore) | Primary database, authentication, file storage | All creator profiles, encrypted PAN/bank, invoices, contacts | AWS `ap-south-1` (Mumbai, India) | No (Stored in India) | **UNVERIFIED** (Requires owner DPA sign-off) | SOC 2 Type II, ISO 27001. AES-256 volume encryption, TLS 1.3 in transit. |
| **Vercel** | Vercel Inc. (USA) | Edge hosting, serverless functions, DNS routing | HTTP request headers, IP address hashes, ephemeral serverless payloads | Global Edge Network / US-East (Washington DC) | Yes (Edge routing) | **UNVERIFIED** (Standard online DPA available) | SOC 2 Type II, ISO 27001. Ephemeral execution; zero persistent storage of database records. |
| **Razorpay** | Razorpay Software Pvt. Ltd. (India) | Subscription billing, customer invoicing payments | Creator name, email, subscription status, transaction amounts | India (AWS Mumbai) | No (Domestic) | **Active** (Merchant Terms of Service) | RBI-authorized Payment Aggregator, PCI-DSS Level 1 certified. Governed by Indian jurisdiction. |
| **Meta Platforms (Platform & BYO-WABA)** | Meta Platforms Inc. / WhatsApp Ireland Ltd. | WhatsApp Cloud API for creator reminder delivery (Platform voice-logging & creator BYO account dispatches) | Contact phone number, brand manager name, invoice amount, payment link, creator business name | Global Edge / USA / EU | Yes | **Creator-Direct Contract & Platform Intermediary** | Dual-layer: (1) Creator executes WhatsApp Business Terms with Meta; (2) PayTrail enforces AES-256-GCM envelope encryption on stored credentials, service_role isolation, and automated STOP opt-out suppression. |
| **Resend** | Resend Inc. (USA) | Transactional email delivery (invoices, OTPs, alerts) | Recipient email, creator name, reminder notifications | US-East (AWS us-east-1) | Yes | **UNVERIFIED** (Online DPA request required) | SOC 2 Type II, TLS enforced in transit, zero-retention logging options available. |
| **Google Cloud** | Google LLC (USA) | Gemini API (Viral Studio, WhatsApp deal extractor) & OAuth | Sanitized prompt keywords, deal transcription snippets | Global / USA | Yes | **UNVERIFIED** (Google Cloud Enterprise DPA available) | PII automatically stripped via [lib/ai/safety.ts](file:///d:/paytrail/lib/ai/safety.ts) before transmission. Prompts not used for training on paid tier. |
| **Upstash** | Upstash Inc. (USA) | Distributed Redis rate limiting & abuse prevention | Salted IP address hashes, route identifier hashes | Global Edge / AWS us-east-1 | Yes | **UNVERIFIED** (Standard DPA available) | Ephemeral in-memory key-value store with rolling 60s–300s TTL. No plain emails or PAN stored. |
| **Sentry** | Functional Software Inc. (USA) | Error tracking and runtime crash diagnostics | Error stack traces, pseudonymous user IDs | US / EU (`de.sentry.io`) | Yes | **UNVERIFIED** (Online DPA available) | Scrubbed via [lib/security/sentry-scrubber.ts](file:///d:/paytrail/lib/security/sentry-scrubber.ts); IPs, cookies, query params wiped. |

---

## 3. Statutory DPA Minimum Terms Checklist

When signing or confirming Data Processing Agreements with sub-processors under Section 8(2) of the DPDP Act, 2023, the agreement must incorporate the following statutory covenants:

- [ ] **1. Processing Strictly on Fiduciary Instructions**: The processor must process personal data solely on documented instructions from PayTrail.
- [ ] **2. Technical & Organizational Safeguards (Sec 8(5))**: The processor must warrant adherence to reasonable technical safeguards (encryption, access control, vulnerability management).
- [ ] **3. Sub-Processor Appointment Controls**: The processor must notify PayTrail prior to engaging new sub-processors and provide an opportunity to object.
- [ ] **4. Immediate Breach Notification (Sec 8(6))**: The processor must obligate itself to notify PayTrail immediately (within 24 hours or sooner) upon identifying a confirmed or suspected personal data breach.
- [ ] **5. Statutory Deletion & Return Obligations (Sec 8(7))**: Upon termination of the service or request by PayTrail, the processor must erase or return all personal data within a reasonable timeframe.
- [ ] **6. Audit & Inspection Assistance**: The processor must make available information necessary to demonstrate compliance with data protection laws.

---

## 4. Manual Owner Action Checklist

- [ ] **Supabase**:
  1. Open *Supabase Dashboard* $\to$ *Project Settings* $\to$ *General*.
  2. Verify Project Region is set to `ap-south-1` (Mumbai, India).
  3. Download and execute the Supabase Data Processing Addendum from their legal page (`supabase.com/legal/dpa`).
- [ ] **Vercel**:
  1. Navigate to *Vercel Team Settings* $\to$ *Legal*.
  2. Review and accept the Vercel Data Processing Addendum (`vercel.com/legal/dpa`).
- [ ] **Resend**:
  1. Submit a DPA countersignature request via `privacy@resend.com` or download their online DPA.
- [ ] **Meta (WhatsApp - Platform & Bring-Your-Own WABA)**:
  1. Open *Meta Business Suite* $\to$ *Security Center* $\to$ *Legal Terms*.
  2. Confirm acceptance of the *WhatsApp Business Data Protection Terms*.
  3. Ensure Creator Terms of Service incorporate statutory warranties acknowledging creator liability for contact permissions and Meta Cloud API conversation billing.
- [ ] **Google Cloud**:
  1. Confirm your Google Cloud Project has Google Cloud Data Processing Terms active in Google Cloud Console (*IAM & Admin* $\to$ *Privacy*).
- [ ] **Sentry**:
  1. Go to *Sentry Settings* $\to$ *Legal & Compliance* $\to$ *Data Processing Addendum* and execute the online agreement.
- [ ] **Upstash**:
  1. Review and execute the Upstash DPA (`upstash.com/trust/dpa.pdf`).
