import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'PayTrail - Creator Finance',
    short_name: 'PayTrail',
    description:
      'GST-ready invoicing, milestone payment tracking, and automated brand follow-ups for Indian creators.',
    lang: 'en-IN',
    dir: 'ltr',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone'],
    launch_handler: {
      client_mode: 'navigate-existing',
    },
    background_color: '#0B0B0B',
    theme_color: '#FF5A1F',
    orientation: 'portrait-primary',
    prefer_related_applications: false,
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
        src: '/icons/maskable-icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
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
    screenshots: [
      {
        src: '/screenshots/mobile-home.png',
        sizes: '780x1688',
        type: 'image/png',
        form_factor: 'narrow',
        label: 'PayTrail home screen — track brand deals and automate reminders',
      },
      {
        src: '/screenshots/mobile-demo.png',
        sizes: '780x1688',
        type: 'image/png',
        form_factor: 'narrow',
        label: 'Creator Command Center demo showing pending, collected, and overdue payouts',
      },
      {
        src: '/screenshots/desktop-home.png',
        sizes: '1280x720',
        type: 'image/png',
        form_factor: 'wide',
        label: 'PayTrail desktop landing page and live dashboard preview',
      },
      {
        src: '/screenshots/desktop-demo.png',
        sizes: '1280x720',
        type: 'image/png',
        form_factor: 'wide',
        label: 'PayTrail desktop Creator Command Center demo ledger',
      },
    ],
    shortcuts: [
      {
        name: 'New Deal',
        short_name: 'New Deal',
        description: 'Log a new brand sponsorship deal',
        url: '/deals/new',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Free Invoice Tool',
        short_name: 'Invoices',
        description: 'Generate an instant GST creator invoice',
        url: '/tools/invoice-generator',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'TDS Calculator',
        short_name: 'TDS Calc',
        description: 'Calculate take-home pay and TDS deductions',
        url: '/tools/tds-calculator',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    categories: ['finance', 'business', 'productivity'],
  };
}
