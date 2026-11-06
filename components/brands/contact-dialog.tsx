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
import { Loader2, Landmark } from 'lucide-react';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append('brandId', brandId);
    formData.append('name', name);
    formData.append('role', role);
    formData.append('email', email);
    formData.append('phone', phone);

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
          disabled={isSubmitting}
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
