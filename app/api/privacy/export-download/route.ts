import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import {
  verifyExportDownloadToken,
  decryptProfileForExport,
  convertExportToCsv,
  type FullUserDataExport,
} from '@/lib/dpdp/export';
import { logAuditEvent } from '@/lib/audit';
import { checkRateLimit } from '@/lib/security/ratelimit';
import { extractClientIpFromHeaders } from '@/lib/security/ratelimit';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    return NextResponse.json({ error: 'Missing download token' }, { status: 400 });
  }

  // Rate Limiting by IP (10 export downloads / hour)
  const clientIp = extractClientIpFromHeaders(request.headers);
  const rl = await checkRateLimit(`export_dl:${clientIp}`, 10, 3600);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many download requests. Please try again later.' },
      { status: 429 }
    );
  }

  const tokenVerification = verifyExportDownloadToken(token);
  if (!tokenVerification) {
    return NextResponse.json(
      { error: 'Invalid or expired download token. Please request a fresh export link from Privacy Center.' },
      { status: 403 }
    );
  }

  const { userId, format } = tokenVerification;

  try {
    const serviceClient = createServiceClient();

    // Fetch user and profile
    const { data: authUser } = await serviceClient.auth.admin.getUserById(userId);
    const { data: profile } = await serviceClient
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    const [
      { data: deals },
      { data: invoices },
      { data: contacts },
      { data: payments },
      { data: reminders },
      { data: reminderRules },
      { data: consentRecords },
      { data: policyAcceptances },
      { data: nomination },
      { data: privacyRequests },
    ] = await Promise.all([
      serviceClient.from('deals').select('*').eq('user_id', userId),
      serviceClient.from('invoices').select('*').eq('user_id', userId),
      serviceClient.from('contacts').select('*').eq('user_id', userId),
      serviceClient.from('payments').select('*').eq('user_id', userId),
      serviceClient.from('reminders').select('*').eq('user_id', userId),
      serviceClient.from('reminder_rules').select('*').eq('user_id', userId),
      serviceClient.from('consent_records').select('*').eq('user_id', userId).order('timestamp', { ascending: false }),
      serviceClient.from('user_policy_acceptances').select('*').eq('user_id', userId),
      serviceClient.from('user_nominations').select('*').eq('user_id', userId).maybeSingle(),
      serviceClient.from('privacy_requests').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    ]);

    let milestones: unknown[] = [];
    const dealIds = (deals || []).map((d) => d.id);
    if (dealIds.length > 0) {
      const { data: mData } = await serviceClient.from('milestones').select('*').in('deal_id', dealIds);
      milestones = mData || [];
    }

    const compiledExport: FullUserDataExport = {
      export_metadata: {
        export_version: '1.0.0',
        generated_at: new Date().toISOString(),
        jurisdiction: 'India (Digital Personal Data Protection Act, 2023)',
        disclaimer: 'Personal and commercial record compilation strictly for the authorized creator.',
        data_fiduciary: 'PayTrail India',
      },
      account: {
        id: userId,
        email: authUser?.user?.email || null,
        created_at: authUser?.user?.created_at || new Date().toISOString(),
      },
      profile: decryptProfileForExport(profile),
      deals: deals || [],
      milestones,
      invoices: invoices || [],
      payments: payments || [],
      contacts: contacts || [],
      reminders: reminders || [],
      reminder_rules: reminderRules || [],
      consent_records: consentRecords || [],
      policy_acceptances: policyAcceptances || [],
      nomination: nomination || null,
      privacy_requests: privacyRequests || [],
    };

    // Log the audit event for compliance
    await logAuditEvent({
      userId,
      action: 'export_account_data',
      entityType: 'account',
      entityId: userId,
      metadata: {
        format,
        dealCount: deals?.length || 0,
        invoiceCount: invoices?.length || 0,
      },
    });

    const dateStr = new Date().toISOString().slice(0, 10);

    if (format === 'csv') {
      const csvContent = convertExportToCsv(compiledExport);
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="paytrail_export_${dateStr}.csv"`,
          'Cache-Control': 'no-store, private',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // Default: JSON
    const jsonContent = JSON.stringify(compiledExport, null, 2);
    return new NextResponse(jsonContent, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="paytrail_export_${dateStr}.json"`,
        'Cache-Control': 'no-store, private',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    logger.error('Failed to stream data export', err, { userId });
    return NextResponse.json({ error: 'Failed to compile data archive' }, { status: 500 });
  }
}
