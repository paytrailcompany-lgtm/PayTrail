import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR } from '@/lib/utils';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  CreditCard,
  PlusCircle,
  ArrowUpRight,
  ShieldCheck,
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  // Mask PAN for security & privacy compliance (e.g. ABCDE****F)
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
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatINR(0)}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Active milestones across pending brand deals
            </p>
          </CardContent>
        </Card>

        {/* Overdue */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Overdue
            </CardTitle>
            <AlertCircle className="size-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatINR(0)}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              0 invoices requiring automated follow-up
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
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatINR(0)}
            </div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
              Payments reconciled to date
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Profile & Onboarding Verification Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Step 1 Setup Status: Complete
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500 mt-0.5">
                  Your creator identity, tax settings, and payout endpoints are established.
                </CardDescription>
              </div>
              <StatusBadge status="paid" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                  Legal Entity / Name
                </span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 text-sm">
                  {profile.full_name}
                </span>
                <span className="text-zinc-500 block">{profile.business_name}</span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                  Tax Identification (PAN / GST)
                </span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 text-sm font-mono">
                  {maskedPan}
                </span>
                <span className="text-zinc-500 block">
                  {profile.gstin ? `GSTIN: ${profile.gstin}` : 'Not GST Registered (Exempt)'}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                  Primary UPI ID
                </span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 text-sm font-mono">
                  {profile.upi_id}
                </span>
                <span className="text-zinc-500 block">Configured for Invoice QR codes</span>
              </div>

              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-400 block uppercase font-mono text-[10px]">
                  Billing Address
                </span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200 line-clamp-2">
                  {profile.address}
                </span>
              </div>
            </div>

            <Link
              href="/brands"
              className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-between transition-colors shadow-2xs group"
            >
              <div className="flex items-center gap-2.5">
                <Building2 className="size-4 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-zinc-100" />
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  <strong className="text-zinc-900 dark:text-zinc-200">Brand & Contact Directory:</strong> Manage sponsor partners and finance contacts
                </span>
              </div>
              <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1 group-hover:underline">
                Open Directory <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
          </CardContent>
        </Card>

        {/* Security Summary Card */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-600" />
              Security & Privacy
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Enterprise data protection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            <p>
              Row-Level Security (RLS) is active on all database tables. Other creators cannot read or access your deals, rates, PAN, or contacts.
            </p>
            <p>
              All currency figures are strictly modeled and stored as 64-bit integer paise to prevent rounding errors.
            </p>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-400">
              Timezone: <span className="font-mono text-zinc-600 dark:text-zinc-300">{profile.timezone}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

