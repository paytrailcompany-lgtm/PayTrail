import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/service';
import { GetPaidClient } from '@/components/get-paid/get-paid-client';
import { type RateCardItem } from '@/lib/types/database';
import { creatorHandleSchema } from '@/lib/validations/common';

interface PageProps {
  params: Promise<{
    handle: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const validation = creatorHandleSchema.safeParse(handle.toLowerCase().trim());
  if (!validation.success) {
    return {
      title: 'Creator Profile Not Found | PayTrail',
      robots: { index: false, follow: false },
    };
  }
  const cleanHandle = validation.data;

  const supabase = createServiceClient();
  const { data: page } = await supabase
    .from('creator_link_pages')
    .select('display_name, bio, handle, noindex, is_enabled')
    .eq('handle', cleanHandle)
    .maybeSingle();

  if (!page || !page.is_enabled) {
    return {
      title: 'Creator Profile Not Found | PayTrail',
      robots: { index: false, follow: false },
    };
  }

  const title = `${page.display_name} (@${page.handle}) | PayTrail`;
  const description =
    page.bio ||
    `Official collaboration link & rate card for ${page.display_name}. Send campaign inquiries and submit direct payments.`;

  return {
    title,
    description,
    robots: {
      index: !page.noindex,
      follow: !page.noindex,
    },
    openGraph: {
      title,
      description,
      url: `https://www.paytrail.online/u/${page.handle}`,
      type: 'profile',
    },
    alternates: {
      canonical: `/u/${page.handle}`,
    },
  };
}

export default async function PublicGetPaidPage({ params }: PageProps) {
  const { handle } = await params;
  const validation = creatorHandleSchema.safeParse(handle.toLowerCase().trim());
  if (!validation.success) {
    notFound();
  }
  const cleanHandle = validation.data;

  const supabase = createServiceClient();
  const { data: page, error } = await supabase
    .from('creator_link_pages')
    .select(
      'handle, display_name, bio, avatar_url, upi_id, show_upi, rate_card, hide_branding, view_count, is_enabled'
    )
    .eq('handle', cleanHandle)
    .maybeSingle();

  if (error || !page || !page.is_enabled) {
    notFound();
  }

  const rateCard = (Array.isArray(page.rate_card) ? page.rate_card : []) as unknown as RateCardItem[];

  return (
    <GetPaidClient
      page={{
        handle: page.handle,
        display_name: page.display_name,
        bio: page.bio,
        avatar_url: page.avatar_url,
        upi_id: page.show_upi ? page.upi_id : null,
        show_upi: page.show_upi,
        rate_card: rateCard,
        hide_branding: page.hide_branding,
        view_count: page.view_count || 0,
      }}
    />
  );
}
