'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  ShieldCheck,
  Send,
  CreditCard,
  Building2,
  Clock,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TurnstileWidget } from '@/components/get-paid/turnstile-widget';
import { useToast } from '@/components/ui/toast';
import { formatINR, formatDate } from '@/lib/utils';
import {
  approveInvoiceAction,
  requestChangesAction,
  raiseDisputeAction,
  claimPaymentAction,
} from '@/app/portal/[token]/actions';
import { cn } from '@/lib/utils';

export interface BrandPortalClientProps {
  token: string;
  invoice: {
    id: string;
    invoice_number: string;
    issue_date: string;
    due_date: string;
    line_items: Array<{ description?: string; quantity?: number; amount_paise: number }>;
    gst_rate: number;
    tds_rate: number;
    subtotal_paise: number;
    tax_paise: number;
    total_paise: number;
    status: string;
    brand_approval_status: string;
    payment_claim?: Record<string, unknown> | null;
  };
  creator: {
    full_name: string;
    business_name: string;
    handle: string;
    gstin?: string | null;
    address: string;
    upi_id: string;
    bank_details?: {
      account_number?: string;
      ifsc?: string;
      bank_name?: string;
      beneficiary_name?: string;
    } | null;
  };
  deal: {
    campaign_name: string;
    payment_terms_days: number;
    brand_name: string;
  };
}

