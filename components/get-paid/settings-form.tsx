'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Save,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Globe,
  Sparkles,
  QrCode,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  updateGetPaidSettingsAction,
  checkHandleAvailabilityAction,
} from '@/app/(dashboard)/settings/get-paid/actions';
import { type RateCardItem } from '@/lib/types/database';
import { type NormalizedPlanId } from '@/lib/plans';
import { cn, formatINR } from '@/lib/utils';

export interface GetPaidSettingsFormProps {
  initialData: {
    handle: string;
    is_enabled: boolean;
    display_name: string;
    bio: string | null;
    avatar_url: string | null;
    upi_id: string | null;
    show_upi: boolean;
    rate_card: RateCardItem[];
    noindex: boolean;
    hide_branding: boolean;
    view_count: number;
  };
  planId: NormalizedPlanId;
  canHideBranding: boolean;
}

export function GetPaidSettingsForm({
  initialData,
  planId,
  canHideBranding,
}: GetPaidSettingsFormProps) {
  const [isPending, startTransition] = useTransition();

  const [handle, setHandle] = useState(initialData.handle || '');
  const [handleStatus, setHandleStatus] = useState<{
    checking: boolean;
    available?: boolean;
    reason?: string;
  }>({ checking: false });

  const [isEnabled, setIsEnabled] = useState(initialData.is_enabled);
  const [displayName, setDisplayName] = useState(initialData.display_name || '');
  const [bio, setBio] = useState(initialData.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(initialData.avatar_url || '');
  const [upiId, setUpiId] = useState(initialData.upi_id || '');
  const [showUpi, setShowUpi] = useState(initialData.show_upi);
  const [noindex, setNoindex] = useState(initialData.noindex);
  const [hideBranding, setHideBranding] = useState(initialData.hide_branding);

  const [rateCard, setRateCard] = useState<RateCardItem[]>(
    initialData.rate_card && initialData.rate_card.length > 0
      ? initialData.rate_card
      : [
          {
            id: '1',
            title: 'Dedicated YouTube Video',
            description: '8-10 min video with brand story integration + description link',
            startingPriceINR: 50000,
            deliverables: '1 YouTube video',
          },
        ]
  );

  const [saveStatus, setSaveStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const [copiedLink, setCopiedLink] = useState(false);

  // Live handle checking
  const handleHandleBlur = async () => {
    const clean = handle.trim().toLowerCase();
    if (!clean || clean === initialData.handle) {
      setHandleStatus({ checking: false, available: true });
      return;
    }

    setHandleStatus({ checking: true });
    const res = await checkHandleAvailabilityAction(clean);
    setHandleStatus({
      checking: false,
      available: res.available,
      reason: res.reason,
    });
  };

  // Rate card helpers
  const handleAddService = () => {
    setRateCard((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        title: '',
        description: '',
        startingPriceINR: 25000,
        deliverables: '',
      },
    ]);
  };

  const handleUpdateService = (
    index: number,
    field: keyof RateCardItem,
    val: string | number
  ) => {
    const updated = [...rateCard];
    const item = { ...updated[index] };

    if (field === 'startingPriceINR') {
      item.startingPriceINR = Math.max(0, Number(val) || 0);
    } else {
      (item as Record<string, unknown>)[field] = val;
    }

    updated[index] = item;
    setRateCard(updated);
  };

  const handleRemoveService = (index: number) => {
    setRateCard((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCopyPublicUrl = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online');
    navigator.clipboard.writeText(`${origin}/u/${handle}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus({ type: 'idle' });

    startTransition(async () => {
      const res = await updateGetPaidSettingsAction({
        handle: handle.trim().toLowerCase(),
        isEnabled,
        displayName: displayName.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        upiId: upiId.trim(),
        showUpi,
        rateCard,
        noindex,
        hideBranding: canHideBranding ? hideBranding : false,
      });

      if (res.error) {
        setSaveStatus({
          type: 'error',
          message: res.error,
        });
      } else {
        setSaveStatus({
          type: 'success',
          message: 'Get Paid link settings saved successfully!',
        });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Top Banner: Status & Quick Link */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-lg text-foreground">
                Your Public &quot;Get Paid&quot; Page
              </h2>
              <span
                className={cn(
                  'text-xs font-mono font-bold px-2 py-0.5 rounded-full border',
                  isEnabled
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-muted text-muted-foreground border-foreground/10'
                )}
              >
                {isEnabled ? 'Live & Active' : 'Off (Private)'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Share your link with brands to collect briefs, show rate cards, and receive direct payments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPublicUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-foreground/15 bg-muted/50 hover:bg-muted text-xs font-semibold text-foreground transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            {isEnabled && (
              <Link
                href={`/u/${handle}`}
                target="_blank"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'text-xs font-semibold gap-1.5'
                )}
              >
                <span>Visit Page</span>
                <ExternalLink className="size-3" />
              </Link>
            )}
          </div>
        </div>

        {/* View Count Card */}
        <div className="p-3 rounded-xl bg-muted/40 border border-foreground/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Eye className="size-4 text-brand" />
            <span>Total Profile Views</span>
          </div>
          <span className="font-mono font-black text-sm text-foreground">
            {initialData.view_count.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Save Notification */}
      {saveStatus.message && (
        <div
          className={cn(
            'p-4 rounded-xl border flex items-center gap-2.5 text-sm font-medium',
            saveStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-destructive/10 border-destructive/30 text-destructive'
          )}
        >
          {saveStatus.type === 'success' ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{saveStatus.message}</span>
        </div>
      )}

      {/* Section 1: Visibility & Handle Settings */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
        <h3 className="font-display font-bold text-base text-foreground flex items-center gap-2">
          <Globe className="size-4 text-brand" />
          1. Public Handle &amp; Page Visibility
        </h3>

        {/* Enable / Disable Toggle */}
        <div className="flex items-center justify-between p-4 rounded-xl border border-foreground/15 bg-muted/30">
          <div>
            <span className="text-xs font-bold text-foreground">Enable Get Paid Link</span>
            <p className="text-[11px] text-muted-foreground">
              When disabled, visiting your link returns a private 404 page.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
            className="size-5 rounded border-input text-brand focus:ring-brand cursor-pointer"
          />
        </div>

        {/* Handle input with live check */}
        <div>
          <label className="block text-xs font-semibold text-foreground/80 mb-1">
            Choose Your Creator Handle *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-muted-foreground">
              paytrail.online/u/
            </span>
            <Input
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value);
                setHandleStatus({ checking: false });
              }}
              onBlur={handleHandleBlur}
              placeholder="yourname"
              className="pl-[148px] font-mono text-sm font-bold"
            />
          </div>

          {handleStatus.checking && (
            <p className="text-[11px] text-muted-foreground mt-1">Checking handle availability...</p>
          )}
          {!handleStatus.checking && handleStatus.available === true && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
              <Check className="size-3" /> Handle is available!
            </p>
          )}
          {!handleStatus.checking && handleStatus.available === false && (
            <p className="text-[11px] text-destructive mt-1 flex items-center gap-1">
              <AlertCircle className="size-3" /> {handleStatus.reason}
            </p>
          )}
        </div>
      </div>

      {/* Section 2: Creator Profile Info */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
        <h3 className="font-display font-bold text-base text-foreground flex items-center gap-2">
          <Sparkles className="size-4 text-brand" />
          2. Creator Branding &amp; Bio
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-foreground/80 mb-1">
              Display Name *
            </label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground/80 mb-1">
              Avatar Image URL (Optional)
            </label>
            <Input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://.../photo.jpg"
              className="text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-foreground/80 mb-1">
            Creator Bio / Niche Tagline
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="e.g. YouTube Tech & Productivity Creator with 250k+ audience. Open to sponsorship integrations and product reviews."
            className="w-full p-2.5 rounded-md border border-input bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-brand font-mono"
          />
        </div>
      </div>

      {/* Section 3: Rate Card Manager */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-foreground">
              3. Rate Card &amp; Sponsorship Packages
            </h3>
            <p className="text-xs text-muted-foreground">
              List the services you offer with transparent starting prices for brand coordinators.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleAddService}
            className="gap-1 font-semibold text-xs"
          >
            <Plus className="size-3.5" />
            Add Service
          </Button>
        </div>

        <div className="space-y-3">
          {rateCard.map((item, index) => (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-foreground/15 bg-muted/30 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  Package #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveService(index)}
                  className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Service Title *
                  </label>
                  <Input
                    value={item.title}
                    onChange={(e) => handleUpdateService(index, 'title', e.target.value)}
                    placeholder="e.g. 1 Dedicated YouTube Video"
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Starting Price (₹) *
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={item.startingPriceINR}
                    onChange={(e) =>
                      handleUpdateService(index, 'startingPriceINR', e.target.value)
                    }
                    className="text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Description
                  </label>
                  <Input
                    value={item.description || ''}
                    onChange={(e) =>
                      handleUpdateService(index, 'description', e.target.value)
                    }
                    placeholder="Brief description of what is included"
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Deliverables Pill Tag
                  </label>
                  <Input
                    value={item.deliverables || ''}
                    onChange={(e) =>
                      handleUpdateService(index, 'deliverables', e.target.value)
                    }
                    placeholder="e.g. 1 YT Video + 1 Community Post"
                    className="text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 4: UPI & Payment Visibility */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
        <h3 className="font-display font-bold text-base text-foreground flex items-center gap-2">
          <QrCode className="size-4 text-brand" />
          4. Direct UPI Payments
        </h3>

        <div>
          <label className="block text-xs font-semibold text-foreground/80 mb-1">
            UPI ID / VPA
          </label>
          <Input
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="yourname@okaxis"
            className="text-sm font-mono"
          />
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-xl border border-foreground/15 bg-muted/30">
          <div>
            <span className="text-xs font-bold text-foreground">Show UPI Section</span>
            <p className="text-[11px] text-muted-foreground">
              When disabled, only the &ldquo;Work With Me&rdquo; inquiry form is shown to brands.
            </p>
          </div>
          <input
            type="checkbox"
            checked={showUpi}
            onChange={(e) => setShowUpi(e.target.checked)}
            className="size-5 rounded border-input text-brand focus:ring-brand cursor-pointer"
          />
        </div>
      </div>

      {/* Section 5: Privacy & Branding Controls */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
        <h3 className="font-display font-bold text-base text-foreground flex items-center gap-2">
          <Lock className="size-4 text-brand" />
          5. Privacy &amp; Branding Controls
        </h3>

        {/* Noindex toggle */}
        <div className="flex items-center justify-between p-3.5 rounded-xl border border-foreground/15 bg-muted/30">
          <div>
            <span className="text-xs font-bold text-foreground">Hide from Search Engines (noindex)</span>
            <p className="text-[11px] text-muted-foreground">
              Instructs Google and search bots not to index your public link page.
            </p>
          </div>
          <input
            type="checkbox"
            checked={noindex}
            onChange={(e) => setNoindex(e.target.checked)}
            className="size-5 rounded border-input text-brand focus:ring-brand cursor-pointer"
          />
        </div>

        {/* Remove Branding toggle */}
        <div className="flex items-center justify-between p-3.5 rounded-xl border border-foreground/15 bg-muted/30">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">
                Remove &ldquo;Powered by PayTrail&rdquo; Footer
              </span>
              {!canHideBranding && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand/10 text-brand font-bold">
                  Basic / Pro Plan
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Removes the platform badge for a completely white-label creator experience.
            </p>
          </div>
          {canHideBranding ? (
            <input
              type="checkbox"
              checked={hideBranding}
              onChange={(e) => setHideBranding(e.target.checked)}
              className="size-5 rounded border-input text-brand focus:ring-brand cursor-pointer"
            />
          ) : (
            <Link
              href="/#pricing"
              className="text-xs font-bold text-brand hover:underline"
            >
              Upgrade &rarr;
            </Link>
          )}
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          variant="brand"
          size="default"
          disabled={isPending}
          className="font-bold gap-2 px-8 shadow-hard-orange hover:shadow-hard-orange"
        >
          <Save className="size-4" />
          {isPending ? 'Saving Settings...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}
