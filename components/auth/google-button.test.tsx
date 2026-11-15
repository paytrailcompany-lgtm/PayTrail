import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GoogleSignInButton } from './google-button';

describe('GoogleSignInButton Component (Native UI Design System)', () => {
  it('renders button with Continue with Google text by default (signin mode)', () => {
    const markup = renderToStaticMarkup(<GoogleSignInButton mode="signin" />);
    expect(markup).toContain('Continue with Google');
    expect(markup).toContain('svg');
    expect(markup).toContain('rounded-xl');
  });

  it('renders button with Sign up with Google text in signup mode', () => {
    const markup = renderToStaticMarkup(<GoogleSignInButton mode="signup" />);
    expect(markup).toContain('Sign up with Google');
    expect(markup).toContain('rounded-xl');
  });

  it('contains Google G logo SVG with multi-color paths', () => {
    const markup = renderToStaticMarkup(<GoogleSignInButton />);
    expect(markup).toContain('#4285F4');
    expect(markup).toContain('#34A853');
    expect(markup).toContain('#FBBC05');
    expect(markup).toContain('#EA4335');
  });
});
