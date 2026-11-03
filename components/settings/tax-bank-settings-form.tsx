'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateTaxAndBankSettingsAction } from '@/app/(dashboard)/settings/actions';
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
  Loader2,
  CheckCircle2,
  AlertCircle,
  Landmark,
  QrCode,
  ShieldCheck,
  FileCheck,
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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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

  return (
    <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
      <CardHeader>
        <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <FileCheck className="size-4 text-zinc-500" />
          Tax Identification & Settlement Coordinates
        </CardTitle>
        <CardDescription className="text-xs text-zinc-500">
          Indian tax credentials for TDS compliance and direct banking coordinates for invoice remittance.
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
                <Label htmlFor="pan" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Permanent Account Number (PAN) *
                </Label>
                <Input
                  id="pan"
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  className="text-xs font-mono tracking-wider uppercase"
                  required
                />
                {fieldErrors.pan && <p className="text-[11px] text-red-500">{fieldErrors.pan[0]}</p>}
                <span className="text-[11px] text-zinc-400 block">
                  Used by brand finance desks to deposit TDS under Sec 194J/194C.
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
                Generates instant scannable payment QR code directly on all tax invoices.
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
                <Label htmlFor="accountNumber" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Bank Account Number
                </Label>
                <Input
                  id="accountNumber"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 50100123456789"
                  className="text-xs font-mono"
                />
                {fieldErrors.accountNumber && (
                  <p className="text-[11px] text-red-500">{fieldErrors.accountNumber[0]}</p>
                )}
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
            className="text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs"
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
    </Card>
  );
}
