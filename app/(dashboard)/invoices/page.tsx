import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { InvoiceList, type InvoiceListItemData } from '@/components/invoices/invoice-list';
import { PlusCircle, Receipt } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Invoices | PayTrail',
  description: 'GST-ready, TDS-aware invoices and instant UPI settlement QR codes.',
};

export default async function InvoicesPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch all creator invoices
  const { data: invoicesData } = await supabase
    .from('invoices')
    .select(`
      id,
      invoice_number,
      issue_date,
      due_date,
      status,
      total_paise,
      subtotal_paise,
      tax_paise,
      tds_rate,
      deals (
        id,
        campaign_name,
        brands (
          name,
          category
        )
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  interface InvoiceRow {
    id: string;
    invoice_number: string;
    issue_date: string;
    due_date: string;
    status: string;
    total_paise: number;
    subtotal_paise: number;
    tax_paise: number;
    tds_rate: number;
    deals?: {
      id: string;
      campaign_name: string;
      brands?: {
        name: string;
        category?: string;
      } | null;
    } | null;
  }

  // Map to strongly typed list item
  const invoices: InvoiceListItemData[] = ((invoicesData || []) as unknown as InvoiceRow[]).map(
    (inv) => ({
      id: inv.id,
      invoice_number: inv.invoice_number,
      issue_date: inv.issue_date,
      due_date: inv.due_date,
      status: inv.status,
      total_paise: inv.total_paise,
      subtotal_paise: inv.subtotal_paise,
      tax_paise: inv.tax_paise,
      tds_rate: inv.tds_rate,
      deal: {
        id: inv.deals?.id || '',
        campaign_name: inv.deals?.campaign_name || 'Campaign',
        brand: {
          name: inv.deals?.brands?.name || 'Sponsor Brand',
          category: inv.deals?.brands?.category,
        },
      },
    })
  );

  return (
    <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="size-5 text-zinc-900 dark:text-zinc-100" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Tax Invoices
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            GST-compliant invoices with automatic sequential numbering, TDS deduction advice, and embedded UPI QR codes.
          </p>
        </div>

        <Link
          href="/invoices/new"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-9 h-11 md:h-9 px-4 md:px-3 rounded-lg text-base md:text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-xs touch-manipulation w-full sm:w-auto"
        >
          <PlusCircle className="size-3.5" />
          <span>Create Invoice</span>
        </Link>
      </div>

      {/* Invoice List */}
      <InvoiceList invoices={invoices} />
    </div>
  );
}
