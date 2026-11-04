import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Navbar } from '@/components/shared/navbar';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, handle, plan, onboarding_completed')
    .eq('id', user.id)
    .single();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {profile?.onboarding_completed && <Navbar user={user} profile={profile} />}
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
