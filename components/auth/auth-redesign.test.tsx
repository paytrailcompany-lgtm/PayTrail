import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthLayout } from './auth-layout';
import { AuthProductPreview } from './auth-product-preview';
import { AuthMascot } from './auth-mascot';
import { AUTH_STRINGS, getAuthStrings } from '@/lib/i18n/auth';

describe('Auth Redesign Components & i18n', () => {
  it('renders AuthLayout with split-screen structure and frosted card', () => {
    const markup = renderToStaticMarkup(
      <AuthLayout leftPanel={<div>Left Brand</div>}>
        <h1>Welcome back</h1>
      </AuthLayout>
    );
    expect(markup).toContain('Left Brand');
    expect(markup).toContain('Welcome back');
    expect(markup).toContain('PayTrail');
  });

  it('renders AuthProductPreview with Example data badge and 3 live-coded cards', () => {
    const strings = getAuthStrings('en');
    const markup = renderToStaticMarkup(<AuthProductPreview strings={strings.brandPanel} />);
    expect(markup).toContain('Example data');
    expect(markup).toContain('Kaya Skincare Reel');
    expect(markup).toContain('Invoice #PT-104');
    expect(markup).toContain('GST-ready');
    expect(markup).toContain('PAID');
    expect(markup).toContain('Free plan. No card needed.');
  });

  it('keeps AuthMascot hidden when no transparent asset is available and never references fox logo', () => {
    const markup = renderToStaticMarkup(<AuthMascot pose="login" available={false} />);
    expect(markup).toBe('');
    expect(markup).not.toContain('paytrail-creator.webp');
  });

  it('ensures en, hi, and hi-en auth strings have complete parity and no prohibited claims', () => {
    const enKeys = Object.keys(AUTH_STRINGS.en);
    expect(Object.keys(AUTH_STRINGS.hi)).toEqual(enKeys);
    expect(Object.keys(AUTH_STRINGS['hi-en'])).toEqual(enKeys);

    const serialized = JSON.stringify(AUTH_STRINGS).toLowerCase();
    expect(serialized).not.toContain('dpdp compliant');
    expect(serialized).not.toContain('journey');
  });
});
