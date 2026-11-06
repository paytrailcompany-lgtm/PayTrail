import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { WhatsAppMonitorView } from '@/components/admin/whatsapp-monitor-view';

export const dynamic = 'force-dynamic';

export default async function AdminWhatsAppPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  // 1. Fetch current Admin Settings (Kill Switches)
  const { data: settings } = await supabase
    .from('admin_settings')
    .select('whatsapp_kill_switch, reminders_kill_switch')
    .eq('is_singleton', true)
    .single();

  const killSwitches = {
    whatsapp_kill_switch: settings?.whatsapp_kill_switch ?? false,
    reminders_kill_switch: settings?.reminders_kill_switch ?? false,
  };

  // 2. Fetch Recent WhatsApp Messages
  const { data: messages } = await supabase
    .from('whatsapp_messages')
    .select('id, phone, direction, template_name, status, error, created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  // 3. Aggregate Stats
  let total = 0;
  let delivered = 0;
  let sent = 0;
  let failed = 0;
  let queued = 0;

  (messages || []).forEach((m) => {
    total++;
    if (m.status === 'delivered' || m.status === 'read') delivered++;
    else if (m.status === 'sent') sent++;
    else if (m.status === 'failed') failed++;
    else if (m.status === 'queued') queued++;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">WhatsApp & Cron Monitor</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Real-time message transmission telemetry, Meta WABA connection health, and emergency dispatch kill switches.
        </p>
      </div>

      <WhatsAppMonitorView
        initialSettings={killSwitches}
        messages={messages || []}
        stats={{ total, delivered, sent, failed, queued }}
      />
    </div>
  );
}
