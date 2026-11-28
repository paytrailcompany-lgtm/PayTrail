'use client';

import * as React from 'react';
import { useState } from 'react';
import { ContactDialog } from './contact-dialog';
import { DeleteDialog } from './delete-dialog';
import { Badge } from '@/components/ui/badge';
import type { ContactRoleType } from '@/lib/validations/brand';
import {
  Mail,
  Phone,
  MoreVertical,
  Edit2,
  Trash2,
  Landmark,
  Ban,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface ContactData {
  id: string;
  name: string;
  role: ContactRoleType;
  email: string;
  phone: string | null;
  brand_id: string;
  is_opted_out?: boolean;
  opted_out_at?: string | null;
  opt_out_reason?: string | null;
}

interface ContactCardProps {
  contact: ContactData;
  brandName?: string;
}

const roleBadgeMap: Record<
  ContactRoleType,
  { label: string; className: string; isFinance?: boolean }
> = {
  finance: {
    label: 'Accounts & Finance',
    className:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    isFinance: true,
  },
  marketing: {
    label: 'Marketing Manager',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  },
  agency: {
    label: 'Agency Partner',
    className:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  manager: {
    label: 'Creator Manager',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  },
};

export function ContactCard({ contact, brandName }: ContactCardProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const roleConfig = roleBadgeMap[contact.role] || {
    label: contact.role,
    className: 'bg-zinc-100 text-zinc-700',
  };

  return (
    <>
      <div className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-3 transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                {contact.name}
              </span>
              {roleConfig.isFinance && (
                <span title="Primary Payout Contact">
                  <Landmark className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={`text-[10px] font-medium border ${roleConfig.className}`}
              >
                {roleConfig.label}
              </Badge>
              {contact.is_opted_out && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-medium border bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800 flex items-center gap-1"
                >
                  <Ban className="size-2.5" />
                  Opted Out
                </Badge>
              )}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-10 sm:size-7 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors touch-manipulation"
              aria-label="Contact actions"
            >
              <MoreVertical className="size-4 sm:size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem onClick={() => setEditOpen(true)} className="cursor-pointer">
                <Edit2 className="size-3.5 mr-2" />
                Edit Contact
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteOpen(true)}
                className="cursor-pointer text-red-600 dark:text-red-400 focus:text-red-600"
              >
                <Trash2 className="size-3.5 mr-2" />
                Delete Contact
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
          <a
            href={`mailto:${contact.email}`}
            className="flex items-center gap-2 hover:text-zinc-900 dark:hover:text-zinc-100 truncate group"
          >
            <Mail className="size-3.5 text-zinc-400 group-hover:text-zinc-600 shrink-0" />
            <span className="truncate">{contact.email}</span>
          </a>

          {contact.phone ? (
            <a
              href={`tel:${contact.phone.replace(/[\s-]/g, '')}`}
              className="flex items-center gap-2 hover:text-zinc-900 dark:hover:text-zinc-100 font-mono text-[11px] group"
            >
              <Phone className="size-3.5 text-zinc-400 group-hover:text-zinc-600 shrink-0" />
              <span>{contact.phone}</span>
            </a>
          ) : (
            <div className="flex items-center gap-2 text-zinc-400 text-[11px]">
              <Phone className="size-3.5 text-zinc-300 dark:text-zinc-700 shrink-0" />
              <span>No phone added</span>
            </div>
          )}

          {contact.is_opted_out && (
            <div className="mt-2 rounded-md bg-amber-50 dark:bg-amber-950/40 p-2 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
              <Ban className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <span>
                This contact opted out of automated reminders. Messages are suppressed.
              </span>
            </div>
          )}
        </div>
      </div>

      <ContactDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        brandId={contact.brand_id}
        brandName={brandName}
        contact={contact}
      />

      <DeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        type="contact"
        id={contact.id}
        name={contact.name}
        brandId={contact.brand_id}
      />
    </>
  );
}
