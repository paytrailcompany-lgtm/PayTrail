import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { BrandList } from '@/components/brands/brand-list';
import type { BrandData } from '@/components/brands/brand-card';

export const metadata = {
  title: 'Brands & Contacts | PayTrail',
  description: 'Manage brand sponsors, media agencies, and finance contacts for deal invoices.',
};

export default async function BrandsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch brands
  const { data: brands, error: brandsError } = await supabase
    .from('brands')
    .select('*')
    .order('name', { ascending: true });

  // 2. Fetch creator's contacts to calculate contactCount and hasFinanceContact
  const { data: contacts } = await supabase
    .from('contacts')
    .select('id, brand_id, role')
    .eq('user_id', user.id);

  const contactMap: Record<string, { count: number; hasFinance: boolean }> = {};

  if (contacts) {
    contacts.forEach((c) => {
      if (!contactMap[c.brand_id]) {
        contactMap[c.brand_id] = { count: 0, hasFinance: false };
      }
      contactMap[c.brand_id].count += 1;
      if (c.role === 'finance') {
        contactMap[c.brand_id].hasFinance = true;
      }
    });
  }

  const enrichedBrands: BrandData[] = (brands || []).map((b) => ({
    id: b.id,
    name: b.name,
    category: b.category,
    website: b.website,
    created_by: b.created_by,
    created_at: b.created_at,
    contactCount: contactMap[b.id]?.count || 0,
    hasFinanceContact: contactMap[b.id]?.hasFinance || false,
  }));

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Brand & Contact Directory
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Maintain accounts, marketing leads, and finance contacts to automate milestone chase reminders.
          </p>
        </div>
      </div>

      {brandsError ? (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-red-600">
          Failed to load brand directory: {brandsError.message}
        </div>
      ) : (
        <BrandList initialBrands={enrichedBrands} currentUserId={user.id} />
      )}
    </div>
  );
}

