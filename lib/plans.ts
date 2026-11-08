export type PlanId = 'free' | 'basic' | 'pro' | 'intermediate';
export type NormalizedPlanId = 'free' | 'basic' | 'pro';
export type BillingCycle = 'monthly' | 'yearly';

export const PRICING_CONFIG = {
  pricesIncludeGst: false, // Set to true if prices should include 18% GST by default
  gstRatePercent: 18,      // Standard Indian GST rate for SaaS/software services
  currency: 'INR',
  currencySymbol: '₹',
} as const;

export interface PlanFeature {
  text: string;
  included: boolean;
  comingSoon?: boolean;
}

export interface StudioEntitlements {
  // Viral Guide
  guideAccess: 'preview' | 'core' | 'all'; // preview = 1 guide, core = foundational, all = advanced
  
  // Hook Library
  hooksAccess: 'sample' | 'core' | 'all'; // sample = 3 curated hooks, core = core library, all = 60+ hooks & templates
  
  // AI Tool Monthly Quotas (0 = locked)
  captionsPerMonth: number;
  hashtagsPerMonth: number;
  ideasPerMonth: number;
  
  // Storage & Organization
  maxSavedItems: number; // 0 on Free, 25 on Basic, Infinity on Pro
  customFolders: boolean;
  
  // Experimental & Early Access
  earlyAccessTools: boolean;
}

export interface PlanConfig {
  id: NormalizedPlanId;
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
    publicTools: boolean;
    getPaidPage: {
      enabled: boolean;
      customBranding: boolean;
    };
    whatsappVoiceDealsPerMonth: number;
    pwaAndLocalization: boolean;
    brandApprovalPortal: boolean;
    whatsappBusinessReminders: {
      enabled: boolean;
      monthlyLimit: number | 'unlimited';
    };
  };
  studio: StudioEntitlements;
  features: PlanFeature[];
  ctaText: string;
}

