import React from 'react';
import Link from 'next/link';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { formatINR, formatDate } from '@/lib/utils';
import { CreditCard, TrendingUp, Users, AlertCircle, ArrowUpRight, DollarSign } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminBillingPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  // 1. Fetch Subscription Tier Counts
  const { data: profiles } = await supabase
    .from('profiles')
    .select('plan');

  const plans = { free: 0, basic: 0, pro: 0, intermediate: 0 };
  (profiles || []).forEach((p) => {
    const pl = (p.plan as keyof typeof plans) || 'free';
    if (plans[pl] !== undefined) plans[pl]++;
    else plans.free++;
  });

  // Calculate estimated platform MRR
  // Basic: ₹499/mo, Pro: ₹1,499/mo
  const estimatedMrrPaise = (plans.basic * 499 + plans.pro * 1499) * 100;

  // 2. Fetch Invoices Aggregates & Recent Invoices
  const { data: invoices } = await supabase
    .from('invoices')
    .select('id, invoice_number, total_paise, status, due_date, created_at, user_id, deal_id')
    .order('created_at', { ascending: false })
    .limit(30);

  let totalPaidPaise = 0;
  let overdueCount = 0;
  let paidCount = 0;
  let pendingCount = 0;

  (invoices || []).forEach((inv) => {
    if (inv.status === 'paid') {
      totalPaidPaise += Number(inv.total_paise || 0);
      paidCount++;
    } else if (inv.status === 'overdue') {
      overdueCount++;
    } else if (inv.status === 'sent') {
      pendingCount++;
    }
  });

  // Fetch handles for creator user_ids
  const userIds = Array.from(new Set((invoices || []).map((i) => i.user_id)));
  const { data: userProfiles } = userIds.length > 0
    ? await supabase.from('profiles').select('id, handle, full_name').in('id', userIds)
    : { data: [] };

  const handleMap = new Map<string, string>();
  (userProfiles || []).forEach((u) => handleMap.set(u.id, u.handle || u.full_name || 'Creator'));

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-zinc-800 gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Billing & Subscriptions</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Global subscription revenue, MRR estimation, creator tiers, and brand invoice settlement streams.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Link
            href="/admin/users"
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs text-zinc-300 font-medium transition-colors"
          >
            Manage User Plans &rarr;
          </Link>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Estimated MRR */}
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Estimated SaaS MRR</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-zinc-100 font-mono">
            {formatINR(estimatedMrrPaise)}
          </div>
          <p className="text-[11px] text-zinc-500">
            From {plans.basic + plans.pro} paid subscriptions
          </p>
        </div>

        {/* Total Settled Volume */}
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Paid Invoices Volume</span>
            <div className="w-8 h-8 rounded-xl bg-[#FF5A1F]/10 border border-[#FF5A1F]/20 flex items-center justify-center text-[#FF5A1F]">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-zinc-100 font-mono">
            {formatINR(totalPaidPaise)}
          </div>
          <p className="text-[11px] text-zinc-500">
            {paidCount} settled deals across creators
          </p>
        </div>

        {/* Active Pro Creators */}
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Paid Tier Adoption</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-zinc-100 font-mono">
            {plans.basic + plans.pro}{' '}
            <span className="text-xs font-normal text-zinc-400">/ {profiles?.length || 0} creators</span>
          </div>
          <p className="text-[11px] text-zinc-500">
            {plans.pro} Pro Studio • {plans.basic} Basic
          </p>
        </div>

        {/* Overdue Deals */}
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Overdue Invoices</span>
            <div className="w-8 h-8 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-red-400 font-mono">
            {overdueCount}
          </div>
          <p className="text-[11px] text-zinc-500">
            Automated WhatsApp reminders active
          </p>
        </div>
      </div>

      {/* Plan Distribution Breakdown */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-100">Subscription Plan Breakdown</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">Free Tier</span>
              <span className="text-xs font-mono text-zinc-500">₹0/mo</span>
            </div>
            <div className="mt-2 text-xl font-bold text-zinc-200 font-mono">{plans.free}</div>
            <p className="text-[11px] text-zinc-500 mt-1">1 active deal limit</p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-400">Basic Creator</span>
              <span className="text-xs font-mono text-blue-400/80">₹499/mo</span>
            </div>
            <div className="mt-2 text-xl font-bold text-zinc-200 font-mono">{plans.basic}</div>
            <p className="text-[11px] text-zinc-500 mt-1">5 active deals limit</p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#FF5A1F]">Pro Studio</span>
              <span className="text-xs font-mono text-[#FF5A1F]/80">₹1,499/mo</span>
            </div>
            <div className="mt-2 text-xl font-bold text-zinc-200 font-mono">{plans.pro}</div>
            <p className="text-[11px] text-zinc-500 mt-1">Unlimited deals & custom links</p>
          </div>
        </div>
      </div>

      {/* Recent Invoice Stream */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CreditCard className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Live Invoice Stream</h2>
          </div>
          <span className="text-xs text-zinc-500">Last 30 invoices platform-wide</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Invoice #</th>
                <th className="px-5 py-3.5">Creator</th>
                <th className="px-5 py-3.5">Client / Brand</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Due Date</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-zinc-300">
              {(!invoices || invoices.length === 0) ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-zinc-500 font-sans">
                    No invoices recorded on the platform yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const creatorHandle = handleMap.get(inv.user_id) || 'creator';
                  return (
                    <tr key={inv.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4 font-bold text-zinc-200">
                        {inv.invoice_number}
                      </td>
                      <td className="px-5 py-4 font-sans text-zinc-300">
                        <Link
                          href={`/admin/users/${inv.user_id}`}
                          className="text-[#FF5A1F] hover:underline"
                        >
                          @{creatorHandle}
                        </Link>
                      </td>
                      <td className="px-5 py-4 font-sans text-zinc-300">
                        {inv.deal_id ? `Deal #${inv.deal_id.slice(0, 8)}` : 'Direct Invoice'}
                      </td>
                      <td className="px-5 py-4 font-bold text-zinc-100">
                        {formatINR(inv.total_paise)}
                      </td>
                      <td className="px-5 py-4 font-sans">
                        <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                          inv.status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : inv.status === 'overdue'
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : inv.status === 'sent'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-sans text-zinc-400 text-[11px]">
                        {formatDate(inv.due_date)}
                      </td>
                      <td className="px-5 py-4 text-right font-sans">
                        <Link
                          href={`/admin/users/${inv.user_id}`}
                          className="text-xs text-zinc-400 hover:text-zinc-200"
                        >
                          View Creator &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
