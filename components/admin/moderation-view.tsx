'use client';

import React, { useState, useTransition } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  EyeOff,
  Eye,
  Flag,
} from 'lucide-react';
import Link from 'next/link';
import { moderateLinkPageAction } from '@/app/(admin)/admin/actions-platform';
import { formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export interface LinkPageRecord {
  id: string;
  user_id: string;
  handle: string;
  display_name: string | null;
  bio: string | null;
  is_enabled: boolean;
  moderation_flagged: boolean;
  moderation_reason: string | null;
  view_count: number;
  created_at: string;
}

export interface AbuseReportRecord {
  id: string;
  handle: string;
  reason: string;
  details: string | null;
  created_at: string;
}

interface ModerationViewProps {
  linkPages: LinkPageRecord[];
  abuseReports: AbuseReportRecord[];
}

export function ModerationView({ linkPages, abuseReports }: ModerationViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Moderation modal state
  const [selectedPage, setSelectedPage] = useState<LinkPageRecord | null>(null);
  const [moderationReason, setModerationReason] = useState('');
  const [actionType, setActionType] = useState<'unpublish' | 'restore'>('unpublish');

  const handleModerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage) return;
    if (actionType === 'unpublish' && moderationReason.trim().length < 5) {
      setErrorMsg('Please specify a moderation reason (min 5 characters).');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await moderateLinkPageAction(
        selectedPage.handle,
        actionType === 'unpublish',
        moderationReason
      );

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(
          `Page @${selectedPage.handle} successfully ${
            actionType === 'unpublish' ? 'unpublished & flagged' : 'restored to live'
          }.`
        );
        setSelectedPage(null);
        setModerationReason('');
        router.refresh();
      }
    });
  };

  const flaggedCount = linkPages.filter((p) => p.moderation_flagged || !p.is_enabled).length;

  return (
    <div className="space-y-6">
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

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-zinc-400 font-medium">Public Link Pages</span>
          <div className="text-2xl font-bold font-mono text-zinc-100">{linkPages.length}</div>
          <p className="text-[11px] text-zinc-500">Creator portfolio & tip jars</p>
        </div>

        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-amber-400 font-medium">Community Abuse Reports</span>
          <div className="text-2xl font-bold font-mono text-amber-400">{abuseReports.length}</div>
          <p className="text-[11px] text-zinc-500">Submitted by visitors</p>
        </div>

        <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-xs text-red-400 font-medium">Moderated / Flagged Pages</span>
          <div className="text-2xl font-bold font-mono text-red-400">{flaggedCount}</div>
          <p className="text-[11px] text-zinc-500">Blocked from public resolution</p>
        </div>
      </div>

      {/* Abuse Reports Inbox */}
      {abuseReports.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-5 border-b border-zinc-800 flex items-center space-x-2">
            <Flag className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">Abuse Reports Queue</h2>
          </div>

          <div className="divide-y divide-zinc-800/60 text-xs">
            {abuseReports.map((report) => (
              <div key={report.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-zinc-200">@{report.handle}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {report.reason}
                    </span>
                    <span className="text-[11px] text-zinc-500">{formatDate(report.created_at)}</span>
                  </div>
                  {report.details && (
                    <p className="text-zinc-400 text-xs font-sans max-w-2xl">{report.details}</p>
                  )}
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <Link
                    href={`/u/${report.handle}`}
                    target="_blank"
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium flex items-center space-x-1"
                  >
                    <span>Inspect</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>

                  <button
                    onClick={() => {
                      const page = linkPages.find((p) => p.handle === report.handle) || {
                        id: '',
                        user_id: '',
                        handle: report.handle,
                        display_name: null,
                        bio: null,
                        is_enabled: true,
                        moderation_flagged: false,
                        moderation_reason: null,
                        view_count: 0,
                        created_at: new Date().toISOString(),
                      };
                      setSelectedPage(page);
                      setActionType('unpublish');
                      setModerationReason(`Abuse Report: ${report.reason} - ${report.details || 'Violates terms'}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-950 border border-red-800 text-red-200 hover:bg-red-900 text-xs font-semibold"
                  >
                    Unpublish Page
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Link Pages Directory */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Creator Public Pages</h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Handle / Name</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Views</th>
                <th className="px-5 py-3.5">Created</th>
                <th className="px-5 py-3.5 text-right">Moderation Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-sans text-zinc-300">
              {linkPages.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-zinc-500">
                    No creator link pages created yet.
                  </td>
                </tr>
              ) : (
                linkPages.map((page) => {
                  const isBlocked = page.moderation_flagged || !page.is_enabled;
                  return (
                    <tr key={page.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-zinc-100">{page.display_name || 'Creator'}</div>
                        <Link
                          href={`/u/${page.handle}`}
                          target="_blank"
                          className="text-[11px] font-mono text-[#FF5A1F] hover:underline inline-flex items-center space-x-1"
                        >
                          <span>@{page.handle}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        {isBlocked ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-red-500/10 text-red-400 border border-red-500/20">
                            Unpublished
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Live
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-zinc-300">
                        {page.view_count.toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-4 font-sans text-zinc-400 text-[11px]">
                        {formatDate(page.created_at)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isBlocked ? (
                          <button
                            onClick={() => {
                              setSelectedPage(page);
                              setActionType('restore');
                              setModerationReason('');
                            }}
                            className="text-emerald-400 hover:underline font-medium inline-flex items-center space-x-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Restore to Live</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setSelectedPage(page);
                              setActionType('unpublish');
                              setModerationReason('');
                            }}
                            className="text-red-400 hover:underline font-medium inline-flex items-center space-x-1"
                          >
                            <EyeOff className="w-3 h-3" />
                            <span>Unpublish & Flag</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Moderation Action Modal */}
      {selectedPage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-zinc-100">
              <ShieldAlert className="w-5 h-5 text-[#FF5A1F] shrink-0" />
              <h3 className="text-base font-semibold">
                {actionType === 'unpublish' ? 'Unpublish Link Page' : 'Restore Link Page'}
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Target page: <span className="text-[#FF5A1F] font-mono">@{selectedPage.handle}</span>.
              {actionType === 'unpublish'
                ? ' This will instantly remove the page from public DNS/routing and record the action in the audit ledger.'
                : ' This will re-enable public access for this page.'}
            </p>

            <form onSubmit={handleModerate} className="space-y-4 text-xs">
              {actionType === 'unpublish' && (
                <div className="space-y-1">
                  <label className="text-zinc-300 font-medium">Moderation Reason (Required)</label>
                  <textarea
                    value={moderationReason}
                    onChange={(e) => setModerationReason(e.target.value)}
                    rows={3}
                    placeholder="e.g. Inappropriate content reported; violating platform creator guidelines."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedPage(null)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center space-x-1.5 ${
                    actionType === 'unpublish'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{actionType === 'unpublish' ? 'Confirm Unpublish' : 'Confirm Restore'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
