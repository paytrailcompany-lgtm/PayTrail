'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Copy,
  Check,
  QrCode,
  Smartphone,
  ExternalLink,
  Briefcase,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { InquiryFormDialog } from './inquiry-form-dialog';
import { AbuseReportDialog } from './abuse-report-dialog';
import { incrementLinkPageViewAction } from '@/app/u/[handle]/actions';
import { type RateCardItem } from '@/lib/types/database';
import { formatINR, cn } from '@/lib/utils';
import { sanitizeAvatarUrl } from '@/lib/security/sanitize';

export interface CreatorLinkPageData {
  handle: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  upi_id: string | null;
  show_upi: boolean;
  rate_card: RateCardItem[];
  hide_branding: boolean;
  view_count: number;
}

interface GetPaidClientProps {
  page: CreatorLinkPageData;
}

export function GetPaidClient({ page }: GetPaidClientProps) {
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<string | undefined>();
  const [abuseOpen, setAbuseOpen] = useState(false);
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Increment view counter once per page visit
  useEffect(() => {
    incrementLinkPageViewAction(page.handle);
  }, [page.handle]);

  // Generate UPI QR code when creator has UPI enabled
  useEffect(() => {
    if (!page.show_upi || !page.upi_id) return;

    const upiUrl = `upi://pay?pa=${encodeURIComponent(page.upi_id)}&pn=${encodeURIComponent(
      page.display_name
    )}&cu=INR`;

    QRCode.toDataURL(upiUrl, {
      margin: 1,
      width: 256,
      color: {
        dark: '#0B0B0B',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Failed to generate UPI QR:', err));
  }, [page.show_upi, page.upi_id, page.display_name]);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyUpi = () => {
    if (page.upi_id) {
      navigator.clipboard.writeText(page.upi_id);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const upiDeepLink = page.upi_id
    ? `upi://pay?pa=${encodeURIComponent(page.upi_id)}&pn=${encodeURIComponent(
        page.display_name
      )}&cu=INR`
    : '#';

  const avatarInitials = page.display_name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      {/* Top Header / Nav */}
      <header className="w-full border-b border-foreground/10 bg-card/60 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="size-7 rounded-lg bg-white border border-foreground/20 flex items-center justify-center p-0.5 overflow-hidden">
              <Image
                src="/images/logo-mark.webp"
                alt="PayTrail"
                width={24}
                height={24}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display font-black text-sm tracking-tight text-foreground">
              Pay<span className="text-brand">Trail</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="dropdown" />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/15 bg-muted/60 hover:bg-muted text-xs font-semibold text-foreground transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Profile Canvas */}
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-10 space-y-10">
        {/* Creator Hero Header */}
        <div className="p-8 rounded-3xl border-2 border-foreground/15 bg-card shadow-soft text-center space-y-5">
          {/* Avatar */}
          <div className="relative size-24 sm:size-28 mx-auto rounded-full p-1 bg-gradient-to-tr from-brand to-foreground/30 shadow-hard-orange">
            {(() => {
              const safeAvatarUrl = sanitizeAvatarUrl(page.avatar_url);
              return safeAvatarUrl ? (
                <div className="relative size-full rounded-full overflow-hidden bg-background">
                  <Image
                    src={safeAvatarUrl}
                    alt={page.display_name}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="size-full rounded-full bg-card flex items-center justify-center font-display font-black text-2xl sm:text-3xl text-foreground">
                  {avatarInitials}
                </div>
              );
            })()}
            <span
              className="absolute bottom-1 right-1 size-6 rounded-full bg-emerald-500 border-2 border-card flex items-center justify-center text-white"
              title="Verified PayTrail Creator"
            >
              <CheckCircle2 className="size-4" />
            </span>
          </div>

          {/* Names & Handle */}
          <div className="space-y-1">
            <h1 className="font-display font-black text-2xl sm:text-3xl text-foreground tracking-tight">
              {page.display_name}
            </h1>
            <p className="font-mono text-xs font-semibold text-brand">
              @{page.handle}
            </p>
          </div>

          {/* Bio */}
          {page.bio && (
            <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
              {page.bio}
            </p>
          )}

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="brand"
              size="default"
              onClick={() => {
                setSelectedService(undefined);
                setInquiryOpen(true);
              }}
              className="w-full sm:w-auto font-bold gap-2 px-6 shadow-hard-orange min-h-[44px] touch-manipulation"
            >
              <Briefcase className="size-4" />
              Work With Me
            </Button>

            {page.show_upi && page.upi_id && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setUpiModalOpen(true)}
                className="w-full sm:w-auto font-semibold gap-2 border-2 border-foreground/20 min-h-[44px] touch-manipulation"
              >
                <QrCode className="size-4 text-brand" />
                Pay via UPI
              </Button>
            )}
          </div>
        </div>

        {/* Rate Card / Services Section */}
        {page.rate_card && page.rate_card.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl text-foreground">
                  Services &amp; Rate Card
                </h2>
                <p className="text-xs text-muted-foreground">
                  Starting price estimates. Custom scopes and bundles available on request.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {page.rate_card.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl border-2 border-foreground/15 bg-card hover:border-brand/40 shadow-soft transition-all duration-200 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-base text-foreground leading-snug">
                        {item.title}
                      </h3>
                      <span className="font-mono text-sm font-black text-foreground shrink-0">
                        {formatINR(item.startingPriceINR)}
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {item.deliverables && (
                      <div className="pt-1">
                        <span className="inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-foreground/80 border border-foreground/10">
                          {item.deliverables}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setSelectedService(item.title);
                        setInquiryOpen(true);
                      }}
                      className="w-full font-semibold text-xs gap-1.5"
                    >
                      <span>Inquire for this Deliverable</span>
                      <ArrowRight className="size-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Brand Payment Trust Banner */}
        <div className="p-5 rounded-2xl border border-foreground/15 bg-muted/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <span className="font-bold text-foreground">
                GST Invoices &amp; TDS Receipts Handled
              </span>
              <p className="text-muted-foreground text-[11px]">
                Official invoices with PAN &amp; Section 194J/194C tax separation issued for corporate brand accounts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedService(undefined);
              setInquiryOpen(true);
            }}
            className="font-bold text-brand hover:underline shrink-0"
          >
            Start Discussion &rarr;
          </button>
        </div>

        {/* Footer */}
        <footer className="pt-8 pb-12 border-t border-foreground/10 text-center space-y-4">
          {!page.hide_branding && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-foreground/15 bg-card text-xs font-semibold shadow-xs">
              <span className="text-muted-foreground">Powered by</span>
              <Link
                href={`/signup?ref=get-paid-${page.handle}`}
                className="font-bold text-foreground hover:text-brand transition-colors"
              >
                Pay<span className="text-brand">Trail</span>
              </Link>
            </div>
          )}

          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => setAbuseOpen(true)}
              className="hover:text-destructive flex items-center gap-1 transition-colors"
            >
              <ShieldAlert className="size-3" />
              Report Profile
            </button>
            <span>&bull;</span>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <span>&bull;</span>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
          </div>
        </footer>
      </main>

      {/* UPI QR & Payout Dialog */}
      {page.show_upi && page.upi_id && upiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm p-6 rounded-2xl border-2 border-foreground/20 bg-card shadow-hard space-y-5 text-center">
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-foreground">
                Pay via UPI
              </h3>
              <p className="text-xs text-muted-foreground">
                Scan using Google Pay, PhonePe, Paytm, or BHIM
              </p>
            </div>

            {/* QR Code Container */}
            <div className="size-52 mx-auto p-3 rounded-2xl bg-white border-2 border-foreground/20 shadow-soft flex items-center justify-center overflow-hidden">
              {qrCodeDataUrl ? (
                <Image
                  src={qrCodeDataUrl}
                  alt={`UPI QR for ${page.upi_id}`}
                  width={200}
                  height={200}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="size-full animate-pulse bg-zinc-200 rounded-lg" />
              )}
            </div>

            {/* UPI ID Pill */}
            <div className="flex items-center justify-between p-2.5 rounded-xl border border-foreground/15 bg-muted/60 text-xs font-mono">
              <span className="truncate max-w-[200px] text-foreground font-semibold">
                {page.upi_id}
              </span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="text-brand hover:underline font-bold text-[11px] shrink-0"
              >
                {copiedUpi ? 'Copied!' : 'Copy VPA'}
              </button>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {/* Deep link button for mobile devices */}
              <a
                href={upiDeepLink}
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'default' }),
                  'w-full font-bold gap-2 shadow-hard-orange'
                )}
              >
                <Smartphone className="size-4" />
                Open UPI App Directly
              </a>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setUpiModalOpen(false)}
                className="font-semibold text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Inquiry Dialog */}
      <InquiryFormDialog
        open={inquiryOpen}
        onOpenChange={setInquiryOpen}
        creatorHandle={page.handle}
        creatorDisplayName={page.display_name}
        prefilledService={selectedService}
      />

      {/* Abuse Report Dialog */}
      <AbuseReportDialog
        open={abuseOpen}
        onOpenChange={setAbuseOpen}
        handle={page.handle}
      />
    </div>
  );
}
