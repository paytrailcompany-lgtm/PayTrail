# PayTrail Launch Legal & Privacy Questions Register

> **Notice:** *NOT LEGAL ADVICE — Prepared by Engineering for Legal Counsel Review prior to Public Launch.*
> Consolidated from [docs/dpdp/lawyer_questions.md](file:///d:/paytrail/docs/dpdp/lawyer_questions.md) and Phase 1 Launch Readiness Audit (2026-12-05).

## Open Questions Requiring Written Legal Counsel Sign-Off
1. **Third-Party Brand Contact Data (DPDP Sec 4, 6, 7)**: Is creator warranty + initial processing notice + 1-click opt-out + `/data-request` portal sufficient, or is prior affirmative consent from brand contacts required before storing email/phone?
2. **Statutory Tax Retention vs. Right to Erasure (DPDP Sec 8(7), 12(3) vs Income Tax Sec 44AA / CGST Sec 36)**: Confirm exact retention period (`6`, `7`, or `8` years) for `statutory_tax_archives` upon creator account deletion.
3. **Breach Intimation Timelines (DPDP Sec 8(6) & CERT-In 6-hour rule)**: Confirm exact notification deadline and required fields for Data Protection Board of India and affected users.
4. **Grievance Redressal SLA (DPDP Sec 13)**: Confirm whether `7` calendar days target meets the prescribed statutory SLA.
5. **Cross-Border Transfers & Vendor DPAs (DPDP Sec 16)**: Confirm whether current US/EU sub-processors (Vercel, Resend, Meta, Sentry, Google Gemini, Upstash) require specific DPAs or localization clauses.
6. **Right to Nominate Verification (DPDP Sec 14)**: Confirm required legal documents (death certificate / succession certificate) before acting on nominee requests.
7. **18+ Age Gating (DPDP Sec 9)**: Confirm whether affirmative self-declaration checkbox (`is_adult_confirmed`) is sufficient for an adult B2B creator SaaS.
8. **Retroactive Notice for Existing Users (DPDP Sec 5(2))**: Confirm whether in-app policy re-acceptance modal suffices or email notice is required.
9. **Public "Requires Legal Review" Banners**: Confirm exact wording and when the "Requires Legal Review" caveats on `/privacy`, `/terms`, and `/refund-cancellation` (including Hindi/Hinglish translations) can be removed for public launch.
10. **AI Data Processing Disclosure**: Confirm whether privacy notice disclosures accurately cover brand/creator prompts sent to Google Gemini API (zero PII policy in [docs/dpdp/ai_data_minimisation.md](file:///d:/paytrail/docs/dpdp/ai_data_minimisation.md)).
