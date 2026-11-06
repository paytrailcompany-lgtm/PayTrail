import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { AnnouncementsView } from '@/components/admin/announcements-view';

export const dynamic = 'force-dynamic';

export default async function AdminAnnouncementsPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { data: settings } = await supabase
    .from('admin_settings')
    .select('announcement_banner, feature_flags')
    .eq('is_singleton', true)
    .single();

  const banner = (settings?.announcement_banner as { message: string; targetPlan: string; active: boolean } | null) || null;
  const flags = (settings?.feature_flags as Record<string, boolean>) || {};

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Announcements & Feature Flags</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Broadcast global notices to creator dashboards and toggle platform capabilities dynamically without redeployment.
        </p>
      </div>

      <AnnouncementsView initialBanner={banner} initialFlags={flags} />
    </div>
  );
}
