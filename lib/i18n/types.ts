export type Locale = 'en' | 'hi' | 'hi-en';

export interface LocaleInfo {
  code: Locale;
  label: string;
  nativeName: string;
  badge: string;
}

export const SUPPORTED_LOCALES: LocaleInfo[] = [
  { code: 'en', label: 'English', nativeName: 'English', badge: 'EN' },
  { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी', badge: 'हि' },
  { code: 'hi-en', label: 'Hinglish', nativeName: 'Hinglish', badge: 'HE' },
];

export const DEFAULT_LOCALE: Locale = 'en';

export interface Dictionary {
  common: {
    brandName: string;
    tagline: string;
    save: string;
    saved: string;
    saving: string;
    cancel: string;
    delete: string;
    edit: string;
    download: string;
    share: string;
    search: string;
    filter: string;
    all: string;
    loading: string;
    retry: string;
    goBack: string;
    goToDashboard: string;
    offline: string;
    online: string;
    offlineNotice: string;
    copy: string;
    copied: string;
    confirm: string;
    status: string;
    amount: string;
    date: string;
    action: string;
    disclaimerTax: string;
  };
  nav: {
    dashboard: string;
    brandsAndContacts: string;
    deals: string;
    invoices: string;
    viralStudio: string;
    designSystem: string;
    freeTools: string;
    getPaidPage: string;
    settings: string;
    signOut: string;
    studioPill: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    totalRevenue: string;
    collectedThisMonth: string;
    pendingPayouts: string;
    overdueAmount: string;
    activeDeals: string;
    averagePaymentDays: string;
    recentDeals: string;
    upcomingMilestones: string;
    newDealButton: string;
    newInvoiceButton: string;
    noDealsYet: string;
    noMilestonesYet: string;
    viewAllDeals: string;
    viewAllInvoices: string;
  };
  deals: {
    status: {
      draft: string;
      sent: string;
      pending: string;
      partially_paid: string;
      overdue: string;
      paid: string;
      disputed: string;
    };
    campaign: string;
    brand: string;
    deliverables: string;
    payoutSchedule: string;
    milestone: string;
    paymentTerms: string;
    newDeal: string;
  };
  pwa: {
    installPrompt: string;
    installButton: string;
    installed: string;
    offlineReady: string;
    offlineTitle: string;
    offlineDesc: string;
    retryConnection: string;
  };
  settings: {
    title: string;
    language: string;
    languageDesc: string;
    theme: string;
    themeDesc: string;
    light: string;
    dark: string;
    system: string;
    whatsAppAssistant: string;
    getPaidPage: string;
  };
}
