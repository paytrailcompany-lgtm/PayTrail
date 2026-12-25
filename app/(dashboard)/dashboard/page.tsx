import { redirect } from 'next/navigation';
import { getAuthenticatedUser, getAuthenticatedProfile, createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { formatINR, cn } from '@/lib/utils';
import {
  calculateDashboardKPIs,
  deriveTodayActionItems,
  getStartOfMonthString,
  type MetricDeal,
  type MetricMilestone,
  type MetricPayment,
  type MetricContact,
} from '@/lib/dashboard-metrics';
import { TodayActionList } from '@/components/dashboard/today-action-list';
import { RecentDeals } from '@/components/dashboard/recent-deals';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  CreditCard,
  PlusCircle,
  ArrowRight,
  ShieldCheck,
  Zap,
  Receipt,
} from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard | PayTrail',
  description: 'Creator brand deals, milestone receivables, and payment tracking.',
};

export default async function DashboardPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile (cached from layout)
  const profile = await getAuthenticatedProfile(user.id);

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  const today = new Date().toISOString().split('T')[0];
  const startOfMonth = getStartOfMonthString(today);

  // 2. Fetch all user deals (with joined brands and milestones), payments, and contacts concurrently in parallel
  const supabase = await createClient();

  const [dealsRes, paymentsRes, contactsRes] = await Promise.all([
    supabase
      .from('deals')
      .select(`
        id,
        brand_id,
        campaign_name,
        total_amount_paise,
        currency,
        payment_terms_days,
        status,
        deal_date,
        brands (
          id,
          name,
          category
        ),
        milestones (
          id,
          deal_id,
          label,
          custom_label,
          amount_paise,
          due_date,
          status,
          paid_amount_paise,
          paid_at
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),

    supabase
      .from('payments')
      .select('id, milestone_id, amount_paise, paid_on, method')
      .eq('user_id', user.id)
      .gte('paid_on', startOfMonth),

    supabase
      .from('contacts')
      .select('id, user_id, brand_id, name, role, email')
      .eq('user_id', user.id),
  ]);

  type RawDealWithMilestones = MetricDeal & {
    milestones?: MetricMilestone[];
  };

  const rawDeals = (dealsRes.data || []) as unknown as RawDealWithMilestones[];
  const deals: MetricDeal[] = rawDeals;

  const milestones: MetricMilestone[] = rawDeals
    .flatMap((d) => d.milestones || [])
    .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));

  const payments = (paymentsRes.data || []) as MetricPayment[];
  const contacts = (contactsRes.data || []) as MetricContact[];
  const brandIds = Array.from(new Set(deals.map((d) => d.brand_id).filter(Boolean)));

  // 3. Compute live KPIs and Today action items
  const kpis = calculateDashboardKPIs({ milestones, payments, deals, today });
  const todayActionItems = deriveTodayActionItems({ deals, milestones, contacts, today });

  // Mask PAN for display
  const maskedPan = profile.pan
    ? `${profile.pan.slice(0, 5)}****${profile.pan.slice(9)}`
    : 'Not provided';

  return (
    <div className="app-container space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/80">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Welcome back, {profile.full_name}
            </h1>
            <Badge
              variant="outline"
              className="text-xs bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300"
            >
              <CheckCircle2 className="size-3.5 mr-1" />
              Verified creator
            </Badge>
          </div>
          <p className="mt-1.5 text-sm sm:text-base text-muted-foreground">
            {profile.business_name} &middot;{' '}
            <span className="text-foreground/90 font-medium">@{profile.handle}</span>
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
          <Link
            href="/invoices/new"
            className={cn(
              buttonVariants({ variant: 'neo', size: 'default' }),
              'flex-1 sm:flex-none justify-center rounded-xl px-4 min-h-[44px] font-semibold gap-1.5 touch-manipulation'
            )}
          >
            <Receipt className="size-4" />
            <span>New invoice</span>
          </Link>
          <Link
            href="/deals/new"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'default' }),
              'flex-1 sm:flex-none justify-center rounded-xl px-5 min-h-[44px] font-semibold gap-1.5 touch-manipulation'
            )}
          >
            <PlusCircle className="size-4" />
            <span>New brand deal</span>
          </Link>
        </div>
      </div>

      {/* 4-Column KPI Grid (horizontal snap carousel on phones, 2-col tablet, 4-col wide) */}
      <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-1 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
        {/* 1. Total Outstanding */}
        <Card className="min-w-[230px] sm:min-w-0 shrink-0 sm:shrink snap-start p-4 sm:p-6 border border-border rounded-2xl bg-card flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Total outstanding
            </span>
            <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
              <Clock className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-foreground truncate">
              {formatINR(kpis.totalOutstandingPaise)}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {kpis.activeDealsCount} active deal{kpis.activeDealsCount === 1 ? '' : 's'}
            </p>
          </div>
        </Card>

        {/* 2. Overdue */}
        <Card
          className={cn(
            'min-w-[230px] sm:min-w-0 shrink-0 sm:shrink snap-start p-4 sm:p-6 border rounded-2xl bg-card flex flex-col justify-between gap-4',
            kpis.overdueCount > 0 ? 'border-red-500/40 bg-red-500/[0.03]' : 'border-border'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Overdue</span>
            <div className="size-9 rounded-lg bg-red-500/10 flex items-center justify-center text-red-600 dark:text-red-400">
              <AlertCircle className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div
              className={cn(
                'font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums truncate',
                kpis.overdueCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'
              )}
            >
              {formatINR(kpis.totalOverduePaise)}
            </div>
            <p className="text-xs text-muted-foreground">
              {kpis.overdueCount} milestone{kpis.overdueCount === 1 ? '' : 's'} past deadline
            </p>
          </div>
        </Card>

        {/* 3. Collected This Month */}
        <Card className="min-w-[230px] sm:min-w-0 shrink-0 sm:shrink snap-start p-4 sm:p-6 border border-border rounded-2xl bg-card flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Collected this month
            </span>
            <div className="size-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CreditCard className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
              {formatINR(kpis.collectedThisMonthPaise)}
            </div>
            <p className="text-xs text-muted-foreground">
              Settled in bank / UPI this month
            </p>
          </div>
        </Card>

        {/* 4. Active Brands */}
        <Card className="min-w-[230px] sm:min-w-0 shrink-0 sm:shrink snap-start p-4 sm:p-6 border border-border rounded-2xl bg-card flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Active brands
            </span>
            <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
              <Building2 className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {brandIds.length}
            </div>
            <p className="text-xs text-muted-foreground">
              {deals.length} total deal{deals.length === 1 ? '' : 's'} logged
            </p>
          </div>
        </Card>
      </div>

      {/* Main 2-Column Workspace: on mobile "Today: Action Required" appears FIRST above Recent Deals */}
      <div className="flex flex-col xl:grid xl:grid-cols-12 gap-6 items-start">
        {/* Left (~2/3): Recent Brand Deals Ledger Table */}
        <Card className="order-2 xl:order-1 w-full xl:col-span-8 p-4 sm:p-6 border border-border rounded-2xl bg-card space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/80">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                Recent brand deals
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Active sponsorships, delivery milestones, and settlement progress.
              </p>
            </div>
            <Link
              href="/deals"
              className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <RecentDeals deals={deals} milestones={milestones} />
        </Card>

        {/* Right (~1/3): Activity/Reminders + Tax Identity / Invoice Snapshot */}
        <div className="order-1 xl:order-2 w-full xl:col-span-4 space-y-6 min-w-0">
          <section id="today-actions" className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-7 rounded-lg bg-brand/15 flex items-center justify-center text-brand shrink-0">
                  <Zap className="size-4" />
                </div>
                <h2 className="font-display text-base font-bold tracking-tight text-foreground truncate">
                  Today: Action Required
                </h2>
                {todayActionItems.length > 0 && (
                  <Badge variant="brand" className="text-xs font-mono shrink-0">
                    {todayActionItems.length}
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground font-mono shrink-0">
                {new Date().toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            </div>

            <TodayActionList items={todayActionItems} />
          </section>

          <Card className="p-6 border border-border rounded-xl bg-card space-y-4">
            <div className="pb-3 border-b border-border/80">
              <h3 className="font-display text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                Creator tax identity
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Verified legal profile for GST invoicing
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-4 rounded-xl bg-secondary/50 border border-border/70 space-y-1">
                <span className="text-muted-foreground block text-xs font-medium">
                  Business legal name
                </span>
                <span className="font-semibold text-foreground block">
                  {profile.business_name}
                </span>
                <span className="text-muted-foreground text-xs block">{profile.full_name}</span>
              </div>

              <div className="p-4 rounded-xl bg-secondary/50 border border-border/70 space-y-1">
                <span className="text-muted-foreground block text-xs font-medium">
                  Tax ID &amp; primary UPI
                </span>
                <span className="text-foreground font-medium tabular-nums block text-sm">
                  PAN: {maskedPan}
                </span>
                <span className="text-foreground font-medium block break-all text-sm">
                  UPI: {profile.upi_id}
                </span>
              </div>

              <Link
                href="/brands"
                className="p-4 rounded-xl border border-border hover:border-foreground/30 bg-card flex items-center justify-between transition-colors hover:bg-secondary/40 group min-h-[48px]"
              >
                <div className="flex items-center gap-2.5">
                  <Building2 className="size-4 text-muted-foreground group-hover:text-foreground" />
                  <span className="text-sm font-semibold text-foreground">
                    Brand directory ({brandIds.length})
                  </span>
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
