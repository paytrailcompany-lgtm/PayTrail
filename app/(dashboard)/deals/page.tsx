import { redirect } from 'next/navigation';
import { getAuthenticatedUser, createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { DealList } from '@/components/deals/deal-list';
import type { DealItemData } from '@/components/deals/deal-card';

export const metadata = {
  title: 'Brand Deals | PayTrail',
  description: 'Log and track creator brand sponsorships, campaigns, and commercial receivables.',
};

export default async function DealsPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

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
      <div className="app-container">
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive text-sm text-destructive font-medium">
          Unable to load brand deals. Please refresh the page or try again in a moment.
        </div>
      </div>
    );
  }

  const typedDeals = (deals || []) as unknown as DealItemData[];

  return (
    <div className="app-container space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Brand Deals &amp; Campaigns
          </h1>
          <p className="mt-1 text-sm sm:text-base text-muted-foreground">
            Log sponsor campaigns, specify contractual deliverables, and monitor payment statuses.
          </p>
        </div>
      </div>

      <DealList initialDeals={typedDeals} />
    </div>
  );
}

