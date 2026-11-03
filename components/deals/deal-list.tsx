'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { DealCard, type DealItemData } from './deal-card';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/utils';
import {
  FileText,
  Search,
  Plus,
  Coins,
} from 'lucide-react';

interface DealListProps {
  initialDeals: DealItemData[];
}

const STATUS_FILTERS = [
  { key: 'all', label: 'All Deals' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'pending', label: 'Pending' },
  { key: 'partially_paid', label: 'Partially Paid' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'paid', label: 'Paid' },
  { key: 'disputed', label: 'Disputed' },
];

export function DealList({ initialDeals }: DealListProps) {
  const [deals] = useState<DealItemData[]>(initialDeals);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      const brandName = deal.brands?.name || '';
      const matchesSearch =
        deal.campaign_name.toLowerCase().includes(search.toLowerCase()) ||
        brandName.toLowerCase().includes(search.toLowerCase()) ||
        deal.deliverables.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' || deal.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [deals, search, statusFilter]);

  // Compute total pipeline value of filtered deals
  const totalPipelinePaise = useMemo(() => {
    return filteredDeals.reduce((sum, d) => sum + d.total_amount_paise, 0);
  }, [filteredDeals]);

  return (
    <div className="space-y-6">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-zinc-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deals by campaign, brand sponsor, or deliverables..."
            className="pl-9 h-9 text-xs"
          />
        </div>

        <Link
          href="/deals/new"
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 rounded-md shadow-xs transition-colors shrink-0"
        >
          <Plus className="size-3.5" />
          <span>Log New Deal</span>
        </Link>
      </div>

      {/* Filter Tabs & Value summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === f.key
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredDeals.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 shrink-0">
            <Coins className="size-3.5 text-zinc-400" />
            <span>
              {filteredDeals.length} deal{filteredDeals.length === 1 ? '' : 's'} totaling{' '}
              <strong className="text-zinc-900 dark:text-zinc-100 font-mono">
                {formatINR(totalPipelinePaise)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Deals Grid */}
      {filteredDeals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDeals.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-12 text-center bg-white/50 dark:bg-zinc-900/30">
          <div className="mx-auto size-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
            <FileText className="size-6 text-zinc-400" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {search || statusFilter !== 'all' ? 'No matching deals found' : 'No brand deals logged yet'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-6">
            {search || statusFilter !== 'all'
              ? 'Try modifying your search query or selecting a different status filter.'
              : 'Log your brand sponsorships, agreed deliverables, and payment terms to track incoming money and split milestones.'}
          </p>
          <Link
            href="/deals/new"
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 rounded-md shadow-xs transition-colors"
          >
            <Plus className="size-3.5" />
            Log First Brand Deal
          </Link>
        </div>
      )}
    </div>
  );
}
