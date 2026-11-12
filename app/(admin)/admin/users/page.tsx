import Link from 'next/link';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { Search, Users, ArrowRight, ShieldAlert, Sparkles, Filter } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { escapePostgrestFilterValue } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

const ALLOWED_PLAN_FILTERS = new Set(['free', 'basic', 'pro', 'intermediate']);

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; plan?: string }>;
}) {
  await getVerifiedAdminContext();
  const { q, plan } = await searchParams;

  const supabase = createServiceClient();
  let query = supabase
    .from('profiles')
    .select('id, full_name, handle, business_name, plan, is_frozen, created_at')
    .order('created_at', { ascending: false });

  if (plan && ALLOWED_PLAN_FILTERS.has(plan)) {
    query = query.eq('plan', plan as 'free' | 'basic' | 'pro' | 'intermediate');
  }

  const cleanQ = escapePostgrestFilterValue(q, 80);
  if (cleanQ) {
    const term = `%${cleanQ}%`;
    query = query.or(`full_name.ilike.${term},handle.ilike.${term},business_name.ilike.${term}`);
  }

  const { data: users, error } = await query.limit(50);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-zinc-800 gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Creator Ledger</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Registered creators, tier overrides, sensitive credentials inspection, and read-only view-as.
          </p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            name="q"
            defaultValue={q || ''}
            placeholder="Search creators by handle, name, or business..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
          />
        </form>

        <div className="flex items-center space-x-2">
          {['all', 'free', 'basic', 'pro'].map((p) => {
            const isSelected = (plan || 'all') === p;
            return (
              <Link
                key={p}
                href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), plan: p }).toString()}`}
                className={`px-3 py-2 rounded-xl text-xs font-medium capitalize transition-colors ${
                  isSelected
                    ? 'bg-[#FF5A1F] text-white'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                {p}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Creators Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Creator / Studio</th>
                <th className="px-5 py-3.5">Handle</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-zinc-300">
              {(!users || users.length === 0) ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-zinc-500 font-sans">
                    No creators found matching search criteria.
                  </td>
                </tr>
              ) : (
                users.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="px-5 py-4 font-sans font-medium text-zinc-100">
                      <div>{c.full_name || 'Anonymous Creator'}</div>
                      <div className="text-[11px] text-zinc-500 font-normal">{c.business_name || 'Studio'}</div>
                    </td>
                    <td className="px-5 py-4 text-zinc-300 font-sans">
                      <span className="text-[#FF5A1F] font-mono">@{c.handle}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                        c.plan === 'pro'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : c.plan === 'basic'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}>
                        {c.plan}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-sans">
                      {c.is_frozen ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                          Frozen
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-zinc-400 font-sans text-[11px]">
                      {formatDate(c.created_at)}
                    </td>
                    <td className="px-5 py-4 text-right font-sans">
                      <Link
                        href={`/admin/users/${c.id}`}
                        className="inline-flex items-center space-x-1 text-xs text-[#FF5A1F] hover:underline font-medium"
                      >
                        <span>Manage</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
