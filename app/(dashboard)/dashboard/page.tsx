import { redirect } from 'next/navigation';
import { getAuthenticatedUser, getAuthenticatedProfile, createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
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
    <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b-2 border-foreground/15">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-foreground">
              Welcome back, {profile.full_name}
            </h1>
            <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="size-3 mr-1" />
              Verified Creator
            </Badge>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            {profile.business_name} • <span className="font-mono text-foreground font-semibold">@{profile.handle}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Link
            href="/deals/new"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'sm' }),
              'w-full sm:w-auto justify-center font-semibold gap-1.5 min-h-[44px] md:min-h-9 h-11 md:h-9 text-base md:text-sm touch-manipulation'
            )}
          >
            <PlusCircle className="size-4 sm:size-3.5" />
            <span>New Brand Deal</span>
          </Link>
        </div>
      </div>

      {/* Financial Overview KPI Cards (Neo-brutalist cards on 8px grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
        {/* Total Outstanding */}
        <Card variant="neo" className="p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Total Outstanding
            </span>
            <div className="size-7 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground">
              <Clock className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight font-mono text-foreground truncate">
              {formatINR(kpis.totalOutstandingPaise)}
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              Across {kpis.activeDealsCount} active deal{kpis.activeDealsCount === 1 ? '' : 's'}
            </p>
          </div>
        </Card>

        {/* Overdue */}
        <Card
          variant="neo"
          className={`p-4 sm:p-6 flex flex-col justify-between ${
            kpis.overdueCount > 0 ? 'bg-red-50/20 dark:bg-red-950/20 border-red-600' : ''
          }`}
        >
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Overdue
            </span>
            <div className="size-7 rounded-lg bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-800 flex items-center justify-center text-red-600">
              <AlertCircle className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div
              className={`font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight font-mono truncate ${
                kpis.overdueCount > 0 ? 'text-red-600' : 'text-foreground'
              }`}
            >
              {formatINR(kpis.totalOverduePaise)}
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              {kpis.overdueCount} milestone{kpis.overdueCount === 1 ? '' : 's'} past deadline
            </p>
          </div>
        </Card>

        {/* Collected This Month */}
        <Card variant="neo" className="p-4 sm:p-6 flex flex-col justify-between sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Collected This Month
            </span>
            <div className="size-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center text-emerald-600">
              <CreditCard className="size-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight font-mono text-emerald-600 dark:text-emerald-400 truncate">
              {formatINR(kpis.collectedThisMonthPaise)}
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              Settled in bank / UPI this month
            </p>
          </div>
        </Card>
      </div>

      {/* "Today" Action List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-lg bg-brand-tint border border-brand/40 flex items-center justify-center text-brand-dark">
              <Zap className="size-3.5" />
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
              Today: Action Required
            </h2>
            {todayActionItems.length > 0 && (
              <Badge variant="brand" className="text-xs font-mono">
                {todayActionItems.length}
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground font-mono">
            {new Date().toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>

        <TodayActionList items={todayActionItems} />
      </div>

      {/* Recent Deals & Quick Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Deals */}
        <Card variant="neo" className="lg:col-span-2 p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b-2 border-border/80">
            <div>
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                Recent Brand Deals
              </h3>
              <p className="text-xs text-muted-foreground">
                Active sponsorships, delivery milestones, and settlement progress.
              </p>
            </div>
            <Link
              href="/deals"
              className="text-xs font-semibold text-brand-dark hover:underline inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>
          <RecentDeals deals={deals} milestones={milestones} />
        </Card>

        {/* Creator Identity & Compliance Snapshot */}
        <Card variant="neo" className="p-6 space-y-4">
          <div className="pb-3 border-b-2 border-border/80">
            <h3 className="font-display text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-600" />
              Creator Tax Identity
            </h3>
            <p className="text-xs text-muted-foreground">
              Verified legal profile for GST invoicing
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-1">
              <span className="text-muted-foreground block uppercase font-mono text-[10px]">
                Business Legal Name
              </span>
              <span className="font-bold text-foreground block">
                {profile.business_name}
              </span>
              <span className="text-muted-foreground block">{profile.full_name}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-1">
              <span className="text-muted-foreground block uppercase font-mono text-[10px]">
                Tax ID & Primary UPI
              </span>
              <span className="font-mono text-foreground font-semibold block">
                PAN: {maskedPan}
              </span>
              <span className="font-mono text-foreground font-semibold block break-all">
                UPI: {profile.upi_id}
              </span>
            </div>

            <Link
              href="/brands"
              className="p-3.5 rounded-xl border-2 border-border hover:border-foreground/40 bg-card flex items-center justify-between transition-all shadow-xs group"
            >
              <div className="flex items-center gap-2">
                <Building2 className="size-3.5 text-muted-foreground group-hover:text-foreground" />
                <span className="text-xs font-semibold text-foreground">
                  Brand Directory ({brandIds.length})
                </span>
              </div>
              <ArrowRight className="size-3 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
