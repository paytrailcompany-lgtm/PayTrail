'use client';

import React, { useState, useTransition } from 'react';
import {
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Power,
  Loader2,
  RefreshCw,
  Search,
  Radio,
  Slash,
  ShieldCheck,
  Building2,
  Phone,
  Ban,
  Activity,
} from 'lucide-react';
import {
  toggleKillSwitchAction,
  revokeWhatsAppConnectionAction,
} from '@/app/(admin)/admin/actions-platform';
import { formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export interface MessageRecord {
  id: string;
  phone: string;
  direction: string;
  template_name: string | null;
  status: string;
  error: string | null;
  created_at: string;
}

export interface ByoConnectionRecord {
  id: string;
  user_id: string;
  status: string;
  phone_number_id: string;
  waba_id: string;
  app_id: string | null;
  display_phone_number: string;
  verified_name: string | null;
  quality_rating: string | null;
  last_verified_at: string;
  last_webhook_at: string | null;
  last_error: string | null;
  created_at: string;
  creator_name: string;
  business_name: string;
  creator_handle: string;
  creator_plan: string;
}

export interface ByoStats {
  total: number;
  connected: number;
  error: number;
  revoked: number;
  disconnected: number;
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
  byoConnections?: ByoConnectionRecord[];
  byoStats?: ByoStats;
}

export function WhatsAppMonitorView({
  initialSettings,
  messages,
  stats,
  byoConnections = [],
  byoStats = { total: 0, connected: 0, error: 0, revoked: 0, disconnected: 0 },
}: WhatsAppMonitorViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<'byo' | 'messages'>('byo');

  // Platform-wide Kill Switches
  const [whatsappPaused, setWhatsappPaused] = useState(initialSettings.whatsapp_kill_switch);
  const [remindersPaused, setRemindersPaused] = useState(initialSettings.reminders_kill_switch);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'connected' | 'error' | 'revoked'>('all');

  // Feedback Messages
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Per-Connection Revoke Modal State
  const [selectedConn, setSelectedConn] = useState<ByoConnectionRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [isRevoking, setIsRevoking] = useState(false);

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

  const handleRevokeConnection = async () => {
    if (!selectedConn) return;
    if (!revokeReason.trim() || revokeReason.trim().length < 3) {
      setErrorMsg('Please provide a revocation reason of at least 3 characters.');
      return;
    }

    setIsRevoking(true);
    setErrorMsg(null);

    const res = await revokeWhatsAppConnectionAction(selectedConn.id, revokeReason.trim());
    setIsRevoking(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setSuccessMsg(`Connection for ${selectedConn.creator_name} has been revoked.`);
      setSelectedConn(null);
      setRevokeReason('');
      router.refresh();
    }
  };

  // Mask phone for customer privacy
  const maskPhone = (phone: string) => {
    if (!phone) return '••••••••••';
    const clean = phone.replace(/[^\d+]/g, '');
    if (clean.length < 6) return '••••••';
    return clean.slice(0, 3) + '••••' + clean.slice(-3);
  };

  // Filter BYO Connections
  const filteredConnections = byoConnections.filter((conn) => {
    const matchesStatus = statusFilter === 'all' || conn.status === statusFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      conn.creator_name.toLowerCase().includes(q) ||
      conn.creator_handle.toLowerCase().includes(q) ||
      conn.business_name.toLowerCase().includes(q) ||
      conn.display_phone_number.includes(q) ||
      conn.waba_id.includes(q) ||
      conn.phone_number_id.includes(q);
    return matchesStatus && matchesSearch;
  });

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

      {/* Emergency Platform Kill Switches Section */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center space-x-2 pb-3 border-b border-zinc-800">
          <Power className="w-4 h-4 text-[#FF5A1F]" />
          <h2 className="text-sm font-semibold text-zinc-100">Platform-Wide Dispatch Kill Switches</h2>
        </div>
        <p className="text-xs text-zinc-400">
          Arming an emergency kill switch instantly halts background workers platform-wide from dispatching outbound WhatsApp messages or automated payment reminders.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* 1. WhatsApp API Kill Switch */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              whatsappPaused
                ? 'bg-red-950/30 border-red-800/80 ring-1 ring-red-500/30'
                : 'bg-zinc-950 border-zinc-800'
            }`}
          >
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
          <div
            className={`p-4 rounded-xl border transition-all ${
              remindersPaused
                ? 'bg-red-950/30 border-red-800/80 ring-1 ring-red-500/30'
                : 'bg-zinc-950 border-zinc-800'
            }`}
          >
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

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 border-b border-zinc-800 pb-3">
        <button
          onClick={() => setActiveTab('byo')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all ${
            activeTab === 'byo'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
          }`}
        >
          <Building2 className="w-4 h-4 text-emerald-400" />
          <span>Creator BYO Connections ({byoStats.total})</span>
        </button>

        <button
          onClick={() => setActiveTab('messages')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all ${
            activeTab === 'messages'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-sky-400" />
          <span>Live Message Feed ({stats.total})</span>
        </button>
      </div>

      {/* TAB 1: Creator BYO Connections */}
      {activeTab === 'byo' && (
        <div className="space-y-6">
          {/* BYO KPI Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-xs text-zinc-400 font-medium">Total BYO WABAs</span>
              <div className="text-xl font-bold font-mono text-zinc-100">{byoStats.total}</div>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-xs text-emerald-400 font-medium">Active (Connected)</span>
              <div className="text-xl font-bold font-mono text-emerald-400">{byoStats.connected}</div>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-xs text-red-400 font-medium">Attention Required (Error)</span>
              <div className="text-xl font-bold font-mono text-red-400">{byoStats.error}</div>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-xs text-amber-400 font-medium">Admin Revoked</span>
              <div className="text-xl font-bold font-mono text-amber-400">{byoStats.revoked}</div>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by creator, handle, phone, WABA ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-700"
              />
            </div>

            <div className="flex items-center space-x-1.5 overflow-x-auto">
              {(['all', 'connected', 'error', 'revoked'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                      : 'text-zinc-400 hover:text-zinc-200 bg-zinc-950 border border-zinc-800/80'
                  }`}
                >
                  {st}
                </button>
              ))}

              <button
                onClick={() => router.refresh()}
                className="p-1.5 text-zinc-400 hover:text-zinc-200 bg-zinc-950 border border-zinc-800 rounded-lg ml-1"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* BYO Connections Table */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Creator-Connected WhatsApp Accounts ({filteredConnections.length})
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500">
                Direct Meta Graph API integration &bull; Secrets isolated in server storage
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Creator / Studio</th>
                    <th className="px-5 py-3.5">Sender Number</th>
                    <th className="px-5 py-3.5">Meta Credentials</th>
                    <th className="px-5 py-3.5">Quality</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Last Verified</th>
                    <th className="px-5 py-3.5 text-right">Emergency Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono text-zinc-300">
                  {filteredConnections.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-zinc-500 font-sans">
                        No creator WhatsApp connections match this query.
                      </td>
                    </tr>
                  ) : (
                    filteredConnections.map((conn) => (
                      <tr key={conn.id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="px-5 py-4 font-sans">
                          <div className="font-semibold text-zinc-200">{conn.creator_name}</div>
                          <div className="text-[11px] text-zinc-500">
                            {conn.business_name} &bull; @{conn.creator_handle || 'creator'} &bull;{' '}
                            <span className="uppercase text-[10px] px-1 py-0.2 bg-zinc-800 rounded text-zinc-300">
                              {conn.creator_plan}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-mono text-zinc-200">
                          <div>{maskPhone(conn.display_phone_number)}</div>
                          <div className="text-[11px] text-zinc-500 font-sans truncate max-w-[140px]">
                            {conn.verified_name || 'Unverified Name'}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-[11px] text-zinc-400 space-y-0.5">
                          <div>WABA: {conn.waba_id}</div>
                          <div>Phone ID: {conn.phone_number_id}</div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              conn.quality_rating === 'GREEN'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : conn.quality_rating === 'YELLOW'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : conn.quality_rating === 'RED'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {conn.quality_rating || 'UNKNOWN'}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              conn.status === 'connected'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : conn.status === 'error'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : conn.status === 'revoked'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {conn.status}
                          </span>
                          {conn.last_error && (
                            <div className="text-[10px] font-sans text-red-400/90 truncate max-w-xs mt-1">
                              {conn.last_error}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 font-sans text-zinc-400 text-[11px]">
                          <div>{formatDate(conn.last_verified_at)}</div>
                          <div className="text-[10px] text-zinc-500">
                            Webhook: {conn.last_webhook_at ? formatDate(conn.last_webhook_at) : 'None'}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-right font-sans">
                          {conn.status !== 'revoked' ? (
                            <button
                              onClick={() => setSelectedConn(conn)}
                              className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-red-950/60 border border-red-800 text-red-300 hover:bg-red-900 transition-colors inline-flex items-center space-x-1"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Revoke</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-amber-400 font-semibold px-2 py-0.5 bg-amber-950/40 rounded border border-amber-800/60">
                              Revoked
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Live Message Feed */}
      {activeTab === 'messages' && (
        <div className="space-y-6">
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
                  {!messages || messages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-zinc-500 font-sans">
                        No WhatsApp activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    messages.map((m) => (
                      <tr key={m.id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="px-5 py-4 font-sans capitalize">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                              m.direction === 'outbound'
                                ? 'bg-zinc-800 text-zinc-300'
                                : 'bg-blue-900/30 text-blue-300'
                            }`}
                          >
                            {m.direction}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-mono text-zinc-200">{maskPhone(m.phone)}</td>
                        <td className="px-5 py-4 font-sans text-zinc-300">
                          {m.template_name || 'Standard Text'}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              m.status === 'delivered' || m.status === 'read'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : m.status === 'sent'
                                ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                : m.status === 'failed'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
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
      )}

      {/* Emergency Per-Connection Revoke Confirmation Modal */}
      {selectedConn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-red-400">
              <div className="p-2 bg-red-950/60 rounded-xl border border-red-800">
                <Ban className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Revoke WhatsApp Connection
                </h3>
                <p className="text-xs text-zinc-400 font-mono">
                  {selectedConn.creator_name} ({maskPhone(selectedConn.display_phone_number)})
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              This action will immediately revoke the creator&apos;s WhatsApp connection, permanently erase all
              stored tokens from secure storage, and seamlessly switch all future payment follow-ups to
              email reminders.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Administrative Revocation Reason <span className="text-red-400">*</span>
              </label>
              <textarea
                rows={3}
                placeholder="e.g., Brand spam complaint, abusive messaging pattern, compromised API token..."
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedConn(null);
                  setRevokeReason('');
                }}
                disabled={isRevoking}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRevokeConnection}
                disabled={isRevoking || !revokeReason.trim()}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors flex items-center space-x-1.5"
              >
                {isRevoking && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Confirm Revocation</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
