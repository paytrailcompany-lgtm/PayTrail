'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  RotateCcw,
  Loader2,
  ExternalLink,
  Search,
  Filter,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { retryFailedReminderAction } from '@/app/(dashboard)/settings/integrations/whatsapp/actions';

export interface WhatsAppReminderLogRow {
  id: string;
  brand_name: string | null;
  milestone_name?: string | null;
  recipient_phone: string;
  template_name: string;
  status: string;
  error_message: string | null;
  retry_count: number;
  scheduled_for: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}

interface WabaActivityTableProps {
  logs: WhatsAppReminderLogRow[];
}

export function WabaActivityTable({ logs }: WabaActivityTableProps) {
  const router = useRouter();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      await retryFailedReminderAction(id);
      router.refresh();
    } finally {
      setRetryingId(null);
    }
  };

  // Metrics summary
  const total = logs.length;
  const sent = logs.filter((l) => l.status === 'sent').length;
  const delivered = logs.filter((l) => l.status === 'delivered').length;
  const read = logs.filter((l) => l.status === 'read').length;
  const failed = logs.filter((l) => l.status === 'failed').length;
  const scheduled = logs.filter((l) => l.status === 'scheduled' || l.status === 'queued').length;

  const filteredLogs = logs.filter((l) => {
    const matchesSearch =
      (l.brand_name?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
      l.recipient_phone.includes(search) ||
      l.template_name.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'all' || l.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'read':
        return (
          <Badge className="bg-sky-500/15 text-sky-500 border-sky-500/30 text-[10px] font-bold">
            Read
          </Badge>
        );
      case 'delivered':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px] font-bold">
            Delivered
          </Badge>
        );
      case 'sent':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]">
            Sent
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="destructive" className="text-[10px] font-bold">
            Failed
          </Badge>
        );
      case 'scheduled':
      case 'queued':
        return (
          <Badge variant="outline" className="text-[10px] text-muted-foreground">
            Queued
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="text-[10px]">
            {status}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 5 Metrics Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-card border border-border space-y-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Scheduled
          </span>
          <span className="text-xl font-bold font-mono text-foreground">{scheduled}</span>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Sent
          </span>
          <span className="text-xl font-bold font-mono text-foreground">{sent}</span>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Delivered
          </span>
          <span className="text-xl font-bold font-mono text-emerald-500">{delivered}</span>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Read
          </span>
          <span className="text-xl font-bold font-mono text-sky-500">{read}</span>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Failed
          </span>
          <span className="text-xl font-bold font-mono text-rose-500">{failed}</span>
        </div>
      </div>

      {/* Table & Filters */}
      <Card className="border border-border/80 bg-card shadow-soft">
        <CardHeader className="p-4 sm:p-6 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Message Activity Ledger
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Audit log of all automated and manual WhatsApp reminders dispatched to brand contacts.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search brand, phone, template..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 pl-8 text-xs w-48 sm:w-60"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter reminder logs by status"
                className="h-8 rounded-lg border border-border bg-secondary/50 px-2.5 text-xs text-foreground font-medium focus:outline-none focus:ring-1 focus:ring-brand"
              >
                <option value="all">All Status</option>
                <option value="sent">Sent</option>
                <option value="delivered">Delivered</option>
                <option value="read">Read</option>
                <option value="failed">Failed</option>
                <option value="queued">Queued</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground border-y border-border">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 px-4 font-semibold">Brand &amp; Recipient</th>
                  <th className="py-2.5 px-4 font-semibold">Template</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                      No WhatsApp reminders recorded yet. Automated reminders trigger automatically based on deal due dates.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {new Date(log.created_at).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">{log.brand_name || 'Brand Partner'}</div>
                        <div className="text-[11px] font-mono text-muted-foreground">{log.recipient_phone}</div>
                      </td>

                      <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                        {log.template_name}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          {getStatusBadge(log.status)}
                          {log.error_message && (
                            <span className="text-[10px] text-rose-500 font-mono truncate max-w-xs">
                              {log.error_message}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        {log.status === 'failed' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={retryingId === log.id}
                            onClick={() => handleRetry(log.id)}
                            className="h-7 text-[11px] font-semibold gap-1 hover:border-emerald-500/40"
                          >
                            {retryingId === log.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <RotateCcw className="size-3 text-emerald-500" />
                            )}
                            <span>Retry</span>
                          </Button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {log.read_at
                              ? 'Read'
                              : log.delivered_at
                              ? 'Delivered'
                              : log.sent_at
                              ? 'Sent'
                              : 'Queued'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
