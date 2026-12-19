'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR, formatDate, cn } from '@/lib/utils';
import { roundHalfUpPaise } from '@/lib/invoice-math';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Search,
  PlusCircle,
  FileText,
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
      // Status filter
      if (statusFilter !== 'all' && inv.status !== statusFilter) {
        return false;
      }

      // Search query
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
              buttonVariants({ variant: 'brand', size: 'sm' }),
              'font-semibold gap-1.5'
            )}
          >
            <PlusCircle className="size-3.5" />
            <span>Create First Invoice</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Tabs Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, brand, campaign..."
            className="pl-9 text-base md:text-xs h-11 md:h-8 touch-manipulation"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-secondary/80 border border-border/80 text-xs overflow-x-auto no-scrollbar">
          {(['all', 'draft', 'sent', 'paid'] as const).map((tab) => {
            const count = counts[tab];
            const isActive = statusFilter === tab;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer touch-manipulation min-h-[36px] flex items-center shrink-0',
                  isActive
                    ? 'bg-card text-foreground shadow-xs border border-border/80 font-bold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                )}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Invoice Rows */}
      {filtered.length > 0 ? (
        <div className="rounded-xl border-2 border-border/80 bg-card shadow-xs divide-y divide-border">
          {filtered.map((inv) => {
            const estimatedTds =
              inv.tds_rate > 0 ? roundHalfUpPaise((inv.subtotal_paise * inv.tds_rate) / 100) : 0;
            const netPayout = Math.max(0, inv.total_paise - estimatedTds);

            return (
              <div
                key={inv.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 hover:bg-secondary/40 transition-colors"
              >
                {/* Left: Invoice info */}
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center justify-between sm:justify-start gap-2.5">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="font-mono font-bold text-sm text-foreground hover:underline hover:text-brand-dark dark:hover:text-brand transition-colors"
                    >
                      {inv.invoice_number}
                    </Link>
                    <StatusBadge status={inv.status} />
                  </div>

                  <div className="flex items-center gap-2 text-xs text-foreground/80 flex-wrap">
                    <span className="font-semibold text-foreground">
                      {inv.deal.brand.name}
                    </span>
                    <span>•</span>
                    <span className="text-muted-foreground truncate">{inv.deal.campaign_name}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3" />
                      Issued {formatDate(inv.issue_date)}
                    </span>
                    <span>•</span>
                    <span>Due {formatDate(inv.due_date)}</span>
                  </div>
                </div>

                {/* Right: Amounts & View CTA */}
                <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-border/60 text-left sm:text-right">
                  <div>
                    <span className="text-base sm:text-sm font-bold font-mono text-foreground block">
                      {formatINR(inv.total_paise)}
                    </span>
                    {inv.tds_rate > 0 ? (
                      <span className="text-[10px] text-muted-foreground font-mono block">
                        Net: {formatINR(netPayout)} ({inv.tds_rate}% TDS)
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground font-mono block">
                        Gross Receivable
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/invoices/${inv.id}`}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-8 h-10 sm:h-8 px-4 sm:px-3 rounded-lg text-xs font-semibold border-2 border-border hover:border-foreground/40 bg-card text-foreground hover:bg-secondary transition-all shadow-xs touch-manipulation"
                  >
                    <span>View</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-12 text-center text-xs text-muted-foreground border-2 border-dashed border-border rounded-xl">
          No invoices match your search query.
        </div>
      )}
    </div>
  );
}
