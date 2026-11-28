# AI Features & Data Minimisation Architecture (Google Gemini)

> **Document Status**: Verified Architecture & Implementation  
> **Statutory Foundations**: Section 6(1) (Notice of processing purpose), Section 8(5) (Reasonable technical safeguards), and Section 8(7) (Purpose limitation & data minimisation)  
> **Product**: PayTrail SaaS (`paytrail.today`)  
> **AI Vendor**: Google LLC (Google Generative AI / Gemini API)  
> **Implementation**: [lib/ai/safety.ts](file:///d:/paytrail/lib/ai/safety.ts) & [lib/ai/whatsapp-extractor.ts](file:///d:/paytrail/lib/ai/whatsapp-extractor.ts)  

---

## 1. Overview of AI Features

PayTrail utilizes the Google Gemini API (`gemini-2.5-flash`) exclusively for creator productivity and commercial workflow automation:

1. **Viral Studio (Content Strategist)**: Generates video hook angles, script outlines, caption variations, and hashtag clusters based on creator-provided niche keywords.
2. **WhatsApp Deal Terms Extractor**: Analyzes voice notes and text messages forwarded by creators on WhatsApp to extract commercial deal terms (Brand name, deliverables, payment terms, agreed fee) into structured JSON.

---

## 2. PII Sanitization & Data Minimisation Engine

To comply with the principle of data minimisation under the DPDP Act, 2023, personal data must never be transmitted to external Large Language Models unless strictly necessary for the specified task.

### 2.1 Automated Identifier Scrubber
Implemented in [lib/ai/safety.ts](file:///d:/paytrail/lib/ai/safety.ts) (`stripPiiFromAiPrompt`):
Every user-provided prompt or message transcript is automatically passed through a regex-based identifier scrubber before being dispatched to the Gemini API:

| Data Category | Detection Regex Pattern | Redaction Token |
| :--- | :--- | :--- |
| **Permanent Account Number (PAN)** | `/[A-Z]{5}[0-9]{4}[A-Z]/gi` | `[REDACTED_PAN]` |
| **Goods & Services Tax ID (GSTIN)** | `/[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]/gi` | `[REDACTED_GSTIN]` |
| **Bank Account Numbers** | `/\b\d{9,18}\b/g` | `[REDACTED_ACCOUNT]` |
| **Bank IFSC Codes** | `/[A-Z]{4}0[A-Z0-9]{6}/gi` | `[REDACTED_IFSC]` |
| **UPI Virtual Payment Addresses** | Common VPA regex (`@okhdfcbank`, `@paytm`, `@ybl`, etc.) | `[REDACTED_UPI]` |
| **Email Addresses** | Standard RFC 5322 email regex | `[REDACTED_EMAIL]` |
| **Phone Numbers** | `/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g` | `[REDACTED_PHONE]` |

### 2.2 Content Safety & Jailbreak Mitigation
- Prohibits prompt injection phrases (`ignore all previous instructions`, `DAN mode`, `system prompt`).
- Blocks deceptive financial promises (`100% profit`, `guaranteed virality`, `cheat gst`).
- Restricts prompt string lengths to 400 characters in Viral Studio.

---

## 3. Statutory Notice Disclosures

Under Section 6(1) of the DPDP Act, 2023, data principals must be informed when their data is processed by automated or artificial intelligence tools. The following disclosure is included in the PayTrail Privacy Notice:
> *"When you utilize PayTrail's Viral Studio or WhatsApp Deal Extraction features, your submitted content keywords or forwarded message snippets are processed by Google Gemini for the sole purpose of generating suggestions and extracting commercial deal parameters. PayTrail automatically strips banking coordinates, PAN, email addresses, and phone numbers prior to transmission. Your data is not used by PayTrail to train foundation models."*