const PRO_PLAN_CONFIG: PlanConfig = {
  id: 'pro',
  name: 'Pro',
  tagline: 'High-volume deal operations, collection analytics, and the full Viral Studio AI suite.',
  popular: false,
  priceMonthlyINR: 799,
  priceYearlyINR: 7990,
  priceMonthlyFormatted: '₹799',
  priceYearlyFormatted: '₹7,990',
  priceYearlyPerMonthFormatted: '₹666',
  limits: {
    activeDeals: 'unlimited',
    invoicesPerMonth: 'unlimited',
    customReminderRules: true,
    multipleContactsPerDeal: true,
    analytics: 'advanced',
    support: 'priority',
    publicTools: true,
    getPaidPage: {
      enabled: true,
      customBranding: true,
    },
    whatsappVoiceDealsPerMonth: 60,
    pwaAndLocalization: true,
    brandApprovalPortal: true,
    whatsappBusinessReminders: {
      enabled: true,
      monthlyLimit: 300,
    },
  },
  studio: {
    guideAccess: 'all',
    hooksAccess: 'all',
    captionsPerMonth: 200,
    hashtagsPerMonth: 150,
    ideasPerMonth: 150,
    maxSavedItems: Infinity,
    customFolders: true,
    earlyAccessTools: true,
  },
  features: [
    { text: 'Everything in Basic, with no limits on deals & invoices', included: true },
    { text: '300 automated WhatsApp reminders / month', included: true },
    { text: 'Custom reminder rules, schedules & quiet hours', included: true },
    { text: 'Multiple reminder contacts per deal (Finance & Agency)', included: true },
    { text: 'Collection analytics & average days-to-pay', included: true },
    { text: 'Viral Studio: All playbooks (core + advanced) & full hooks', included: true },
    { text: 'Viral Studio: AI Ideas (150/mo), Captions (200/mo), Hashtags (150/mo)', included: true },
    { text: 'Viral Studio: Unlimited saved items & custom folders', included: true },
    { text: 'Priority creator support', included: true },
    { text: 'Early access to new tools', included: true },
    { text: 'Brand Payment Reliability Scores', included: true, comingSoon: true },
  ],
  ctaText: 'Choose Pro',
};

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
      publicTools: true,
      getPaidPage: {
        enabled: true,
        customBranding: false,
      },
      whatsappVoiceDealsPerMonth: 0,
      pwaAndLocalization: true,
      brandApprovalPortal: true,
      whatsappBusinessReminders: {
        enabled: false,
        monthlyLimit: 0,
      },
    },
    studio: {
      guideAccess: 'preview',
      hooksAccess: 'sample',
      captionsPerMonth: 0,
      hashtagsPerMonth: 0,
      ideasPerMonth: 0,
      maxSavedItems: 0,
      customFolders: false,
      earlyAccessTools: false,
    },
    features: [
      { text: 'Up to 5 active deals simultaneously', included: true },
      { text: 'Deal & milestone payout tracker', included: true },
      { text: '3 GST-ready invoices / month', included: true },
      { text: 'Manual email reminders only', included: true },
      { text: 'Viral Studio: 1 Playbook preview & 3 sample hooks', included: true },
      { text: 'Dynamic UPI QR on invoices', included: false },
      { text: 'Automated WhatsApp reminders', included: false },
      { text: 'AI Idea, Caption & Hashtag Generators', included: false },
    ],
    ctaText: 'Start free',
  },
  basic: {
    id: 'basic',
    name: 'Basic',
    tagline: 'Automated invoicing, payment follow-ups, and core Viral Studio creation tools.',
    popular: true,
    priceMonthlyINR: 399,
    priceYearlyINR: 3990,
    priceMonthlyFormatted: '₹399',
    priceYearlyFormatted: '₹3,990',
    priceYearlyPerMonthFormatted: '₹333',
    limits: {
      activeDeals: 25,
      invoicesPerMonth: 15,
      customReminderRules: false,
      multipleContactsPerDeal: false,
      analytics: 'basic',
      support: 'standard',
      publicTools: true,
      getPaidPage: {
        enabled: true,
        customBranding: true,
      },
      whatsappVoiceDealsPerMonth: 10,
      pwaAndLocalization: true,
      brandApprovalPortal: true,
      whatsappBusinessReminders: {
        enabled: true,
        monthlyLimit: 20,
      },
    },
    studio: {
      guideAccess: 'core',
      hooksAccess: 'core',
      captionsPerMonth: 15,
      hashtagsPerMonth: 10,
      ideasPerMonth: 0,
      maxSavedItems: 25,
      customFolders: false,
      earlyAccessTools: false,
    },
    features: [
      { text: 'Up to 25 active brand deals', included: true },
      { text: '15 GST/TDS-ready invoices / month with PDF export', included: true },
      { text: 'Dynamic UPI payment links & on-invoice QR codes', included: true },
      { text: 'Automated email reminders on default schedule', included: true },
      { text: '20 automated WhatsApp reminders / month', included: true },
      { text: 'Viral Studio: Core playbook guides & core hook library', included: true },
      { text: 'Viral Studio: AI Captions (15/mo) & Hashtags (10/mo)', included: true },
      { text: 'Viral Studio: Save up to 25 items', included: true },
      { text: 'Viral Studio: AI Idea Generator', included: false },
      { text: 'Custom reminder rules & collection analytics', included: false },
    ],
    ctaText: 'Choose Basic',
  },
  pro: PRO_PLAN_CONFIG,
  intermediate: PRO_PLAN_CONFIG,
};

/**
 * Calculates base price, GST, and total for checkout and invoice calculations
 */
