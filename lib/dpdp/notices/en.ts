import type { LocalizedPrivacyNotice } from './types';

export const enNotice: LocalizedPrivacyNotice = {
  locale: 'en',
  languageName: 'English',
  version: '1.0.0',
  effectiveDate: 'November 28, 2026',
  lastUpdated: 'November 28, 2026',
  requiresReview: false,
  plainSummary: {
    title: 'Plain-Language Notice Summary (DPDP Act, 2023)',
    description:
      'Before you sign up, here is an honest, straightforward summary of what data PayTrail collects, why, and how your privacy is protected.',
    items: [
      {
        heading: 'What We Collect',
        detail:
          'Your name, email, password (hashed by Supabase), business name, and handle. If you choose to configure tax invoicing, your PAN, GSTIN, and bank/UPI details are collected and stored using AES-256-GCM encryption.',
      },
      {
        heading: 'Why We Collect It',
        detail:
          'To run your creator deal pipeline, generate statutory GST/TDS tax invoices, and dispatch automated payment reminders to your brand clients.',
      },
      {
        heading: 'Who We Share With (Sub-Processors)',
        detail:
          'Supabase (India AWS ap-south-1 database), Razorpay (India payment gateway), Meta Platforms (WhatsApp reminders), Resend (transactional email), Google (ephemeral AI parsing), and Sentry (PII-scrubbed error telemetry in Germany). We never sell your personal data.',
      },
      {
        heading: 'How Long We Keep It',
        detail:
          'Account records are retained while your account is active. Upon account deletion, PII is purged. Tax invoices are retained strictly for the statutory window mandated by Indian law (Income Tax Act & CGST Act).',
      },
      {
        heading: 'Your Rights & Control',
        detail:
          'You have the right to access your data (JSON & CSV export), correct inaccuracies, delete your account, appoint a nominee, and withdraw optional consents at any time in the Privacy Center.',
      },
      {
        heading: 'Grievance Redressal',
        detail:
          'Reach our Grievance Officer directly at grievance@paytrail.online. We commit to acknowledging grievances within 24 hours and resolving them within 7 business days.',
      },
    ],
  },
  sections: [
    {
      id: 'fiduciary',
      title: '1. Data Fiduciary Details',
      content:
        'PayTrail acts as a Data Fiduciary under the Digital Personal Data Protection Act, 2023 for all creator account data and statutory invoicing records processed on our platform.',
    },
    {
      id: 'collection',
      title: '2. Personal Data Collected',
      content:
        'We collect only the personal and commercial data strictly necessary to deliver invoicing and payment reminder workflows. Sensitive statutory tax fields (PAN, GSTIN) and bank account numbers are encrypted at the application layer using AES-256-GCM before database writes.',
    },
    {
      id: 'subprocessors',
      title: '3. Data Processors & Cross-Border Transfers',
      content:
        'PayTrail engages verified cloud service providers under data processing contracts. Primary database storage resides in Mumbai, India. Transnational routing for transactional delivery (Resend, Meta WhatsApp) is executed in compliance with Section 16 of the DPDP Act, 2023.',
    },
    {
      id: 'security',
      title: '4. Security Safeguards',
      content:
        'In compliance with Section 8(5), PayTrail enforces PostgreSQL Row Level Security across all tables, authenticated encryption for tax records, HTTPS TLS 1.3 transport security, rate-limiting anti-abuse guards, and automated scrubbing of sensitive credentials from application telemetry.',
    },
    {
      id: 'children',
      title: '5. Age Limitation (Adults Only)',
      content:
        'PayTrail is intended strictly for professional creators and business owners aged 18 years or older. We do not knowingly process personal data of children under 18 years of age.',
    },
  ],
  grievanceNotice: {
    title: 'Grievance Officer Contact Details',
    description:
      'If you have unresolved concerns or wish to exercise statutory data rights under the DPDP Act 2023, you may write to our designated officer:',
    officerLabel: 'Designated Grievance Officer',
    emailLabel: 'Grievance Email',
    slaLabel: 'Target Resolution SLA: Within 7 business days',
  },
};
