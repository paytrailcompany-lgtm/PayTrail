'use client';

import React, { useTransition } from 'react';
import { Eye, LogOut, Loader2, AlertTriangle } from 'lucide-react';
import { exitViewAsSessionAction } from '@/app/(admin)/admin/users/actions';

interface ViewAsBannerProps {
  targetHandle: string;
  remainingMinutes: number;
}

export function ViewAsBanner({ targetHandle, remainingMinutes }: ViewAsBannerProps) {
  const [isPending, startTransition] = useTransition();

  const handleExit = () => {
    startTransition(async () => {
      await exitViewAsSessionAction();
    });
  };

  return (
    <aside
      role="alert"
      aria-label="View As Customer Mode"
      className="bg-amber-500 text-zinc-950 px-4 py-2 text-xs font-semibold flex items-center justify-between sticky top-0 z-50 shadow-md border-b border-amber-600"
    >
      <div className="flex items-center space-x-2">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>
          VIEWING AS <strong className="underline">@{targetHandle}</strong> — READ-ONLY MODE (All mutations blocked • Session expires in {remainingMinutes}m)
        </span>
      </div>

      <button
        onClick={handleExit}
        disabled={isPending}
        className="bg-zinc-950 hover:bg-zinc-900 text-amber-400 px-3 py-1 rounded-md text-[11px] font-medium transition-colors flex items-center space-x-1.5 shadow-sm shrink-0 ml-4"
      >
        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
        <span>Exit View-As</span>
      </button>
    </aside>
  );
}
