# PayTrail Privacy Notice (Hinglish Draft)

> **Document Version:** 1.0.0 (DRAFT: Requires Formal Legal Review)  
> **Applicable Regulation:** Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025  
> **Status:** Draft for Legal Counsel  
> **Notice:** *YEH DOCUMENT INFORMAL HINGLISH REVIEW DRAFT HAI. NOT FINAL LEGAL ADVICE.*

---

## 1. Overview & Data Fiduciary Details

PayTrail India ek creator SaaS platform hai jo deal tracking, GST/TDS tax invoices aur automated payment reminders provide karta hai.
PayTrail creators ke personal data ke liye **Digital Personal Data Protection Act, 2023 (DPDP Act, 2023)** ke under **Data Fiduciary** ke roop mein kaam karta hai.

- **Primary Server Region:** AWS Mumbai (`ap-south-1`), India
- **Contact Desk:** contact@paytrail.online
- **Website:** https://www.paytrail.online

---

## 2. Hum Kaunsa Data Lete Hain & Bank-Grade Security

Hum sirf wahi data collect karte hain jo invoicing aur deal management ke liye essential hai:
1. **Account Details:** Aapka legal full name, display name, `@handle`, aur email address. Passwords Supabase Auth ke zariye salted-hash format mein securely store hote hain.
2. **Tax Data (PAN & GSTIN):** Section 194J/194C TDS deduction aur GST invoice compliances ke liye. **Aapka PAN aur GSTIN hamesha AES-256-GCM bank-grade encryption ke sath database mein store hota hai.**
3. **Bank & UPI Details:** Bank account number, IFSC code, beneficiary name aur UPI ID. **Bank account credentials strictly AES-256-GCM encrypted rehte hain.**
4. **Brand Client Contacts:** Client brand managers ke email aur phone number jo aap reminder bhejne ke liye enter karte hain.
5. **Voice Notes & AI Deals:** WhatsApp voice note audio stream Google Gemini API se process hone ke foran baad memory se discard kar diya jata hai. Raw audio kabhi store nahi hota.

---

## 3. Data Processors & Cross-Border Rules

- **Supabase:** AWS Mumbai, India mein hosted database.
- **Razorpay:** Bangalore, India mein regulated payment gateway.
- **Meta (WhatsApp) & Resend (Email):** Automated reminders deliver karne ke liye contracted sub-processors (Section 16 cross-border compliant).
- **Sentry:** Germany (EU) cloud mein scrubbed error diagnostics bina kisi user IP ya credentials ke.

---

## 4. Account Deletion & Tax Retentions

- Aap Settings mein jaakar kisi bhi time <code className="font-mono">DELETE MY ACCOUNT</code> type karke account close kar sakte hain. Aapka personal profile data, contacts aur reminder schedules instantly delete ho jate hain.
- **Tax Law Exception:** Income Tax Act Section 44AA aur CGST Act Section 36 ke requirements ke mutabiq statutory tax invoices ko 7-8 saal tak secure read-only archive mein legally preserve kiya jata hai.

---

## 5. Aapke Rights (Section 11-14)

- **Data Download:** 1-click mein apna full data JSON ya CSV archive mein export karein.
- **Correction:** Settings mein jakar tax aur bank details update karein.
- **Nominee:** Privacy Center mein apni family ya business partner ko nominee banayein.
- **Grievance Officer:** Koi bhi issue ho toh seedha <code className="font-mono">grievance@paytrail.online</code> par email karein (Target resolution: 7 business days).
