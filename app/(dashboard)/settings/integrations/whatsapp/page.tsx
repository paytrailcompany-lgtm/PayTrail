import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getWabaConnectionAction } from './actions';
import { WabaLandingCard } from '@/components/settings/whatsapp/waba-landing-card';
import { WabaDashboardCard } from '@/components/settings/whatsapp/waba-dashboard-card';
import { WabaTemplatesCard } from '@/components/settings/whatsapp/waba-templates-card';
import { ChevronRight, Settings } from 'lucide-react';

export const metadata = {
  title: 'WhatsApp Business Integration | PayTrail',
  description:
    'Connect your official Meta WhatsApp Business account and automate payment follow-up reminders to brand clients.',
};

export default async function WhatsAppIntegrationPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { isConnected, connection, templates, userPlan, canAccess } =
    await getWabaConnectionAction();

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground pb-2 border-b border-border">
        <Link href="/settings" className="hover:text-foreground transition-colors flex items-center gap-1">
          <Settings className="size-3.5" />
          <span>Settings</span>
        </Link>
        <ChevronRight className="size-3" />
        <span>Integrations</span>
        <ChevronRight className="size-3" />
        <span className="text-foreground font-semibold">WhatsApp Business</span>
      </div>

      {/* Main View: Landing or Connected Dashboard */}
      {!isConnected || !connection ? (
        <WabaLandingCard userPlan={userPlan} canAccess={canAccess} />
      ) : (
        <div className="space-y-8">
          <WabaDashboardCard connection={connection} />
          <WabaTemplatesCard templates={templates} />
        </div>
      )}
    </div>
  );
}
