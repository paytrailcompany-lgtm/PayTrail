import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { DealDetailHeader } from '@/components/deals/deal-detail-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ContactCard, type ContactData } from '@/components/brands/contact-card';
import { formatINR, formatDate } from '@/lib/utils';
import {
  FileText,
  Clock,
  Calendar,
  Layers,
  ArrowRight,
  Users,
} from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function DealDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch deal details with brand
  const { data: deal, error: dealError } = await supabase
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
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (dealError || !deal) {
    notFound();
  }

  // 2. Fetch contacts for this brand
  const { data: contacts } = await supabase
    .from('contacts')
    .select('*')
    .eq('brand_id', deal.brand_id)
    .eq('user_id', user.id)
    .order('role', { ascending: true });

  // 3. Fetch milestones count (Step 4 feature)
  const { data: milestones } = await supabase
    .from('milestones')
    .select('id, label, amount_paise, due_date, status')
    .eq('deal_id', deal.id);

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

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <DealDetailHeader deal={typedDeal} />

      {/* Commercial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider flex items-center justify-between">
              <span>Payment Terms</span>
              <Clock className="size-3.5 text-zinc-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {typedDeal.payment_terms_days === 0
                ? 'Immediate'
                : `Net ${typedDeal.payment_terms_days} Days`}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              {typedDeal.payment_terms_days === 0
                ? '100% advance payout'
                : `Due ${typedDeal.payment_terms_days} days post invoice`}
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider flex items-center justify-between">
              <span>Agreement Date</span>
              <Calendar className="size-3.5 text-zinc-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formattedDate}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Contract recorded date</p>
          </CardContent>
        </Card>
      </div>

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

      {/* Milestones Stage (Previewing Step 4) */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Layers className="size-4 text-zinc-500" />
              Payment Milestones ({milestones?.length || 0})
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 mt-0.5">
              Split this deal into Advance, On-Posting, and On-Completion tranches.
            </CardDescription>
          </div>

          <span className="text-xs font-medium text-zinc-400">
            Upcoming in Step 4
          </span>
        </CardHeader>
        <CardContent>
          <div className="p-6 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 text-center bg-zinc-50/50 dark:bg-zinc-900/30 space-y-2">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Ready for <strong>Step 4: Milestones Engine</strong>. You will be able to split this {formattedAmount} deal into custom payout stages with separate due dates.
            </p>
          </div>
        </CardContent>
      </Card>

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
