import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { verifyOwnerAccess } from '@/lib/security/owner';
import { AdminMfaView } from '@/components/admin/admin-mfa-view';

export const dynamic = 'force-dynamic';

export default async function AdminVerifyMfaPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    notFound();
  }

  // List existing MFA factors
  const { data: factorsData } = await supabase.auth.mfa.listFactors();
  const verifiedTotp = factorsData?.totp?.find((f) => f.status === 'verified');

  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8">
      <AdminMfaView
        isEnrolled={Boolean(verifiedTotp)}
        enrolledFactorId={verifiedTotp?.id}
        userEmail={user.email || ''}
      />
    </div>
  );
}
