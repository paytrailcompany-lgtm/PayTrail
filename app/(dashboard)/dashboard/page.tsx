import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatINR } from '@/lib/utils';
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
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  const today = new Date().toISOString().split('T')[0];
  const startOfMonth = getStartOfMonthString(today);

  // 2. Fetch all user deals
  const { data: dealsData } = await supabase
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
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const deals = (dealsData || []) as unknown as MetricDeal[];
  const dealIds = deals.map((d) => d.id);

  // 3. Fetch all milestones for these deals
  let milestones: MetricMilestone[] = [];
  let payments: MetricPayment[] = [];

  if (dealIds.length > 0) {
    const { data: milestonesData } = await supabase
      .from('milestones')
      .select('id, deal_id, label, custom_label, amount_paise, due_date, status, paid_amount_paise, paid_at')
      .in('deal_id', dealIds)
      .order('due_date', { ascending: true });

    milestones = (milestonesData || []) as MetricMilestone[];

    // 4. Fetch payments recorded this month
    const milestoneIds = milestones.map((m) => m.id);
    if (milestoneIds.length > 0) {
      const { data: paymentsData } = await supabase
        .from('payments')
        .select('amount_paise, paid_on')
        .in('milestone_id', milestoneIds)
        .gte('paid_on', startOfMonth);

      payments = (paymentsData || []) as MetricPayment[];
    }
  }

  // 5. Fetch contacts for brands in user deals
  const brandIds = Array.from(new Set(deals.map((d) => d.brand_id)));
  let contacts: MetricContact[] = [];

  if (brandIds.length > 0) {
    const { data: contactsData } = await supabase
      .from('contacts')
      .select('id, brand_id, role, name, email')
      .in('brand_id', brandIds)
      .eq('user_id', user.id);

    contacts = (contactsData || []) as MetricContact[];
  }

  // 6. Compute live KPIs and Today action items
  const kpis = calculateDashboardKPIs({ milestones, payments, deals, today });
  const todayActionItems = deriveTodayActionItems({ deals, milestones, contacts, today });

  // Mask PAN for display
  const maskedPan = profile.pan
    ? `${profile.pan.slice(0, 5)}****${profile.pan.slice(9)}`
    : 'Not provided';

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Welcome back, {profile.full_name}
            </h1>
            <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
              <CheckCircle2 className="size-3 mr-1" />
              Verified Profile
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {profile.business_name} • <span className="font-mono">@{profile.handle}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/deals/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-xs"
          >
            <PlusCircle className="size-3.5" />
            <span>New Brand Deal</span>
          </Link>
        </div>
      </div>

      {/* Financial Overview KPI Cards (8px grid spacing) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Outstanding */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Total Outstanding
            </CardTitle>
            <Clock className="size-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {formatINR(kpis.totalOutstandingPaise)}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Active milestones across {kpis.activeDealsCount} pending deal{kpis.activeDealsCount === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>

        {/* Overdue */}
        <Card className={`border-zinc-200 dark:border-zinc-800 shadow-xs ${kpis.overdueCount > 0 ? 'border-red-200 dark:border-red-950/70 bg-red-50/10' : ''}`}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Overdue
            </CardTitle>
            <AlertCircle className={`size-4 ${kpis.overdueCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-zinc-400'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold tracking-tight font-mono ${kpis.overdueCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
              {formatINR(kpis.totalOverduePaise)}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              {kpis.overdueCount} milestone{kpis.overdueCount === 1 ? '' : 's'} past due date
            </p>
          </CardContent>
        </Card>

        {/* Collected This Month */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Collected This Month
            </CardTitle>
            <CreditCard className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
              {formatINR(kpis.collectedThisMonthPaise)}
            </div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
              Settlements reconciled this month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* "Today" Action List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="size-4 text-amber-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Today: Action Required
            </h2>
            {todayActionItems.length > 0 && (
              <Badge variant="secondary" className="text-xs font-mono">
                {todayActionItems.length}
              </Badge>
            )}
          </div>
          <span className="text-xs text-zinc-400 font-mono">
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
        <Card className="lg:col-span-2 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Recent Brand Deals
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 mt-0.5">
                Active sponsorships, delivery milestones, and settlement status.
              </CardDescription>
            </div>
            <Link
              href="/deals"
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <RecentDeals deals={deals} milestones={milestones} />
          </CardContent>
        </Card>

        {/* Creator Identity & Compliance Snapshot */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-600" />
              Creator Details & Tax Profile
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Verified identity for GST & invoices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
              <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                Business Legal Name
              </span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100 block">
                {profile.business_name}
              </span>
              <span className="text-zinc-500 block">{profile.full_name}</span>
            </div>

            <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
              <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                Tax ID & Primary UPI
              </span>
              <span className="font-mono text-zinc-800 dark:text-zinc-200 block">
                PAN: {maskedPan}
              </span>
              <span className="font-mono text-zinc-800 dark:text-zinc-200 block">
                UPI: {profile.upi_id}
              </span>
            </div>

            <Link
              href="/brands"
              className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-between transition-colors shadow-2xs group"
            >
              <div className="flex items-center gap-2">
                <Building2 className="size-3.5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-zinc-100" />
                <span className="text-xs text-zinc-700 dark:text-zinc-300">
                  Brand Directory ({brandIds.length})
                </span>
              </div>
              <ArrowRight className="size-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
