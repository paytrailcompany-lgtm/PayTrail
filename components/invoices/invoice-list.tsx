'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR, formatDate, cn } from '@/lib/utils';
import { roundHalfUpPaise } from '@/lib/invoice-math';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import {
  Search,
  PlusCircle,
  Calendar,
  ArrowRight,
} from 'lucide-react';

export interface InvoiceListItemData {
  id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  status: string;
  total_paise: number;
  subtotal_paise: number;
  tax_paise: number;
  tds_rate: number;
  deal: {
    id: string;
    campaign_name: string;
    brand: {
      name: string;
      category?: string;
    };
  };
}

interface InvoiceListProps {
  invoices: InvoiceListItemData[];
}

export function InvoiceList({ invoices }: InvoiceListProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'sent' | 'paid'>('all');

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) {
        return false;
      }

      if (search.trim()) {
        const query = search.toLowerCase();
        const numMatch = inv.invoice_number.toLowerCase().includes(query);
        const brandMatch = inv.deal.brand.name.toLowerCase().includes(query);
        const campaignMatch = inv.deal.campaign_name.toLowerCase().includes(query);
        if (!numMatch && !brandMatch && !campaignMatch) return false;
      }

      return true;
    });
  }, [invoices, search, statusFilter]);

  const counts = useMemo(() => {
    return {
      all: invoices.length,
      draft: invoices.filter((i) => i.status === 'draft').length,
      sent: invoices.filter((i) => i.status === 'sent').length,
      paid: invoices.filter((i) => i.status === 'paid').length,
    };
  }, [invoices]);

  if (invoices.length === 0) {
    return (
      <EmptyState
        card
        preset="invoice"
        title="No invoices generated yet"
        description="Generate GST-compliant invoices with embedded UPI payment QR codes and automatic TDS deduction for your brand deals."
        action={
          <Link
            href="/invoices/new"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'default' }),
              'font-semibold gap-1.5 min-h-[44px]'
            )}
          >
            <PlusCircle className="size-4" />
            <span>Create First Invoice</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Tabs Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, brand, campaign..."
            className="pl-10 text-sm h-11 min-h-[44px] touch-manipulation"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/80 border border-border text-xs overflow-x-auto no-scrollbar">
          {(['all', 'draft', 'sent', 'paid'] as const).map((tab) => {
            const count = counts[tab];
            const isActive = statusFilter === tab;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'px-3.5 py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer touch-manipulation min-h-[36px] flex items-center shrink-0',
                  isActive
                    ? 'bg-card text-foreground shadow-xs border border-border font-bold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                )}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length > 0 ? (
        <>
          {/* Desktop Full-Width Sticky-Header Table (md+) */}
          <div className="hidden md:block rounded-xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-secondary/60 border-b border-border">
                  <tr>
                    <th className="py-3.5 px-5 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                      Invoice #
                    </th>
                    <th className="py-3.5 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                      Brand &amp; Campaign
                    </th>
                    <th className="py-3.5 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                      Status
                    </th>
                    <th className="py-3.5 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                      Issued / Due
                    </th>
                    <th className="py-3.5 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground text-right">
                      Total / Net
                    </th>
                    <th className="py-3.5 px-5 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filtered.map((inv) => {
                    const estimatedTds =
                      inv.tds_rate > 0
                        ? roundHalfUpPaise((inv.subtotal_paise * inv.tds_rate) / 100)
                        : 0;
                    const netPayout = Math.max(0, inv.total_paise - estimatedTds);

                    return (
                      <tr key={inv.id} className="hover:bg-secondary/40 transition-colors">
                        <td className="py-4 px-5 whitespace-nowrap">
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="font-mono font-bold text-sm text-foreground hover:text-brand hover:underline transition-colors"
                          >
                            {inv.invoice_number}
                          </Link>
                        </td>
                        <td className="py-4 px-4">
                          <div className="text-sm font-semibold text-foreground">
                            {inv.deal.brand.name}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-xs">
                            {inv.deal.campaign_name}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="py-4 px-4 text-xs font-mono text-muted-foreground whitespace-nowrap">
                          <div>Issued {formatDate(inv.issue_date)}</div>
                          <div className="mt-0.5">Due {formatDate(inv.due_date)}</div>
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="text-sm font-bold font-mono text-foreground tabular-nums">
                            {formatINR(inv.total_paise)}
                          </div>
                          <div className="text-xs font-mono text-muted-foreground tabular-nums mt-0.5">
                            {inv.tds_rate > 0
                              ? `Net ${formatINR(netPayout)} (${inv.tds_rate}% TDS)`
                              : 'Gross Receivable'}
                          </div>
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold border border-border hover:border-foreground/40 bg-card text-foreground hover:bg-secondary transition-colors"
                          >
                            <span>View</span>
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards (< md) */}
          <div className="md:hidden rounded-xl border border-border bg-card divide-y divide-border">
            {filtered.map((inv) => {
              const estimatedTds =
                inv.tds_rate > 0 ? roundHalfUpPaise((inv.subtotal_paise * inv.tds_rate) / 100) : 0;
              const netPayout = Math.max(0, inv.total_paise - estimatedTds);

              return (
                <div key={inv.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="font-mono font-bold text-sm text-foreground hover:text-brand"
                    >
                      {inv.invoice_number}
                    </Link>
                    <StatusBadge status={inv.status} />
                  </div>
                  <div className="text-sm">
                    <span className="font-semibold text-foreground">{inv.deal.brand.name}</span>
                    <span className="text-muted-foreground"> &middot; {inv.deal.campaign_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                    <Calendar className="size-3.5 shrink-0" />
                    <span>
                      Issued {formatDate(inv.issue_date)} &middot; Due {formatDate(inv.due_date)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-border/60">
                    <div>
                      <span className="text-base font-bold font-mono text-foreground block tabular-nums">
                        {formatINR(inv.total_paise)}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {inv.tds_rate > 0
                          ? `Net: ${formatINR(netPayout)} (${inv.tds_rate}% TDS)`
                          : 'Gross Receivable'}
                      </span>
                    </div>
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border bg-card text-foreground hover:bg-secondary"
                    >
                      <span>View</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="py-12 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          No invoices match your search query.
        </div>
      )}
    </div>
  );
}
