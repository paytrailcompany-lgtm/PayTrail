'use client';

import React, { useState } from 'react';
import {
  ScrollText,
  Search,
  Download,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

export interface AuditRecord {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

/**
 * Safely formats client identifiers for the audit dashboard.
 * Raw IP addresses are NEVER displayed or exported; pseudonymous HMAC hashes
 * are formatted cleanly with explanatory tooltips, and any legacy unhashed IP is masked.
 */
function formatClientIdentifier(ipOrHash: string | null): { display: string; full: string; isHash: boolean } {
  if (!ipOrHash || ipOrHash === 'system' || ipOrHash === 'ip_unknown') {
    return { display: ipOrHash || 'system', full: 'System Sentinel / Internal', isHash: false };
  }
  // Cryptographic 64-character HMAC-SHA256 hash
  if (/^[0-9a-f]{64}$/i.test(ipOrHash)) {
    return {
      display: `${ipOrHash.slice(0, 8)}...${ipOrHash.slice(-6)}`,
      full: `Pseudonymous Client Hash: ${ipOrHash}`,
      isHash: true,
    };
  }
  // Legacy unhashed raw IPv4 - mask for privacy defense
  const parts = ipOrHash.split('.');
  if (parts.length === 4) {
    return {
      display: `${parts[0]}.${parts[1]}.***.***`,
      full: 'Legacy unhashed network identifier (masked for DPDP compliance)',
      isHash: false,
    };
  }
  return {
    display: `${ipOrHash.slice(0, 6)}...`,
    full: 'Pseudonymous network identifier (masked)',
    isHash: false,
  };
}

interface AuditLogViewerProps {
  initialLogs: AuditRecord[];
}

export function AuditLogViewer({ initialLogs }: AuditLogViewerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredLogs = initialLogs.filter((log) => {
    if (actionFilter !== 'all' && log.action !== actionFilter) {
      return false;
    }
    if (!searchTerm.trim()) return true;

    const term = searchTerm.toLowerCase();
    const actionMatch = log.action.toLowerCase().includes(term);
    const entityMatch = log.entity_type?.toLowerCase().includes(term) || log.entity_id?.toLowerCase().includes(term);
    const ipMatch = log.ip_address?.toLowerCase().includes(term);
    const metadataMatch = JSON.stringify(log.metadata || {}).toLowerCase().includes(term);

    return actionMatch || entityMatch || ipMatch || metadataMatch;
  });

  // Export to CSV
  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'Client Hash (Pseudonymous)', 'User ID', 'Metadata'];
    const rows = filteredLogs.map((log) => {
      const clientInfo = formatClientIdentifier(log.ip_address);
      return [
        log.created_at,
        log.action,
        log.entity_type || '',
        log.entity_id || '',
        clientInfo.isHash ? (log.ip_address || '') : clientInfo.display,
        log.user_id || '',
        JSON.stringify(log.metadata || {}).replace(/"/g, '""'),
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `paytrail_audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const actionTypes = Array.from(new Set(initialLogs.map((l) => l.action)));

  return (
    <div className="space-y-6">
      {/* Controls & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search audit trail by action, client hash, entity ID, or reason..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
          />
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none"
          >
            <option value="all">All Actions ({initialLogs.length})</option>
            {actionTypes.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center space-x-1.5 transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ScrollText className="w-4 h-4 text-[#FF5A1F]" />
            <h2 className="text-sm font-semibold text-zinc-100">Immutable Compliance Ledger</h2>
          </div>
          <span className="text-xs text-zinc-500 font-mono">
            Showing {filteredLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5 w-8"></th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Entity</th>
                <th className="px-5 py-3.5">Client Identifier (Hash)</th>
                <th className="px-5 py-3.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-zinc-300">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-zinc-500 font-sans">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  const isCritical =
                    log.action.includes('reveal') ||
                    log.action.includes('kill_switch') ||
                    log.action.includes('override');
                  const clientId = formatClientIdentifier(log.ip_address);

                  return (
                    <React.Fragment key={log.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="hover:bg-zinc-800/30 transition-colors cursor-pointer"
                      >
                        <td className="pl-4 pr-1 py-4 text-zinc-500">
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              isCritical
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-sans text-zinc-300">
                          <div>{log.entity_type || '—'}</div>
                          {log.entity_id && (
                            <div className="text-[10px] font-mono text-zinc-500">
                              {log.entity_id}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 font-mono">
                          <span
                            title={clientId.full}
                            className={clientId.isHash ? 'text-zinc-300 cursor-help' : 'text-zinc-500'}
                          >
                            {clientId.display}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-sans text-zinc-400 text-[11px]">
                          {formatDate(log.created_at)}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-zinc-950/70 border-b border-zinc-800/60 font-mono text-xs">
                          <td colSpan={5} className="px-8 py-4">
                            <div className="space-y-2">
                              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                                Metadata Payload (Sanitized PII)
                              </div>
                              <pre className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 text-[11px] overflow-x-auto leading-relaxed">
                                {JSON.stringify(log.metadata || {}, null, 2)}
                              </pre>
                              {log.user_agent && (
                                <div className="text-[10px] text-zinc-500 font-sans">
                                  User Agent: {log.user_agent}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
