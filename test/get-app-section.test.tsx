import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GetAppSection, normalizeSafeApkUrl } from '@/components/landing/get-app-section';

describe('GetAppSection (Install App & Optional Android APK)', () => {
  it('accepts only valid HTTPS APK URLs', () => {
    expect(normalizeSafeApkUrl('https://github.com/org/repo/releases/download/v1/paytrail.apk')).toBe(
      'https://github.com/org/repo/releases/download/v1/paytrail.apk'
    );
    expect(normalizeSafeApkUrl('http://insecure.example.com/paytrail.apk')).toBeNull();
    expect(normalizeSafeApkUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeSafeApkUrl('')).toBeNull();
    expect(normalizeSafeApkUrl(undefined)).toBeNull();
  });

  it('renders platform tabs and honest coming-soon note when no APK URL is configured', () => {
    const html = renderToStaticMarkup(React.createElement(GetAppSection, { androidApkUrl: '' }));
    expect(html).toContain('Get PayTrail on every device');
    expect(html).toContain('PC / Laptop');
    expect(html).toContain('Android');
    expect(html).toContain('iPhone / iPad');
    expect(html).toContain('Direct Android APK coming soon');
    expect(html).not.toContain('Download Android APK');
  });

  it('renders direct Download Android APK button when a valid HTTPS URL is provided', () => {
    const url = 'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/paytrail.apk';
    const html = renderToStaticMarkup(React.createElement(GetAppSection, { androidApkUrl: url }));
    expect(html).toContain('Download Android APK');
    expect(html).toContain(url);
  });
});
