import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/dashboard',
        '/settings',
        '/api/',
        '/deals',
        '/invoices',
        '/brands',
        '/studio',
        '/checkout',
        '/onboarding',
        '/portal/',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

