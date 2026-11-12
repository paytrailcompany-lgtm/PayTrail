'use client';

import * as React from 'react';
import { useState } from 'react';
import Link from 'next/link';
import { BrandDialog } from './brand-dialog';
import { ContactDialog } from './contact-dialog';
import { DeleteDialog } from './delete-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ExternalLink,
  Users,
  MoreVertical,
  Edit2,
  Trash2,
  Plus,
  ArrowRight,
  Landmark,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { sanitizeRenderableHref } from '@/lib/security/sanitize';

export interface BrandData {
  id: string;
  name: string;
  category: string;
  website: string | null;
  created_by: string | null;
  created_at: string;
  contactCount?: number;
  hasFinanceContact?: boolean;
}

interface BrandCardProps {
  brand: BrandData;
  currentUserId: string;
}

export function BrandCard({ brand, currentUserId }: BrandCardProps) {
  const [editBrandOpen, setEditBrandOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [deleteBrandOpen, setDeleteBrandOpen] = useState(false);

  const isOwner = brand.created_by === currentUserId;
  const initial = brand.name.charAt(0).toUpperCase();

  return (
    <>
      <div className="p-5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 transition-all hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-xs">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-sm font-bold text-zinc-800 dark:text-zinc-200 shrink-0">
              {initial}
            </div>
            <div className="space-y-1">
              <Link
                href={`/brands/${brand.id}`}
                className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 hover:underline flex items-center gap-1.5"
              >
                <span>{brand.name}</span>
              </Link>
              <Badge variant="outline" className="text-[10px] font-normal text-zinc-600 dark:text-zinc-400">
                {brand.category}
              </Badge>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-10 sm:size-7 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors touch-manipulation"
              aria-label="Brand actions"
            >
              <MoreVertical className="size-4 sm:size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem onClick={() => setAddContactOpen(true)} className="cursor-pointer">
                <Plus className="size-3.5 mr-2" />
                Add Contact
              </DropdownMenuItem>
              {isOwner && (
                <>
                  <DropdownMenuItem onClick={() => setEditBrandOpen(true)} className="cursor-pointer">
                    <Edit2 className="size-3.5 mr-2" />
                    Edit Brand
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setDeleteBrandOpen(true)}
                    className="cursor-pointer text-red-600 dark:text-red-400 focus:text-red-600"
                  >
                    <Trash2 className="size-3.5 mr-2" />
                    Delete Brand
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Info row */}
        <div className="space-y-2 text-xs text-zinc-500">
          {(() => {
            const safeWebsite = sanitizeRenderableHref(brand.website);
            return safeWebsite ? (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors truncate max-w-full"
              >
                <span className="truncate">{safeWebsite.replace(/^https?:\/\//, '')}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            ) : (
              <span className="text-zinc-400 text-[11px]">No website listed</span>
            );
          })()}

          <div className="flex items-center gap-3 pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[11px]">
            <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
              <Users className="size-3.5 text-zinc-400" />
              <span>{brand.contactCount || 0} Contacts</span>
            </div>
            {brand.hasFinanceContact && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[10px]">
                <Landmark className="size-3" />
                Finance ready
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted-foreground ml-auto">
              <span className="size-1.5 rounded-full bg-brand" />
              Score: Soon
            </span>
          </div>
        </div>

        {/* Footer actions */}
        <div className="pt-2 flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAddContactOpen(true)}
            className="h-7 px-2 text-xs font-normal text-zinc-500 hover:text-zinc-900"
          >
            <Plus className="size-3 mr-1" />
            Add Contact
          </Button>

          <Link
            href={`/brands/${brand.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline"
          >
            <span>View directory</span>
            <ArrowRight className="size-3" />
          </Link>
        </div>
      </div>

      {isOwner && (
        <BrandDialog
          open={editBrandOpen}
          onOpenChange={setEditBrandOpen}
          brand={brand}
        />
      )}

      <ContactDialog
        open={addContactOpen}
        onOpenChange={setAddContactOpen}
        brandId={brand.id}
        brandName={brand.name}
      />

      {isOwner && (
        <DeleteDialog
          open={deleteBrandOpen}
          onOpenChange={setDeleteBrandOpen}
          type="brand"
          id={brand.id}
          name={brand.name}
        />
      )}
    </>
  );
}
