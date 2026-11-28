'use client';

import React, { useState, useTransition } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  FileText,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  PlusCircle,
  Activity,
  Info,
} from 'lucide-react';
import { recordBreachIncidentAction, updateBreachIncidentAction } from '@/app/(admin)/admin/breach-register/actions';
import type { BreachIncidentRow, BreachSeverity } from '@/lib/dpdp/breach-register';

interface BreachRegisterClientProps {
  initialIncidents: BreachIncidentRow[];
}

export function BreachRegisterClient({ initialIncidents }: BreachRegisterClientProps) {
  const [incidents, setIncidents] = useState<BreachIncidentRow[]>(initialIncidents);
  const [selectedIncident, setSelectedIncident] = useState<BreachIncidentRow | null>(
    initialIncidents[0] || null
  );
  const [activeTab, setActiveTab] = useState<'dpbi' | 'users' | 'certin'>('dpbi');
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    severity: 'SEV-2' as BreachSeverity,
    affectedUserCount: 0,
    affectedDataCategories: ['Name', 'Email', 'Phone'],
    rootCause: '',
    containmentActions: '',
    decisions: '',
    isDrill: false,
  });

  const availableCategories = [
    'Name',
    'Email',
    'Phone',
    'Business Name',
    'PAN',
    'GSTIN',
    'Address',
    'Bank Details',
    'UPI ID',
    'Brand Contacts',
    'Invoices',
    'Deal Details',
  ];

  const handleToggleCategory = (cat: string) => {
    setFormData((prev) => ({
      ...prev,
      affectedDataCategories: prev.affectedDataCategories.includes(cat)
        ? prev.affectedDataCategories.filter((c) => c !== cat)
        : [...prev.affectedDataCategories, cat],
    }));
  };

  const handleCreateIncident = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const result = await recordBreachIncidentAction(formData);
      if (!result.success || !result.incident) {
        setErrorMsg(result.error || 'Failed to record incident');
        return;
      }

      setIncidents((prev) => [result.incident, ...prev]);
      setSelectedIncident(result.incident);
      setIsNewDialogOpen(false);
      setFormData({
        title: '',
        severity: 'SEV-2',
        affectedUserCount: 0,
        affectedDataCategories: ['Name', 'Email', 'Phone'],
        rootCause: '',
        containmentActions: '',
        decisions: '',
        isDrill: false,
      });
    });
  };

  const handleStatusChange = (status: 'investigating' | 'contained' | 'resolved' | 'closed') => {
    if (!selectedIncident) return;
    setErrorMsg(null);

    startTransition(async () => {
      const result = await updateBreachIncidentAction({
        id: selectedIncident.id,
        status,
        containedAt: status === 'contained' && !selectedIncident.contained_at ? new Date().toISOString() : undefined,
      });

      if (!result.success || !result.incident) {
        setErrorMsg(result.error || 'Failed to update status');
        return;
      }

      setSelectedIncident(result.incident);
      setIncidents((prev) =>
        prev.map((inc) => (inc.id === result.incident.id ? result.incident : inc))
      );
    });
  };

  // Parse draft templates
  let parsedDrafts: {
    dpbiNoticeMarkdown?: string;
    userNoticeMarkdown?: string;
    certInNoticeText?: string;
  } = {};

  if (selectedIncident?.draft_notification_template) {
    try {
      parsedDrafts = JSON.parse(selectedIncident.draft_notification_template);
    } catch {
      parsedDrafts = { dpbiNoticeMarkdown: selectedIncident.draft_notification_template };
    }
  }

  const currentNoticeText =
    activeTab === 'dpbi'
      ? parsedDrafts.dpbiNoticeMarkdown || 'No draft compiled.'
      : activeTab === 'users'
      ? parsedDrafts.userNoticeMarkdown || 'No draft compiled.'
      : parsedDrafts.certInNoticeText || 'No draft compiled.';

  const handleCopyDraft = () => {
    navigator.clipboard.writeText(currentNoticeText);
    setCopiedDraft(true);
    setTimeout(() => setCopiedDraft(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Statutory Header Notice */}
      <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-100">Statutory Notice & Safeguards Policy:</span> Under Section
          8(6) of the Digital Personal Data Protection Act, 2023 and CERT-In Directions, personal data breaches must
          be logged and evaluated for regulatory intimation.
          <strong className="block mt-1 text-amber-300">
            CONFIDENTIALITY GUARANTEE: This system exclusively compiles draft notices for owner evaluation. No notifications
            are ever dispatched automatically to regulators or users.
          </strong>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-950/80 border border-red-800 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400 font-mono">
            {incidents.length} Incident{incidents.length === 1 ? '' : 's'} on record
          </span>
        </div>
        <button
          onClick={() => setIsNewDialogOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FF5A1F] text-white text-xs font-medium hover:bg-[#FF5A1F]/90 transition-colors shadow-sm"
        >
          <PlusCircle className="w-4 h-4" />
          Record Incident / Tabletop Drill
        </button>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Incident List */}
        <div className="lg:col-span-1 border border-zinc-800 rounded-xl bg-zinc-900/60 divide-y divide-zinc-800/80 overflow-hidden">
          <div className="p-3 bg-zinc-900 text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            Incident Register
          </div>
          {incidents.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              No personal data incidents recorded. The system is operating securely.
            </div>
          ) : (
            <div className="max-h-[600px] overflow-y-auto divide-y divide-zinc-800/60">
              {incidents.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                const isDrill = inc.is_drill;
                return (
                  <button
                    key={inc.id}
                    onClick={() => setSelectedIncident(inc)}
                    className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-[#FF5A1F]/10 border-l-2 border-[#FF5A1F]'
                        : 'hover:bg-zinc-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-zinc-300">
                        {inc.incident_code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isDrill && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            DRILL
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                            inc.severity === 'SEV-1'
                              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                              : inc.severity === 'SEV-2'
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {inc.severity}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-zinc-200 line-clamp-1">
                      {inc.title}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{new Date(inc.detected_at).toLocaleDateString('en-IN')}</span>
                      <span className="capitalize text-zinc-400">{inc.status}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Incident Detail & Draft Generator */}
        <div className="lg:col-span-2 border border-zinc-800 rounded-xl bg-zinc-900/60 p-5 space-y-5">
          {selectedIncident ? (
            <>
              {/* Detail Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#FF5A1F]">
                      {selectedIncident.incident_code}
                    </span>
                    {selectedIncident.is_drill && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">
                        TABLETOP DRILL
                      </span>
                    )}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">
                      {selectedIncident.severity}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-zinc-100 mt-1">
                    {selectedIncident.title}
                  </h2>
                </div>

                {/* Status Switcher */}
                <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-lg border border-zinc-800 text-xs">
                  {(['investigating', 'contained', 'resolved', 'closed'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(st)}
                      disabled={isPending}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                        selectedIncident.status === st
                          ? 'bg-[#FF5A1F] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-zinc-500 text-[10px]">Detected</div>
                  <div className="font-mono text-zinc-200 font-medium mt-0.5">
                    {new Date(selectedIncident.detected_at).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-zinc-500 text-[10px]">Contained</div>
                  <div className="font-mono text-zinc-200 font-medium mt-0.5">
                    {selectedIncident.contained_at
                      ? new Date(selectedIncident.contained_at).toLocaleDateString('en-IN')
                      : 'Active'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-zinc-500 text-[10px]">Affected Principals</div>
                  <div className="font-mono text-zinc-200 font-medium mt-0.5">
                    {selectedIncident.affected_user_count.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-zinc-500 text-[10px]">Data Scope</div>
                  <div className="font-mono text-zinc-200 font-medium mt-0.5">
                    {selectedIncident.affected_data_categories?.length || 0} Categories
                  </div>
                </div>
              </div>

              {/* Data Categories Tags */}
              <div>
                <div className="text-[11px] font-medium text-zinc-400 mb-1.5">
                  Affected Personal Data Categories:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedIncident.affected_data_categories?.map((cat) => (
                    <span
                      key={cat}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-zinc-800/80 text-zinc-300 border border-zinc-700/60"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>

              {/* Notification Drafts Viewer */}
              <div className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950">
                <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5 bg-zinc-900/80">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#FF5A1F]" />
                    <span className="text-xs font-semibold text-zinc-200">
                      Compiled Statutory Draft Notices
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-xs">
                    <button
                      onClick={() => setActiveTab('dpbi')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        activeTab === 'dpbi'
                          ? 'bg-[#FF5A1F]/20 text-[#FF5A1F] border border-[#FF5A1F]/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      DPBI Notice
                    </button>
                    <button
                      onClick={() => setActiveTab('users')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        activeTab === 'users'
                          ? 'bg-[#FF5A1F]/20 text-[#FF5A1F] border border-[#FF5A1F]/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Data Principal Notice
                    </button>
                    <button
                      onClick={() => setActiveTab('certin')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        activeTab === 'certin'
                          ? 'bg-[#FF5A1F]/20 text-[#FF5A1F] border border-[#FF5A1F]/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      CERT-In (6h)
                    </button>
                  </div>
                </div>

                <div className="p-4 relative">
                  <button
                    onClick={handleCopyDraft}
                    className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono transition-colors"
                  >
                    {copiedDraft ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Draft</span>
                      </>
                    )}
                  </button>

                  <pre className="font-mono text-[11px] leading-relaxed text-zinc-300 whitespace-pre-wrap max-h-96 overflow-y-auto pr-16">
                    {currentNoticeText}
                  </pre>
                </div>
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-xs text-zinc-500">
              Select an incident from the left to view timeline and regulatory drafts.
            </div>
          )}
        </div>
      </div>

      {/* New Incident Modal */}
      {isNewDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#FF5A1F]" />
                Record Breach Incident / Tabletop Drill
              </h3>
              <button
                onClick={() => setIsNewDialogOpen(false)}
                className="text-zinc-500 hover:text-zinc-300 text-xs"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreateIncident} className="space-y-4 text-xs">
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-200">
                <input
                  type="checkbox"
                  id="isDrill"
                  checked={formData.isDrill}
                  onChange={(e) => setFormData({ ...formData, isDrill: e.target.checked })}
                  className="rounded border-zinc-700 text-purple-500 focus:ring-0"
                />
                <label htmlFor="isDrill" className="font-medium cursor-pointer">
                  Mark as Tabletop Drill / Simulation (Does not represent a live incident)
                </label>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Incident Title / Summary *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Unauthenticated webhook signature mismatch or suspected token exposure"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Severity *</label>
                  <select
                    value={formData.severity}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        severity: e.target.value as 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[#FF5A1F]"
                  >
                    <option value="SEV-1">SEV-1: Critical (Exfiltration confirmed)</option>
                    <option value="SEV-2">SEV-2: High (Potential unauthorized exposure)</option>
                    <option value="SEV-3">SEV-3: Medium (Isolated configuration anomaly)</option>
                    <option value="SEV-4">SEV-4: Low (Low risk / internal anomalous attempt)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Estimated Affected Principals</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.affectedUserCount}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        affectedUserCount: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[#FF5A1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1.5">Impacted Data Categories *</label>
                <div className="grid grid-cols-3 gap-2">
                  {availableCategories.map((cat) => {
                    const isChecked = formData.affectedDataCategories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => handleToggleCategory(cat)}
                        className={`px-2 py-1.5 rounded text-[11px] text-left border transition-colors ${
                          isChecked
                            ? 'bg-[#FF5A1F]/20 border-[#FF5A1F]/40 text-[#FF5A1F]'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Root Cause / Description</label>
                <textarea
                  rows={2}
                  placeholder="Detail how the event occurred, perimeter logs observed, or vulnerability identified."
                  value={formData.rootCause}
                  onChange={(e) => setFormData({ ...formData, rootCause: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">Containment & Remedial Actions Taken</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Invalidation of active session tokens, rotation of Supabase service key, IP block."
                  value={formData.containmentActions}
                  onChange={(e) => setFormData({ ...formData, containmentActions: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsNewDialogOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-1.5 rounded-lg bg-[#FF5A1F] text-white font-medium hover:bg-[#FF5A1F]/90 transition-colors"
                >
                  {isPending ? 'Recording...' : 'Register Incident & Compile Drafts'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
