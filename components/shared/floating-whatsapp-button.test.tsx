import { describe, it, expect, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FloatingWhatsAppButton } from './floating-whatsapp-button';
import { getWhatsAppChatUrl, normalizePhoneDigits } from '@/lib/site-config';

describe('FloatingWhatsAppButton Logic & URL Formatting (Step 3)', () => {
  it('correctly constructs official wa.me chat url with query params', () => {
    const url = getWhatsAppChatUrl('919876543210', 'Hi PayTrail Support');
    expect(url).toBe('https://wa.me/919876543210?text=Hi%20PayTrail%20Support');
  });

  it('handles international plus and hyphen formatting', () => {
    const digits = normalizePhoneDigits('+91 (987) 654-3210');
    expect(digits).toBe('919876543210');
  });

  it('renders null during server-side pre-render (client mounted guard)', () => {
    const markup = renderToStaticMarkup(<FloatingWhatsAppButton />);
    expect(markup).toBe('');
  });
});
