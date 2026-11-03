export type PlanId = 'free' | 'basic' | 'intermediate';
export type BillingCycle = 'monthly' | 'yearly';

export interface PlanFeature {
  text: string;
  included: boolean;
  comingSoon?: boolean;
}

export interface PlanConfig {
  id: PlanId;
  name: string;
  tagline: string;
  popular?: boolean;
  priceMonthlyINR: number;
  priceYearlyINR: number;
  priceMonthlyFormatted: string;
  priceYearlyFormatted: string;
  priceYearlyPerMonthFormatted: string;
  limits: {
    activeDeals: number | 'unlimited';
    invoicesPerMonth: number | 'unlimited';
    customReminderRules: boolean;
    multipleContactsPerDeal: boolean;
    analytics: 'basic' | 'advanced';
    support: 'community' | 'standard' | 'priority';
  };
  features: PlanFeature[];
  ctaText: string;
}

export const PRICING_PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Essential tracking for emerging creators closing their first brand deals.',
    popular: false,
    priceMonthlyINR: 0,
    priceYearlyINR: 0,
    priceMonthlyFormatted: '₹0',
    priceYearlyFormatted: '₹0',
    priceYearlyPerMonthFormatted: '₹0',
    limits: {
      activeDeals: 5,
      invoicesPerMonth: 3,
      customReminderRules: false,
      multipleContactsPerDeal: false,
      analytics: 'basic',
      support: 'community',
    },
    features: [
      { text: 'Up to 5 active deals simultaneously', included: true },
      { text: 'Deal & milestone payout tracker', included: true },
      { text: 'Standard dashboard metrics', included: true },
      { text: 'Manual payment & settlement marking', included: true },
      { text: 'Up to 3 GST-ready invoices / month', included: true },
      { text: 'Dynamic UPI QR on invoices', included: false },
      { text: 'Automated email follow-up chaser', included: false },
      { text: 'Custom reminder rules & quiet hours', included: false },
    ],
    ctaText: 'Start free',
  },
  basic: {
    id: 'basic',
    name: 'Basic',
    tagline: 'Automated invoicing and payment follow-ups for active full-time creators.',
    popular: true,
    priceMonthlyINR: 299,
    priceYearlyINR: 2990,
    priceMonthlyFormatted: '₹299',
    priceYearlyFormatted: '₹2,990',
    priceYearlyPerMonthFormatted: '₹249',
    limits: {
      activeDeals: 'unlimited',
      invoicesPerMonth: 'unlimited',
      customReminderRules: false,
      multipleContactsPerDeal: false,
      analytics: 'basic',
      support: 'standard',
    },
    features: [
      { text: 'Unlimited active deals & deliverables', included: true },
      { text: 'Unlimited GST/TDS tax invoices with PDF export', included: true },
      { text: 'Dynamic UPI payment links & on-invoice QR codes', included: true },
      { text: 'Automated email reminders on default schedule', included: true },
      { text: 'Dedicated Brand Finance contact routing', included: true },
      { text: 'Dispute management & reminder pause', included: true },
      { text: 'Full receivables & cashflow dashboard', included: true },
      { text: 'Custom reminder rules & quiet hours', included: false },
    ],
    ctaText: 'Choose Basic',
  },
  intermediate: {
    id: 'intermediate',
    name: 'Intermediate',
    tagline: 'High-volume deal operations, collection analytics, and priority feature access.',
    popular: false,
    priceMonthlyINR: 599,
    priceYearlyINR: 5990,
    priceMonthlyFormatted: '₹599',
    priceYearlyFormatted: '₹5,990',
    priceYearlyPerMonthFormatted: '₹499',
    limits: {
      activeDeals: 'unlimited',
      invoicesPerMonth: 'unlimited',
      customReminderRules: true,
      multipleContactsPerDeal: true,
      analytics: 'advanced',
      support: 'priority',
    },
    features: [
      { text: 'Everything included in Basic', included: true },
      { text: 'Custom reminder rules, schedules & quiet hours', included: true },
      { text: 'Multiple reminder contacts per deal (Finance + Agency)', included: true },
      { text: 'Collection cycle analytics & average days-to-pay', included: true },
      { text: 'Verified creator income proof reports', included: true },
      { text: 'Priority creator WhatsApp support', included: true },
      { text: 'Brand Payment Reliability Scores', included: true, comingSoon: true },
      { text: 'Automated WhatsApp follow-up reminders', included: true, comingSoon: true },
      { text: 'AI message drafting for dispute resolution', included: true, comingSoon: true },
    ],
    ctaText: 'Choose Intermediate',
  },
};

