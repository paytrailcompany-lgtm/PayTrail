import { headers } from 'next/headers';
import Link from 'next/link';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { getAdminSecurityStatusMetrics } from '@/lib/security/admin-metrics';
import { createServiceClient } from '@/lib/supabase/service';
import { SecurityStatusCard } from '@/components/admin/security-status-card';
import { formatINR } from '@/lib/utils';
import {
  Users,
  Briefcase,
  IndianRupee,
  Clock,
  AlertOctagon,
  ArrowRight,
  Shield,
  FileEdit,
  Radio,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const { user } = await getVerifiedAdminContext();
  const headerList = await headers();
  const forwardedFor = headerList.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : headerList.get('x-real-ip') || '127.0.0.1';

  const metrics = await getAdminSecurityStatusMetrics(clientIp);
  const supabase = createServiceClient();

  // Query high-level platform stats
  const [
    { count: creatorsCount },
    { count: dealsCount },
    { data: invoicesData },
    { count: pendingRemindersCount },
    { count: failedWaCount },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('deals').select('*', { count: 'exact', head: true }),
    supabase.from('invoices').select('total_paise, status'),
    supabase.from('reminders').select('*', { count: 'exact', head: true }).eq('status', 'scheduled'),
    supabase.from('whatsapp_messages').select('*', { count: 'exact', head: true }).eq('status', 'failed'),
  ]);

  const totalInvoicedPaise = (invoicesData || []).reduce((acc, inv) => acc + (inv.total_paise || 0), 0);
  const totalPaidPaise = (invoicesData || [])
    .filter((inv) => inv.status === 'paid')
    .reduce((acc, inv) => acc + (inv.total_paise || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-8">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-zinc-800 gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Executive Overview</h1>
          <p className="text-xs text-zinc-400 mt-1 font-mono">
            Owner Session Active • ID: {user.id.slice(0, 8)}•••••••• • AAL2 Verified
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            href="/admin/users"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Manage Creators</span>
          </Link>
          <Link
            href="/admin/whatsapp"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#FF5A1F] text-white text-xs font-medium hover:bg-[#E04D15] transition-colors"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Kill Switches</span>
          </Link>
        </div>
      </div>

      {/* Security Status Card */}
      <SecurityStatusCard metrics={metrics} />

      {/* Platform KPIs Grid */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-zinc-200">Platform Volume & Telemetry</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* 1. Total Creators */}
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Creators</span>
              <Users className="w-4 h-4 text-zinc-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100 font-mono">
                {creatorsCount || 0}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">Registered studios</p>
            </div>
          </div>

          {/* 2. Deals Logged */}
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Campaign Deals</span>
              <Briefcase className="w-4 h-4 text-zinc-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100 font-mono">
                {dealsCount || 0}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">Brand deliverables tracked</p>
            </div>
          </div>

          {/* 3. Invoiced Volume */}
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Platform Volume</span>
              <IndianRupee className="w-4 h-4 text-[#FF5A1F]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100 font-mono">
                {formatINR(totalInvoicedPaise)}
              </div>
              <p className="text-[11px] text-emerald-400 mt-0.5 font-medium">
                {formatINR(totalPaidPaise)} collected
              </p>
            </div>
          </div>

          {/* 4. Scheduled Reminders */}
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Pending Sweeps</span>
              <Clock className="w-4 h-4 text-zinc-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100 font-mono">
                {pendingRemindersCount || 0}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">Scheduled follow-ups</p>
            </div>
          </div>

          {/* 5. Failed Messages */}
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Failed Dispatches</span>
              <AlertOctagon className={`w-4 h-4 ${(failedWaCount || 0) > 0 ? 'text-amber-400' : 'text-zinc-500'}`} />
            </div>
            <div>
              <div className={`text-2xl font-bold font-mono ${(failedWaCount || 0) > 0 ? 'text-amber-400' : 'text-zinc-100'}`}>
                {failedWaCount || 0}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">WhatsApp delivery errors</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Access Action Shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/admin/users"
          className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors group flex items-start justify-between"
        >
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Users className="w-4 h-4 text-[#FF5A1F]" />
              <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-[#FF5A1F] transition-colors">
                Creators & Plans
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Search creators, override tiers, view masked tax IDs, or launch read-only view-as.
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:translate-x-1 group-hover:text-zinc-300 transition-transform mt-0.5 shrink-0" />
        </Link>

        <Link
          href="/admin/content"
          className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors group flex items-start justify-between"
        >
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <FileEdit className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-blue-400 transition-colors">
                Content Manager
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Create and edit public Viral Studio playbook guides and hook templates in database.
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:translate-x-1 group-hover:text-zinc-300 transition-transform mt-0.5 shrink-0" />
        </Link>

        <Link
          href="/admin/audit"
          className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-colors group flex items-start justify-between"
        >
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-emerald-400 transition-colors">
                Audit Trail & Compliance
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Search immutable system activity logs, filter by IP and user, export to CSV.
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:translate-x-1 group-hover:text-zinc-300 transition-transform mt-0.5 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
