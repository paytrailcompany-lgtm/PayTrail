'use client';

import React, { useState, useTransition } from 'react';
import {
  MessageSquare,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Power,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { toggleKillSwitchAction } from '@/app/(admin)/admin/actions-platform';
import { formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface MessageRecord {
  id: string;
  phone: string;
  direction: string;
  template_name: string | null;
  status: string;
  error: string | null;
  created_at: string;
}

interface WhatsAppMonitorViewProps {
  initialSettings: {
    whatsapp_kill_switch: boolean;
    reminders_kill_switch: boolean;
  };
  messages: MessageRecord[];
  stats: {
    total: number;
    delivered: number;
    sent: number;
    failed: number;
    queued: number;
  };
}

export function WhatsAppMonitorView({
  initialSettings,
  messages,
  stats,
}: WhatsAppMonitorViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [whatsappPaused, setWhatsappPaused] = useState(initialSettings.whatsapp_kill_switch);
  const [remindersPaused, setRemindersPaused] = useState(initialSettings.reminders_kill_switch);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleToggle = (type: 'whatsapp' | 'reminders', targetState: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await toggleKillSwitchAction(type, targetState);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        if (type === 'whatsapp') setWhatsappPaused(targetState);
        if (type === 'reminders') setRemindersPaused(targetState);
        setSuccessMsg(
          `${type.toUpperCase()} dispatch ${targetState ? 'PAUSED (Kill Switch Armed)' : 'RESUMED'}.`
        );
        router.refresh();
      }
    });
  };

  // Mask phone for customer privacy
  const maskPhone = (phone: string) => {
    if (!phone) return '••••••••••';
    const clean = phone.replace(/[^\d+]/g, '');
    if (clean.length < 6) return '••••••';
    return clean.slice(0, 3) + '••••' + clean.slice(-3);
  };

  return (
    <div className="space-y-6">
      {/* Alert Banners */}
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

      {/* Emergency Kill Switches Section */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center space-x-2 pb-3 border-b border-zinc-800">
          <Power className="w-4 h-4 text-[#FF5A1F]" />
          <h2 className="text-sm font-semibold text-zinc-100">Emergency Dispatch Kill Switches</h2>
        </div>
        <p className="text-xs text-zinc-400">
          Arming an emergency kill switch instantly halts background workers from dispatching outbound messages or automated payment reminders.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* 1. WhatsApp API Kill Switch */}
          <div className={`p-4 rounded-xl border transition-all ${
            whatsappPaused
              ? 'bg-red-950/30 border-red-800/80 ring-1 ring-red-500/30'
              : 'bg-zinc-950 border-zinc-800'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-zinc-200">WhatsApp Dispatcher</span>
                <p className="text-[11px] text-zinc-500 mt-0.5">Meta Cloud API & WABA messages</p>
              </div>
              <button
                onClick={() => handleToggle('whatsapp', !whatsappPaused)}
                disabled={isPending}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors ${
                  whatsappPaused
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-red-950 border border-red-800 text-red-200 hover:bg-red-900'
                }`}
              >
                {isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{whatsappPaused ? 'Resume Dispatch' : 'Arm Kill Switch (Pause)'}</span>
              </button>
            </div>
            <div className="mt-3 text-[10px] font-mono">
              Status:{' '}
              <span className={whatsappPaused ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                {whatsappPaused ? 'HALTED (KILL SWITCH ARMED)' : 'ACTIVE (NORMAL OPERATION)'}
              </span>
            </div>
          </div>

          {/* 2. Reminders Engine Kill Switch */}
          <div className={`p-4 rounded-xl border transition-all ${
            remindersPaused
              ? 'bg-red-950/30 border-red-800/80 ring-1 ring-red-500/30'
              : 'bg-zinc-950 border-zinc-800'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-zinc-200">Payment Reminders Cron</span>
                <p className="text-[11px] text-zinc-500 mt-0.5">Automated invoice follow-ups</p>
              </div>
              <button
                onClick={() => handleToggle('reminders', !remindersPaused)}
                disabled={isPending}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors ${
                  remindersPaused
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-red-950 border border-red-800 text-red-200 hover:bg-red-900'
                }`}
              >
                {isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{remindersPaused ? 'Resume Cron' : 'Arm Kill Switch (Pause)'}</span>
              </button>
            </div>
            <div className="mt-3 text-[10px] font-mono">
              Status:{' '}
              <span className={remindersPaused ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                {remindersPaused ? 'HALTED (KILL SWITCH ARMED)' : 'ACTIVE (NORMAL OPERATION)'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-zinc-400 font-medium">Total Messages</span>
          <div className="text-xl font-bold font-mono text-zinc-100">{stats.total}</div>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-emerald-400 font-medium">Delivered</span>
          <div className="text-xl font-bold font-mono text-emerald-400">{stats.delivered}</div>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-blue-400 font-medium">In Flight (Sent)</span>
          <div className="text-xl font-bold font-mono text-blue-400">{stats.sent}</div>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-red-400 font-medium">Failed Dispatches</span>
          <div className="text-xl font-bold font-mono text-red-400">{stats.failed}</div>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Live WhatsApp Transmission Feed</h2>
          </div>
          <button
            onClick={() => router.refresh()}
            className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center space-x-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Direction</th>
                <th className="px-5 py-3.5">Recipient (Masked)</th>
                <th className="px-5 py-3.5">Template</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Error Detail</th>
                <th className="px-5 py-3.5 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-zinc-300">
              {(!messages || messages.length === 0) ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-zinc-500 font-sans">
                    No WhatsApp activity recorded yet.
                  </td>
                </tr>
              ) : (
                messages.map((m) => (
                  <tr key={m.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="px-5 py-4 font-sans capitalize">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                        m.direction === 'outbound' ? 'bg-zinc-800 text-zinc-300' : 'bg-blue-900/30 text-blue-300'
                      }`}>
                        {m.direction}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-zinc-200">
                      {maskPhone(m.phone)}
                    </td>
                    <td className="px-5 py-4 font-sans text-zinc-300">
                      {m.template_name || 'Standard Text'}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        m.status === 'delivered' || m.status === 'read'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : m.status === 'sent'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : m.status === 'failed'
                          ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-sans text-xs text-red-400/90 max-w-xs truncate">
                      {m.error || '—'}
                    </td>
                    <td className="px-5 py-4 text-right font-sans text-zinc-400 text-[11px]">
                      {formatDate(m.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
