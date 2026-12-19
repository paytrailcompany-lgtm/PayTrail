export interface OnboardingChecklistInput {
  hasProfileAndPayout: boolean;
  dealCount: number;
  invoiceCount: number;
  reminderCount: number;
  hasConnectedWhatsApp: boolean;
}

export interface OnboardingChecklistStep {
  id: 'profile_payout' | 'first_deal' | 'first_invoice' | 'first_reminder' | 'connect_whatsapp';
  title: string;
  description: string;
  href: string;
  completed: boolean;
}

export function evaluateOnboardingChecklist(input: OnboardingChecklistInput): {
  steps: OnboardingChecklistStep[];
  completedCount: number;
  totalCount: number;
  percentComplete: number;
} {
  const steps: OnboardingChecklistStep[] = [
    {
      id: 'profile_payout',
      title: 'Add profile & payout details',
      description: 'Save your business name, UPI ID, or bank details for invoices.',
      href: '/settings',
      completed: input.hasProfileAndPayout,
    },
    {
      id: 'first_deal',
      title: 'Create your first brand deal',
      description: 'Log deliverables, payment terms, and milestone splits.',
      href: '/deals/new',
      completed: input.dealCount > 0,
    },
    {
      id: 'first_invoice',
      title: 'Generate your first invoice',
      description: 'Issue a Tax Invoice or Bill of Supply with UPI QR.',
      href: '/invoices/new',
      completed: input.invoiceCount > 0,
    },
    {
      id: 'first_reminder',
      title: 'Schedule your first reminder',
      description: 'Send or queue an email/WhatsApp follow-up to finance.',
      href: '/deals',
      completed: input.reminderCount > 0,
    },
    {
      id: 'connect_whatsapp',
      title: 'Connect WhatsApp Business (optional)',
      description: 'Link your Meta WABA number for automated WhatsApp follow-ups.',
      href: '/settings/integrations/whatsapp',
      completed: input.hasConnectedWhatsApp,
    },
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  return {
    steps,
    completedCount,
    totalCount,
    percentComplete: Math.round((completedCount / totalCount) * 100),
  };
}
