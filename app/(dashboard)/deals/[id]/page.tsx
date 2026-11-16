import { notFound, redirect } from 'next/navigation';
import { getAuthenticatedUser, createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validations/common';
import { DealDetailHeader } from '@/components/deals/deal-detail-header';
import { MilestoneSplitter, type MilestoneItemData } from '@/components/deals/milestone-splitter';
import { MilestoneTracker, type MilestoneTrackerItem } from '@/components/deals/milestone-tracker';
import { PaymentHistory, type PaymentItemData } from '@/components/payments/payment-history';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ContactCard, type ContactData } from '@/components/brands/contact-card';
import { formatINR, formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  FileText,
  Clock,
  Calendar,
  ArrowRight,
  Users,
  Wallet,
  Layers,
  Receipt,
  PlusCircle,
} from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function DealDetailPage({ params }: PageProps) {
  const { id } = await params;
  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }
  const cleanId = idValidation.data;

  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

  // 1. Parallel fetch deal details and its milestones
  const [dealRes, milestonesRes] = await Promise.all([
    supabase
      .from('deals')
      .select(`
        id,
        brand_id,
        campaign_name,
        deliverables,
        total_amount_paise,
        currency,
        payment_terms_days,
        status,
        deal_date,
        notes,
        brands (
          id,
          name,
          category,
          website
        )
      `)
      .eq('id', cleanId)
      .eq('user_id', user.id)
      .single(),

    supabase
      .from('milestones')
      .select(
        'id, deal_id, label, custom_label, amount_paise, due_date, status, paid_amount_paise, paid_at, whatsapp_enabled, reminder_channel'
      )
      .eq('deal_id', cleanId)
      .order('due_date', { ascending: true }),
  ]);

  if (dealRes.error || !dealRes.data) {
    notFound();
  }

  const deal = dealRes.data;
  const milestones = milestonesRes.data;
  const typedMilestones = (milestones || []) as MilestoneTrackerItem[];
  const milestoneIds = typedMilestones.map((m) => m.id);

  // 2. Parallel fetch contacts for this brand and payment history
  const [contactsRes, paymentsRes] = await Promise.all([
    supabase
      .from('contacts')
      .select('*')
      .eq('brand_id', deal.brand_id)
      .eq('user_id', user.id)
      .order('role', { ascending: true }),

    milestoneIds.length > 0
      ? supabase
          .from('payments')
          .select('id, milestone_id, amount_paise, paid_on, method, reference, notes, created_at')
          .in('milestone_id', milestoneIds)
          .order('paid_on', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const contacts = contactsRes.data;
  const paymentsData = paymentsRes.data;

  let payments: PaymentItemData[] = [];
  if (paymentsData) {
    const milestoneMap = new Map(typedMilestones.map((m) => [m.id, m]));
    payments = paymentsData.map((p) => {
      const m = milestoneMap.get(p.milestone_id);
      const stageLabel = m
        ? m.label === 'custom'
          ? m.custom_label || 'Custom'
          : m.label.replace(/_/g, ' ').toUpperCase()
        : undefined;

      return {
        id: p.id,
        milestone_id: p.milestone_id,
        amount_paise: p.amount_paise,
        paid_on: p.paid_on,
        method: p.method,
        reference: p.reference,
        notes: p.notes,
        created_at: p.created_at,
        milestoneLabel: stageLabel,
      };
    });
  }

  // 5. Fetch invoices for this deal
  const { data: dealInvoices } = await supabase
    .from('invoices')
    .select('id, invoice_number, issue_date, due_date, status, total_paise')
    .eq('deal_id', deal.id)
    .order('created_at', { ascending: false });

  const typedDeal = deal as unknown as {
    id: string;
    brand_id: string;
    campaign_name: string;
    deliverables: string;
    total_amount_paise: number;
    currency: string;
    payment_terms_days: number;
    status: string;
    deal_date: string;
    notes: string | null;
    brands?: {
      id: string;
      name: string;
      category: string;
      website: string | null;
    } | null;
  };

  const typedContacts = (contacts || []) as ContactData[];
  const formattedAmount = formatINR(typedDeal.total_amount_paise);
  const formattedDate = formatDate(typedDeal.deal_date);

  const billingContact =
    typedContacts.find((c) => c.role === 'finance') ||
    typedContacts.find((c) => c.role === 'manager') ||
    typedContacts.find((c) => c.role === 'agency') ||
    (typedContacts.length > 0 ? typedContacts[0] : null);

  // Settlement calculations
  const totalPaidPaise = typedMilestones.reduce((acc, m) => acc + (m.paid_amount_paise || 0), 0);
  const remainingBalancePaise = Math.max(0, typedDeal.total_amount_paise - totalPaidPaise);
  const percentSettled =
    typedDeal.total_amount_paise > 0
      ? Math.min(100, Math.round((totalPaidPaise / typedDeal.total_amount_paise) * 100))
      : 0;

  const hasRecordedPayments = payments.length > 0;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6 sm:space-y-8">
      {/* Header */}
      <DealDetailHeader deal={typedDeal} />

      {/* Commercial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Total Contract Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {formattedAmount}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Currency: {typedDeal.currency}</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Total Collected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
              {formatINR(totalPaidPaise)}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">{percentSettled}% settled</p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Remaining Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {formatINR(remainingBalancePaise)}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              {remainingBalancePaise === 0 ? 'Fully settled' : 'Outstanding'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider flex items-center justify-between">
              <span>Terms & Date</span>
              <Clock className="size-3.5 text-zinc-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {typedDeal.payment_terms_days === 0
                ? 'Immediate'
                : `Net ${typedDeal.payment_terms_days} Days`}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
              <Calendar className="size-3" />
              Agreed {formattedDate}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Milestone Settlement Tracker & Actions */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-zinc-600 dark:text-zinc-400" />
              <span>Milestone Settlement Tracker</span>
            </div>
            <span className="text-xs font-normal text-zinc-500 font-mono">
              {typedMilestones.filter((m) => m.status === 'paid').length} of {typedMilestones.length} stages settled
            </span>
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500">
            Track individual payment stages, mark incoming settlements, and handle invoice disputes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MilestoneTracker
            milestones={typedMilestones}
            dealId={typedDeal.id}
            campaignName={typedDeal.campaign_name}
            recipientContact={billingContact}
          />
        </CardContent>
      </Card>

      {/* Payment History / Reconciliation Ledger */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="size-4 text-zinc-600 dark:text-zinc-400" />
              <span>Payment Ledger ({payments.length})</span>
            </div>
            {hasRecordedPayments && (
              <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400 font-mono">
                Total received: {formatINR(totalPaidPaise)}
              </span>
            )}
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500">
            Audit trail of all recorded milestone settlements and bank/UPI references.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PaymentHistory payments={payments} dealId={typedDeal.id} />
        </CardContent>
      </Card>

      {/* Invoices Generated for this Deal */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Receipt className="size-4 text-zinc-600 dark:text-zinc-400" />
              <span>Invoices ({(dealInvoices || []).length})</span>
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 mt-0.5">
              GST-compliant invoices, automated TDS advice, and UPI QR codes.
            </CardDescription>
          </div>

          <Link
            href={`/invoices/new?dealId=${typedDeal.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-2xs min-h-[38px] sm:min-h-0 touch-manipulation"
          >
            <PlusCircle className="size-3.5" />
            <span>Generate Invoice</span>
          </Link>
        </CardHeader>
        <CardContent>
          {(dealInvoices || []).length > 0 ? (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {dealInvoices?.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="font-mono font-bold text-zinc-900 dark:text-zinc-100 hover:underline hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {inv.invoice_number}
                      </Link>
                      <StatusBadge status={inv.status} />
                    </div>
                    <div className="flex items-center gap-3 text-zinc-400 text-[11px] font-mono">
                      <span>Issued {formatDate(inv.issue_date)}</span>
                      <span>•</span>
                      <span>Due {formatDate(inv.due_date)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 text-right">
                    <span className="font-mono font-bold text-sm sm:text-xs text-zinc-900 dark:text-zinc-100">
                      {formatINR(inv.total_paise)}
                    </span>
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="px-3 py-1.5 sm:px-2.5 sm:py-1 rounded text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 min-h-[38px] sm:min-h-0 inline-flex items-center touch-manipulation"
                    >
                      View / Print
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-zinc-400">
              No invoices generated for this deal yet.{' '}
              <Link
                href={`/invoices/new?dealId=${typedDeal.id}`}
                className="underline underline-offset-2 text-zinc-900 dark:text-zinc-100 font-medium"
              >
                Create invoice now
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Deliverables Card */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader>
          <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <FileText className="size-4 text-zinc-500" />
            Agreed Deliverables
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 mt-0.5">
            Scope of content and campaign obligations agreed with the sponsor.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
            {typedDeal.deliverables}
          </div>

          {typedDeal.notes && (
            <div className="pt-2 text-xs text-zinc-500 space-y-1">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300 block uppercase font-mono text-[10px]">
                Internal Notes & PO Reference
              </span>
              <p className="bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-md border border-zinc-100 dark:border-zinc-800">
                {typedDeal.notes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Milestones Structure / Re-split Editor */}
      {!hasRecordedPayments ? (
        <MilestoneSplitter
          dealId={typedDeal.id}
          dealTotalPaise={typedDeal.total_amount_paise}
          dealDate={typedDeal.deal_date}
          existingMilestones={typedMilestones as unknown as MilestoneItemData[]}
        />
      ) : (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Layers className="size-4 text-zinc-500" />
              Milestone Configuration Locked
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Payments have been recorded against one or more milestones. To reconfigure milestone stages or splits, delete recorded payments in the ledger above first.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Brand Contacts for this Deal */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Contacts for {typedDeal.brands?.name || 'this Brand'} ({typedContacts.length})
            </h2>
          </div>

          <Link
            href={`/brands/${typedDeal.brand_id}`}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 inline-flex items-center gap-1"
          >
            <span>Manage Brand Contacts</span>
            <ArrowRight className="size-3" />
          </Link>
        </div>

        {typedContacts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {typedContacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                brandName={typedDeal.brands?.name}
              />
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 flex items-center justify-between">
            <span>No contacts saved for {typedDeal.brands?.name}. Add a finance contact to route reminders automatically.</span>
            <Link
              href={`/brands/${typedDeal.brand_id}`}
              className="text-xs font-medium text-zinc-900 dark:text-zinc-100 underline underline-offset-2"
            >
              Add Contact
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
