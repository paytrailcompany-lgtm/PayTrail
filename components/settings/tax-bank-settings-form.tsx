'use client';

import { HoverInfo } from '@/components/ui/hover-info';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateTaxAndBankSettingsAction,
  revealSensitiveFieldAction,
} from '@/app/(dashboard)/settings/actions';
import { maskPAN, maskBankAccount } from '@/lib/logger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
  Loader2,
  CheckCircle2,
  AlertCircle,
  Landmark,
  QrCode,
  ShieldCheck,
  FileCheck,
  Eye,
  EyeOff,
  Lock,
  AlertTriangle,
} from 'lucide-react';

interface TaxBankSettingsFormProps {
  initialData: {
    pan: string | null;
    gstin: string | null;
    upiId: string;
    bankDetails: {
      account_number?: string;
      ifsc?: string;
      ifsc_code?: string;
      bank_name?: string;
      beneficiary_name?: string;
    } | null;
    undecryptableFields?: {
      pan?: boolean;
      gstin?: boolean;
      bank?: boolean;
    };
  };
}

export function TaxBankSettingsForm({ initialData }: TaxBankSettingsFormProps) {
  const router = useRouter();
  const [pan, setPan] = useState(initialData.pan || '');
  const [gstin, setGstin] = useState(initialData.gstin || '');
  const [isGstExempt, setIsGstExempt] = useState(!initialData.gstin);
  const [upiId, setUpiId] = useState(initialData.upiId || '');

  const [accountNumber, setAccountNumber] = useState(
    initialData.bankDetails?.account_number || ''
  );
  const [ifsc, setIfsc] = useState(
    initialData.bankDetails?.ifsc || initialData.bankDetails?.ifsc_code || ''
  );
  const [bankName, setBankName] = useState(initialData.bankDetails?.bank_name || '');
  const [beneficiaryName, setBeneficiaryName] = useState(
    initialData.bankDetails?.beneficiary_name || ''
  );

  const [isPanRevealed, setIsPanRevealed] = useState(false);
  const [isPanLoading, setIsPanLoading] = useState(false);

  const [isAccountRevealed, setIsAccountRevealed] = useState(false);
  const [isAccountLoading, setIsAccountLoading] = useState(false);

  const [revealNotice, setRevealNotice] = useState<string | null>(null);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleTogglePanReveal = async () => {
    if (isPanRevealed) {
      setPan(maskPAN(pan));
      setIsPanRevealed(false);
      return;
    }

    setIsPanLoading(true);
    try {
      const res = await revealSensitiveFieldAction('pan');
      if (res.success && res.value) {
        setPan(res.value);
        setIsPanRevealed(true);
        setRevealNotice('PAN unmasked • Access recorded in security audit ledger.');
        setTimeout(() => setRevealNotice(null), 4000);
      } else if (res.error) {
        setError(res.error);
      }
    } catch {
      setError('Failed to reveal PAN securely.');
    } finally {
      setIsPanLoading(false);
    }
  };

  const handleToggleAccountReveal = async () => {
    if (isAccountRevealed) {
      setAccountNumber(maskBankAccount(accountNumber));
      setIsAccountRevealed(false);
      return;
    }

    setIsAccountLoading(true);
    try {
      const res = await revealSensitiveFieldAction('account_number');
      if (res.success && res.value) {
        setAccountNumber(res.value);
        setIsAccountRevealed(true);
        setRevealNotice('Bank account unmasked • Access recorded in security audit ledger.');
        setTimeout(() => setRevealNotice(null), 4000);
      } else if (res.error) {
        setError(res.error);
      }
    } catch {
      setError('Failed to reveal bank account securely.');
    } finally {
      setIsAccountLoading(false);
    }
  };

  const executeSave = async () => {
    setError(null);
    setFieldErrors({});
    setSuccessMessage(null);
    setIsSubmitting(true);

    const formData = new FormData();
    formData.set('pan', pan.toUpperCase().trim());
    formData.set('gstin', isGstExempt ? '' : gstin.toUpperCase().trim());
    formData.set('upiId', upiId.toLowerCase().trim());
    formData.set('accountNumber', accountNumber.trim());
    formData.set('ifsc', ifsc.toUpperCase().trim());
    formData.set('bankName', bankName.trim());
    formData.set('beneficiaryName', beneficiaryName.trim());

    const result = await updateTaxAndBankSettingsAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    if (result.success) {
      setSuccessMessage(result.message || 'Tax ID and banking coordinates saved.');
      router.refresh();
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // High-Risk Action Confirmation: Modifying existing verified bank account
    const isModifyingExistingBank =
      Boolean(initialData.bankDetails?.account_number) &&
      accountNumber !== initialData.bankDetails?.account_number &&
      !accountNumber.includes('•') &&
      !accountNumber.includes('*');

    if (isModifyingExistingBank) {
      setIsConfirmDialogOpen(true);
      return;
    }

    await executeSave();
  };

  return (
    <Card variant="neo" className="overflow-visible">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <FileCheck className="size-4 text-muted-foreground" />
            Tax Identification & Settlement Coordinates
          </CardTitle>
          <HoverInfo
            title="Tax & Settlement Security"
            content="PAN and bank account numbers are encrypted at rest with AES-256-GCM. Used for TDS compliance (Sec 194J/194C) and invoice remittance."
            align="right"
          />
        </div>
        <CardDescription className="text-xs text-muted-foreground">
          Tax credentials for TDS compliance and banking coordinates for payouts.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive" className="border-red-200 dark:border-red-900">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              <AlertDescription className="text-xs font-medium">{successMessage}</AlertDescription>
            </Alert>
          )}

          {revealNotice && (
            <Alert className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <ShieldCheck className="size-4 text-amber-600 dark:text-amber-400" />
              <AlertDescription className="text-xs font-medium">{revealNotice}</AlertDescription>
            </Alert>
          )}

          {(initialData.undecryptableFields?.pan ||
            initialData.undecryptableFields?.gstin ||
            initialData.undecryptableFields?.bank) && (
            <Alert className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
              <AlertDescription className="text-xs font-medium">
                Saved tax or banking details ({[
                  initialData.undecryptableFields.pan && 'PAN',
                  initialData.undecryptableFields.gstin && 'GSTIN',
                  initialData.undecryptableFields.bank && 'Bank account',
                ]
                  .filter(Boolean)
                  .join(', ')}) could not be decrypted with the current encryption key. Please re-enter and save to re-encrypt them.
              </AlertDescription>
            </Alert>
          )}

          {/* Section 1: Indian Tax IDs */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">
              <ShieldCheck className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 font-mono">
                Tax Identification (PAN & GSTIN)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* PAN */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pan" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Permanent Account Number (PAN) *
                  </Label>
                  {initialData.pan && (
                    <button
                      type="button"
                      onClick={handleTogglePanReveal}
                      disabled={isPanLoading}
                      className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 font-medium transition-colors"
                    >
                      {isPanLoading ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : isPanRevealed ? (
                        <EyeOff className="size-3 text-amber-500" />
                      ) : (
                        <Eye className="size-3" />
                      )}
                      <span>{isPanRevealed ? 'Hide PAN' : 'Reveal PAN'}</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="pan"
                    value={pan}
                    onChange={(e) => {
                      setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9*]/g, ''));
                      if (isPanRevealed) setIsPanRevealed(false);
                    }}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    className="text-xs font-mono tracking-wider uppercase pr-8"
                    required
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none">
                    <Lock className="size-3.5" />
                  </div>
                </div>
                {fieldErrors.pan && <p className="text-[11px] text-red-500">{fieldErrors.pan[0]}</p>}
                <span className="text-[11px] text-zinc-400 block">
                  <HoverInfo
                title="PAN Encryption & TDS"
                content="Encrypted at rest with AES-256-GCM. Used for TDS compliance under Sec 194J/194C."
                align="left"
              />
                </span>
              </div>

              {/* GSTIN */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="gstin" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    GSTIN
                  </Label>
                  <label className="text-[11px] text-zinc-500 flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isGstExempt}
                      onChange={(e) => {
                        setIsGstExempt(e.target.checked);
                        if (e.target.checked) setGstin('');
                      }}
                      className="size-3 rounded border-zinc-300"
                    />
                    <span>Not GST Registered / Exempt</span>
                  </label>
                </div>

                <Input
                  id="gstin"
                  value={gstin}
                  disabled={isGstExempt}
                  onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder={isGstExempt ? 'Exempt from GST registration' : '27ABCDE1234F1Z5'}
                  maxLength={15}
                  className="text-xs font-mono tracking-wider uppercase disabled:opacity-50"
                />
                {fieldErrors.gstin && (
                  <p className="text-[11px] text-red-500">{fieldErrors.gstin[0]}</p>
                )}
                <span className="text-[11px] text-zinc-400 block">
                  {isGstExempt
                    ? 'Invoices will be marked as 0% GST (Unregistered Service Provider).'
                    : '15-digit Goods and Services Tax Identification Number.'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: UPI Coordinates */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">
              <QrCode className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 font-mono">
                Instant UPI Payment Payout
              </h3>
            </div>

            <div className="space-y-1.5 max-w-md">
              <Label htmlFor="upiId" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Primary UPI ID (VPA) *
              </Label>
              <Input
                id="upiId"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value.toLowerCase())}
                placeholder="e.g. name@okhdfcbank or 9876543210@upi"
                className="text-xs font-mono"
                required
              />
              {fieldErrors.upiId && <p className="text-[11px] text-red-500">{fieldErrors.upiId[0]}</p>}
              <span className="text-[11px] text-zinc-400 block">
                <HoverInfo
                title="Instant UPI QR"
                content="Generates an instant scannable payment QR code directly on all tax invoices."
                align="left"
              />
              </span>
            </div>
          </div>

          {/* Section 3: Direct Bank Account Transfer */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">
              <Landmark className="size-3.5 text-zinc-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 font-mono">
                Bank Remittance Details (NEFT / RTGS / IMPS)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="accountNumber" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Bank Account Number
                  </Label>
                  {initialData.bankDetails?.account_number && (
                    <button
                      type="button"
                      onClick={handleToggleAccountReveal}
                      disabled={isAccountLoading}
                      className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 font-medium transition-colors"
                    >
                      {isAccountLoading ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : isAccountRevealed ? (
                        <EyeOff className="size-3 text-amber-500" />
                      ) : (
                        <Eye className="size-3" />
                      )}
                      <span>{isAccountRevealed ? 'Hide Account' : 'Reveal Account'}</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="accountNumber"
                    value={accountNumber}
                    onChange={(e) => {
                      setAccountNumber(e.target.value.replace(/[^0-9•*]/g, ''));
                      if (isAccountRevealed) setIsAccountRevealed(false);
                    }}
                    placeholder="e.g. 50100123456789"
                    className="text-xs font-mono pr-8"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none">
                    <Lock className="size-3.5" />
                  </div>
                </div>
                {fieldErrors.accountNumber && (
                  <p className="text-[11px] text-red-500">{fieldErrors.accountNumber[0]}</p>
                )}
                <span className="text-[11px] text-zinc-400 block">
                  <HoverInfo
                title="Account Number Encryption"
                content="Encrypted at rest with AES-256-GCM. Unmasked access is logged."
                align="left"
              />
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ifsc" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  IFSC Code
                </Label>
                <Input
                  id="ifsc"
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="e.g. HDFC0001234"
                  maxLength={11}
                  className="text-xs font-mono uppercase"
                />
                {fieldErrors.ifsc && <p className="text-[11px] text-red-500">{fieldErrors.ifsc[0]}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bankName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Bank Name
                </Label>
                <Input
                  id="bankName"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC Bank, ICICI Bank, SBI"
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="beneficiaryName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Beneficiary / Account Holder Name
                </Label>
                <Input
                  id="beneficiaryName"
                  value={beneficiaryName}
                  onChange={(e) => setBeneficiaryName(e.target.value)}
                  placeholder="e.g. Tanmay Bhat Studios"
                  className="text-xs"
                />
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex justify-end pt-4 border-t border-zinc-100 dark:border-zinc-800">
          <Button
            type="submit"
            disabled={isSubmitting}
            size="sm"
            className="w-full sm:w-auto min-h-[44px] sm:min-h-9 text-sm sm:text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs touch-manipulation"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
                Saving Coordinates...
              </>
            ) : (
              'Save Tax & Banking Details'
            )}
          </Button>
        </CardFooter>
      </form>

      {/* High-Risk Action Confirmation Dialog */}
      <Dialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto size-10 rounded-full bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 mb-2">
              <AlertTriangle className="size-5" />
            </div>
            <DialogTitle className="text-center text-base font-bold text-zinc-900 dark:text-zinc-100">
              Confirm Bank Coordinate Modification
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-zinc-500">
              You are modifying your verified payout coordinates. Future brand deal remittances, dynamic UPI invoices, and automated payment reminders will immediately remit to this account.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/50 p-3 text-xs space-y-2 border border-zinc-200 dark:border-zinc-700">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">New Account:</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{accountNumber}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">IFSC Code:</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{ifsc || 'Not changed'}</span>
            </div>
          </div>

          <DialogFooter className="flex sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsConfirmDialogOpen(false)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-semibold bg-[#FF5A1F] hover:bg-[#e04810] text-[#0A0A0A] font-semibold touch-manipulation"
              onClick={async () => {
                setIsConfirmDialogOpen(false);
                await executeSave();
              }}
            >
              {isSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : 'Confirm & Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
