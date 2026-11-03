'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR, formatDate } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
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
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardContent className="py-16 text-center space-y-4">
          <div className="size-12 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-400 mx-auto">
            <FileText className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              No invoices generated yet
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Generate GST-compliant invoices with embedded UPI payment QR codes for your brand deals.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/invoices/new"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-2xs"
            >
              <PlusCircle className="size-3.5" />
              <span>Create First Invoice</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Tabs Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-xs w-full">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, brand, campaign..."
            className="pl-8 text-xs h-8"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/40 text-xs">
          {(['all', 'draft', 'sent', 'paid'] as const).map((tab) => {
            const count = counts[tab];
            const isActive = statusFilter === tab;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  isActive
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Invoice Rows */}
      {filtered.length > 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs divide-y divide-zinc-100 dark:divide-zinc-800">
          {filtered.map((inv) => {
            const estimatedTds =
              inv.tds_rate > 0 ? Math.round(inv.subtotal_paise * (inv.tds_rate / 100)) : 0;
            const netPayout = Math.max(0, inv.total_paise - estimatedTds);

            return (
              <div
                key={inv.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/60 dark:hover:bg-zinc-900/60 transition-colors"
              >
                {/* Left: Invoice info */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="font-mono font-bold text-sm text-zinc-900 dark:text-zinc-100 hover:underline hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {inv.invoice_number}
                    </Link>
                    <StatusBadge status={inv.status} />
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 flex-wrap">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                      {inv.deal.brand.name}
                    </span>
                    <span>•</span>
                    <span>{inv.deal.campaign_name}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3" />
                      Issued {formatDate(inv.issue_date)}
                    </span>
                    <span>•</span>
                    <span>Due {formatDate(inv.due_date)}</span>
                  </div>
                </div>

                {/* Right: Amounts & View CTA */}
                <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
                  <div>
                    <span className="text-sm font-bold font-mono text-zinc-900 dark:text-zinc-100 block">
                      {formatINR(inv.total_paise)}
                    </span>
                    {inv.tds_rate > 0 ? (
                      <span className="text-[10px] text-zinc-400 font-mono block">
                        Net: {formatINR(netPayout)} (after {inv.tds_rate}% TDS)
                      </span>
                    ) : (
                      <span className="text-[10px] text-zinc-400 font-mono block">
                        Gross Receivable
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/invoices/${inv.id}`}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shadow-2xs"
                  >
                    <span>View</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-12 text-center text-xs text-zinc-400 border border-dashed rounded-xl">
          No invoices match your search query.
        </div>
      )}
    </div>
  );
}
