import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/service';
import { hashPortalToken, hashClientIp } from '@/lib/security/portal-token';
import { portalTokenSchema } from '@/lib/validations/common';
import { BrandPortalClient } from '@/components/portal/brand-portal-client';
import { safeDecryptGstin, safeDecryptBankDetails } from '@/lib/security/encryption';
import { maskBankAccount } from '@/lib/logger';
import { Card, CardContent } from '@/components/ui/card';
import { ShieldAlert } from 'lucide-react';
import type { Metadata } from 'next';

interface PageProps {
  params: Promise<{ token: string }>;
}

export const metadata: Metadata = {
  title: 'Review Tax Invoice | PayTrail Brand Portal',
  description: 'Secure, tokenized brand review and approval portal for creator tax invoices.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BrandPortalPage({ params }: PageProps) {
  const { token } = await params;

  const tokenValidation = portalTokenSchema.safeParse(token);
  if (!tokenValidation.success) {
    return renderInvalidTokenCard('Invalid Portal Link', 'The invoice link provided is invalid.');
  }

  const tokenHash = hashPortalToken(tokenValidation.data);
  const supabase = createServiceClient();

  // 1. Resolve token
  const { data: tokenRecord, error: tokenError } = await supabase
    .from('invoice_portal_tokens')
    .select(`
      id,
      invoice_id,
      user_id,
      expires_at,
      is_revoked,
      created_at
    `)
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (tokenError || !tokenRecord) {
    return renderInvalidTokenCard(
      'Invoice Link Not Found',
      'The requested invoice review link does not exist or has been removed.'
    );
  }

  if (tokenRecord.is_revoked) {
    return renderInvalidTokenCard(
      'Invoice Link Revoked',
      'This brand review link was revoked by the creator. Please request a new link.'
    );
  }

  if (new Date(tokenRecord.expires_at) < new Date()) {
    return renderInvalidTokenCard(
      'Invoice Link Expired',
      'This invoice review link has expired (links remain valid for 30 days). Please contact the creator for an updated link.'
    );
  }

  // 2. Fetch invoice details
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', tokenRecord.invoice_id)
    .single();

  if (!invoice) {
    notFound();
  }

  // 3. Fetch creator profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', tokenRecord.user_id)
    .single();

  if (!profile) {
    notFound();
  }

  // 4. Fetch deal details
  const { data: deal } = await supabase
    .from('deals')
    .select(`
      id,
      campaign_name,
      payment_terms_days,
      brands (
        name
      )
    `)
    .eq('id', invoice.deal_id)
    .single();

  // Decrypt bank details and mask account number for brand privacy
  const rawBank = safeDecryptBankDetails(profile.bank_details).value;
  const rawGstin = safeDecryptGstin(profile.gstin).value;

  const maskedBank = rawBank
    ? {
        bank_name: rawBank.bank_name,
        account_number: rawBank.account_number
          ? maskBankAccount(rawBank.account_number)
          : undefined,
        ifsc: rawBank.ifsc_code,
        beneficiary_name: rawBank.beneficiary_name,
      }
    : null;

  // 5. Update last accessed time
  await supabase
    .from('invoice_portal_tokens')
    .update({ last_accessed_at: new Date().toISOString() })
    .eq('id', tokenRecord.id);

  return (
    <main className="min-h-screen bg-background py-8">
      <BrandPortalClient
        token={token}
        invoice={{
          id: invoice.id,
          invoice_number: invoice.invoice_number,
          issue_date: invoice.issue_date,
          due_date: invoice.due_date,
          line_items: (invoice.line_items as unknown as Array<{ description?: string; quantity?: number; amount_paise: number }>) || [],
          gst_rate: Number(invoice.gst_rate || 0),
          tds_rate: Number(invoice.tds_rate || 0),
          subtotal_paise: Number(invoice.subtotal_paise),
          tax_paise: Number(invoice.tax_paise || 0),
          total_paise: Number(invoice.total_paise),
          status: invoice.status,
          brand_approval_status: invoice.brand_approval_status || 'pending',
          payment_claim: invoice.payment_claim as Record<string, unknown> | null,
        }}
        creator={{
          full_name: profile.full_name,
          business_name: profile.business_name,
          handle: profile.handle,
          gstin: rawGstin,
          address: profile.address,
          upi_id: profile.upi_id,
          bank_details: maskedBank,
        }}
        deal={{
          campaign_name: deal?.campaign_name || 'Campaign Sponsorship',
          payment_terms_days: deal?.payment_terms_days || 30,
          brand_name: (deal as { brands?: { name?: string } | null })?.brands?.name || 'Sponsor Brand',
        }}
      />
    </main>
  );
}

function renderInvalidTokenCard(title: string, description: string) {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="max-w-md w-full border-border bg-card shadow-soft text-center p-6 space-y-4">
        <div className="size-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto">
          <ShieldAlert className="size-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-foreground font-display">{title}</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
        </div>
        <p className="text-[11px] text-muted-foreground font-mono pt-2 border-t border-border">
          PayTrail Brand Approval Portal &bull; Enterprise Token Security
        </p>
      </Card>
    </main>
  );
}
