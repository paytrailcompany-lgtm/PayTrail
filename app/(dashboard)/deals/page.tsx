import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { DealList } from '@/components/deals/deal-list';
import type { DealItemData } from '@/components/deals/deal-card';

export const metadata = {
  title: 'Brand Deals | PayTrail',
  description: 'Log and track creator brand sponsorships, campaigns, and commercial receivables.',
};

export default async function DealsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch deals for the authenticated creator with joined brand details
  const { data: deals, error } = await supabase
    .from('deals')
    .select(`
      id,
      brand_id,
      campaign_name,
      deliverables,
      total_amount_paise,
      currency,
      payment_terms_days,
      status,
      deal_date,
      notes,
      brands (
        id,
        name,
        category
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    logger.error('Failed to load deals in deals page', error, { userId: user.id });
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="p-4 rounded-xl bg-destructive/10 border-2 border-destructive text-xs text-destructive font-medium">
          Unable to load brand deals. Please refresh the page or try again in a moment.
        </div>
      </div>
    );
  }

  const typedDeals = (deals || []) as unknown as DealItemData[];

  return (
    <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Brand Deals & Campaigns
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Log sponsor campaigns, specify contractual deliverables, and monitor payment statuses.
          </p>
        </div>
      </div>

      <DealList initialDeals={typedDeals} />
    </div>
  );
}

