'use client';

import { HoverInfo } from '@/components/ui/hover-info';

import * as React from 'react';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  getAnalyticsConsentStatus,
  setAnalyticsConsent,
  isPostHogConfigured,
} from '@/lib/analytics';
import {
  exportUserDataAction,
  deleteAccountAction,
} from '@/app/(dashboard)/settings/privacy-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Download,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileJson,
  UserX,
  AlertTriangle,
} from 'lucide-react';

export function PrivacySettingsCard() {
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [analyticsOverride, setAnalyticsOverride] = useState<boolean | null>(null);
  const analyticsGranted =
    analyticsOverride !== null
      ? analyticsOverride
      : mounted
        ? getAnalyticsConsentStatus() === 'granted'
        : false;
  const posthogEnabled = mounted ? isPostHogConfigured() : false;

  const handleToggleAnalytics = () => {
    const next = !analyticsGranted;
    setAnalyticsConsent(next);
    setAnalyticsOverride(next);
  };

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleExportData = async () => {
    setIsExporting(true);
    setExportSuccess(null);
    setExportError(null);

    try {
      const res = await exportUserDataAction();
      if (res.success && res.data) {
        // Trigger browser file download
        const blob = new Blob([JSON.stringify(res.data, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `paytrail-data-export-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setExportSuccess('Complete data archive downloaded successfully. Access logged.');
      } else {
        setExportError(res.error || 'Failed to generate export archive.');
      }
    } catch {
      setExportError('Network error compiling export archive.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE MY ACCOUNT') {
      setDeleteError('Please type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await deleteAccountAction(deleteConfirmText);
      if (res.success) {
        window.location.href = '/login?notice=account_deleted';
      } else {
        setDeleteError(res.error || 'Failed to complete account deletion.');
        setIsDeleting(false);
      }
    } catch {
      setDeleteError('Network error during account deletion.');
      setIsDeleting(false);
    }
  };

  return (
    <Card variant="neo" className="overflow-visible">
      <CardHeader>
        <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <ShieldCheck className="size-4 text-emerald-600" />
          Data Rights & Privacy Management
          <HoverInfo
            title="DPDP Act Compliance"
            content="Manage your personal data archive, export a machine-readable JSON copy, or request permanent account closure under Indian DPDP guidelines."
            align="right"
          />
        </CardTitle>
        <CardDescription className="text-xs text-zinc-500">
          Exercise your statutory data portability and erasure rights under India&apos;s Digital Personal Data Protection (DPDP) Act 2023.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Banner linking to full Privacy Center */}
        <div className="p-4 rounded-xl rounded-2xl border border-border/80 bg-secondary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-brand-dark">
          <div className="space-y-0.5">
            <span className="font-bold text-xs">Looking for granular consent controls or statutory rights?</span>
            <p className="text-[11px] text-brand-dark/80">Manage unbundled consents, nominate a representative, submit grievance tickets, or download CSV data archives.</p>
          </div>
          <Link
            href="/privacy-center"
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-brand-dark text-white hover:bg-brand-dark/90 transition-colors shrink-0 text-center"
          >
            Open Privacy Center &rarr;
          </Link>
        </div>
        {exportSuccess && (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <AlertDescription className="text-xs font-medium">{exportSuccess}</AlertDescription>
          </Alert>
        )}

        {exportError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-medium">{exportError}</AlertDescription>
          </Alert>
        )}

        {/* 0. Product Analytics Consent Toggle */}
        {posthogEnabled && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800">
            <div className="space-y-1">
              <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                Privacy-Friendly Product Analytics
              </div>
              <p className="text-[11px] text-zinc-500 max-w-md leading-relaxed">
                Share anonymous pageview and funnel metrics to help us improve PayTrail. Sensitive fields (PAN, GSTIN, bank details, emails, phones) are always stripped.
              </p>
            </div>
            <Button
              type="button"
              variant={analyticsGranted ? 'brand' : 'outline'}
              size="sm"
              aria-pressed={analyticsGranted}
              onClick={handleToggleAnalytics}
              className="text-xs shrink-0 font-semibold min-w-[110px]"
            >
              {analyticsGranted ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
        )}

        {/* 1. Data Export Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold text-xs text-zinc-900 dark:text-zinc-100">
              <FileJson className="size-3.5 text-zinc-500" />
              <span>Right to Data Portability (JSON Archive)</span>
              <HoverInfo
                title="JSON Data Export"
                content="Downloads your profile, brands, deals, invoices, and audit logs as a portable JSON file."
                align="left"
              />
            </div>
            <p className="text-[11px] text-zinc-500 max-w-md leading-relaxed">
              Download an unencrypted, complete copy of all your creator data including profile, brand deals, milestones, tax invoices, payment records, and compliance audit logs.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={handleExportData}
            className="text-xs shrink-0 font-medium"
          >
            {isExporting ? (
              <>
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
                Compiling Archive...
              </>
            ) : (
              <>
                <Download className="size-3.5 mr-1.5" />
                Export My Data (.json)
              </>
            )}
          </Button>
        </div>

        {/* 2. Account Erasure Info Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-red-200/80 bg-red-50/30 dark:border-red-950 dark:bg-red-950/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold text-xs text-red-900 dark:text-red-300">
              <UserX className="size-3.5 text-red-600 dark:text-red-400" />
              <span>Right to Erasure & Account Closure</span>
              <HoverInfo
                title="Account Closure & Tax Retention"
                content="Closes your workspace and scrubs personal profile data while preserving statutory tax and invoice records required under Section 44AA."
                align="left"
              />
            </div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 max-w-md leading-relaxed">
              Permanently delete active brand contacts, reminders, and payment coordinates. Tax invoices and receipts are archived in compliance with Section 44AA of the Indian Income-tax Act.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteError(null);
              setIsDeleteDialogOpen(true);
            }}
            className="text-xs shrink-0 font-medium"
          >
            <UserX className="size-3.5 mr-1.5" />
            Close Account
          </Button>
        </div>

        {/* Account Deletion Confirmation Dialog */}
        <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
            <DialogHeader>
              <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 mb-2">
                <AlertTriangle className="size-5" />
              </div>
              <DialogTitle className="text-center text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Close & Erase Creator Account
              </DialogTitle>
              <DialogDescription className="text-center text-xs text-zinc-500">
                This action is permanent and cannot be reversed.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <Alert variant="destructive" className="border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-[11px] leading-relaxed">
                  Your profile details, brand contacts, and bank coordinates will be purged immediately. Issued tax invoices will remain archived under Section 44AA statutory retention rules.
                </AlertDescription>
              </Alert>

              {deleteError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-medium">{deleteError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Type <span className="font-bold text-red-600 dark:text-red-400">DELETE MY ACCOUNT</span> to confirm:
                </label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE MY ACCOUNT"
                  disabled={isDeleting}
                  className="h-11 md:h-9 text-base md:text-xs font-mono touch-manipulation"
                />
              </div>
            </div>

            <DialogFooter className="flex sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setIsDeleteDialogOpen(false)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE MY ACCOUNT'}
                onClick={handleDeleteAccount}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    Erasing Account...
                  </>
                ) : (
                  'Permanently Delete Account'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

