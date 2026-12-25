import { redirect } from 'next/navigation';
import { getAuthenticatedUser, getAuthenticatedProfile } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { AppShell } from '@/components/shared/app-shell';
import { MobileBottomNav } from '@/components/shared/mobile-bottom-nav';
import { ViewAsBanner } from '@/components/admin/view-as-banner';
import { getViewAsSession, getViewAsRemainingMinutes } from '@/lib/security/view-as';
import { ReconsentGate } from '@/components/dpdp/reconsent-modal';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  // Check for active Read-Only View-As session
  let viewAsData = await getViewAsSession();
  if (viewAsData && (!process.env.OWNER_USER_ID || user.id !== process.env.OWNER_USER_ID.trim())) {
    viewAsData = null;
  }

  // If in View-As mode, load target creator profile using service client; otherwise load from cached profile
  const activeUserId = viewAsData ? viewAsData.target_user_id : user.id;

  const profile = viewAsData
    ? (
        await createServiceClient()
          .from('profiles')
          .select('*')
          .eq('id', activeUserId)
          .single()
      ).data
    : await getAuthenticatedProfile(activeUserId);

  const remainingMinutes = getViewAsRemainingMinutes(viewAsData);

  const hasShell = Boolean(profile?.onboarding_completed);

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {viewAsData && (
        <ViewAsBanner
          targetHandle={viewAsData.target_handle}
          remainingMinutes={remainingMinutes}
        />
      )}
      <ReconsentGate />
      {hasShell && profile ? (
        <>
          <AppShell user={{ id: user.id, email: user.email }} profile={profile}>
            {children}
          </AppShell>
          <MobileBottomNav user={user} profile={profile} />
        </>
      ) : (
        <main className="flex-1 flex flex-col">{children}</main>
      )}
    </div>
  );
}
