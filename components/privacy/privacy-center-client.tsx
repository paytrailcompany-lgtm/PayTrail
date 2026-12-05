'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileJson,
  FileSpreadsheet,
  UserCheck,
  UserX,
  AlertTriangle,
  Scale,
  Clock,
  ExternalLink,
  Edit3,
  HelpCircle,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  recordConsentAction,
  getUserConsentsAction,
} from '@/lib/dpdp/consent-actions';
import {
  generateExportDownloadUrlAction,
  scheduleAccountErasureAction,
  cancelAccountErasureAction,
  saveNominationAction,
  revokeNominationAction,
  submitGrievanceTicketAction,
  submitDataCorrectionRequestAction,
} from '@/lib/dpdp/user-rights-actions';
import { CONSENT_PURPOSES, type ConsentPurpose, type ConsentStatus } from '@/lib/dpdp/types';

interface PrivacyCenterClientProps {
  initialProfile: {
    accepted_privacy_version?: string | null;
    accepted_terms_version?: string | null;
    last_reconsent_at?: string | null;
    is_adult_confirmed?: boolean;
  } | null;
  initialNomination: {
    nominee_name: string;
    nominee_email: string;
    relationship?: string | null;
    notes?: string | null;
    status: 'active' | 'revoked';
  } | null;
  initialActiveDeletion: {
    scheduled_purge_at: string;
    grace_period_days: number;
    status: string;
  } | null;
  initialRequests: {
    id: string;
    request_type: string;
    status: string;
    created_at: string;
  }[];
  initialGrievanceTickets: {
    id: string;
    ticket_number: string;
    subject: string;
    category: string;
    status: string;
    target_resolution_date: string;
    created_at: string;
  }[];
}

