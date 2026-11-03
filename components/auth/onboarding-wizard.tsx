'use client';

import * as React from 'react';
import { useActionState, useState } from 'react';
import { completeOnboardingAction } from '@/app/(dashboard)/onboarding/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  User,
  FileText,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  Info,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface OnboardingWizardProps {
  initialData: {
    fullName: string;
    businessName: string;
    handle: string;
    email: string;
  };
}

export function OnboardingWizard({ initialData }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [state, formAction, isPending] = useActionState(completeOnboardingAction, null);

  // Form field state to keep values consistent across wizard steps
  const [formData, setFormData] = useState({
    fullName: initialData.fullName || '',
    handle: initialData.handle || '',
    businessName: initialData.businessName || '',
    pan: '',
    gstin: '',
    address: '',
    upiId: '',
    accountNumber: '',
    ifscCode: '',
    bankName: '',
    beneficiaryName: initialData.fullName || '',
  });

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const steps = [
    { id: 1, name: 'Identity', icon: User },
    { id: 2, name: 'Tax & Compliance', icon: FileText },
    { id: 3, name: 'Payouts', icon: CreditCard },
  ];

  const handleNext = () => {
    if (currentStep === 1) {
      if (!formData.fullName.trim() || !formData.handle.trim() || !formData.businessName.trim()) {
        alert('Please fill in your name, handle, and brand name.');
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!formData.pan.trim()) {
        alert('PAN is required so brands can deduct correct TDS and generate Form 16A.');
        return;
      }
      setCurrentStep(3);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto py-8 px-4 sm:px-6">
      {/* Brand Header */}
      <div className="flex flex-col items-center text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-3 border border-zinc-200 dark:border-zinc-700">
          <Sparkles className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" />
          <span>Quick 2-minute Setup</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Complete your creator profile
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400 max-w-md">
          These details ensure your invoices are legally compliant and brands pay you directly without back-and-forth emails.
        </p>
      </div>

      {/* Stepper indicator */}
      <div className="mb-8" aria-label="Progress">
        <ol className="flex items-center justify-between w-full">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = currentStep > step.id;
            const isCurrent = currentStep === step.id;

            return (
              <li key={step.id} className="relative flex-1 flex flex-col items-center">
                <div
                  className={`flex items-center justify-center size-9 rounded-full text-xs font-semibold transition-all ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 ring-4 ring-zinc-100 dark:ring-zinc-800'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {isCompleted ? <Check className="size-4 stroke-[3]" /> : <Icon className="size-4" />}
                </div>
                <span
                  className={`mt-2 text-xs font-medium ${
                    isCurrent
                      ? 'text-zinc-900 dark:text-zinc-100 font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {step.name}
                </span>

                {idx < steps.length - 1 && (
                  <div
                    className={`absolute top-4.5 left-1/2 w-full h-[2px] -z-10 ${
                      currentStep > step.id ? 'bg-emerald-600' : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-white dark:bg-zinc-900">
        <form action={formAction}>
          {/* Hidden inputs to preserve full state during server action submit */}
          <input type="hidden" name="fullName" value={formData.fullName} />
          <input type="hidden" name="handle" value={formData.handle} />
          <input type="hidden" name="businessName" value={formData.businessName} />
          <input type="hidden" name="pan" value={formData.pan} />
          <input type="hidden" name="gstin" value={formData.gstin} />
          <input type="hidden" name="address" value={formData.address} />
          <input type="hidden" name="upiId" value={formData.upiId} />
          <input type="hidden" name="accountNumber" value={formData.accountNumber} />
          <input type="hidden" name="ifscCode" value={formData.ifscCode} />
          <input type="hidden" name="bankName" value={formData.bankName} />
          <input type="hidden" name="beneficiaryName" value={formData.beneficiaryName} />

          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {currentStep === 1 && 'Step 1: Creator & Brand Identity'}
                  {currentStep === 2 && 'Step 2: Tax & Legal Compliance'}
                  {currentStep === 3 && 'Step 3: Payout Details & Invoicing'}
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500 mt-0.5">
                  {currentStep === 1 && 'Define how brands recognize you and your public creator handle.'}
                  {currentStep === 2 && 'Required for Indian TDS deduction (Sec 194J/194C) and GST compliance.'}
                  {currentStep === 3 && 'Where brands send your payouts (UPI QR and Bank Transfer).'}
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-xs font-normal">
                Step {currentStep} of 3
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {state?.error && (
              <Alert variant="destructive" className="py-2.5">
                <AlertDescription className="text-sm">{state.error}</AlertDescription>
              </Alert>
            )}

            {/* STEP 1: IDENTITY */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="step-fullName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Legal Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="step-fullName"
                    value={formData.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    placeholder="e.g., Rohan Sharma"
                    className="h-10 text-sm"
                    required
                  />
                  <p className="text-[11px] text-zinc-500">
                    Must match the name on your PAN card for tax verification.
                  </p>
                  {state?.fieldErrors?.fullName && (
                    <p className="text-xs text-red-600">{state.fieldErrors.fullName[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="step-handle" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Creator Handle <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-sm text-zinc-400">
                      @
                    </span>
                    <Input
                      id="step-handle"
                      value={formData.handle}
                      onChange={(e) => updateField('handle', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                      placeholder="rohan_creates"
                      className="h-10 text-sm pl-7"
                      required
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Unique identifier for your brand deal invoices (lowercase letters, numbers, and underscores).
                  </p>
                  {state?.fieldErrors?.handle && (
                    <p className="text-xs text-red-600">{state.fieldErrors.handle[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="step-businessName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Business / Channel Display Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="step-businessName"
                    value={formData.businessName}
                    onChange={(e) => updateField('businessName', e.target.value)}
                    placeholder="e.g. Rohan Studio / TechWithRohan"
                    className="h-10 text-sm"
                    required
                  />
                  <p className="text-[11px] text-zinc-500">
                    The name that will appear at the header of your invoices and brand emails.
                  </p>
                  {state?.fieldErrors?.businessName && (
                    <p className="text-xs text-red-600">{state.fieldErrors.businessName[0]}</p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: TAX & COMPLIANCE */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/50 p-3.5 border border-zinc-200 dark:border-zinc-700 flex items-start gap-3">
                  <Info className="size-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">Why PAN is required:</span> In India, brands automatically deduct TDS (Tax Deducted at Source) at 10% (under Section 194J) or 1-2% (under Section 194C). Having your PAN on invoices ensures TDS credits reflect properly in your AIS / Form 26AS.
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="step-pan" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    PAN Number <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="step-pan"
                    value={formData.pan}
                    onChange={(e) => updateField('pan', e.target.value.toUpperCase().slice(0, 10))}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    className="h-10 text-sm tracking-widest font-mono uppercase"
                    required
                  />
                  <p className="text-[11px] text-zinc-500">
                    10-digit Permanent Account Number (e.g. ABCDE1234F). Never exposed publicly.
                  </p>
                  {state?.fieldErrors?.pan && (
                    <p className="text-xs text-red-600">{state.fieldErrors.pan[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="step-gstin" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      GSTIN (Optional)
                    </Label>
                    <span className="text-[11px] text-zinc-400">Leave empty if not registered</span>
                  </div>
                  <Input
                    id="step-gstin"
                    value={formData.gstin}
                    onChange={(e) => updateField('gstin', e.target.value.toUpperCase().slice(0, 15))}
                    placeholder="29ABCDE1234F1Z5"
                    maxLength={15}
                    className="h-10 text-sm tracking-widest font-mono uppercase"
                  />
                  <p className="text-[11px] text-zinc-500">
                    15-character Goods & Services Tax Identification Number (mandatory only if your annual revenue exceeds ₹20 Lakhs).
                  </p>
                  {state?.fieldErrors?.gstin && (
                    <p className="text-xs text-red-600">{state.fieldErrors.gstin[0]}</p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: PAYOUTS */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="step-address" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Billing Address <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="step-address"
                    value={formData.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Flat 402, Green Heights, Indiranagar, Bengaluru, KA - 560038"
                    className="h-10 text-sm"
                    required
                  />
                  <p className="text-[11px] text-zinc-500">
                    Mandatory on GST invoices to establish state code for IGST or CGST/SGST calculation.
                  </p>
                  {state?.fieldErrors?.address && (
                    <p className="text-xs text-red-600">{state.fieldErrors.address[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="step-upiId" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Primary UPI ID <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="step-upiId"
                    value={formData.upiId}
                    onChange={(e) => updateField('upiId', e.target.value.toLowerCase())}
                    placeholder="rohan@okhdfcbank or 9876543210@paytm"
                    className="h-10 text-sm"
                    required
                  />
                  <p className="text-[11px] text-zinc-500">
                    Printed as a dynamic UPI QR code on your PDF invoices for quick scan-and-pay.
                  </p>
                  {state?.fieldErrors?.upiId && (
                    <p className="text-xs text-red-600">{state.fieldErrors.upiId[0]}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-200">
                      Bank Transfer Details (Optional)
                    </span>
                    <span className="text-[11px] text-zinc-400">For NEFT / RTGS transfers</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="step-acc" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Account Number
                      </Label>
                      <Input
                        id="step-acc"
                        value={formData.accountNumber}
                        onChange={(e) => updateField('accountNumber', e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="123456789012"
                        className="h-9 text-xs font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="step-ifsc" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        IFSC Code
                      </Label>
                      <Input
                        id="step-ifsc"
                        value={formData.ifscCode}
                        onChange={(e) => updateField('ifscCode', e.target.value.toUpperCase().slice(0, 11))}
                        placeholder="HDFC0001234"
                        className="h-9 text-xs font-mono uppercase"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="step-bankName" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Bank Name
                      </Label>
                      <Input
                        id="step-bankName"
                        value={formData.bankName}
                        onChange={(e) => updateField('bankName', e.target.value)}
                        placeholder="HDFC Bank"
                        className="h-9 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="step-bene" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Account Holder Name
                      </Label>
                      <Input
                        id="step-bene"
                        value={formData.beneficiaryName}
                        onChange={(e) => updateField('beneficiaryName', e.target.value)}
                        placeholder="Rohan Sharma"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-100 dark:border-zinc-800">
              {currentStep > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  className="h-10 text-xs font-medium"
                >
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                  Back
                </Button>
              ) : (
                <div />
              )}

              {currentStep < 3 ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  className="h-10 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Continue
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={isPending}
                  className="h-10 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving profile...
                    </>
                  ) : (
                    <>
                      Complete Setup & Launch Dashboard
                      <Check className="ml-1.5 h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </form>
      </Card>

      <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
        <ShieldCheck className="h-4 w-4 text-emerald-600" />
        <span>Your tax and banking credentials are never logged or sold.</span>
      </div>
    </div>
  );
}
