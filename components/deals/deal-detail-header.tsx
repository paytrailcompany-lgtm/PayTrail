'use client';

import * as React from 'react';
import { useState } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { DeleteDealDialog } from './delete-deal-dialog';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit2, Trash2, Building2 } from 'lucide-react';

interface DealDetailHeaderProps {
  deal: {
    id: string;
    campaign_name: string;
    brand_id: string;
    status: string;
    brands?: {
      id: string;
      name: string;
      category: string;
    } | null;
  };
}

export function DealDetailHeader({ deal }: DealDetailHeaderProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const brandName = deal.brands?.name || 'Sponsor Brand';

  return (
    <>
      <div className="space-y-4">
        <Link
          href="/deals"
          className="inline-flex items-center text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to Brand Deals
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Link
                href={`/brands/${deal.brand_id}`}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 uppercase tracking-wider inline-flex items-center gap-1"
              >
                <Building2 className="size-3" />
                <span>{brandName}</span>
              </Link>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <StatusBadge status={deal.status} />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {deal.campaign_name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/deals/${deal.id}/edit`}
              className="inline-flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shadow-2xs min-h-[44px] sm:min-h-9 touch-manipulation"
            >
              <Edit2 className="size-3.5 mr-1.5" />
              Edit Deal
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="min-h-[44px] sm:min-h-9 px-3.5 sm:px-3 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 border-zinc-200 dark:border-zinc-800 touch-manipulation"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      <DeleteDealDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        dealId={deal.id}
        campaignName={deal.campaign_name}
        redirectTo="/deals"
      />
    </>
  );
}