export function calculateSubscriptionPrice(
  planId: NormalizedPlanId,
  billing: BillingCycle
): {
  basePriceINR: number;
  gstAmountINR: number;
  totalAmountINR: number;
  gstRatePercent: number;
  pricesIncludeGst: boolean;
  renewalCycleLabel: string;
} {
  const plan = PRICING_PLANS[planId];
  const basePriceINR = billing === 'yearly' ? plan.priceYearlyINR : plan.priceMonthlyINR;
  const gstRate = PRICING_CONFIG.pricesIncludeGst ? 0 : PRICING_CONFIG.gstRatePercent;
  const gstAmountINR = PRICING_CONFIG.pricesIncludeGst
    ? 0
    : Math.round((basePriceINR * gstRate) / 100);
  const totalAmountINR = basePriceINR + gstAmountINR;

  return {
    basePriceINR,
    gstAmountINR,
    totalAmountINR,
    gstRatePercent: gstRate,
    pricesIncludeGst: PRICING_CONFIG.pricesIncludeGst,
    renewalCycleLabel: billing === 'yearly' ? 'year' : 'month',
  };
}

/**
 * Normalizes any legacy or variant plan ID to a supported tier.
 */
export function normalizePlanId(plan: string | null | undefined): NormalizedPlanId {
  if (!plan) return 'free';
  const clean = plan.toLowerCase().trim();
  if (clean === 'pro' || clean === 'intermediate') return 'pro';
  if (clean === 'basic') return 'basic';
  return 'free';
}

/**
 * Returns studio entitlements for a given plan string.
 */
export function getStudioEntitlements(plan: string | null | undefined): StudioEntitlements {
  const planId = normalizePlanId(plan);
  return PRICING_PLANS[planId].studio;
}

export type StudioToolName = 'guide' | 'hooks' | 'ideas' | 'captions' | 'hashtags' | 'saved' | 'folders';

/**
 * Determines whether a user on a given plan can access a specific studio tool.
 */
export function canAccessStudioTool(
  plan: string | null | undefined,
  tool: StudioToolName
): boolean {
  const entitlements = getStudioEntitlements(plan);
  switch (tool) {
    case 'guide':
    case 'hooks':
      return true; // Visible to all tiers (content is gated internally: preview vs core vs all)
    case 'ideas':
      return entitlements.ideasPerMonth > 0;
    case 'captions':
      return entitlements.captionsPerMonth > 0;
    case 'hashtags':
      return entitlements.hashtagsPerMonth > 0;
    case 'saved':
      return entitlements.maxSavedItems > 0;
    case 'folders':
      return entitlements.customFolders;
    default:
      return false;
  }
}

export interface ComparisonRow {
  category: string;
  features: {
    name: string;
    description?: string;
    free: string | boolean;
    basic: string | boolean;
    pro: string | boolean;
    intermediate?: string | boolean;
    comingSoon?: boolean;
  }[];
}

