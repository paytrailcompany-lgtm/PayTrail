import type { LocalizedPrivacyNotice } from './types';

export const hinglishNotice: LocalizedPrivacyNotice = {
  locale: 'hinglish',
  languageName: 'Hinglish',
  version: '1.0.0',
  effectiveDate: '28 November 2026',
  lastUpdated: '28 November 2026',
  requiresReview: true,
  reviewBannerText:
    'DRAFT: Yeh notice informal Hinglish translation hai aur legal review ke under hai. (DRAFT: Requires Legal & Native Review)',
  plainSummary: {
    title: 'Plain-Language Notice Summary (DPDP Act, 2023)',
    description:
      'Sign up karne se pehle, PayTrail aapka kaunsa data leta hai, kyun leta hai, aur aapka privacy kaise protect hota hai — uska straightforward summary:',
    items: [
      {
        heading: 'Hum kya data lete hain',
        detail:
          'Aapka legal name, email, encrypted password, business display name aur handle. Agar aap tax invoicing on karte hain, toh aapka PAN, GSTIN aur bank/UPI details AES-256-GCM bank-grade encryption ke sath database mein store hota hai.',
      },
      {
        heading: 'Hum yeh data kyun lete hain',
        detail:
          'Aapke creator deals track karne, legal GST/TDS invoices banane, aur aapke brand clients ko automated WhatsApp & email payment reminders bhejne ke liye.',
      },
      {
        heading: 'Data kiske sath share hota hai',
        detail:
          'Supabase (India AWS ap-south-1 Mumbai server), Razorpay (India payment gateway), Meta (WhatsApp reminders), Resend (Transactional emails), Google (Gemini AI voice parsing), aur Sentry (Error monitoring Germany mein). Hum aapka personal data kabhi sell nahi karte.',
      },
      {
        heading: 'Data kitne time tak store rehta hai',
        detail:
          'Jab tak aapka account active hai. Agar aap account delete karte hain, toh aapka personal profile data instantly purge ho jata hai. Sirf statutory tax invoices Indian Income Tax aur GST Act ke rules ke mutabiq legal window tak archive rehte hain.',
      },
      {
        heading: 'Aapke rights aur full control',
        detail:
          'Aap kisi bhi time apna full data JSON aur CSV mein download kar sakte hain, profile edit kar sakte hain, account delete kar sakte hain, nominee assign kar sakte hain, aur Privacy Center mein optional WhatsApp ya marketing alerts 1-click mein band kar sakte hain.',
      },
      {
        heading: 'Grievance Redressal Officer',
        detail:
          'Agar koi bhi issue ho, toh humare Grievance Officer ko seedha grievance@paytrail.online par email karein. Hum 24 hours mein acknowledge aur 7 business days mein resolve karenge.',
      },
    ],
  },
  sections: [
    {
      id: 'fiduciary',
      title: '1. Data Fiduciary Identity',
      content:
        'PayTrail India DPDP Act 2023 ke under Data Fiduciary ke roop mein operate karta hai aapke personal aur invoicing data ke liye.',
    },
    {
      id: 'collection',
      title: '2. Data Collection & Bank-Grade Encryption',
      content:
        'Hum sirf wahi data collect karte hain jo platform chalane ke liye zaroori hai. PAN, GSTIN aur Bank Account details hamesha encrypted form mein save hoti hain.',
    },
    {
      id: 'children',
      title: '3. 18+ Age Gating',
      content:
        'PayTrail strictly adult creators (18 years ya usse older) ke liye hai. Hum minors ka data process nahi karte.',
    },
  ],
  grievanceNotice: {
    title: 'Grievance Officer Contact Details',
    description:
      'Kisi bhi privacy query ya data request ke liye humare Grievance Officer se contact karein:',
    officerLabel: 'Designated Grievance Officer',
    emailLabel: 'Email',
    slaLabel: 'Target SLA: 7 Business Days ke andar',
  },
};
