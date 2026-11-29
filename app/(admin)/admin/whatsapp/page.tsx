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

  // 4. Fetch Bring-Your-Own WhatsApp connections (Dual-table architecture)
  // CRITICAL SECURITY GUARANTEE: Never query or expose secrets from secure storage!
  const { data: rawConnections } = await supabase
    .from('whatsapp_connections')
    .select(`
      id,
      user_id,
      status,
      phone_number_id,
      waba_id,
      app_id,
      display_phone_number,
      verified_name,
      quality_rating,
      last_verified_at,
      last_webhook_at,
      last_error,
      created_at
    `)
    .order('created_at', { ascending: false })
    .limit(100);

  const userIds = Array.from(new Set((rawConnections || []).map((c) => c.user_id)));
  const profilesMap = new Map<string, { full_name: string; business_name: string; handle: string; plan: string }>();

  if (userIds.length > 0) {
    const { data: profileRows } = await supabase
      .from('profiles')
      .select('id, full_name, business_name, handle, plan')
      .in('id', userIds);

    (profileRows || []).forEach((p) => {
      profilesMap.set(p.id, {
        full_name: p.full_name || 'Creator',
        business_name: p.business_name || '',
        handle: p.handle || '',
        plan: p.plan || 'free',
      });
    });
  }

  const byoConnections = (rawConnections || []).map((c) => {
    const profile = profilesMap.get(c.user_id);
    return {
      id: c.id,
      user_id: c.user_id,
      status: c.status,
      phone_number_id: c.phone_number_id,
      waba_id: c.waba_id,
      app_id: c.app_id,
      display_phone_number: c.display_phone_number,
      verified_name: c.verified_name,
      quality_rating: c.quality_rating,
      last_verified_at: c.last_verified_at,
      last_webhook_at: c.last_webhook_at,
      last_error: c.last_error,
      created_at: c.created_at,
      creator_name: profile?.full_name || 'Creator',
      business_name: profile?.business_name || 'Creator Studio',
      creator_handle: profile?.handle || '',
      creator_plan: profile?.plan || 'free',
    };
  });

  const byoStats = {
    total: byoConnections.length,
    connected: byoConnections.filter((c) => c.status === 'connected').length,
    error: byoConnections.filter((c) => c.status === 'error').length,
    revoked: byoConnections.filter((c) => c.status === 'revoked').length,
    disconnected: byoConnections.filter((c) => c.status === 'disconnected').length,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">WhatsApp & Cron Monitor</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Real-time message transmission telemetry, Creator Bring-Your-Own WABA connections, and emergency dispatch kill switches.
        </p>
      </div>

      <WhatsAppMonitorView
        initialSettings={killSwitches}
        messages={messages || []}
        stats={{ total, delivered, sent, failed, queued }}
        byoConnections={byoConnections}
        byoStats={byoStats}
      />
    </div>
  );
}