export const COMPARISON_TABLE: ComparisonRow[] = [
  {
    category: 'Viral Content Studio',
    features: [
      {
        name: 'Viral Guide Playbooks',
        description: 'Step-by-step guides on hook writing, retention, pacing & consistency',
        free: '1 Preview Guide',
        basic: 'Core Guides',
        pro: 'All Guides (Core + Adv)',
        intermediate: 'All Guides (Core + Adv)',
      },
      {
        name: 'Hook & Template Library',
        description: 'High-conversion hooks & fill-in templates filterable by niche & style',
        free: '3 Sample Hooks',
        basic: 'Core Library',
        pro: 'Full Library (60+)',
        intermediate: 'Full Library (60+)',
      },
      {
        name: 'AI Caption Generator',
        description: 'Tonal captions with call-to-actions, hooks, and Hinglish support',
        free: false,
        basic: '15 / month',
        pro: '200 / month',
        intermediate: '200 / month',
      },
      {
        name: 'AI Hashtag Generator',
        description: 'Balanced broad, mid-tier, and niche sets grouped by purpose',
        free: false,
        basic: '10 / month',
        pro: '150 / month',
        intermediate: '150 / month',
      },
      {
        name: 'AI Content Idea Generator',
        description: 'Tailored content concepts with titles, hook angles, and outline beats',
        free: false,
        basic: false,
        pro: '150 / month',
        intermediate: '150 / month',
      },
      {
        name: 'Saved Library & Folders',
        description: 'Save favorite hooks, generated ideas, and organize into custom folders',
        free: false,
        basic: 'Up to 25 items',
        pro: 'Unlimited + Folders',
        intermediate: 'Unlimited + Folders',
      },
    ],
  },
  {
    category: 'Deals & Milestones',
    features: [
      {
        name: 'Active Brand Deals',
        description: 'Simultaneous sponsor campaigns tracked in pipeline',
        free: 'Up to 5',
        basic: 'Up to 25',
        pro: 'Unlimited',
        intermediate: 'Unlimited',
      },
      {
        name: 'Milestone Splitter',
        description: 'Split into Advance, On-Posting, Completion stages',
        free: true,
        basic: true,
        pro: true,
        intermediate: true,
      },
      {
        name: 'Status Engine',
        description: 'Auto-derived Pending, Overdue, Paid, Disputed states',
        free: true,
        basic: true,
        pro: true,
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
        basic: '15 / month',
        pro: 'Unlimited',
        intermediate: 'Unlimited',
      },
      {
        name: 'GST & TDS Auto-Calculation',
        description: '18% GST (CGST/SGST or IGST) & Sec 194J 10% TDS',
        free: true,
        basic: true,
        pro: true,
        intermediate: true,
      },
      {
        name: 'Dynamic UPI QR & VPA',
        description: 'Instant scan-to-pay codes directly on invoice PDF',
        free: false,
        basic: true,
        pro: true,
        intermediate: true,
      },
      {
        name: 'Income Proof Certificates',
        description: 'Official earnings summaries for visa or loan applications',
        free: false,
        basic: false,
        pro: 'Coming soon',
        intermediate: 'Coming soon',
        comingSoon: true,
      },
    ],
  },
  {
    category: 'Automated Reminders',
    features: [
      {
        name: 'Email Follow-up Reminders',
        description: 'Dispatched directly via verified Resend infrastructure',
        free: 'Manual only',
        basic: 'Default Schedule',
        pro: 'Custom Schedules',
        intermediate: 'Custom Schedules',
      },
      {
        name: 'Brand Finance Routing',
        description: 'Sends directly to accounts contact instead of marketing rep',
        free: false,
        basic: true,
        pro: true,
        intermediate: true,
      },
      {
        name: 'Multiple Contacts per Deal',
        description: 'Copy agency reps and finance managers together',
        free: false,
        basic: false,
        pro: true,
        intermediate: true,
      },
      {
        name: 'Quiet Hours & Custom Offsets',
        description: 'Prevent sending reminders on weekends or late night hours',
        free: false,
        basic: false,
        pro: true,
        intermediate: true,
      },
      {
        name: 'WhatsApp Reminders',
        description: 'Official WhatsApp Business Platform reminders from your own verified number',
        free: false,
        basic: '20 / month',
        pro: '300 / month',
        intermediate: '300 / month',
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
        pro: 'Coming soon',
        intermediate: 'Coming soon',
        comingSoon: true,
      },
      {
        name: 'AI Follow-up Drafter',
        description: 'Custom tonal messaging for sensitive brand relations',
        free: false,
        basic: false,
        pro: 'Coming soon',
        intermediate: 'Coming soon',
        comingSoon: true,
      },
      {
        name: 'Support Level',
        description: 'Response time and assistance tier',
        free: 'Community',
        basic: 'Standard (24h)',
        pro: 'Priority (under 4h)',
        intermediate: 'Priority (under 4h)',
      },
    ],
  },
];

/**
 * Determines whether a creator on a given plan can connect their Meta WABA
 * and automate payment reminders.
 */
export function canAccessWhatsAppBusinessReminders(plan: string | null | undefined): boolean {
  const planId = normalizePlanId(plan);
  return PRICING_PLANS[planId].limits.whatsappBusinessReminders.enabled;
}
