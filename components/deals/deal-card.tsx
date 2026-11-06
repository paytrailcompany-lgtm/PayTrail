'use client';

import * as React from 'react';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/shared/status-badge';
import { DeleteDealDialog } from './delete-deal-dialog';
import { formatINR, formatDate } from '@/lib/utils';
import {
  Calendar,
  Clock,
  MoreVertical,
  Edit2,
  Trash2,
  ArrowRight,
  Building2,
  FileText,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface DealItemData {
  id: string;
  brand_id: string;
  campaign_name: string;
  deliverables: string;
  total_amount_paise: number;
  currency: string;
  payment_terms_days: number;
  status: string;
  deal_date: string;
  notes: string | null;
  brands?: {
    id: string;
    name: string;
    category: string;
  } | null;
}

interface DealCardProps {
  deal: DealItemData;
}

export function DealCard({ deal }: DealCardProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const brandName = deal.brands?.name || 'Brand Sponsor';
  const formattedAmount = formatINR(deal.total_amount_paise);
  const formattedDate = formatDate(deal.deal_date);

  return (
    <>
      <div className="p-5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all">
        {/* Top bar: Brand & Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                {brandName}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <StatusBadge status={deal.status} />
            </div>
            <Link
              href={`/deals/${deal.id}`}
              className="text-base font-bold text-zinc-900 dark:text-zinc-100 hover:underline block leading-snug"
            >
              {deal.campaign_name}
            </Link>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-10 sm:size-7 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors touch-manipulation"
              aria-label="Deal options"
            >
              <MoreVertical className="size-4 sm:size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem
                onClick={() => router.push(`/deals/${deal.id}`)}
                className="cursor-pointer"
              >
                <FileText className="size-3.5 mr-2" />
                View Deal Details
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/deals/${deal.id}/edit`)}
                className="cursor-pointer"
              >
                <Edit2 className="size-3.5 mr-2" />
                Edit Deal
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteOpen(true)}
                className="cursor-pointer text-red-600 dark:text-red-400 focus:text-red-600"
              >
                <Trash2 className="size-3.5 mr-2" />
                Delete Deal
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Deliverables preview */}
        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
          {deal.deliverables}
        </p>

        {/* Commercial terms & Date */}
        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">Commercial Value</span>
            <span className="text-base font-bold text-zinc-900 dark:text-zinc-100 font-mono tracking-tight">
              {formattedAmount}
            </span>
          </div>

          <div className="text-right space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] text-zinc-500 justify-end">
              <Clock className="size-3 text-zinc-400" />
              <span>
                {deal.payment_terms_days === 0
                  ? 'Immediate'
                  : `Net ${deal.payment_terms_days}d`}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-zinc-400 justify-end">
              <Calendar className="size-3 text-zinc-400" />
              <span>{formattedDate}</span>
            </div>
          </div>
        </div>

        {/* Footer Link */}
        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <Link
            href={`/brands/${deal.brand_id}`}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 py-1 touch-manipulation transition-colors"
          >
            <Building2 className="size-3.5" />
            <span>Brand Profile</span>
          </Link>

          <Link
            href={`/deals/${deal.id}`}
            className="text-xs font-semibold text-foreground hover:text-brand-dark dark:hover:text-brand inline-flex items-center gap-1.5 py-1 touch-manipulation transition-colors"
          >
            <span>Milestones & Invoices</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <DeleteDealDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        dealId={deal.id}
        campaignName={deal.campaign_name}
      />
    </>
  );
}
