import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PayTrail - Creator Finance',
    short_name: 'PayTrail',
    description:
      'GST-ready invoicing, milestone payment tracking, and automated brand follow-ups for Indian creators.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#0B0B0B',
    theme_color: '#FF5A1F',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/maskable-icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
    shortcuts: [
      {
        name: 'New Deal',
        short_name: 'New Deal',
        description: 'Log a new brand sponsorship deal',
        url: '/deals/new',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Free Invoice Tool',
        short_name: 'Invoices',
        description: 'Generate an instant GST creator invoice',
        url: '/tools/invoice-generator',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'TDS Calculator',
        short_name: 'TDS Calc',
        description: 'Calculate take-home pay and TDS deductions',
        url: '/tools/tds-calculator',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
    ],
    categories: ['finance', 'business', 'productivity'],
  };
}
