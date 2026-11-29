import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthHeader } from './auth-header';
import { GoogleConsentModal } from './google-consent-modal';
import { DataNoticeSheet } from './data-notice-sheet';

describe('AuthHeader Component', () => {
  it('renders logo, language selector, theme toggle and action button', () => {
    const markup = renderToStaticMarkup(<AuthHeader currentAction="login" />);
    expect(markup).toContain('PayTrail');
    expect(markup).toContain('id="auth-lang-selector"');
    expect(markup).toContain('Log in');
  });

  it('renders Sign up button when currentAction is signup', () => {
    const markup = renderToStaticMarkup(<AuthHeader currentAction="signup" />);
    expect(markup).toContain('Sign up');
  });
});

describe('GoogleConsentModal Component', () => {
  it('renders modal dialog when isOpen is true', () => {
    const markup = renderToStaticMarkup(
      <GoogleConsentModal
        isOpen={true}
        onClose={() => {}}
        onConfirm={() => {}}
      />
    );
    expect(markup).toContain('Confirm to continue');
    expect(markup).toContain("I&#x27;m 18 or older.");
    expect(markup).toContain('Terms of Service');
    expect(markup).toContain('Privacy Notice');
  });

  it('returns null when isOpen is false', () => {
    const markup = renderToStaticMarkup(
      <GoogleConsentModal
        isOpen={false}
        onClose={() => {}}
        onConfirm={() => {}}
      />
    );
    expect(markup).toBe('');
  });
});

describe('DataNoticeSheet Component', () => {
  it('renders data notice summary side sheet when isOpen is true', () => {
    const markup = renderToStaticMarkup(
      <DataNoticeSheet
        isOpen={true}
        onClose={() => {}}
      />
    );
    expect(markup).toContain('Data Notice Summary');
    expect(markup).toContain('What We Collect');
    expect(markup).toContain('Why We Collect It');
    expect(markup).toContain('Who We Share With');
    expect(markup).toContain('Your Rights &amp; Control');
    expect(markup).toContain('Read full Privacy Notice');
  });

  it('returns null when isOpen is false', () => {
    const markup = renderToStaticMarkup(
      <DataNoticeSheet
        isOpen={false}
        onClose={() => {}}
      />
    );
    expect(markup).toBe('');
  });
});
