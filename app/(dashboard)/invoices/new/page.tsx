import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { InvoiceForm, type DealOption } from '@/components/invoices/invoice-form';
import { generateNextInvoiceNumber } from '@/lib/invoice-math';
import { Receipt, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  searchParams: Promise<{
    dealId?: string;
    milestoneId?: string;
  }>;
}

export const metadata = {
  title: 'Generate Invoice | PayTrail',
  description: 'Create a GST-ready, TDS-aware invoice with UPI payment QR code.',
};

export default async function NewInvoicePage({ searchParams }: PageProps) {
  const { dealId, milestoneId } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, pan, gstin, address, upi_id, onboarding_completed')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  // 2. Fetch all user deals with brands and milestones
  const { data: dealsData } = await supabase
    .from('deals')
    .select(`
      id,
      campaign_name,
      total_amount_paise,
      payment_terms_days,
      deliverables,
      deal_date,
      brands (
        id,
        name,
        category
      ),
      milestones (
        id,
        label,
        custom_label,
        amount_paise,
        due_date,
        status
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  interface MilestoneRow {
    id: string;
    label: string;
    custom_label: string | null;
    amount_paise: number;
    due_date: string;
    status: string;
  }

  interface DealRow {
    id: string;
    campaign_name: string;
    total_amount_paise: number;
    payment_terms_days: number;
    deliverables: string;
    deal_date: string;
    brands?: {
      id: string;
      name: string;
      category?: string;
    } | null;
    milestones?: MilestoneRow[] | null;
  }

  // Map to strongly typed DealOption
  const deals: DealOption[] = ((dealsData || []) as unknown as DealRow[]).map((d) => ({
    id: d.id,
    campaign_name: d.campaign_name,
    total_amount_paise: d.total_amount_paise,
    payment_terms_days: d.payment_terms_days,
    deliverables: d.deliverables,
    deal_date: d.deal_date,
    brand: {
      id: d.brands?.id || '',
      name: d.brands?.name || 'Brand',
      category: d.brands?.category,
    },
    milestones: (d.milestones || []).map((m) => ({
      id: m.id,
      label: m.label,
      custom_label: m.custom_label,
      amount_paise: m.amount_paise,
      due_date: m.due_date,
      status: m.status,
    })),
  }));

  // 3. Fetch existing invoice numbers to auto-suggest next sequence
  const { data: existingInvoices } = await supabase
    .from('invoices')
    .select('invoice_number')
    .eq('user_id', user.id);

  const existingNumbers = (existingInvoices || []).map((i) => i.invoice_number);
  const suggestedNumber = generateNextInvoiceNumber(existingNumbers);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/invoices"
              className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 flex items-center gap-1"
            >
              <ArrowLeft className="size-3" />
              <span>Invoices</span>
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">New</span>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <Receipt className="size-5 text-zinc-900 dark:text-zinc-100" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Generate Tax Invoice
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Create an Indian GST-ready invoice with automatic TDS calculation and an embedded UPI QR code.
          </p>
        </div>
      </div>

      {/* Form Wizard */}
      <InvoiceForm
        deals={deals}
        creatorProfile={{
          business_name: profile.business_name,
          full_name: profile.full_name,
          pan: profile.pan,
          gstin: profile.gstin,
          upi_id: profile.upi_id,
          address: profile.address,
        }}
        suggestedInvoiceNumber={suggestedNumber}
        initialDealId={dealId}
        initialMilestoneId={milestoneId}
      />
    </div>
  );
}
