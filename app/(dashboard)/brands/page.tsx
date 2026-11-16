import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getAuthenticatedUser, createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { BrandList } from '@/components/brands/brand-list';
import type { BrandData } from '@/components/brands/brand-card';
import { Sparkles, ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Brands & Contacts | PayTrail',
  description: 'Manage brand sponsors, media agencies, and finance contacts for deal invoices.',
};

export default async function BrandsPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

  // Parallel fetch: brands directory and creator contacts
  const [brandsRes, contactsRes] = await Promise.all([
    supabase
      .from('brands')
      .select('*')
      .order('name', { ascending: true }),
    supabase
      .from('contacts')
      .select('id, brand_id, role')
      .eq('user_id', user.id),
  ]);

  const { data: brands, error: brandsError } = brandsRes;
  if (brandsError) {
    logger.error('Failed to load brand directory in brands page', brandsError, { userId: user.id });
  }

  const contacts = contactsRes.data;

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
    <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* Editorial Header Banner */}
      <div className="rounded-2xl border-2 border-foreground bg-card p-4 sm:p-6 shadow-hard flex flex-col md:flex-row items-center justify-between gap-6 overflow-hidden">
        <div className="space-y-2.5 sm:space-y-3 flex-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-semibold uppercase tracking-wider">
            <ShieldCheck className="size-3.5" />
            Brand Reliability Engine
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Brand & Contact Directory
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-xl leading-relaxed">
            Organize brand accounts, marketing leads, and designated finance contacts. PayTrail ensures follow-ups are routed to the person who actually processes creator payouts.
          </p>
        </div>

        <div className="hidden sm:block relative w-48 h-28 shrink-0 rounded-xl overflow-hidden border-2 border-foreground shadow-xs">
          <Image
            src="/images/brand-score.webp"
            alt="Magnifying glass inspecting brand storefront"
            fill
            className="object-cover"
            loading="lazy"
          />
        </div>
      </div>

      {brandsError ? (
        <div className="p-4 rounded-xl bg-destructive/10 border-2 border-destructive text-xs text-destructive font-medium">
          Unable to load brand directory. Please refresh the page or try again in a moment.
        </div>
      ) : (
        <BrandList initialBrands={enrichedBrands} currentUserId={user.id} />
      )}
    </div>
  );
}
