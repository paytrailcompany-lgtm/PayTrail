import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { DealForm } from '@/components/deals/deal-form';

export const metadata = {
  title: 'Edit Brand Deal | PayTrail',
  description: 'Update deal terms, deliverables, and commercial values.',
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditDealPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch deal
  const { data: deal, error } = await supabase
    .from('deals')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (error || !deal) {
    notFound();
  }

  // 2. Fetch brands
  const { data: brands } = await supabase
    .from('brands')
    .select('id, name, category')
    .order('name', { ascending: true });

  return (
    <div className="app-container">
      <DealForm brands={brands || []} deal={deal} />
    </div>
  );
}

