import React from 'react';
import {
  ShieldCheck,
  Clock,
  Globe,
  ShieldAlert,
  Radio,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import type { AdminSecurityStatusMetrics } from '@/lib/security/admin-metrics';

interface SecurityStatusCardProps {
  metrics: AdminSecurityStatusMetrics;
}

export function SecurityStatusCard({ metrics }: SecurityStatusCardProps) {
  const isKillSwitchActive = metrics.whatsappKillSwitchArmed || metrics.remindersKillSwitchArmed;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              Security Status & Session Telemetry
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Single-Owner Armed
              </span>
            </h2>
            <p className="text-xs text-zinc-400">
              Immutable three-layer defense (Middleware, Service RPC, RLS)
            </p>
          </div>
        </div>

        {isKillSwitchActive && (
          <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium">
            <AlertTriangle className="w-4 h-4 animate-pulse" />
            <span>Emergency Kill Switch Armed</span>
          </div>
        )}
      </div>

      {/* Grid of Key Telemetry Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. MFA Assurance Level */}
        <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/60 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">MFA Assurance</span>
            <Lock className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-base font-semibold text-zinc-100 font-mono">
                {metrics.aalLevel}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              {metrics.sensitiveMfaActive
                ? `Sensitive window active (~${Math.ceil(metrics.sensitiveMfaRemainingSeconds / 60)}m left)`
                : 'Sensitive action re-check required'}
            </p>
          </div>
        </div>

        {/* 2. Session Duration & Idle Limit */}
        <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/60 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">Session Lifetime</span>
            <Clock className="w-4 h-4 text-[#FF5A1F]" />
          </div>
          <div>
            <div className="text-base font-semibold text-zinc-100 font-mono">
              {metrics.sessionAgeMinutes}m{' '}
              <span className="text-xs text-zinc-500 font-normal">/ {metrics.sessionMaxHours}h max</span>
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              {metrics.idleRemainingMinutes}m idle timeout remaining
            </p>
          </div>
        </div>

        {/* 3. Last Login IP */}
        <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/60 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">Active Origin IP</span>
            <Globe className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <div className="text-base font-semibold text-zinc-100 font-mono truncate">
              {metrics.lastLoginIp}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1 flex items-center space-x-1">
              <span className="text-emerald-400 font-medium">Verified</span>
              <span>• Same-Origin Enforced</span>
            </p>
          </div>
        </div>

        {/* 4. Blocked Scans in Last 24 Hours */}
        <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/60 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">Blocked Scans (24h)</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-base font-semibold text-zinc-100 font-mono">
              {metrics.blockedAttempts24h}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              {metrics.blockedAttempts24h === 0
                ? 'No unauthorized attempts'
                : 'Non-owner requests 404’d'}
            </p>
          </div>
        </div>
      </div>

      {/* Kill Switch Banner Footer */}
      <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Radio className={`w-3.5 h-3.5 ${metrics.whatsappKillSwitchArmed ? 'text-amber-400 animate-pulse' : 'text-zinc-500'}`} />
            <span className="text-zinc-400">WhatsApp Dispatch:</span>
            <span className={`font-medium ${metrics.whatsappKillSwitchArmed ? 'text-amber-400' : 'text-zinc-200'}`}>
              {metrics.whatsappKillSwitchArmed ? 'PAUSED (Kill Switch Armed)' : 'Operational'}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <Radio className={`w-3.5 h-3.5 ${metrics.remindersKillSwitchArmed ? 'text-amber-400 animate-pulse' : 'text-zinc-500'}`} />
            <span className="text-zinc-400">Reminders Cron:</span>
            <span className={`font-medium ${metrics.remindersKillSwitchArmed ? 'text-amber-400' : 'text-zinc-200'}`}>
              {metrics.remindersKillSwitchArmed ? 'PAUSED (Kill Switch Armed)' : 'Operational'}
            </span>
          </div>
        </div>

        <div className="text-[11px] text-zinc-500 font-mono">
          Audit Trail: Append-Only & DPDP-Compliant
        </div>
      </div>
    </div>
  );
}
