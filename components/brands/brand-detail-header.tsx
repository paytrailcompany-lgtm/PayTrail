'use client';

import * as React from 'react';
import { useState } from 'react';
import { BrandDialog } from './brand-dialog';
import { ContactDialog } from './contact-dialog';
import { DeleteDialog } from './delete-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { BrandData } from './brand-card';
import {
  ExternalLink,
  Edit2,
  Trash2,
  UserPlus,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { sanitizeRenderableHref } from '@/lib/security/sanitize';

interface BrandDetailHeaderProps {
  brand: BrandData;
  isOwner: boolean;
}

export function BrandDetailHeader({ brand, isOwner }: BrandDetailHeaderProps) {
  const [editBrandOpen, setEditBrandOpen] = useState(false);
  const [deleteBrandOpen, setDeleteBrandOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);

  return (
    <>
      <div className="space-y-4">
        <Link
          href="/brands"
          className="inline-flex items-center text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to Brand Directory
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="size-12 rounded-xl bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-900 font-bold text-lg shadow-xs">
              {brand.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {brand.name}
                </h1>
                <Badge variant="outline" className="text-xs font-normal">
                  {brand.category}
                </Badge>
              </div>
              {(() => {
                const safeWebsite = sanitizeRenderableHref(brand.website);
                return safeWebsite ? (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"
                  >
                    <span>{safeWebsite.replace(/^https?:\/\//, '')}</span>
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <p className="mt-1 text-xs text-zinc-400">No official website listed</p>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <Button
              onClick={() => setAddContactOpen(true)}
              size="sm"
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-9 h-11 sm:h-9 px-3.5 text-base sm:text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs touch-manipulation"
            >
              <UserPlus className="size-4 sm:size-3.5 mr-1.5" />
              Add Contact
            </Button>

            {isOwner && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditBrandOpen(true)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-9 h-11 sm:h-9 text-base sm:text-xs touch-manipulation"
                >
                  <Edit2 className="size-4 sm:size-3.5 mr-1.5" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteBrandOpen(true)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-9 h-11 sm:h-9 text-base sm:text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 border-zinc-200 dark:border-zinc-800 touch-manipulation"
                >
                  <Trash2 className="size-4 sm:size-3.5 mr-1.5" />
                  Delete
                </Button>
              </>
            )}
          </div>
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
          redirectTo="/brands"
        />
      )}
    </>
  );
}
