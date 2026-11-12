import { NextResponse } from 'next/server';
import { siteConfig } from '@/lib/site-config';

export const dynamic = 'force-static';

export async function GET() {
  const contactEmail = siteConfig.supportEmail || 'support@notifications.paytrail.online';
  const content = `# PayTrail Security Contact and Responsible Disclosure Policy
# RFC 9116 Compliant: https://www.rfc-editor.org/rfc/rfc9116

Contact: mailto:${contactEmail}
Contact: https://www.paytrail.online/contact
Policy: https://www.paytrail.online/privacy
Preferred-Languages: en, hi
Canonical: https://www.paytrail.online/.well-known/security.txt
Expires: 2027-11-04T00:00:00.000Z
`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

