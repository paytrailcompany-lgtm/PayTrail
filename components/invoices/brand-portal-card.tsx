'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Globe,
  Copy,
  Check,
  RefreshCw,
  Ban,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  Clock,
  Eye,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import {
  generateInvoicePortalLinkAction,
  revokeInvoicePortalLinkAction,
  confirmClaimedPaymentAction,
  rejectClaimedPaymentAction,
} from '@/app/(dashboard)/invoices/actions';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

export interface PortalActivityDetails {
  expectedPaymentDate?: string;
  reason?: string;
  utr?: string;
  [key: string]: unknown;
}

export interface BrandPortalCardProps {
  invoiceId: string;
  brandApprovalStatus: string;
  paymentClaim?: {
    utr: string;
    claimed_at: string;
    expected_date?: string;
    paymentMethod?: string;
    contact_email?: string;
  } | null;
  activities?: Array<{
    id: string;
    activity_type: string;
    details: PortalActivityDetails | null;
    created_at: string;
  }>;
}

export function BrandPortalCard({
  invoiceId,
  brandApprovalStatus,
  paymentClaim,
  activities = [],
}: BrandPortalCardProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    const res = await generateInvoicePortalLinkAction(invoiceId);
    setIsGenerating(false);

    if (res.error) {
      toast({ title: 'Failed to generate link', description: res.error, variant: 'destructive' });
    } else if (res.portalUrl) {
      setPortalUrl(res.portalUrl);
      setExpiresAt(res.expiresAt || null);
      toast({
        title: 'Brand Portal Link Generated',
        description: 'Link copied to clipboard (valid for 30 days).',
      });
      navigator.clipboard.writeText(res.portalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleCopy = () => {
    if (!portalUrl) return;
    navigator.clipboard.writeText(portalUrl);
    setCopied(true);
    toast({ title: 'Link Copied', description: 'Portal link copied to clipboard.' });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevoke = async () => {
    setIsRevoking(true);
    const res = await revokeInvoicePortalLinkAction(invoiceId);
    setIsRevoking(false);

    if (res.error) {
      toast({ title: 'Revocation failed', description: res.error, variant: 'destructive' });
    } else {
      setPortalUrl(null);
      setExpiresAt(null);
      toast({ title: 'Link Revoked', description: 'All brand portal links for this invoice are now inactive.' });
      router.refresh();
    }
  };

  const handleConfirmPayment = async () => {
    setIsConfirming(true);
    const res = await confirmClaimedPaymentAction(invoiceId);
    setIsConfirming(false);

    if (res.error) {
      toast({ title: 'Failed to confirm', description: res.error, variant: 'destructive' });
    } else {
      toast({ title: 'Payment Confirmed', description: 'Invoice and milestone marked as paid in full!' });
      router.refresh();
    }
  };

  const handleRejectPayment = async () => {
    setIsRejecting(true);
    const res = await rejectClaimedPaymentAction(invoiceId, 'Payment not received in bank account');
    setIsRejecting(false);

    if (res.error) {
      toast({ title: 'Failed to reject', description: res.error, variant: 'destructive' });
    } else {
      toast({ title: 'Claim Rejected', description: 'Payment claim cleared and reminders unpaused.' });
      router.refresh();
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Payment Claim Verification Banner (When brand reported UTR) */}
      {brandApprovalStatus === 'payment_claimed' && paymentClaim && (
        <Card className="border-2 border-emerald-500/50 bg-emerald-500/10 shadow-soft">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-emerald-400 flex items-center gap-2">
              <CreditCard className="size-4 text-emerald-400" />
              Brand Reported Payment Done
            </CardTitle>
            <CardDescription className="text-xs text-emerald-300/80">
              The sponsor submitted transaction reference UTR: <strong className="font-mono text-emerald-300">{paymentClaim.utr}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3 rounded-lg bg-black/40 border border-emerald-500/30 text-xs text-zinc-300 space-y-1">
              <p>Method: <strong className="uppercase font-mono text-foreground">{paymentClaim.paymentMethod || 'NEFT/RTGS'}</strong></p>
              {paymentClaim.expected_date && (
                <p>Reported Date: <strong className="text-foreground">{formatDate(paymentClaim.expected_date)}</strong></p>
              )}
              {paymentClaim.contact_email && (
                <p>Finance Contact: <strong className="text-foreground">{paymentClaim.contact_email}</strong></p>
              )}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              ⚠️ <strong>Verify Receipt:</strong> Please confirm this amount has cleared in your bank account before approving. Clicking &quot;Confirm Receipt&quot; will mark this invoice as fully paid.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="brand"
                size="sm"
                onClick={handleConfirmPayment}
                disabled={isConfirming}
                className="bg-emerald-600 hover:bg-emerald-500 text-xs font-bold gap-1.5"
              >
                <CheckCircle2 className="size-3.5" />
                <span>{isConfirming ? 'Confirming...' : 'Confirm Receipt (Mark Paid)'}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleRejectPayment}
                disabled={isRejecting}
                className="text-xs text-muted-foreground hover:text-red-400 hover:border-red-500/40"
              >
                <span>{isRejecting ? 'Rejecting...' : 'Payment Not Received'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2. Main Portal Link Generator Card */}
      <Card className="border-border bg-card shadow-soft">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
              <Globe className="size-4 text-brand" />
              Brand Approval Portal
            </CardTitle>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-muted-foreground uppercase font-bold">
              {brandApprovalStatus.replace(/_/g, ' ')}
            </span>
          </div>
          <CardDescription className="text-xs text-muted-foreground">
            Generate a secure, private tokenized link for your brand client to review, approve, or report payment on this invoice.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {portalUrl ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={portalUrl}
                  className="h-8 flex-1 rounded-md border border-border bg-secondary/50 px-2.5 font-mono text-[11px] text-foreground select-all focus:outline-none"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="h-8 text-xs gap-1.5 shrink-0"
                >
                  {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="size-3" />
                  Expires: {expiresAt ? formatDate(expiresAt) : '30 days'}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="text-brand hover:underline font-medium text-[11px] flex items-center gap-1"
                  >
                    <RefreshCw className="size-3" />
                    Regenerate
                  </button>

                  <button
                    type="button"
                    onClick={handleRevoke}
                    disabled={isRevoking}
                    className="text-red-500 hover:underline font-medium text-[11px] flex items-center gap-1"
                  >
                    <Ban className="size-3" />
                    Revoke Link
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-secondary/30 border border-border">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">No active portal link</p>
                <p className="text-[11px] text-muted-foreground">
                  Generate a 32-byte encrypted token link to share with your brand manager.
                </p>
              </div>

              <Button
                variant="brand"
                size="sm"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="text-xs font-bold gap-1.5 shrink-0 shadow-hard-orange"
              >
                <Globe className="size-3.5" />
                <span>{isGenerating ? 'Generating...' : 'Create Portal Link'}</span>
              </Button>
            </div>
          )}

          {/* Activity Log Feed */}
          {activities.length > 0 && (
            <div className="pt-3 border-t border-border space-y-2">
              <h5 className="text-[11px] font-mono uppercase font-bold text-muted-foreground tracking-wider">
                Brand Activity Log
              </h5>
              <div className="space-y-1.5">
                {activities.map((act) => {
                  let label = 'Interacted with portal';
                  let icon = <Eye className="size-3 text-muted-foreground" />;

                  if (act.activity_type === 'viewed') {
                    label = 'Brand opened and viewed invoice';
                  } else if (act.activity_type === 'approved') {
                    label = `Brand approved invoice${act.details?.expectedPaymentDate ? ` (Expected: ${formatDate(act.details.expectedPaymentDate)})` : ''}`;
                    icon = <CheckCircle2 className="size-3 text-emerald-500" />;
                  } else if (act.activity_type === 'changes_requested') {
                    label = `Changes requested: "${act.details?.reason?.slice(0, 45) || 'No reason'}"`;
                    icon = <AlertCircle className="size-3 text-amber-500" />;
                  } else if (act.activity_type === 'dispute_raised') {
                    label = `Dispute raised: "${act.details?.reason?.slice(0, 45) || 'No reason'}"`;
                    icon = <AlertCircle className="size-3 text-red-500" />;
                  } else if (act.activity_type === 'payment_claimed') {
                    label = `Brand reported payment (UTR: ${act.details?.utr || 'N/A'})`;
                    icon = <CreditCard className="size-3 text-emerald-500" />;
                  } else if (act.activity_type === 'payment_confirmed') {
                    label = 'Creator verified bank funds & marked paid';
                    icon = <CheckCircle2 className="size-3 text-emerald-500" />;
                  }

                  return (
                    <div
                      key={act.id}
                      className="flex items-center justify-between text-xs py-1 px-2.5 rounded bg-secondary/40 border border-border/60 text-muted-foreground"
                    >
                      <div className="flex items-center gap-2">
                        {icon}
                        <span className="text-foreground">{label}</span>
                      </div>
                      <span className="text-[10px] font-mono">{formatDate(act.created_at)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
