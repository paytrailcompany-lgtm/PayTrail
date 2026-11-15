import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validations/common';
import {
  InvoiceView,
  type InvoiceViewData,
  type CreatorProfileData,
  type DealDetailsData,
} from '@/components/invoices/invoice-view';
import {
  BrandPortalCard,
  type BrandPortalCardProps,
} from '@/components/invoices/brand-portal-card';
import {
  generateUpiPaymentUrl,
  generateUpiQrCodeDataUrl,
  type InvoiceLineItem,
} from '@/lib/invoice-math';
import {
  safeDecryptPan,
  safeDecryptGstin,
  safeDecryptBankDetails,
} from '@/lib/security/encryption';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Invoice | PayTrail`,
    description: `Tax invoice ${id} view and printable PDF export.`,
  };
}

export default async function InvoiceDetailPage({ params }: PageProps) {
  const { id } = await params;
  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }
  const cleanId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch invoice
  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', cleanId)
    .eq('user_id', user.id)
    .single();

  if (invoiceError || !invoice) {
    notFound();
  }

  // 2. Fetch creator profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile) {
    notFound();
  }

  // 3. Fetch deal with brand
  const { data: deal } = await supabase
    .from('deals')
    .select(`
      id,
      campaign_name,
      payment_terms_days,
      brands (
        id,
        name,
        category,
        website
      )
    `)
    .eq('id', invoice.deal_id)
    .single();

  if (!deal) {
    notFound();
  }

  interface BrandQueryResult {
    id: string;
    name: string;
    category?: string;
    website?: string | null;
  }

  interface DealQueryResult {
    id: string;
    campaign_name: string;
    payment_terms_days: number;
    brands: BrandQueryResult | null;
  }

  interface BankDetailsShape {
    account_number?: string;
    ifsc?: string;
    bank_name?: string;
    beneficiary_name?: string;
  }

  const typedDealQuery = deal as unknown as DealQueryResult;
  const brandId = typedDealQuery.brands?.id;

  // 4. Fetch brand contacts for billing
  const { data: contacts } = brandId
    ? await supabase
        .from('contacts')
        .select('*')
        .eq('brand_id', brandId)
        .eq('user_id', user.id)
        .order('role', { ascending: true })
    : { data: [] };

  // Priority to 'finance', then 'manager', then first contact
  const billingContact =
    (contacts || []).find((c) => c.role === 'finance') ||
    (contacts || []).find((c) => c.role === 'manager') ||
    (contacts && contacts.length > 0 ? contacts[0] : null);

  // 5. Generate UPI payment string and scannable QR Code
  const upiPaymentUrl = generateUpiPaymentUrl({
    upiId: profile.upi_id,
    payeeName: profile.business_name || profile.full_name,
    amountPaise: invoice.total_paise,
    invoiceNumber: invoice.invoice_number,
  });

  const qrCodeDataUrl = await generateUpiQrCodeDataUrl(upiPaymentUrl);

  const typedInvoice: InvoiceViewData = {
    id: invoice.id,
    invoice_number: invoice.invoice_number,
    issue_date: invoice.issue_date,
    due_date: invoice.due_date,
    line_items: (invoice.line_items || []) as unknown as InvoiceLineItem[],
    gst_rate: Number(invoice.gst_rate),
    tds_rate: Number(invoice.tds_rate),
    subtotal_paise: Number(invoice.subtotal_paise),
    tax_paise: Number(invoice.tax_paise),
    total_paise: Number(invoice.total_paise),
    status: invoice.status as 'draft' | 'sent' | 'paid' | 'cancelled',
    created_at: invoice.created_at,
  };

  const typedCreator: CreatorProfileData = {
    full_name: profile.full_name,
    business_name: profile.business_name,
    handle: profile.handle,
    pan: safeDecryptPan(profile.pan).value,
    gstin: safeDecryptGstin(profile.gstin).value,
    address: profile.address,
    upi_id: profile.upi_id,
    bank_details: safeDecryptBankDetails(profile.bank_details).value,
  };

  const typedDeal: DealDetailsData = {
    id: typedDealQuery.id,
    campaign_name: typedDealQuery.campaign_name,
    payment_terms_days: typedDealQuery.payment_terms_days,
    brand: {
      id: typedDealQuery.brands?.id || '',
      name: typedDealQuery.brands?.name || 'Brand Sponsor',
      category: typedDealQuery.brands?.category,
      website: typedDealQuery.brands?.website,
    },
    contact: billingContact
      ? {
          id: billingContact.id,
          name: billingContact.name,
          role: billingContact.role,
          email: billingContact.email,
          phone: billingContact.phone,
        }
      : null,
  };

  // 6. Fetch recent portal activity logs
  const { data: portalActivities } = await supabase
    .from('invoice_portal_activities')
    .select('id, activity_type, details, created_at')
    .eq('invoice_id', invoice.id)
    .order('created_at', { ascending: false })
    .limit(10);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Brand Approval Portal Controls */}
      <BrandPortalCard
        invoiceId={invoice.id}
        brandApprovalStatus={invoice.brand_approval_status || 'pending'}
        paymentClaim={invoice.payment_claim as BrandPortalCardProps['paymentClaim']}
        activities={(portalActivities as unknown as BrandPortalCardProps['activities']) || []}
      />

      <InvoiceView
        invoice={typedInvoice}
        creator={typedCreator}
        deal={typedDeal}
        qrCodeDataUrl={qrCodeDataUrl}
        upiPaymentUrl={upiPaymentUrl}
      />
    </div>
  );
}
