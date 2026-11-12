import { ImageResponse } from 'next/og';
import { createServiceClient } from '@/lib/supabase/service';

export const alt = 'PayTrail Creator Collaboration Card';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

interface Props {
  params: Promise<{
    handle: string;
  }>;
}

export default async function Image({ params }: Props) {
  const { handle } = await params;
  const cleanHandle = handle.toLowerCase().trim();

  let displayName = cleanHandle;
  let bio = 'Creator Collaboration & Direct Sponsorship Desk';

  try {
    const supabase = createServiceClient();
    const { data: page } = await supabase
      .from('creator_link_pages')
      .select('display_name, bio, is_enabled')
      .eq('handle', cleanHandle)
      .maybeSingle();

    if (page && page.is_enabled) {
      displayName = page.display_name;
      if (page.bio) bio = page.bio;
    }
  } catch {
    // Edge fallback
  }

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0B0B0B',
          padding: '60px 80px',
          fontFamily: 'sans-serif',
          color: '#F5F5F5',
        }}
      >
        {/* Top Brand Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: '#FF5A1F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                fontWeight: 900,
                fontSize: '24px',
              }}
            >
              P
            </div>
            <span style={{ fontSize: '26px', fontWeight: 900, letterSpacing: '-0.5px' }}>
              Pay<span style={{ color: '#FF5A1F' }}>Trail</span>
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#18181B',
              padding: '8px 18px',
              borderRadius: '9999px',
              border: '1px solid #27272A',
              fontSize: '15px',
              fontWeight: 700,
              color: '#10B981',
            }}
          >
            Verified Creator Profile
          </div>
        </div>

        {/* Center Creator Bio */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontSize: '64px', fontWeight: 900, letterSpacing: '-1.5px', lineHeight: 1.1 }}>
            {displayName}
          </div>

          <div style={{ fontSize: '26px', fontWeight: 800, color: '#FF5A1F' }}>
            @{cleanHandle}
          </div>

          <div
            style={{
              fontSize: '20px',
              color: '#9CA3AF',
              lineHeight: 1.5,
              maxHeight: '90px',
              overflow: 'hidden',
              marginTop: '8px',
            }}
          >
            {bio}
          </div>
        </div>

        {/* Bottom Feature Badges */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid #27272A',
            paddingTop: '28px',
          }}
        >
          <div style={{ display: 'flex', gap: '24px', fontSize: '16px', color: '#D4D4D8', fontWeight: 600 }}>
            <span>&bull; Rate Card Packages</span>
            <span>&bull; GST / TDS Invoicing</span>
            <span>&bull; Direct UPI Payouts</span>
          </div>

          <div style={{ fontSize: '16px', color: '#71717A', fontWeight: 700 }}>
            paytrail.online/u/{cleanHandle}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
