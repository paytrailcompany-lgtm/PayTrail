'use client';

import React, { useState, useTransition } from 'react';
import {
  Inbox,
  Mail,
  Send,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Clock,
  User,
} from 'lucide-react';
import { replyToSupportInquiryAction } from '@/app/(admin)/admin/actions-platform';
import { formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export interface InquiryRecord {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  reply_notes: string | null;
  replied_at: string | null;
  created_at: string;
}

interface SupportInboxViewProps {
  inquiries: InquiryRecord[];
}

export function SupportInboxView({ inquiries }: SupportInboxViewProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'open' | 'replied'>('open');
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Reply modal state
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryRecord | null>(null);
  const [replyText, setReplyText] = useState('');

  const filteredInquiries = inquiries.filter((inq) => {
    if (filter === 'all') return true;
    return inq.status === filter;
  });

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    if (replyText.trim().length < 5) {
      setErrorMsg('Reply message must be at least 5 characters.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await replyToSupportInquiryAction(selectedInquiry.id, replyText);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Reply dispatched to ${selectedInquiry.email}.`);
        setSelectedInquiry(null);
        setReplyText('');
        router.refresh();
      }
    });
  };

  const openCount = inquiries.filter((i) => i.status === 'open').length;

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

      {/* Filter Bar */}
      <div className="flex items-center space-x-2">
        <button
          onClick={() => setFilter('open')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
            filter === 'open'
              ? 'bg-[#FF5A1F] text-white'
              : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Open Inquiries ({openCount})
        </button>
        <button
          onClick={() => setFilter('replied')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
            filter === 'replied'
              ? 'bg-[#FF5A1F] text-white'
              : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Replied ({inquiries.filter((i) => i.status === 'replied').length})
        </button>
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
            filter === 'all'
              ? 'bg-[#FF5A1F] text-white'
              : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          All ({inquiries.length})
        </button>
      </div>

      {/* Inquiries Feed */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex items-center space-x-2">
          <Inbox className="w-4 h-4 text-[#FF5A1F]" />
          <h2 className="text-sm font-semibold text-zinc-100">Customer Support Queue</h2>
        </div>

        <div className="divide-y divide-zinc-800/60 text-xs">
          {filteredInquiries.length === 0 ? (
            <div className="p-12 text-center text-zinc-500 font-sans">
              No inquiries found in this queue.
            </div>
          ) : (
            filteredInquiries.map((inq) => (
              <div key={inq.id} className="p-5 space-y-3 hover:bg-zinc-800/20 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-zinc-100 text-sm">{inq.subject}</span>
                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      inq.status === 'replied'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {inq.status}
                    </span>
                  </div>

                  <span className="text-[11px] text-zinc-500">{formatDate(inq.created_at)}</span>
                </div>

                <div className="flex items-center space-x-2 text-zinc-400 text-xs font-mono">
                  <span>{inq.name}</span>
                  <span>&bull;</span>
                  <span className="text-zinc-300">{inq.email}</span>
                </div>

                <p className="text-zinc-300 text-xs leading-relaxed font-sans bg-zinc-950/60 p-3.5 rounded-xl border border-zinc-800/80">
                  {inq.message}
                </p>

                {inq.reply_notes && (
                  <div className="bg-emerald-950/20 border border-emerald-800/40 p-3 rounded-xl space-y-1">
                    <div className="text-[11px] font-semibold text-emerald-400">
                      Owner Reply ({formatDate(inq.replied_at || inq.created_at)}):
                    </div>
                    <p className="text-xs text-zinc-300 font-sans">{inq.reply_notes}</p>
                  </div>
                )}

                <div className="flex items-center justify-end pt-1">
                  <button
                    onClick={() => {
                      setSelectedInquiry(inq);
                      setReplyText('');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#FF5A1F] hover:bg-[#E04D15] text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{inq.status === 'replied' ? 'Send Follow-up' : 'Reply via Email'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Reply Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-zinc-100">
              <Mail className="w-5 h-5 text-[#FF5A1F]" />
              <h3 className="text-base font-semibold">Reply to Creator Inquiry</h3>
            </div>

            <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs space-y-1 font-mono">
              <div className="text-zinc-400">To: <span className="text-zinc-200">{selectedInquiry.email}</span></div>
              <div className="text-zinc-400">Subject: <span className="text-zinc-200">Re: {selectedInquiry.subject}</span></div>
            </div>

            <form onSubmit={handleSendReply} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">Message Body</label>
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={5}
                  placeholder="Type your official support response..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedInquiry(null)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF5A1F] hover:bg-[#E04D15] text-white flex items-center space-x-1.5"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Official Reply</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
