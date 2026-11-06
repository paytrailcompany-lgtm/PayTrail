import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { StudioNav } from '@/components/studio/studio-nav';

export default async function StudioLayout({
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
    .select('plan')
    .eq('id', user.id)
    .single();

  const plan = normalizePlanId(profile?.plan);

  return (
    <div className="flex-1 flex flex-col bg-background">
      <StudioNav plan={plan} />
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {children}
      </div>
    </div>
  );
}

