import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getWabaConnectionAction } from './actions';
import { WabaWizard } from '@/components/settings/whatsapp/waba-wizard';
import { WabaConnectedCard } from '@/components/settings/whatsapp/waba-connected-card';
import { ChevronRight, Settings } from 'lucide-react';
import type { WhatsAppConnectionPublicView } from '@/lib/whatsapp/types';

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

  const { isConnected, connection, templates, userPlan, canAccess, publicView } =
    await getWabaConnectionAction();

  const activeConnection: WhatsAppConnectionPublicView | null =
    publicView ||
    (connection
      ? {
          id: connection.id,
          userId: user.id,
          status: (connection.connectionStatus as 'connected') || 'connected',
          phoneNumberId: connection.phoneNumberId,
          wabaId: connection.wabaId,
          appId: null,
          displayPhoneNumber: connection.phoneNumber,
          verifiedName: connection.verifiedName || connection.businessName,
          qualityRating: (connection.qualityRating as 'GREEN') || 'GREEN',
          tokenLast4: connection.tokenLast4 || '••••',
          appSecretLast4: connection.appSecretLast4 || null,
          webhookCallbackUrl:
            connection.webhookCallbackUrl ||
            `https://paytrail.online/api/webhooks/whatsapp/${connection.id}`,
          lastVerifiedAt: connection.lastVerifiedAt,
          lastWebhookAt: null,
          lastError: null,
          consentAcknowledgedAt: null,
          consentNoticeVersion: null,
          createdAt: connection.lastVerifiedAt,
        }
      : null);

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

      {/* Main View: 6-Step Setup Wizard OR Connected Dashboard Card */}
      {!isConnected || !activeConnection ? (
        <WabaWizard
          userPlan={userPlan}
          canAccess={canAccess}
          initialConnection={activeConnection}
        />
      ) : (
        <div className="space-y-8">
          <WabaConnectedCard connection={activeConnection} templates={templates} />
        </div>
      )}
    </div>
  );
}
