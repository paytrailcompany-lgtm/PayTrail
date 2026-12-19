export interface HelpArticle {
  id: string;
  category: 'Getting Started' | 'Invoicing & Tax' | 'WhatsApp & Reminders' | 'Billing & Privacy';
  title: string;
  summary: string;
  steps: string[];
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'connect-whatsapp',
    category: 'WhatsApp & Reminders',
    title: 'How to connect your WhatsApp Business Account (WABA)',
    summary: 'Send automated reminders from your own verified business number via Meta Embedded Signup.',
    steps: [
      'Open Settings → Integrations → WhatsApp Business.',
      'Ensure you have a Basic or Pro plan and an eligible Meta Business Portfolio.',
      'Complete Meta Embedded Signup and wait for utility templates to be approved.',
      'Meta conversation/template fees (if applicable) are billed directly by Meta.',
    ],
  },
  {
    id: 'create-invoice',
    category: 'Invoicing & Tax',
    title: 'How to create and download a brand deal invoice',
    summary: 'Generate A4 PDF invoices with dynamic UPI QR codes directly from any deal or the free tool.',
    steps: [
      'Open Invoices → New Invoice (or use /tools/invoice-generator without an account).',
      'Select the brand deal, add deliverables, GST rate, and TDS section.',
      'Verify your bank account and UPI ID in Settings → Profile.',
      'Click Print / Save PDF to download or share the tokenized Brand Portal link.',
    ],
  },
  {
    id: 'gst-vs-bill-of-supply',
    category: 'Invoicing & Tax',
    title: 'Tax Invoice vs Bill of Supply (GST rules)',
    summary: 'When PayTrail labels your document TAX INVOICE vs BILL OF SUPPLY.',
    steps: [
      'If you have a registered GSTIN and charge GST > 0%, the header displays TAX INVOICE.',
      'If you have no GSTIN or the GST rate is 0%, the document displays BILL OF SUPPLY with no GST lines.',
      'Note: This is general software behavior and not tax or legal advice — confirm with a CA.',
    ],
  },
  {
    id: 'how-tds-is-calculated',
    category: 'Invoicing & Tax',
    title: 'How TDS is calculated on creator invoices',
    summary: 'Why TDS is calculated on the base taxable value, never on GST.',
    steps: [
      'Per CBDT Circular 23/2017, TDS applies to the base fee excluding GST when GST is shown separately.',
      'Common sections: 194J (10%), 194C (1% individual / 2% company), 194R (10% benefits/perquisites — confirm with CA).',
      'Amount in words reflects the invoice grand total (base + GST, before TDS). Less: TDS and Net Payable are separate lines.',
    ],
  },
  {
    id: 'reminder-schedule',
    category: 'WhatsApp & Reminders',
    title: 'How the automated reminder schedule works',
    summary: 'Understand default offsets, quiet hours, and quota fallback behavior.',
    steps: [
      'Default cadence: -3 days before due date, on the due date, and +3, +7, and +14 days overdue.',
      'Quiet hours prevent messages from going out late at night or during restricted windows.',
      'If your monthly WhatsApp quota is exhausted, scheduled follow-ups continue via automated email.',
    ],
  },
  {
    id: 'opt-outs-and-stop',
    category: 'WhatsApp & Reminders',
    title: 'Opt-outs and STOP replies on WhatsApp',
    summary: 'How PayTrail protects recipient privacy and honors opt-out requests.',
    steps: [
      'Every recommended WhatsApp utility template includes a clear "Reply STOP to opt out" instruction.',
      'When a recipient replies STOP, automated WhatsApp reminders for that contact halt immediately.',
      'You can also pause reminders or switch any milestone to email-only at any time.',
    ],
  },
  {
    id: 'meta-quality-rating',
    category: 'WhatsApp & Reminders',
    title: 'Protecting your WhatsApp Business quality rating',
    summary: 'Why consent matters and how to avoid Meta rate limits or restrictions.',
    steps: [
      'Only enable WhatsApp reminders for contacts who agreed to receive payment updates from you.',
      'Sending unsolicited or frequent follow-ups can trigger user blocks and lower your Meta quality rating.',
      'Low quality ratings can cause Meta to pause templates or restrict your business number.',
    ],
  },
  {
    id: 'dynamic-upi-qr',
    category: 'Invoicing & Tax',
    title: 'Adding dynamic UPI QR codes to invoices',
    summary: 'Let brand accounts desks scan and pay the net payable amount directly to your UPI ID.',
    steps: [
      'Save your UPI VPA in Settings → Profile (Basic and Pro plans include on-invoice UPI QR).',
      'PayTrail generates an NPCI-compliant upi://pay QR code pre-filled with the net payable amount.',
      'Brands pay directly into your bank/UPI account — PayTrail never holds funds.',
    ],
  },
  {
    id: 'brand-approval-portal',
    category: 'Getting Started',
    title: 'Using the tokenized Brand Approval Portal',
    summary: 'Share a clean, login-free link so brands can review deliverables and invoice details.',
    steps: [
      'Generate a shareable portal link from any invoice page.',
      'Brand contacts can inspect deliverables, view payment coordinates, and share remittance details.',
      'Tokens can be revoked or rotated at any time for security.',
    ],
  },
  {
    id: 'billing-and-refunds',
    category: 'Billing & Privacy',
    title: 'Subscriptions, GST invoices, and cancellation',
    summary: 'How Razorpay billing, GST, and cancellations work.',
    steps: [
      'Paid plans exclude 18% GST; GST-inclusive totals are shown on pricing cards and at checkout.',
      'Cancel anytime from Settings → Billing with no lock-in fees or cancellation penalties.',
      'Review full terms at /refund-cancellation.',
    ],
  },
  {
    id: 'data-privacy-dpdp',
    category: 'Billing & Privacy',
    title: 'Data privacy and DPDP Act controls',
    summary: 'How your creator records, client contacts, and sensitive fields are protected.',
    steps: [
      'Database records are isolated per user via Supabase Row Level Security (RLS).',
      'Sensitive fields (PAN, GSTIN, bank details, WABA tokens) are encrypted at rest with AES-256-GCM.',
      'Visit /security or /privacy to review full safeguards and sub-processors.',
    ],
  },
  {
    id: 'export-and-delete-account',
    category: 'Billing & Privacy',
    title: 'Exporting your data or deleting your account',
    summary: 'Self-service access and erasure tools available in your Privacy Center.',
    steps: [
      'Open Privacy Center from Settings to download a copy of your account records.',
      'You can request permanent account deletion with statutory invoice archive handling.',
      'External contact data requests can be submitted at /data-request.',
    ],
  },
];
