import { ImageResponse } from 'next/og';

export const alt = 'PayTrail - Stop chasing brands for payments';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function Image() {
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
          padding: '64px 80px',
          fontFamily: 'sans-serif',
          color: '#F5F5F5',
        }}
      >
        {/* Top Brand Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: '#FF5A1F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0B0B0B',
                fontWeight: 900,
                fontSize: '28px',
              }}
            >
              P
            </div>
            <span style={{ fontSize: '32px', fontWeight: 900, letterSpacing: '-0.5px' }}>
              Pay<span style={{ color: '#FF5A1F' }}>Trail</span>
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#18181B',
              padding: '10px 20px',
              borderRadius: '9999px',
              border: '1px solid #27272A',
              fontSize: '16px',
              fontWeight: 700,
              color: '#10B981',
            }}
          >
            Built for Indian Creators &amp; Agencies
          </div>
        </div>

        {/* Center Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontSize: '68px',
              fontWeight: 900,
              letterSpacing: '-2px',
              lineHeight: 1.08,
              maxWidth: '980px',
            }}
          >
            <span>Stop chasing brands</span>
            <div style={{ display: 'flex', gap: '18px' }}>
              <span>for</span>
              <span style={{ color: '#FF5A1F' }}>payments.</span>
            </div>
          </div>

          <div
            style={{
              fontSize: '24px',
              color: '#A1A1AA',
              lineHeight: 1.45,
              maxWidth: '880px',
            }}
          >
            GST &amp; TDS-ready invoices, UPI QR codes, milestone tracking, and automated WhatsApp &amp; email reminders.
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
          <div style={{ display: 'flex', gap: '28px', fontSize: '18px', color: '#E4E4E7', fontWeight: 600 }}>
            <span>Official WhatsApp Business</span>
            <span>&bull;</span>
            <span>Direct Bank &amp; UPI Settlement</span>
            <span>&bull;</span>
            <span>0% Commission</span>
          </div>

          <div style={{ fontSize: '18px', color: '#FF5A1F', fontWeight: 700 }}>
            paytrail.online
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
