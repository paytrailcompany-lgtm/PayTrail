'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  checkReconsentRequiredAction,
  recordPolicyAcceptanceAction,
} from '@/lib/dpdp/consent-actions';

export function ReconsentGate() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [reconsentData, setReconsentData] = React.useState<{
    needsPrivacy: boolean;
    needsTerms: boolean;
  }>({ needsPrivacy: false, needsTerms: false });

  React.useEffect(() => {
    let mounted = true;
    checkReconsentRequiredAction().then((res) => {
      if (mounted && res.required) {
        setReconsentData({
          needsPrivacy: res.needsPrivacyAcceptance,
          needsTerms: res.needsTermsAcceptance,
        });
        setIsOpen(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!isOpen) return null;

  async function handleAcceptAll() {
    setIsSubmitting(true);
    try {
      if (reconsentData.needsPrivacy) {
        await recordPolicyAcceptanceAction({ policyType: 'privacy_notice', version: '1.0.0' });
      }
      if (reconsentData.needsTerms) {
        await recordPolicyAcceptanceAction({ policyType: 'terms', version: '1.0.0' });
      }
      setIsOpen(false);
    } catch {
      // Keep open on error
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reconsent-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg bg-card border-2 border-foreground rounded-2xl p-6 shadow-hard space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-brand-tint border border-brand/30 text-brand-dark">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <h2 id="reconsent-title" className="text-lg font-bold font-display text-foreground">
              Updated Privacy Notice &amp; Terms
            </h2>
            <p className="text-xs text-muted-foreground">
              Prepared to support India&apos;s Digital Personal Data Protection Act, 2023.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-secondary/40 p-4 border border-border text-xs text-muted-foreground space-y-2">
          <p>
            We have updated our <strong className="text-foreground">Privacy Notice</strong> and{' '}
            <strong className="text-foreground">Terms of Service</strong> to provide enhanced transparency
            regarding:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-foreground">
            <li>Plain-language summaries before data collection</li>
            <li>Unbundled optional consents (marketing and WhatsApp alerts)</li>
            <li>AES-256-GCM encryption standards for PAN, GSTIN, and bank details</li>
            <li>Statutory 18+ age verification for creator account holders</li>
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="brand"
            disabled={isSubmitting}
            onClick={handleAcceptAll}
            className="flex-1 font-bold gap-2 h-11"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Recording Acceptance...</span>
              </>
            ) : (
              <>
                <span>I Understand &amp; Accept</span>
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>

          <Link
            href="/privacy"
            target="_blank"
            className="inline-flex items-center justify-center text-xs font-semibold px-4 py-2.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground transition-colors"
          >
            Review Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
