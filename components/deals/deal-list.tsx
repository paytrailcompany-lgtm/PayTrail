'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { DealCard, type DealItemData } from './deal-card';
import { Input } from '@/components/ui/input';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatINR, cn } from '@/lib/utils';
import {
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
      {/* Sticky Mobile Search & Action Bar */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-10 bg-background/95 backdrop-blur-md py-2 -mx-4 px-4 sm:static sm:bg-transparent sm:backdrop-blur-none sm:p-0 sm:mx-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deals by campaign, brand sponsor, or deliverables..."
            className="pl-10 h-12 sm:h-11 min-h-[44px] rounded-xl text-base sm:text-sm touch-manipulation"
          />
        </div>

        <Link
          href="/deals/new"
          className={cn(
            buttonVariants({ variant: 'brand', size: 'default' }),
            'hidden sm:inline-flex justify-center font-semibold gap-2 shrink-0 min-h-[44px] h-11 px-5 text-sm touch-manipulation'
          )}
        >
          <Plus className="size-4" />
          <span>Log New Deal</span>
        </Link>
      </div>

      {/* Filter Tabs & Value summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b-2 border-border/80">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={cn(
                'px-3.5 py-1.5 min-h-[36px] flex items-center rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer touch-manipulation',
                statusFilter === f.key
                  ? 'bg-foreground text-background shadow-hard'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredDeals.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0 font-mono">
            <Coins className="size-3.5 text-muted-foreground" />
            <span>
              {filteredDeals.length} deal{filteredDeals.length === 1 ? '' : 's'} totaling{' '}
              <strong className="text-foreground font-bold font-mono">
                {formatINR(totalPipelinePaise)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Deals Grid */}
      {filteredDeals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {filteredDeals.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      ) : (
        /* Empty State with WebP Illustration */
        <EmptyState
          card
          preset="wallet"
          title={search || statusFilter !== 'all' ? 'No matching deals found' : 'No brand deals logged yet'}
          description={
            search || statusFilter !== 'all'
              ? 'Try modifying your search query or selecting a different status filter.'
              : 'Log your brand sponsorships, agreed deliverables, and payment terms to track incoming money and split milestones.'
          }
          action={
            <Link
              href="/deals/new"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'font-semibold gap-1.5'
              )}
            >
              <Plus className="size-3.5" />
              Log First Brand Deal
            </Link>
          }
        />
      )}
    </div>
  );
}
