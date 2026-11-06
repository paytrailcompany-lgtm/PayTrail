import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { verifyOwnerAccess } from '@/lib/security/owner';
import { AdminNavbar } from '@/components/admin/admin-navbar';
import { cookies } from 'next/headers';
import {
  getAdminSessionCookieName,
  unsealAdminSession,
  validateAdminSession,
} from '@/lib/security/admin-session';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Administration | PayTrail',
  robots: {
    index: false,
    follow: false,
    noarchive: true,
    nosnippet: true,
  },
};

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Stealth 404: Anyone without an authenticated session receives identical 404
  if (!user) {
    notFound();
  }

  // Authoritative owner check: Fail-closed dual verification
  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    notFound();
  }

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(getAdminSessionCookieName())?.value;
  const sessionValidation = validateAdminSession(unsealAdminSession(rawCookie));
  const isAal2Unlocked = sessionValidation.valid;

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 flex flex-col antialiased selection:bg-[#FF5A1F] selection:text-white">
      {isAal2Unlocked && <AdminNavbar ownerEmail={user.email} />}
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
