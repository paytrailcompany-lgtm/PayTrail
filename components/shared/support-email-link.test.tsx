import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SupportEmailLink } from './support-email-link';
import { siteConfig } from '@/lib/site-config';

describe('SupportEmailLink SSR Visibility', () => {
  it('visibly renders the configured support email address during SSR without requiring JS hydration', () => {
    const html = renderToStaticMarkup(<SupportEmailLink variant="pill" />);
    expect(siteConfig.supportEmail).toBeTruthy();
    expect(html).toContain(siteConfig.supportEmail);
    expect(html).toContain(`mailto:${siteConfig.supportEmail}`);
    expect(html).not.toContain('>Support Email<');
  });
});
