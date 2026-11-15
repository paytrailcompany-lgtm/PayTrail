'use server';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { hashPortalToken, hashClientIp } from '@/lib/security/portal-token';
import { checkRateLimit } from '@/lib/security/ratelimit';
import { verifyTurnstileToken, isTurnstileConfigured } from '@/lib/security/turnstile';
import {
  brandApproveSchema,
  brandRequestChangesSchema,
  brandRaiseDisputeSchema,
  brandClaimPaymentSchema,
} from '@/lib/validations/portal';
import { portalTokenSchema } from '@/lib/validations/common';
import { sendBrandPortalNotificationEmail } from '@/lib/resend';
import { logger } from '@/lib/logger';

interface PortalJoinedInvoice {
  deal_id?: string;
  milestone_id?: string;
  invoice_number?: string;
  deals?: {
    brands?: {
      name?: string;
    } | null;
  } | null;
}

interface PortalJoinedProfile {
  full_name?: string | null;
  business_name?: string | null;
}

async function getClientIp(): Promise<string> {
  const headerList = await headers();
  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = headerList.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return '127.0.0.1';
}

async function assertPortalTurnstile(
  token: string | undefined,
  ip: string
): Promise<string | null> {
  if (process.env.NODE_ENV === 'production' || Boolean(token) || isTurnstileConfigured()) {
    const humanCheck = await verifyTurnstileToken(token || '', ip);
    if (!humanCheck.success) {
      return 'Bot verification failed. Please complete the security challenge and try again.';
    }
  }
  return null;
}

/**
 * Validates raw portal token and returns authenticated token row with invoice & creator metadata
 */
async function resolvePortalToken(rawToken: string) {
  const tokenValidation = portalTokenSchema.safeParse(rawToken);
  if (!tokenValidation.success) {
    return { error: 'Invalid portal token format.' };
  }
  const cleanToken = tokenValidation.data;

  const tokenHash = hashPortalToken(cleanToken);
  const supabase = createServiceClient();

  const { data: tokenRecord, error: tokenError } = await supabase
    .from('invoice_portal_tokens')
    .select(`
      id,
      invoice_id,
      user_id,
      expires_at,
      is_revoked,
      invoices (
        id,
        invoice_number,
        deal_id,
        milestone_id,
        status,
        total_paise,
        deals (
          id,
          campaign_name,
          brand_id,
          brands (
            name
          )
        )
      ),
      profiles (
        id,
        full_name,
        business_name,
        handle
      )
    `)
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (tokenError || !tokenRecord) {
    return { error: 'Invoice link not found or invalid.' };
  }

  if (tokenRecord.is_revoked) {
    return { error: 'This invoice link has been revoked by the creator.' };
  }

  if (new Date(tokenRecord.expires_at) < new Date()) {
    return { error: 'This invoice link has expired. Please request a fresh link from the creator.' };
  }

  return { tokenRecord, supabase };
}

/**
 * 1. Brand Approves Invoice
 */
export async function approveInvoiceAction(rawToken: string, input: unknown) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`portal-approve:${ip}`, 10, 60);
  if (!rl.success) {
    return { error: 'Too many requests. Please wait a moment.' };
  }

  const parsed = brandApproveSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input.' };
  }

  const turnstileErr = await assertPortalTurnstile(parsed.data.turnstileToken, ip);
  if (turnstileErr) {
    return { error: turnstileErr };
  }

  const resolved = await resolvePortalToken(rawToken);
  if ('error' in resolved) return { error: resolved.error };

  const { tokenRecord, supabase } = resolved;
  const ipHash = hashClientIp(ip);

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: tokenRecord.invoice_id,
    portal_token_id: tokenRecord.id,
    activity_type: 'approved',
    details: {
      expectedPaymentDate: parsed.data.expectedPaymentDate || null,
      notes: parsed.data.notes || null,
    },
    ip_hash: ipHash,
  });

  // Update invoice status
  await supabase
    .from('invoices')
    .update({ brand_approval_status: 'approved' })
    .eq('id', tokenRecord.invoice_id);

  logger.info('Brand approved invoice via portal', {
    invoiceId: tokenRecord.invoice_id,
  });

  return { success: true };
}

/**
 * 2. Brand Requests Changes to Invoice
 */
export async function requestChangesAction(rawToken: string, input: unknown) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`portal-changes:${ip}`, 5, 60);
  if (!rl.success) {
    return { error: 'Too many requests. Please wait a moment.' };
  }

  const parsed = brandRequestChangesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input.' };
  }

  const turnstileErr = await assertPortalTurnstile(parsed.data.turnstileToken, ip);
  if (turnstileErr) {
    return { error: turnstileErr };
  }

  const resolved = await resolvePortalToken(rawToken);
  if ('error' in resolved) return { error: resolved.error };

  const { tokenRecord, supabase } = resolved;
  const ipHash = hashClientIp(ip);

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: tokenRecord.invoice_id,
    portal_token_id: tokenRecord.id,
    activity_type: 'changes_requested',
    details: {
      contactName: parsed.data.contactName,
      contactEmail: parsed.data.contactEmail,
      reason: parsed.data.reason,
    },
    ip_hash: ipHash,
  });

  // Update invoice
  await supabase
    .from('invoices')
    .update({ brand_approval_status: 'changes_requested' })
    .eq('id', tokenRecord.invoice_id);

  // Fetch creator email to dispatch alert
  const { data: creatorUser } = await supabase.auth.admin.getUserById(tokenRecord.user_id);
  const creatorEmail = creatorUser?.user?.email;

  const invoice = tokenRecord.invoices as PortalJoinedInvoice | null;
  const creatorProfile = tokenRecord.profiles as PortalJoinedProfile | null;
  const brandName = invoice?.deals?.brands?.name || 'Brand Sponsor';

  if (creatorEmail) {
    await sendBrandPortalNotificationEmail({
      type: 'change_request',
      creatorEmail,
      creatorName: creatorProfile?.full_name || 'Creator',
      invoiceNumber: invoice?.invoice_number || 'INV',
      invoiceId: tokenRecord.invoice_id,
      brandName,
      contactName: parsed.data.contactName,
      contactEmail: parsed.data.contactEmail,
      reason: parsed.data.reason,
    });
  }

  return { success: true };
}