export function PrivacyCenterClient({
  initialProfile,
  initialNomination,
  initialActiveDeletion,
  initialRequests,
  initialGrievanceTickets,
}: PrivacyCenterClientProps) {
  // Consents State
  const [consents, setConsents] = React.useState<Record<ConsentPurpose, { status: ConsentStatus; timestamp: string }>>({
    core_service: { status: 'granted', timestamp: '' },
    marketing_emails: { status: 'withdrawn', timestamp: '' },
    whatsapp_notifications: { status: 'withdrawn', timestamp: '' },
    analytics: { status: 'withdrawn', timestamp: '' },
    ai_feature_processing: { status: 'withdrawn', timestamp: '' },
  });
  const [togglingPurpose, setTogglingPurpose] = React.useState<string | null>(null);

  // Export State
  const [isExporting, setIsExporting] = React.useState<'json' | 'csv' | null>(null);
  const [exportMessage, setExportMessage] = React.useState<{ text: string; error?: boolean } | null>(null);

  // Deletion State
  const [activeDeletion, setActiveDeletion] = React.useState(initialActiveDeletion);
  const [isCancelDeleting, setIsCancelDeleting] = React.useState(false);
  const [isScheduleDialogOpen, setIsScheduleDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState('');
  const [isScheduling, setIsScheduling] = React.useState(false);
  const [deletionError, setDeletionError] = React.useState<string | null>(null);

  // Nomination State
  const [nomination, setNomination] = React.useState(initialNomination);
  const [nomineeName, setNomineeName] = React.useState(initialNomination?.nominee_name || '');
  const [nomineeEmail, setNomineeEmail] = React.useState(initialNomination?.nominee_email || '');
  const [relationship, setRelationship] = React.useState(initialNomination?.relationship || '');
  const [isSavingNominee, setIsSavingNominee] = React.useState(false);
  const [nomineeFeedback, setNomineeFeedback] = React.useState<string | null>(null);

  // Grievance State
  const [grievanceTickets, setGrievanceTickets] = React.useState(initialGrievanceTickets);
  const [grvName, setGrvName] = React.useState('');
  const [grvEmail, setGrvEmail] = React.useState('');
  const [grvSubject, setGrvSubject] = React.useState('');
  const [grvCategory, setGrvCategory] = React.useState<
    'erasure' | 'data_access' | 'data_correction' | 'unauthorized_processing' | 'consent_issue' | 'general_privacy'
  >('general_privacy');
  const [grvDescription, setGrvDescription] = React.useState('');
  const [isSubmittingGrv, setIsSubmittingGrv] = React.useState(false);
  const [grvFeedback, setGrvFeedback] = React.useState<string | null>(null);

  // Correction Request State
  const [corrField, setCorrField] = React.useState('');
  const [corrProposed, setCorrProposed] = React.useState('');
  const [corrReason, setCorrReason] = React.useState('');
  const [isSubmittingCorr, setIsSubmittingCorr] = React.useState(false);
  const [corrFeedback, setCorrFeedback] = React.useState<string | null>(null);

  // Load consents on mount
  React.useEffect(() => {
    getUserConsentsAction().then((res) => {
      if (res.success && res.consents) {
        setConsents(res.consents);
      }
    });
  }, []);

  // 1-Click Consent Toggle
  const handleToggleConsent = async (purpose: ConsentPurpose, currentStatus: ConsentStatus) => {
    if (purpose === 'core_service') return;
    const newStatus: ConsentStatus = currentStatus === 'granted' ? 'withdrawn' : 'granted';
    setTogglingPurpose(purpose);

    try {
      const res = await recordConsentAction({ purpose, status: newStatus });
      if (res.success) {
        setConsents((prev) => ({
          ...prev,
          [purpose]: { status: newStatus, timestamp: new Date().toISOString() },
        }));
      }
    } finally {
      setTogglingPurpose(null);
    }
  };

  // Export Download Trigger
  const handleDownloadExport = async (format: 'json' | 'csv') => {
    setIsExporting(format);
    setExportMessage(null);

    try {
      const res = await generateExportDownloadUrlAction(format);
      if (res.success && res.data) {
        const { downloadUrl } = res.data as { downloadUrl: string };
        const a = document.createElement('a');
        a.href = downloadUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setExportMessage({
          text: `Your ${format.toUpperCase()} export is downloading. This link is signed and active for 15 minutes.`,
        });
      } else {
        setExportMessage({ text: res.error || 'Failed to generate download link.', error: true });
      }
    } catch {
      setExportMessage({ text: 'Network error generating data export.', error: true });
    } finally {
      setIsExporting(null);
    }
  };

  // Schedule Erasure
  const handleScheduleErasure = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE MY ACCOUNT') {
      setDeletionError('Please type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    setIsScheduling(true);
    setDeletionError(null);

    try {
      const res = await scheduleAccountErasureAction(deleteConfirmText);
      if (res.success && res.data) {
        setActiveDeletion({
          status: 'scheduled',
          grace_period_days: 14,
          scheduled_purge_at: (res.data as { scheduledPurgeAt?: string }).scheduledPurgeAt || '',
        });
        setIsScheduleDialogOpen(false);
      } else {
        setDeletionError(res.error || 'Failed to schedule erasure.');
      }
    } catch {
      setDeletionError('Network error processing closure request.');
    } finally {
      setIsScheduling(false);
    }
  };

  // Cancel Erasure
  const handleCancelErasure = async () => {
    setIsCancelDeleting(true);
    try {
      const res = await cancelAccountErasureAction();
      if (res.success) {
        setActiveDeletion(null);
      }
    } finally {
      setIsCancelDeleting(false);
    }
  };

  // Save Nominee
  const handleSaveNominee = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingNominee(true);
    setNomineeFeedback(null);

    try {
      const res = await saveNominationAction({
        nomineeName,
        nomineeEmail,
        relationship,
      });

      if (res.success) {
        setNomination({
          nominee_name: nomineeName,
          nominee_email: nomineeEmail,
          relationship,
          status: 'active',
        });
        setNomineeFeedback('Nominee updated successfully. Marked pending legal review.');
      } else {
        setNomineeFeedback(res.error || 'Failed to update nominee.');
      }
    } finally {
      setIsSavingNominee(false);
    }
  };

  // Submit Grievance
  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingGrv(true);
    setGrvFeedback(null);

    try {
      const res = await submitGrievanceTicketAction({
        complainantName: grvName,
        complainantEmail: grvEmail,
        subject: grvSubject,
        description: grvDescription,
        category: grvCategory,
      });

      if (res.success && res.data) {
        const ticket = res.data as { ticketNumber: string; targetResolutionDate: string };
        setGrievanceTickets((prev) => [
          {
            id: ticket.ticketNumber,
            ticket_number: ticket.ticketNumber,
            subject: grvSubject,
            category: grvCategory,
            status: 'open',
            target_resolution_date: ticket.targetResolutionDate,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setGrvSubject('');
        setGrvDescription('');
        setGrvFeedback(`Ticket #${ticket.ticketNumber} created. An acknowledgement email was sent.`);
      } else {
        setGrvFeedback(res.error || 'Failed to submit grievance.');
      }
    } finally {
      setIsSubmittingGrv(false);
    }
  };

  // Submit Correction
  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingCorr(true);
    setCorrFeedback(null);

    try {
      const res = await submitDataCorrectionRequestAction({
        fieldToCorrect: corrField,
        proposedCorrection: corrProposed,
        reason: corrReason,
      });

      if (res.success) {
        setCorrFeedback('Your data correction request has been logged. Our privacy team will review it within 7 business days.');
        setCorrField('');
        setCorrProposed('');
        setCorrReason('');
      } else {
        setCorrFeedback(res.error || 'Failed to submit request.');
      }
    } finally {
      setIsSubmittingCorr(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Active Deletion Grace Period Banner */}
      {activeDeletion && activeDeletion.status === 'scheduled' && (
        <Alert className="border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200 border-2 p-5 rounded-2xl">
          <Clock className="size-5 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-2 flex-1">
            <AlertTitle className="text-sm font-bold flex items-center justify-between">
              <span>Account Scheduled for Permanent Erasure (14-Day Grace Period Active)</span>
              <span className="text-xs font-mono font-normal">
                Purge Date: {new Date(activeDeletion.scheduled_purge_at).toLocaleDateString()}
              </span>
            </AlertTitle>
            <AlertDescription className="text-xs leading-relaxed">
              Your account closure request has been registered. You have 14 days to change your mind.
              Until the purge date, your invoices and deals remain secure. On that date, all PII will be permanently wiped, and statutory tax invoices will be moved to the restricted legal archive.
            </AlertDescription>
            <div className="pt-1">
              <Button
                type="button"
                variant="brand"
                size="sm"
                disabled={isCancelDeleting}
                onClick={handleCancelErasure}
                className="font-bold text-xs h-9"
              >
                {isCancelDeleting ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                Cancel Deletion &amp; Keep My Account Active
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {/* Grid: Notice & Consent History */}
      <Card variant="neo">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="space-y-1">
              <CardTitle className="text-lg font-bold font-display text-foreground flex items-center gap-2">
                <ShieldCheck className="size-5 text-brand" />
                <span>Notice Acceptance &amp; Consent Management</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Manage your statutory consent choices under Section 6 of the DPDP Act, 2023. Core operations cannot be unbundled.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono bg-secondary/60 px-3 py-1.5 rounded-xl border border-border">
              <span>Accepted Notice:</span>
              <strong className="text-foreground">
                v{initialProfile?.accepted_privacy_version || '1.0.0'}
              </strong>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-0">
          <div className="divide-y divide-border rounded-xl border border-border bg-secondary/20">
            {(Object.keys(CONSENT_PURPOSES) as ConsentPurpose[]).map((purpose) => {
              const meta = CONSENT_PURPOSES[purpose];
              const userConsent = consents[purpose];
              const isGranted = userConsent?.status === 'granted';
              const isBusy = togglingPurpose === purpose;

              return (
                <div key={purpose} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-foreground">{meta.title}</span>
                      {meta.isRequired ? (
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-brand-tint text-brand-dark font-semibold">
                          Essential / Required
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-semibold">
                          Optional
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{meta.description}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {meta.isRequired ? (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleConsent(purpose, userConsent?.status || 'withdrawn')}
                        className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all border ${
                          isGranted
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : isGranted ? (
                          'Granted (Click to Withdraw)'
                        ) : (
                          'Withdrawn (Click to Grant)'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-muted-foreground italic">
            * All consent updates are recorded in an append-only cryptographic ledger. Withdrawal takes immediate effect for automated communications.
          </p>
        </CardContent>
      </Card>

      {/* Grid: 2-Columns for Data Portability & Correction */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Section 11: Data Portability (Access) */}
        <Card variant="neo">
          <CardHeader>
            <CardTitle className="text-base font-bold font-display text-foreground flex items-center gap-2">
              <Download className="size-4 text-brand" />
              <span>Right to Data Portability (Section 11)</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Download your complete personal, tax, and deal archive. Generated server-side over short-lived secure download links.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            {exportMessage && (
              <Alert className={exportMessage.error ? 'border-destructive bg-destructive/10' : 'border-emerald-500/30 bg-emerald-500/10'}>
                <AlertDescription className="text-xs font-medium">
                  {exportMessage.text}
                </AlertDescription>
              </Alert>
            )}

            <div className="p-3.5 rounded-xl border border-border bg-secondary/30 text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground">Archive includes:</p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                <li>Profile details &amp; decrypted PAN/GSTIN/bank coordinates</li>
                <li>Deals, milestones, invoices, and payment receipts</li>
                <li>Brand contacts, reminders, and delivery rules</li>
                <li>Complete consent history &amp; audit records</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExporting !== null}
                onClick={() => handleDownloadExport('json')}
                className="flex-1 text-xs font-bold gap-1.5 h-10"
              >
                {isExporting === 'json' ? <Loader2 className="size-3.5 animate-spin" /> : <FileJson className="size-3.5" />}
                <span>Download JSON Archive</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExporting !== null}
                onClick={() => handleDownloadExport('csv')}
                className="flex-1 text-xs font-bold gap-1.5 h-10"
              >
                {isExporting === 'csv' ? <Loader2 className="size-3.5 animate-spin" /> : <FileSpreadsheet className="size-3.5" />}
                <span>Download CSV Bundle</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Section 12: Data Correction / Rectification */}
        <Card variant="neo">
          <CardHeader>
            <CardTitle className="text-base font-bold font-display text-foreground flex items-center gap-2">
              <Edit3 className="size-4 text-brand" />
              <span>Data Correction &amp; Updates (Section 12(1))</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Update inaccurate profile details in self-serve settings, or submit a rectification request for locked tax records.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            <div className="p-3 rounded-xl border border-border bg-secondary/30 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-foreground">Self-Serve Profile &amp; Bank Settings</p>
                <p className="text-[11px] text-muted-foreground">Edit full name, PAN, GSTIN, UPI, and bank account</p>
              </div>
              <Link
                href="/settings"
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-foreground text-background hover:bg-foreground/90 transition-colors"
              >
                Open Settings &rarr;
              </Link>
            </div>

            <form onSubmit={handleSubmitCorrection} className="space-y-2.5 pt-1">
              <p className="text-xs font-bold text-foreground">Submit Rectification Request for Issued Invoices:</p>
              {corrFeedback && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{corrFeedback}</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={corrField}
                  onChange={(e) => setCorrField(e.target.value)}
                  placeholder="Field (e.g. Invoice #04 PAN)"
                  required
                  className="h-9 text-xs"
                />
                <Input
                  value={corrProposed}
                  onChange={(e) => setCorrProposed(e.target.value)}
                  placeholder="Correct Value"
                  required
                  className="h-9 text-xs"
                />
              </div>
              <Textarea
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Reason for correction request..."
                rows={2}
                className="text-xs"
              />
              <Button type="submit" variant="brand" size="sm" disabled={isSubmittingCorr} className="w-full text-xs font-bold h-9">
                {isSubmittingCorr ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                Submit Correction Ticket
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Grid: 2-Columns for Nomination & Grievance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Section 14: Right to Nominate */}
        <Card variant="neo">
          <CardHeader>
            <div className="space-y-1">
              <CardTitle className="text-base font-bold font-display text-foreground flex items-center gap-2">
                <UserCheck className="size-4 text-brand" />
                <span>Right to Nominate (Section 14)</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Nominate a trusted individual to exercise data rights in the event of death or legal incapacity.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            {/* Legal Notice */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <span className="font-bold text-[11px] uppercase tracking-wider block">
                DRAFT: Pending Formal Legal Review
              </span>
              <p className="text-[11px] leading-relaxed">
                Nominees may only access archives or exercise erasure upon presenting certified legal succession or death certificates.
              </p>
            </div>

            {nomineeFeedback && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{nomineeFeedback}</p>
            )}

            <form onSubmit={handleSaveNominee} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Nominee Legal Name</Label>
                <Input
                  value={nomineeName}
                  onChange={(e) => setNomineeName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Nominee Email</Label>
                  <Input
                    type="email"
                    value={nomineeEmail}
                    onChange={(e) => setNomineeEmail(e.target.value)}
                    placeholder="nominee@gmail.com"
                    required
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Relationship</Label>
                  <Input
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="e.g. Spouse / Sibling / Co-founder"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" variant="brand" size="sm" disabled={isSavingNominee} className="text-xs font-bold flex-1 h-9">
                  {isSavingNominee ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                  {nomination ? 'Update Nominee Designation' : 'Save Nominee Designation'}
                </Button>

                {nomination && nomination.status === 'active' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      await revokeNominationAction();
                      setNomination(null);
                      setNomineeName('');
                      setNomineeEmail('');
                      setRelationship('');
                    }}
                    className="text-xs text-destructive hover:bg-destructive/10 h-9"
                  >
                    Revoke
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Section 13: Grievance Redressal Desk */}
        <Card variant="neo">
          <CardHeader>
            <CardTitle className="text-base font-bold font-display text-foreground flex items-center gap-2">
              <Scale className="size-4 text-brand" />
              <span>Grievance Redressal Desk (Section 13)</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Register a formal privacy grievance. Handled directly by our designated Grievance Officer.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            <div className="p-3 rounded-xl border border-border bg-secondary/30 flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-[10px] text-muted-foreground block">Grievance Officer:</span>
                <span className="font-bold text-foreground">Grievance Desk</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Email Desk:</span>
                <span className="font-bold text-foreground">grievance@paytrail.online</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Statutory SLA:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">7 Days</span>
              </div>
            </div>

            {grvFeedback && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{grvFeedback}</p>
            )}

            <form onSubmit={handleSubmitGrievance} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={grvName}
                  onChange={(e) => setGrvName(e.target.value)}
                  placeholder="Your Name"
                  required
                  className="h-9 text-xs"
                />
                <Input
                  type="email"
                  value={grvEmail}
                  onChange={(e) => setGrvEmail(e.target.value)}
                  placeholder="Contact Email"
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Input
                    value={grvSubject}
                    onChange={(e) => setGrvSubject(e.target.value)}
                    placeholder="Grievance Subject"
                    required
                    className="h-9 text-xs"
                  />
                </div>
                <select
                  value={grvCategory}
                  onChange={(e) => setGrvCategory(e.target.value as typeof grvCategory)}
                  className="rounded-md border border-input bg-transparent px-2 text-xs focus:outline-hidden"
                >
                  <option value="general_privacy">General Privacy</option>
                  <option value="data_access">Data Access</option>
                  <option value="data_correction">Data Correction</option>
                  <option value="erasure">Erasure</option>
                  <option value="consent_issue">Consent Issue</option>
                  <option value="unauthorized_processing">Unauthorized</option>
                </select>
              </div>

              <Textarea
                value={grvDescription}
                onChange={(e) => setGrvDescription(e.target.value)}
                placeholder="Detailed description of your privacy concern or statutory request..."
                rows={2}
                required
                className="text-xs"
              />

              <Button type="submit" variant="brand" size="sm" disabled={isSubmittingGrv} className="w-full text-xs font-bold h-9">
                {isSubmittingGrv ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                Register Grievance Ticket
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Account Erasure & Closure (Section 12(3)) */}
      <Card variant="neo" className="border-red-500/40">
        <CardHeader>
          <CardTitle className="text-base font-bold font-display text-red-600 dark:text-red-400 flex items-center gap-2">
            <UserX className="size-4" />
            <span>Right to Erasure &amp; Account Closure (Section 12(3))</span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Close your creator account with a 14-day cancellable grace period. Issued tax invoices remain preserved under Indian statutory retention rules.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-red-200/80 bg-red-50/30 dark:border-red-950 dark:bg-red-950/10">
            <div className="space-y-0.5 text-xs text-muted-foreground">
              <p className="font-bold text-foreground">14-Day Cancellable Deletion Window</p>
              <p className="text-[11px] leading-relaxed">
                All contacts, reminders, and profile details will be permanently wiped upon expiration of the 14-day window. You can cancel at any time before the scheduled purge date.
              </p>
            </div>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setDeleteConfirmText('');
                setDeletionError(null);
                setIsScheduleDialogOpen(true);
              }}
              className="text-xs font-bold shrink-0 h-10"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Request Account Closure
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Deletion Dialog */}
      <Dialog open={isScheduleDialogOpen} onOpenChange={setIsScheduleDialogOpen}>
        <DialogContent className="sm:max-w-md bg-card border-2 border-foreground">
          <DialogHeader>
            <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 mb-2">
              <AlertTriangle className="size-5" />
            </div>
            <DialogTitle className="text-center text-base font-bold text-foreground">
              Schedule Account Closure
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Your account will enter a 14-day cancellable grace period before permanent data erasure.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            {deletionError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">{deletionError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Type <span className="font-bold text-red-600">DELETE MY ACCOUNT</span> to confirm:
              </Label>
              <Input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE MY ACCOUNT"
                disabled={isScheduling}
                className="h-10 text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="flex sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isScheduling}
              onClick={() => setIsScheduleDialogOpen(false)}
              className="text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isScheduling || deleteConfirmText.trim().toUpperCase() !== 'DELETE MY ACCOUNT'}
              onClick={handleScheduleErasure}
              className="text-xs font-bold"
            >
              {isScheduling ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
              Schedule Deletion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
