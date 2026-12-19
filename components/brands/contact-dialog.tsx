'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createContactAction, updateContactAction } from '@/app/(dashboard)/brands/actions';
import { CONTACT_ROLES, type ContactRoleType } from '@/lib/validations/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Landmark, ShieldCheck } from 'lucide-react';

interface ContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brandId: string;
  brandName?: string;
  contact?: {
    id: string;
    name: string;
    role: ContactRoleType;
    email: string;
    phone: string | null;
    whatsapp_consent_at?: string | null;
  } | null;
}

function ContactForm({
  brandId,
  contact,
  onSuccess,
  onCancel,
}: {
  brandId: string;
  contact?: ContactDialogProps['contact'];
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const isEditing = !!contact;
  const [name, setName] = useState(contact?.name || '');
  const [role, setRole] = useState<ContactRoleType>(contact?.role || 'marketing');
  const [email, setEmail] = useState(contact?.email || '');
  const [phone, setPhone] = useState(contact?.phone || '');
  const [whatsappConsent, setWhatsappConsent] = useState(Boolean(contact?.whatsapp_consent_at));
  const [consentWarranty, setConsentWarranty] = useState(isEditing);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing && !consentWarranty) {
      setError(
        'You must confirm your lawful authority or commercial relationship to share this person\'s contact details.'
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append('brandId', brandId);
    formData.append('name', name);
    formData.append('role', role);
    formData.append('email', email);
    formData.append('phone', phone);
    formData.append('whatsappConsent', whatsappConsent ? 'on' : 'false');
    formData.append('consentWarranty', consentWarranty ? 'on' : 'false');

    const result = isEditing
      ? await updateContactAction(contact.id, formData)
      : await createContactAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-2">
      {error && (
        <Alert variant="destructive" className="py-2 text-xs">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {role === 'finance' && (
        <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 p-2.5 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
          <Landmark className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            <strong>Primary Payout Contact:</strong> PayTrail&apos;s automated reminders and invoice emails will be routed directly to this person.
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="contact-name" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Full Name <span className="text-red-500">*</span>
        </Label>
        <Input
          id="contact-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Priya Mehta"
          required
          className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-role" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Role / Department <span className="text-red-500">*</span>
        </Label>
        <select
          id="contact-role"
          value={role}
          onChange={(e) => setRole(e.target.value as ContactRoleType)}
          className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-xs focus:outline-hidden focus:ring-1 focus:ring-zinc-400 touch-manipulation"
        >
          {CONTACT_ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label} ({r.badge})
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-email" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Work Email Address <span className="text-red-500">*</span>
        </Label>
        <Input
          id="contact-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="priya.mehta@brand.com"
          required
          className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-phone" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Phone / WhatsApp (Optional)
        </Label>
        <Input
          id="contact-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="e.g. +91 9876543210"
          className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
        />
      </div>

      {phone.trim().length > 0 && (
        <div className="rounded-md border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 space-y-2 text-xs">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              id="contact-whatsapp-consent"
              checked={whatsappConsent}
              onChange={(e) => setWhatsappConsent(e.target.checked)}
              className="mt-0.5 size-4 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-600 shrink-0"
            />
            <span className="text-[11px] text-zinc-800 dark:text-zinc-200 leading-tight select-none">
              <strong>WhatsApp Consent Attestation:</strong> I confirm this contact has agreed to receive payment communications from me on WhatsApp.
            </span>
          </label>
          <p className="text-[10px] text-zinc-600 dark:text-zinc-400 leading-relaxed pl-6">
            Required before sending WhatsApp reminders (email remains available). Unsolicited messages can trigger recipient blocks, lower your Meta Business quality rating, and pause templates.
          </p>
        </div>
      )}

      {!isEditing && (
        <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3 space-y-2.5 text-xs">
          <div className="flex items-start gap-2 text-zinc-700 dark:text-zinc-300 font-medium">
            <ShieldCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <span>Digital Personal Data Protection Notice</span>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            PayTrail processes this contact&apos;s details to deliver your GST tax invoices and send automated milestone payment reminders on your behalf. Reminders include your payment coordinates and a direct 1-click opt-out link.
          </p>
          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              id="contact-consent-warranty"
              checked={consentWarranty}
              onChange={(e) => setConsentWarranty(e.target.checked)}
              className="mt-0.5 size-4 rounded border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-zinc-500 shrink-0"
              required
            />
            <span className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-tight select-none">
              <strong>Creator Warranty:</strong> I confirm that I have the lawful right, authorization, or commercial relationship to share this person&apos;s contact details for invoice delivery and payment reminders. <span className="text-red-500">*</span>
            </span>
          </label>
        </div>
      )}

      <DialogFooter className="pt-2 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting || (!isEditing && !consentWarranty)}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 touch-manipulation"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Saving...
            </>
          ) : isEditing ? (
            'Save Changes'
          ) : (
            'Save Contact'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ContactDialog({
  open,
  onOpenChange,
  brandId,
  brandName,
  contact,
}: ContactDialogProps) {
  const router = useRouter();
  const isEditing = !!contact;

  const handleSuccess = () => {
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {isEditing ? 'Edit Contact' : 'Add Brand Contact'}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            {brandName
              ? `Manage point of contact at ${brandName}.`
              : 'Add marketing, finance, or agency contacts for this brand.'}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ContactForm
            key={contact?.id ?? 'new-contact'}
            brandId={brandId}
            contact={contact}
            onSuccess={handleSuccess}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