/**
 * 3. Brand Raises Dispute on Deliverables or Contract Terms
 */
export async function raiseDisputeAction(rawToken: string, input: unknown) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`portal-dispute:${ip}`, 5, 60);
  if (!rl.success) {
    return { error: 'Too many requests. Please wait a moment.' };
  }

  const parsed = brandRaiseDisputeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input.' };
  }

  const turnstileErr = await assertPortalTurnstile(parsed.data.turnstileToken, ip);
  if (turnstileErr) {
    return { error: turnstileErr };
  }

  const resolved = await resolvePortalToken(rawToken);
  if ('error' in resolved) return { error: resolved.error };

  const { tokenRecord, supabase } = resolved;
  const ipHash = hashClientIp(ip);

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: tokenRecord.invoice_id,
    portal_token_id: tokenRecord.id,
    activity_type: 'dispute_raised',
    details: {
      contactName: parsed.data.contactName,
      contactEmail: parsed.data.contactEmail,
      reason: parsed.data.reason,
    },
    ip_hash: ipHash,
  });

  // Mark invoice and deal as disputed to pause automated reminders
  await supabase
    .from('invoices')
    .update({ brand_approval_status: 'disputed' })
    .eq('id', tokenRecord.invoice_id);

  const invoice = tokenRecord.invoices as PortalJoinedInvoice | null;
  const creatorProfile = tokenRecord.profiles as PortalJoinedProfile | null;
  if (invoice?.deal_id) {
    await supabase.from('deals').update({ status: 'disputed' }).eq('id', invoice.deal_id);
  }
  if (invoice?.milestone_id) {
    await supabase.from('milestones').update({ status: 'disputed' }).eq('id', invoice.milestone_id);
  }

  // Notify creator
  const { data: creatorUser } = await supabase.auth.admin.getUserById(tokenRecord.user_id);
  const creatorEmail = creatorUser?.user?.email;
  const brandName = invoice?.deals?.brands?.name || 'Brand Sponsor';

  if (creatorEmail) {
    await sendBrandPortalNotificationEmail({
      type: 'dispute',
      creatorEmail,
      creatorName: creatorProfile?.full_name || 'Creator',
      invoiceNumber: invoice?.invoice_number || 'INV',
      invoiceId: tokenRecord.invoice_id,
      brandName,
      contactName: parsed.data.contactName,
      contactEmail: parsed.data.contactEmail,
      reason: parsed.data.reason,
    });
  }

  return { success: true };
}

/**
 * 4. Brand Reports Payment Done ("I Have Paid") with UTR
 */
export async function claimPaymentAction(rawToken: string, input: unknown) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`portal-payment:${ip}`, 5, 60);
  if (!rl.success) {
    return { error: 'Too many requests. Please wait a moment.' };
  }

  const parsed = brandClaimPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input.' };
  }

  const turnstileErr = await assertPortalTurnstile(parsed.data.turnstileToken, ip);
  if (turnstileErr) {
    return { error: turnstileErr };
  }

  const resolved = await resolvePortalToken(rawToken);
  if ('error' in resolved) return { error: resolved.error };

  const { tokenRecord, supabase } = resolved;
  const ipHash = hashClientIp(ip);

  const paymentClaimData = {
    utr: parsed.data.utr.toUpperCase(),
    claimed_at: new Date().toISOString(),
    expected_date: parsed.data.paidDate,
    paymentMethod: parsed.data.paymentMethod,
    contact_email: parsed.data.contactEmail,
  };

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: tokenRecord.invoice_id,
    portal_token_id: tokenRecord.id,
    activity_type: 'payment_claimed',
    details: paymentClaimData,
    ip_hash: ipHash,
  });

  // Update invoice: NEVER set status to 'paid' automatically. Require creator verification!
  await supabase
    .from('invoices')
    .update({
      brand_approval_status: 'payment_claimed',
      payment_claim: paymentClaimData,
    })
    .eq('id', tokenRecord.invoice_id);

  // Notify creator
  const { data: creatorUser } = await supabase.auth.admin.getUserById(tokenRecord.user_id);
  const creatorEmail = creatorUser?.user?.email;
  const invoice = tokenRecord.invoices as PortalJoinedInvoice | null;
  const creatorProfile = tokenRecord.profiles as PortalJoinedProfile | null;
  const brandName = invoice?.deals?.brands?.name || 'Brand Sponsor';

  if (creatorEmail) {
    await sendBrandPortalNotificationEmail({
      type: 'payment_claimed',
      creatorEmail,
      creatorName: creatorProfile?.full_name || 'Creator',
      invoiceNumber: invoice?.invoice_number || 'INV',
      invoiceId: tokenRecord.invoice_id,
      brandName,
      contactName: 'Finance Team',
      contactEmail: parsed.data.contactEmail,
      utr: paymentClaimData.utr,
      paidDate: parsed.data.paidDate,
    });
  }

  return { success: true };
}
