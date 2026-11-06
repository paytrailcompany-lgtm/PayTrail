'use client';

import React, { useState, useTransition } from 'react';
import {
  ShieldAlert,
  Eye,
  Lock,
  ArrowLeft,
  Sparkles,
  AlertTriangle,
  Loader2,
  Check,
  Snowflake,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import {
  revealCustomerSensitiveDataAction,
  overrideCustomerPlanAction,
  toggleFreezeAccountAction,
  startViewAsSessionAction,
} from '@/app/(admin)/admin/users/actions';

interface UserManageViewProps {
  user: {
    id: string;
    full_name: string;
    handle: string;
    business_name: string;
    plan: string;
    is_frozen: boolean;
    frozen_reason?: string | null;
    created_at: string;
    hasPan: boolean;
    hasBank: boolean;
    hasUpi: boolean;
    maskedPan: string;
    maskedBank: string;
    maskedUpi: string;
  };
}

export function UserManageView({ user }: UserManageViewProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Sensitive Reveal state
  const [isRevealModalOpen, setIsRevealModalOpen] = useState(false);
  const [revealReason, setRevealReason] = useState('');
  const [revealedData, setRevealedData] = useState<{
    pan?: string;
    bankDetails?: Record<string, unknown> | null;
    upiId?: string;
  } | null>(null);

  // Plan Override state
  const [selectedPlan, setSelectedPlan] = useState(user.plan);
  const [planReason, setPlanReason] = useState('');

  // Freeze state
  const [freezeReason, setFreezeReason] = useState(user.frozen_reason || '');

  const handleReveal = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await revealCustomerSensitiveDataAction(user.id, revealReason);
      if (res.error) {
        setError(res.error);
        return;
      }
      setRevealedData({
        pan: res.pan,
        bankDetails: res.bankDetails,
        upiId: res.upiId,
      });
      setIsRevealModalOpen(false);
      setSuccessMsg('Sensitive credentials unmasked. Logged to immutable audit trail.');
    });
  };

  const handlePlanOverride = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await overrideCustomerPlanAction(
        user.id,
        selectedPlan as 'free' | 'basic' | 'pro' | 'intermediate',
        planReason
      );
      if (res.error) {
        setError(res.error);
      } else {
        setSuccessMsg(`Plan successfully updated to ${selectedPlan}.`);
        setPlanReason('');
      }
    });
  };

  const handleToggleFreeze = () => {
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await toggleFreezeAccountAction(user.id, !user.is_frozen, freezeReason);
      if (res.error) {
        setError(res.error);
      } else {
        setSuccessMsg(`Account ${!user.is_frozen ? 'frozen' : 'unfrozen'} successfully.`);
      }
    });
  };

  const handleStartViewAs = () => {
    setError(null);
    startTransition(async () => {
      await startViewAsSessionAction(user.id, user.handle);
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Navigation */}
      <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
        <Link
          href="/admin/users"
          className="inline-flex items-center space-x-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Creators Ledger</span>
        </Link>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleStartViewAs}
            disabled={isPending}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-semibold transition-colors flex items-center space-x-1.5 shadow-sm"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Read-Only View-As (15m)</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/80 text-xs text-red-200 flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-xs text-emerald-200 flex items-center space-x-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Creator Profile Header Card */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-zinc-100">{user.full_name || 'Creator'}</h1>
            <span className="text-xs text-[#FF5A1F] font-mono">@{user.handle}</span>
            {user.is_frozen && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                Frozen
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Studio: <span className="text-zinc-300 font-medium">{user.business_name || 'Studio'}</span> • User ID:{' '}
            <span className="font-mono text-[11px] text-zinc-500">{user.id}</span>
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <Link
            href={`/u/${user.handle}`}
            target="_blank"
            className="inline-flex items-center space-x-1.5 text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <span>Public Profile Link</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Sensitive Financial Data (Masked by Default) */}
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80">
            <div className="flex items-center space-x-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">Financial PII & Tax Data</h2>
            </div>
            {!revealedData ? (
              <button
                onClick={() => setIsRevealModalOpen(true)}
                className="text-xs text-[#FF5A1F] hover:underline font-medium flex items-center space-x-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal (MFA Required)</span>
              </button>
            ) : (
              <span className="text-[10px] font-mono text-emerald-400">UNMASKED FOR 5 MIN</span>
            )}
          </div>

          <div className="space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/40">
              <span className="text-zinc-500">PAN Card:</span>
              <span className="text-zinc-200">
                {revealedData ? revealedData.pan || 'Not Provided' : user.maskedPan}
              </span>
            </div>

            <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/40">
              <span className="text-zinc-500">Bank Account:</span>
              <span className="text-zinc-200">
                {revealedData
                  ? (revealedData.bankDetails?.account_number as string) || 'Not Provided'
                  : user.maskedBank}
              </span>
            </div>

            <div className="flex justify-between items-center py-1.5 border-b border-zinc-800/40">
              <span className="text-zinc-500">UPI VPA:</span>
              <span className="text-zinc-200">
                {revealedData ? revealedData.upiId || 'Not Provided' : user.maskedUpi}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed font-sans">
            Fintech Privacy Guard: PII is encrypted at rest using AES-256-GCM. Unmasking requires a typed compliance reason and fresh MFA.
          </p>
        </div>

        {/* 2. Manual Plan Override Card */}
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-zinc-800/80">
            <Sparkles className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Subscription Plan Override</h2>
          </div>

          <form onSubmit={handlePlanOverride} className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="text-zinc-400 font-medium">Assigned Plan Tier</label>
              <select
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
              >
                <option value="free">Free Tier (1 Active Deal)</option>
                <option value="basic">Basic Creator (₹499/mo - 5 Active Deals)</option>
                <option value="pro">Pro Studio (₹1,499/mo - Unlimited Deals)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-zinc-400 font-medium">Reason for Override (Required)</label>
              <input
                value={planReason}
                onChange={(e) => setPlanReason(e.target.value)}
                placeholder="e.g. Granted promotional trial for Creator Summit sponsor"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isPending || !planReason.trim()}
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium py-2 rounded-xl transition-colors disabled:opacity-50"
            >
              Apply Tier Modification
            </button>
          </form>
        </div>
      </div>

      {/* Account Freeze & Security Management */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">Account Access State</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Freezing disables all automated sweeps, deal creation, and invoice dispatches for this user.
          </p>
          {user.is_frozen && user.frozen_reason && (
            <p className="text-xs text-red-400 font-medium mt-1">
              Frozen Reason: {user.frozen_reason}
            </p>
          )}
        </div>

        <div className="flex items-center space-x-3">
          <input
            value={freezeReason}
            onChange={(e) => setFreezeReason(e.target.value)}
            placeholder="Reason for freeze/unfreeze"
            className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
          />
          <button
            onClick={handleToggleFreeze}
            disabled={isPending}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
              user.is_frozen
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-red-950 border border-red-800 text-red-200 hover:bg-red-900'
            }`}
          >
            {user.is_frozen ? 'Unfreeze Account' : 'Freeze Account'}
          </button>
        </div>
      </div>

      {/* Reveal Sensitive Data Modal */}
      {isRevealModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-amber-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-semibold text-zinc-100">Sensitive Data Unmasking</h3>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Unmasking financial credentials requires an explicit audit justification. This event will be permanently written to the immutable compliance ledger and a critical alert dispatched.
            </p>
            <form onSubmit={handleReveal} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300">Justification / Ticket Reference</label>
                <textarea
                  value={revealReason}
                  onChange={(e) => setRevealReason(e.target.value)}
                  placeholder="e.g. Verifying beneficiary IFSC mismatch for brand payout dispute #781"
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRevealModalOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || revealReason.trim().length < 5}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF5A1F] hover:bg-[#E04D15] text-white disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Authorize & Reveal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