export interface ComparisonRow {
  category: string;
  features: {
    name: string;
    description?: string;
    free: string | boolean;
    basic: string | boolean;
    intermediate: string | boolean;
    comingSoon?: boolean;
  }[];
}

export const COMPARISON_TABLE: ComparisonRow[] = [
  {
    category: 'Deals & Milestones',
    features: [
      {
        name: 'Active Brand Deals',
        description: 'Simultaneous sponsor campaigns tracked in pipeline',
        free: 'Up to 5',
        basic: 'Unlimited',
        intermediate: 'Unlimited',
      },
      {
        name: 'Milestone Splitter',
        description: 'Split into Advance, On-Posting, Completion stages',
        free: true,
        basic: true,
        intermediate: true,
      },
      {
        name: 'Status Engine',
        description: 'Auto-derived Pending, Overdue, Paid, Disputed states',
        free: true,
        basic: true,
        intermediate: true,
      },
    ],
  },
  {
    category: 'GST Invoicing & Payments',
    features: [
      {
        name: 'Invoices Generated',
        description: 'Downloadable GST-compliant PDF invoices',
        free: '3 / month',
        basic: 'Unlimited',
        intermediate: 'Unlimited',
      },
      {
        name: 'GST & TDS Auto-Calculation',
        description: '18% GST (CGST/SGST or IGST) & Sec 194J 10% TDS',
        free: true,
        basic: true,
        intermediate: true,
      },
      {
        name: 'Dynamic UPI QR & VPA',
        description: 'Instant scan-to-pay codes directly on invoice PDF',
        free: false,
        basic: true,
        intermediate: true,
      },
      {
        name: 'Income Proof Certificates',
        description: 'Official earnings summaries for visa or loan applications',
        free: false,
        basic: false,
        intermediate: true,
      },
    ],
  },
  {
    category: 'Automated Reminders',
    features: [
      {
        name: 'Email Follow-up Reminders',
        description: 'Dispatched directly via verified Resend infrastructure',
        free: false,
        basic: 'Default Schedule',
        intermediate: 'Custom Schedules',
      },
      {
        name: 'Brand Finance Routing',
        description: 'Sends directly to accounts contact instead of marketing rep',
        free: false,
        basic: true,
        intermediate: true,
      },
      {
        name: 'Multiple Contacts per Deal',
        description: 'Copy agency reps and finance managers together',
        free: false,
        basic: false,
        intermediate: true,
      },
      {
        name: 'Quiet Hours & Custom Offsets',
        description: 'Prevent sending emails on weekends or late hours',
        free: false,
        basic: false,
        intermediate: true,
      },
      {
        name: 'WhatsApp Follow-ups',
        description: 'Official WhatsApp Business reminder alerts',
        free: false,
        basic: false,
        intermediate: 'Early Access',
        comingSoon: true,
      },
    ],
  },
  {
    category: 'Intelligence & Support',
    features: [
      {
        name: 'Brand Reliability Scores',
        description: 'Crowdsourced payment promptness ratings per brand',
        free: false,
        basic: false,
        intermediate: 'Early Access',
        comingSoon: true,
      },
      {
        name: 'AI Follow-up Drafter',
        description: 'Custom tonal messaging for sensitive brand relations',
        free: false,
        basic: false,
        intermediate: 'Early Access',
        comingSoon: true,
      },
      {
        name: 'Support Level',
        description: 'Response time and assistance tier',
        free: 'Community',
        basic: 'Standard (24h)',
        intermediate: 'Priority (under 4h)',
      },
    ],
  },
];
