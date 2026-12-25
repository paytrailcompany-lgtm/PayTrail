import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GetAppSection,
  normalizeSafeApkUrl,
  normalizeSafeDownloadUrl,
} from '@/components/landing/get-app-section';

describe('GetAppSection (Install App & Optional Direct Downloads)', () => {
  it('accepts only valid HTTPS download URLs', () => {
    expect(normalizeSafeApkUrl('https://github.com/org/repo/releases/download/v1/paytrail.apk')).toBe(
      'https://github.com/org/repo/releases/download/v1/paytrail.apk'
    );
    expect(
      normalizeSafeDownloadUrl(
        'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/PayTrail.sideload.msix'
      )
    ).toBe(
      'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/PayTrail.sideload.msix'
    );
    expect(normalizeSafeApkUrl('http://insecure.example.com/paytrail.apk')).toBeNull();
    expect(normalizeSafeDownloadUrl('http://insecure.example.com/PayTrail.sideload.msix')).toBeNull();
    expect(normalizeSafeApkUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeSafeApkUrl('')).toBeNull();
    expect(normalizeSafeApkUrl(undefined)).toBeNull();
  });

  it('renders platform tabs and honest coming-soon note when no download URLs are configured', () => {
    const html = renderToStaticMarkup(
      React.createElement(GetAppSection, { androidApkUrl: '', windowsAppUrl: '' })
    );
    expect(html).toContain('Get PayTrail on every device');
    expect(html).toContain('PC / Laptop');
    expect(html).toContain('Android');
    expect(html).toContain('iPhone / iPad');
    expect(html).toContain('Direct Android APK coming soon');
    expect(html).not.toContain('Download Android APK');
    expect(html).not.toContain('Download for Windows');
  });

  it('renders direct Download Android APK button labeled Android only when a valid HTTPS URL is provided', () => {
    const url = 'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/paytrail.apk';
    const html = renderToStaticMarkup(
      React.createElement(GetAppSection, { androidApkUrl: url, windowsAppUrl: '' })
    );
    expect(html).toContain('Download Android APK');
    expect(html).toContain('Android phones only');
    expect(html).toContain(url);
    expect(html).not.toContain('Download for Windows');
  });

  it('hides Download for Windows button when Windows URL is insecure', () => {
    const html = renderToStaticMarkup(
      React.createElement(GetAppSection, {
        androidApkUrl: '',
        windowsAppUrl: 'http://insecure.example.com/PayTrail.sideload.msix',
      })
    );
    expect(html).not.toContain('Download for Windows');
  });

  it('renders both Android APK and Windows download buttons when valid HTTPS URLs are provided', () => {
    const apkUrl =
      'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/PayTrail.apk';
    const winUrl =
      'https://github.com/paytrailcompany-lgtm/PayTrail/releases/download/v1.0.0/PayTrail.sideload.msix';
    const html = renderToStaticMarkup(
      React.createElement(GetAppSection, { androidApkUrl: apkUrl, windowsAppUrl: winUrl })
    );
    expect(html).toContain('Download Android APK');
    expect(html).toContain(apkUrl);
    expect(html).toContain('Download for Windows');
    expect(html).toContain(winUrl);
    expect(html).toContain('zero certificate trust steps');
  });
});
