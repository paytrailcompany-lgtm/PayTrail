import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { DealForm } from '@/components/deals/deal-form';

export const metadata = {
  title: 'Log New Deal | PayTrail',
  description: 'Log a new brand collaboration, deliverables, and payment terms.',
};

interface PageProps {
  searchParams: Promise<{ brandId?: string }>;
}

export default async function NewDealPage({ searchParams }: PageProps) {
  const { brandId } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch brands available to this creator
  const { data: brands } = await supabase
    .from('brands')
    .select('id, name, category')
    .order('name', { ascending: true });

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
      <DealForm
        brands={brands || []}
        defaultBrandId={brandId}
      />
    </div>
  );
}