export function BrandPortalClient({
  token,
  invoice,
  creator,
  deal,
}: BrandPortalClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [activeDialog, setActiveDialog] = useState<
    'approve' | 'changes' | 'dispute' | 'paid' | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [expectedDate, setExpectedDate] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');

  const [changeContactName, setChangeContactName] = useState('');
  const [changeContactEmail, setChangeContactEmail] = useState('');
  const [changeReason, setChangeReason] = useState('');

  const [disputeContactName, setDisputeContactName] = useState('');
  const [disputeContactEmail, setDisputeContactEmail] = useState('');
  const [disputeReason, setDisputeReason] = useState('');

  const [claimUtr, setClaimUtr] = useState('');
  const [claimDate, setClaimDate] = useState(new Date().toISOString().split('T')[0]);
  const [claimEmail, setClaimEmail] = useState('');
  const [claimMethod, setClaimMethod] = useState<'neft' | 'rtgs' | 'imps' | 'upi'>('neft');

  const approvalStatus = invoice.brand_approval_status || 'pending';

  // 1. Submit Approval
  const handleApprove = async () => {
    setIsSubmitting(true);
    const res = await approveInvoiceAction(token, {
      expectedPaymentDate: expectedDate || null,
      notes: approvalNotes || null,
      turnstileToken,
    });
    setIsSubmitting(false);

    if (res.error) {
      toast({ title: 'Approval Failed', description: res.error, variant: 'destructive' });
    } else {
      toast({
        title: 'Invoice Approved',
        description: 'Thank you! The creator has been notified of your approval.',
      });
      setActiveDialog(null);
      router.refresh();
    }
  };

  // 2. Submit Changes Request
  const handleRequestChanges = async () => {
    setIsSubmitting(true);
    const res = await requestChangesAction(token, {
      contactName: changeContactName,
      contactEmail: changeContactEmail,
      reason: changeReason,
      turnstileToken,
    });
    setIsSubmitting(false);

    if (res.error) {
      toast({ title: 'Request Failed', description: res.error, variant: 'destructive' });
    } else {
      toast({
        title: 'Change Request Sent',
        description: 'The creator has been emailed with your change specifications.',
      });
      setActiveDialog(null);
      router.refresh();
    }
  };

  // 3. Submit Dispute
  const handleRaiseDispute = async () => {
    setIsSubmitting(true);
    const res = await raiseDisputeAction(token, {
      contactName: disputeContactName,
      contactEmail: disputeContactEmail,
      reason: disputeReason,
      turnstileToken,
    });
    setIsSubmitting(false);

    if (res.error) {
      toast({ title: 'Dispute Failed', description: res.error, variant: 'destructive' });
    } else {
      toast({
        title: 'Dispute Flagged',
        description: 'Automated reminders have been paused while the creator reviews your note.',
      });
      setActiveDialog(null);
      router.refresh();
    }
  };

  // 4. Submit Payment Claim
  const handleClaimPayment = async () => {
    setIsSubmitting(true);
    const res = await claimPaymentAction(token, {
      utr: claimUtr,
      paidDate: claimDate,
      paymentMethod: claimMethod,
      contactEmail: claimEmail,
      turnstileToken,
    });
    setIsSubmitting(false);

    if (res.error) {
      toast({ title: 'Claim Failed', description: res.error, variant: 'destructive' });
    } else {
      toast({
        title: 'Payment Reported',
        description: 'Thank you! The creator has been notified to confirm receipt.',
      });
      setActiveDialog(null);
      router.refresh();
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Brand Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-bold text-foreground">
              Pay<span className="text-brand">Trail</span>
            </span>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-brand/10 text-brand border border-brand/20 font-bold">
              Brand Approval Portal
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Secure invoice review for <strong>{deal.brand_name}</strong> &bull; Campaign:{' '}
            {deal.campaign_name}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs gap-1.5"
          >
            <Printer className="size-3.5" />
            <span>Print / PDF</span>
          </Button>
        </div>
      </div>

      {/* Status Notice Banner */}
      {approvalStatus === 'approved' && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 flex items-center gap-3">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
          <div className="text-xs">
            <strong className="font-bold text-emerald-300">Invoice Approved</strong>
            <p className="text-emerald-400/90 mt-0.5">
              This invoice has been approved for corporate disbursement.
            </p>
          </div>
        </div>
      )}

      {approvalStatus === 'changes_requested' && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 flex items-center gap-3">
          <AlertCircle className="size-5 shrink-0 text-amber-500" />
          <div className="text-xs">
            <strong className="font-bold text-amber-300">Changes Requested</strong>
            <p className="text-amber-400/90 mt-0.5">
              The creator has been notified with your requested corrections and is preparing an updated invoice.
            </p>
          </div>
        </div>
      )}

      {approvalStatus === 'disputed' && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 flex items-center gap-3">
          <AlertCircle className="size-5 shrink-0 text-red-500" />
          <div className="text-xs">
            <strong className="font-bold text-red-300">Invoice Under Dispute</strong>
            <p className="text-red-400/90 mt-0.5">
              Automated reminder follow-ups are paused while this matter is resolved directly with the creator.
            </p>
          </div>
        </div>
      )}

      {approvalStatus === 'payment_claimed' && (
        <div className="p-4 rounded-xl border border-brand/40 bg-brand/10 text-foreground flex items-center gap-3">
          <CheckCircle2 className="size-5 shrink-0 text-brand" />
          <div className="text-xs">
            <strong className="font-bold text-brand">Payment Reported (UTR Logged)</strong>
            <p className="text-muted-foreground mt-0.5">
              Your payment reference has been recorded. The creator will verify funds and mark the invoice settled.
            </p>
          </div>
        </div>
      )}

      {/* Main Invoice Card */}
      <Card className="border-border bg-card shadow-soft">
        <CardHeader className="pb-4 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg font-bold text-foreground font-display">
                Tax Invoice #{invoice.invoice_number}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Issue Date: {formatDate(invoice.issue_date)} &bull; Due Date:{' '}
                {formatDate(invoice.due_date)} ({deal.payment_terms_days} days terms)
              </CardDescription>
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold font-mono text-foreground">
                {formatINR(invoice.total_paise)}
              </span>
              <p className="text-[10px] text-muted-foreground uppercase font-mono">
                Total Payable (INR)
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Creator & Brand Coordinates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1 p-3.5 rounded-lg bg-secondary/40 border border-border">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground tracking-wider">
                Payable To (Creator)
              </span>
              <p className="font-bold text-foreground text-sm">
                {creator.business_name || creator.full_name}
              </p>
              {creator.gstin && (
                <p className="text-muted-foreground font-mono">GSTIN: {creator.gstin}</p>
              )}
              {creator.address && (
                <p className="text-muted-foreground leading-relaxed">{creator.address}</p>
              )}
            </div>

            <div className="space-y-1 p-3.5 rounded-lg bg-secondary/40 border border-border">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground tracking-wider">
                Billed To (Sponsor)
              </span>
              <p className="font-bold text-foreground text-sm">{deal.brand_name}</p>
              <p className="text-muted-foreground">Campaign: {deal.campaign_name}</p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-border rounded-xl overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[420px] sm:min-w-0 text-xs">
              <thead className="bg-secondary/60 text-muted-foreground border-b border-border text-[11px] font-mono uppercase">
                <tr>
                  <th className="py-2.5 px-4 text-left">Deliverable / Description</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoice.line_items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-secondary/20">
                    <td className="py-3 px-4 font-medium text-foreground">
                      {item.description}
                    </td>
                    <td className="py-3 px-3 text-center text-muted-foreground">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-foreground">
                      {formatINR(item.amount_paise || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Breakdown */}
          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-2 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal:</span>
                <span className="font-mono">{formatINR(invoice.subtotal_paise)}</span>
              </div>
              {invoice.gst_rate > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>GST ({invoice.gst_rate}%):</span>
                  <span className="font-mono">{formatINR(invoice.tax_paise)}</span>
                </div>
              )}
              {invoice.tds_rate > 0 && (
                <div className="flex justify-between text-muted-foreground text-[11px]">
                  <span>Est. TDS ({invoice.tds_rate}%):</span>
                  <span className="font-mono text-amber-500">
                    - {formatINR(Math.round((invoice.subtotal_paise * invoice.tds_rate) / 100))}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-border flex justify-between font-bold text-foreground text-sm">
                <span>Total Amount:</span>
                <span className="font-mono text-brand">{formatINR(invoice.total_paise)}</span>
              </div>
            </div>
          </div>

          {/* Settlement Coordinates (Bank Transfer & UPI) */}
          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-3">
            <h4 className="text-xs font-bold uppercase font-mono tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Building2 className="size-3.5 text-brand" />
              Corporate Settlement Coordinates
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {creator.bank_details ? (
                <div className="space-y-1">
                  <p className="text-muted-foreground">Bank: <strong className="text-foreground">{creator.bank_details.bank_name || 'Designated Bank'}</strong></p>
                  <p className="text-muted-foreground">A/C Number: <code className="font-mono text-foreground font-bold">{creator.bank_details.account_number || '••••'}</code></p>
                  <p className="text-muted-foreground">IFSC Code: <code className="font-mono text-foreground font-bold">{creator.bank_details.ifsc || 'N/A'}</code></p>
                  <p className="text-muted-foreground">Beneficiary: <strong className="text-foreground">{creator.bank_details.beneficiary_name || creator.full_name}</strong></p>
                </div>
              ) : (
                <p className="text-muted-foreground text-[11px]">Direct bank details provided upon contract execution.</p>
              )}

              {creator.upi_id && (
                <div className="space-y-1 sm:border-l sm:border-border sm:pl-4">
                  <span className="text-muted-foreground">Official Instant UPI ID:</span>
                  <p className="font-mono font-bold text-brand text-sm">{creator.upi_id}</p>
                  <p className="text-[10px] text-muted-foreground">Accepts corporate UPI disbursements directly.</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Brand Action Panel */}
      <Card className="border-2 border-brand/30 bg-card shadow-soft print:hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="size-4 text-brand" />
            Brand Actions &amp; Payment Processing
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Take official action on this invoice without creating an account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Button
              variant="brand"
              size="sm"
              onClick={() => {
                setTurnstileToken('');
                setActiveDialog('approve');
              }}
              className="text-xs font-bold gap-1.5 shadow-hard-orange"
              disabled={approvalStatus === 'approved' || approvalStatus === 'paid'}
            >
              <CheckCircle2 className="size-3.5" />
              <span>Approve</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTurnstileToken('');
                setActiveDialog('paid');
              }}
              className="text-xs font-semibold gap-1.5 hover:border-emerald-500/50"
              disabled={approvalStatus === 'paid'}
            >
              <CreditCard className="size-3.5 text-emerald-500" />
              <span>I Have Paid</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTurnstileToken('');
                setActiveDialog('changes');
              }}
              className="text-xs font-medium gap-1.5"
              disabled={approvalStatus === 'paid'}
            >
              <FileText className="size-3.5 text-amber-500" />
              <span>Request Changes</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setTurnstileToken('');
                setActiveDialog('dispute');
              }}
              className="text-xs font-medium gap-1.5 text-red-500 hover:text-red-400 hover:bg-red-500/10"
              disabled={approvalStatus === 'paid'}
            >
              <AlertCircle className="size-3.5" />
              <span>Raise Dispute</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 1. APPROVE DIALOG */}
      <Dialog open={activeDialog === 'approve'} onOpenChange={(open) => !open && setActiveDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Approve Invoice #{invoice.invoice_number}</DialogTitle>
            <DialogDescription className="text-xs">
              Confirm this invoice is accurate and approved for corporate payment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Expected Payment Date (Optional)</label>
              <Input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Internal Reference / Note (Optional)</label>
              <Input
                placeholder="e.g. Approved by Finance VP, PO-12345"
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                className="text-xs"
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setActiveDialog(null)}>
              Cancel
            </Button>
            <Button variant="brand" size="sm" onClick={handleApprove} disabled={isSubmitting}>
              {isSubmitting ? 'Approving...' : 'Confirm Approval'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 2. REQUEST CHANGES DIALOG */}
      <Dialog open={activeDialog === 'changes'} onOpenChange={(open) => !open && setActiveDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Request Invoice Corrections</DialogTitle>
            <DialogDescription className="text-xs">
              Specify what needs to be changed. The creator will be notified immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Your Name</label>
              <Input
                placeholder="e.g. Rahul Sharma"
                value={changeContactName}
                onChange={(e) => setChangeContactName(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Your Work Email</label>
              <Input
                type="email"
                placeholder="e.g. rahul@brand.com"
                value={changeContactEmail}
                onChange={(e) => setChangeContactEmail(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Correction Details</label>
              <Textarea
                placeholder="Please add our corporate PO number #PO-8821 and bill to Mumbai office..."
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setActiveDialog(null)}>
              Cancel
            </Button>
            <Button variant="brand" size="sm" onClick={handleRequestChanges} disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 3. RAISE DISPUTE DIALOG */}
      <Dialog open={activeDialog === 'dispute'} onOpenChange={(open) => !open && setActiveDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-red-500">Raise Invoice Dispute</DialogTitle>
            <DialogDescription className="text-xs">
              Flagging a dispute pauses automated follow-up reminders while you resolve the issue with the creator.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Your Name</label>
              <Input
                placeholder="e.g. Sarah Jenkins"
                value={disputeContactName}
                onChange={(e) => setDisputeContactName(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Your Work Email</label>
              <Input
                type="email"
                placeholder="e.g. sarah@agency.com"
                value={disputeContactEmail}
                onChange={(e) => setDisputeContactEmail(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Dispute Reason</label>
              <Textarea
                placeholder="Please describe why this milestone payment or deliverable is disputed..."
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setActiveDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRaiseDispute}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Submitting...' : 'Flag Dispute'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 4. I HAVE PAID DIALOG */}
      <Dialog open={activeDialog === 'paid'} onOpenChange={(open) => !open && setActiveDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-emerald-500">Report Payment Done</DialogTitle>
            <DialogDescription className="text-xs">
              Submit your bank transaction reference (UTR) to notify the creator.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">UTR / Transaction Reference Number</label>
              <Input
                placeholder="e.g. HDFC000192837482"
                value={claimUtr}
                onChange={(e) => setClaimUtr(e.target.value.toUpperCase())}
                className="text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Payment Date</label>
                <Input
                  type="date"
                  value={claimDate}
                  onChange={(e) => setClaimDate(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Method</label>
                <select
                  value={claimMethod}
                  onChange={(e) => setClaimMethod(e.target.value as 'neft' | 'rtgs' | 'imps' | 'upi')}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs"
                >
                  <option value="neft">NEFT</option>
                  <option value="rtgs">RTGS</option>
                  <option value="imps">IMPS</option>
                  <option value="upi">UPI</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Finance Contact Email</label>
              <Input
                type="email"
                placeholder="e.g. accounts@brand.com"
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                className="text-xs"
              />
            </div>

            <TurnstileWidget onVerify={setTurnstileToken} />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setActiveDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="brand"
              size="sm"
              onClick={handleClaimPayment}
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-500"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Payment Report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
