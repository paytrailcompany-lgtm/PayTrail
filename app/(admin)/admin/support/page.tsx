import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { SupportInboxView, type InquiryRecord } from '@/components/admin/support-inbox-view';

export const dynamic = 'force-dynamic';

export default async function AdminSupportPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { data: inquiries } = await supabase
    .from('support_inquiries')
    .select('id, user_id, name, email, subject, message, status, reply_notes, replied_at, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Support Inbox</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Direct creator support desk. Dispatches official email replies from your domain via authenticated Resend pipeline.
        </p>
      </div>

      <SupportInboxView inquiries={(inquiries || []) as InquiryRecord[]} />
    </div>
  );
}
