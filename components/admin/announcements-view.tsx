'use client';

import React, { useState, useTransition } from 'react';
import {
  Bell,
  ToggleLeft,
  ToggleRight,
  Flag,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Radio,
  Plus,
} from 'lucide-react';
import {
  saveAnnouncementBannerAction,
  toggleFeatureFlagAction,
} from '@/app/(admin)/admin/actions-platform';
import { useRouter } from 'next/navigation';

interface AnnouncementBanner {
  message: string;
  targetPlan: string;
  active: boolean;
}

interface AnnouncementsViewProps {
  initialBanner: AnnouncementBanner | null;
  initialFlags: Record<string, boolean>;
}

const DEFAULT_FLAGS = [
  { key: 'whatsapp_reminders', label: 'Automated WhatsApp Invoicing Reminders', desc: 'Dispatches T-3 and overdue payment pings to brand contacts' },
  { key: 'viral_studio_v2', label: 'Viral Studio v2 AI Generation', desc: 'Enables Gemini flash AI hook and caption generation engine' },
  { key: 'brand_public_portal', label: 'Client Brand Invoicing Portal', desc: 'Allows brand clients to view invoices and submit UTR claims' },
  { key: 'creator_link_pages', label: 'Creator "Get Paid" Link Pages', desc: 'Public portfolio, rate card, and UPI QR tip jar display' },
  { key: 'maintenance_mode', label: 'System Maintenance Window Banner', desc: 'Displays maintenance schedule notice across creator app' },
];

export function AnnouncementsView({
  initialBanner,
  initialFlags,
}: AnnouncementsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Announcement Banner state
  const [bannerActive, setBannerActive] = useState(initialBanner?.active ?? false);
  const [bannerMessage, setBannerMessage] = useState(initialBanner?.message || '');
  const [targetPlan, setTargetPlan] = useState(initialBanner?.targetPlan || 'all');

  // Feature Flags state
  const [flags, setFlags] = useState<Record<string, boolean>>(initialFlags || {});
  const [newFlagKey, setNewFlagKey] = useState('');

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await saveAnnouncementBannerAction({
        message: bannerMessage,
        targetPlan,
        active: bannerActive,
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg('Announcement banner settings saved.');
        router.refresh();
      }
    });
  };

  const handleToggleFlag = (key: string, currentValue: boolean) => {
    const nextVal = !currentValue;
    setErrorMsg(null);
    setSuccessMsg(null);

    // Optimistic update
    setFlags((prev) => ({ ...prev, [key]: nextVal }));

    startTransition(async () => {
      const res = await toggleFeatureFlagAction(key, nextVal);
      if (res.error) {
        setErrorMsg(res.error);
        // Rollback
        setFlags((prev) => ({ ...prev, [key]: currentValue }));
      } else {
        setSuccessMsg(`Flag "${key}" toggled to ${nextVal ? 'ON' : 'OFF'}.`);
        router.refresh();
      }
    });
  };

  const handleAddCustomFlag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = newFlagKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!cleanKey) return;

    handleToggleFlag(cleanKey, false);
    setNewFlagKey('');
  };

  return (
    <div className="space-y-8">
      {/* Alert Notices */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-800 text-xs text-red-200 flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Global Announcement Banner */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Global Creator Announcement Banner</h2>
          </div>
          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
            bannerActive
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-zinc-800 text-zinc-400'
          }`}>
            {bannerActive ? 'Broadcasting Live' : 'Inactive'}
          </span>
        </div>

        <form onSubmit={handleSaveBanner} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-zinc-400 font-medium">Broadcast Message</label>
            <input
              value={bannerMessage}
              onChange={(e) => setBannerMessage(e.target.value)}
              placeholder="e.g. Scheduled bank settlement maintenance on Sunday 2:00 AM - 4:00 AM IST."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-zinc-400 font-medium">Audience Targeting</label>
              <select
                value={targetPlan}
                onChange={(e) => setTargetPlan(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
              >
                <option value="all">All Registered Creators</option>
                <option value="free">Free Tier Creators Only</option>
                <option value="basic">Basic Creators</option>
                <option value="pro">Pro Studio Creators</option>
              </select>
            </div>

            <div className="flex items-center space-x-3 pt-5">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bannerActive}
                  onChange={(e) => setBannerActive(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-[#FF5A1F] focus:ring-[#FF5A1F]"
                />
                <span className="text-zinc-300 font-medium">Broadcast Live Banner to Creators</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF5A1F] hover:bg-[#E04D15] text-white flex items-center space-x-1.5 transition-colors"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Broadcast Banner</span>
            </button>
          </div>
        </form>
      </div>

      {/* 2. Platform Feature Flags */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center space-x-2 pb-3 border-b border-zinc-800">
          <Flag className="w-4 h-4 text-[#FF5A1F]" />
          <h2 className="text-sm font-semibold text-zinc-100">Platform Feature Flags</h2>
        </div>
        <p className="text-xs text-zinc-400">
          Instantly enable or gate capabilities across the platform without redeploying code.
        </p>

        <div className="divide-y divide-zinc-800/60 text-xs">
          {DEFAULT_FLAGS.map((flag) => {
            const isEnabled = Boolean(flags[flag.key]);
            return (
              <div key={flag.key} className="py-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-zinc-200">{flag.label}</span>
                    <span className="font-mono text-[10px] text-zinc-500">{flag.key}</span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">{flag.desc}</p>
                </div>

                <button
                  onClick={() => handleToggleFlag(flag.key, isEnabled)}
                  disabled={isPending}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors shrink-0 ${
                    isEnabled
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                  }`}
                >
                  {isEnabled ? (
                    <>
                      <ToggleRight className="w-4 h-4 text-emerald-400" />
                      <span>ENABLED</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-4 h-4 text-zinc-400" />
                      <span>DISABLED</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Add Custom Flag */}
        <form onSubmit={handleAddCustomFlag} className="pt-4 border-t border-zinc-800 flex items-center space-x-2">
          <input
            value={newFlagKey}
            onChange={(e) => setNewFlagKey(e.target.value)}
            placeholder="Add custom flag identifier (e.g. new_brand_flow)..."
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono placeholder:text-zinc-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isPending || !newFlagKey.trim()}
            className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center space-x-1 shrink-0 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Flag</span>
          </button>
        </form>
      </div>
    </div>
  );
}
