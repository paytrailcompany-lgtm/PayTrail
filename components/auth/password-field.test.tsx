import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PasswordField } from './password-field';

describe('PasswordField Component', () => {
  it('renders password input with correct attributes', () => {
    const markup = renderToStaticMarkup(
      <PasswordField
        id="test-pwd"
        name="testPwd"
        label="Password"
        autoComplete="new-password"
      />
    );

    expect(markup).toContain('id="test-pwd"');
    expect(markup).toContain('name="testPwd"');
    expect(markup).toContain('type="password"');
    expect(markup).toContain('autoComplete="new-password"');
  });

  it('renders live password checklist items', () => {
    const markup = renderToStaticMarkup(
      <PasswordField
        id="test-pwd"
        value="Secret1"
        showChecklist={true}
      />
    );

    expect(markup).toContain('8 or more characters');
    expect(markup).toContain('One uppercase letter');
    expect(markup).toContain('One number');
  });

  it('renders error state with aria-invalid', () => {
    const markup = renderToStaticMarkup(
      <PasswordField
        id="test-pwd"
        error="Password is too weak"
      />
    );

    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('Password is too weak');
  });
});
