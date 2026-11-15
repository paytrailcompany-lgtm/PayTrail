import { notFound } from 'next/navigation';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { UserManageView } from '@/components/admin/user-manage-view';
import { uuidSchema } from '@/lib/validations/common';

export const dynamic = 'force-dynamic';

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await getVerifiedAdminContext();
  const { id } = await params;
  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }
  const cleanId = idValidation.data;

  const supabase = createServiceClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, handle, business_name, plan, is_frozen, frozen_reason, created_at, pan, bank_details, upi_id')
    .eq('id', cleanId)
    .single();

  if (error || !profile) {
    notFound();
  }

  const hasPan = Boolean(profile.pan);
  const hasBank = Boolean(profile.bank_details);
  const hasUpi = Boolean(profile.upi_id);

  const maskedPan = hasPan ? '••••••••••' : 'Not Provided';
  const maskedBank = hasBank ? '••••••••••••' : 'Not Provided';
  const maskedUpi = hasUpi
    ? profile.upi_id.replace(/^(.{2})(.*)(@.*)$/, '$1••••$3')
    : 'Not Provided';

  const userForView = {
    id: profile.id,
    full_name: profile.full_name || 'Anonymous Creator',
    handle: profile.handle,
    business_name: profile.business_name || '',
    plan: profile.plan || 'free',
    is_frozen: profile.is_frozen || false,
    frozen_reason: profile.frozen_reason,
    created_at: profile.created_at,
    hasPan,
    hasBank,
    hasUpi,
    maskedPan,
    maskedBank,
    maskedUpi,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      <UserManageView user={userForView} />
    </div>
  );
}
