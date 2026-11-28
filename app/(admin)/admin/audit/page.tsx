import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { AuditLogViewer, type AuditRecord } from '@/components/admin/audit-log-viewer';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { data: logs } = await supabase
    .from('audit_log')
    .select('id, user_id, action, entity_type, entity_id, ip_address, user_agent, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(150);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Audit Trail Ledger</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Cryptographically un-editable compliance event ledger. Redacts financial coordinates and stores pseudonymous client hashes (HMAC-SHA256) per DPDP Act Section 8(5).
        </p>
      </div>

      <AuditLogViewer initialLogs={(logs || []) as AuditRecord[]} />
    </div>
  );
}
