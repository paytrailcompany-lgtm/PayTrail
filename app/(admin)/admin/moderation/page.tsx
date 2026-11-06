import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { ModerationView, type LinkPageRecord, type AbuseReportRecord } from '@/components/admin/moderation-view';

export const dynamic = 'force-dynamic';

export default async function AdminModerationPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  // 1. Fetch Link Pages
  const { data: linkPages } = await supabase
    .from('creator_link_pages')
    .select('id, user_id, handle, display_name, bio, is_enabled, moderation_flagged, moderation_reason, view_count, created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  // 2. Fetch Abuse Reports
  const { data: abuseReports } = await supabase
    .from('link_page_abuse_reports')
    .select('id, handle, reason, details, created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Public Page Moderation</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Review creator link pages, investigate community abuse reports, and take immediate enforcement actions.
        </p>
      </div>

      <ModerationView
        linkPages={(linkPages || []) as LinkPageRecord[]}
        abuseReports={(abuseReports || []) as AbuseReportRecord[]}
      />
    </div>
  );
}
