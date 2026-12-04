'use client';

import { HoverInfo } from '@/components/ui/hover-info';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateProfileSettingsAction } from '@/app/(dashboard)/settings/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Loader2, CheckCircle2, AlertCircle, User, AtSign, Globe } from 'lucide-react';

interface ProfileSettingsFormProps {
  initialData: {
    fullName: string;
    handle: string;
    businessName: string;
    address: string;
    timezone: string;
  };
}

export function ProfileSettingsForm({ initialData }: ProfileSettingsFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialData.fullName);
  const [handle, setHandle] = useState(initialData.handle);
  const [businessName, setBusinessName] = useState(initialData.businessName);
  const [address, setAddress] = useState(initialData.address);
  const [timezone, setTimezone] = useState(initialData.timezone || 'Asia/Kolkata');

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
    formData.set('fullName', fullName);
    formData.set('handle', handle);
    formData.set('businessName', businessName);
    formData.set('address', address);
    formData.set('timezone', timezone);

    const result = await updateProfileSettingsAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return;
    }

    if (result.success) {
      setSuccessMessage(result.message || 'Profile details updated.');
      router.refresh();
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  return (
    <Card variant="neo" className="overflow-visible">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <User className="size-4 text-muted-foreground" />
            Creator Identity & Business Details
          </CardTitle>
          <HoverInfo
            title="Creator Identity & Billing Profile"
            content="Your public handle, registered business name, and legal billing address appear on generated invoices and tax documents."
            align="right"
          />
        </div>
        <CardDescription className="text-xs text-muted-foreground">
          Public handle, business name, and billing address for invoices.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="space-y-1.5">
              <Label htmlFor="fullName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Legal Full Name *
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Tanmay Bhat"
                className="text-xs"
                required
              />
              {fieldErrors.fullName && (
                <p className="text-[11px] text-red-500">{fieldErrors.fullName[0]}</p>
              )}
            </div>

            {/* Handle */}
            <div className="space-y-1.5">
              <Label htmlFor="handle" className="text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                <AtSign className="size-3 text-zinc-400" />
                <span>Creator Handle *</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 font-mono">
                  @
                </span>
                <Input
                  id="handle"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="handle"
                  className="pl-7 text-xs font-mono"
                  required
                />
              </div>
              {fieldErrors.handle && (
                <p className="text-[11px] text-red-500">{fieldErrors.handle[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Business / Trade Name */}
            <div className="space-y-1.5">
              <Label htmlFor="businessName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Business / Trade Name *
              </Label>
              <Input
                id="businessName"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Tanmay Bhat Studios or Tanmay Media"
                className="text-xs"
                required
              />
              {fieldErrors.businessName && (
                <p className="text-[11px] text-red-500">{fieldErrors.businessName[0]}</p>
              )}
              <HoverInfo
                title="Business / Trade Name"
                content="Printed prominently as the service provider on all invoices."
                align="left"
              />
            </div>

            {/* Timezone */}
            <div className="space-y-1.5">
              <Label htmlFor="timezone" className="text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                <Globe className="size-3 text-zinc-400" />
                <span>Timezone</span>
              </Label>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+5:30)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST, UTC+4:00)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT, UTC+8:00)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="UTC">UTC (Universal Coordinated Time)</option>
              </select>
            </div>
          </div>

          {/* Billing Address */}
          <div className="space-y-1.5">
            <Label htmlFor="address" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Registered Billing Address *
            </Label>
            <Textarea
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Suite 402, Creator Hub, Bandra West, Mumbai, Maharashtra 400050"
              rows={3}
              className="text-xs leading-relaxed"
              required
            />
            {fieldErrors.address && (
              <p className="text-[11px] text-red-500">{fieldErrors.address[0]}</p>
            )}
            <HoverInfo
              title="Registered Billing Address"
              content="Required for tax invoices and SAC code compliance."
              align="left"
            />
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
                Saving Changes...
              </>
            ) : (
              'Save Profile Changes'
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

