import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import manifest from '@/app/manifest';

describe('PWA & PWABuilder Readiness Audit', () => {
  it('defines a complete, Android-compatible web app manifest without fabricated IDs', () => {
    const m = manifest();
    expect(m.id).toBe('/');
    expect(m.name).toBe('PayTrail - Creator Finance');
    expect(m.short_name).toBe('PayTrail');
    expect((m.short_name || '').length).toBeLessThanOrEqual(12);
    expect(m.description?.length).toBeGreaterThan(20);
    expect(m.lang).toBe('en-IN');
    expect(m.dir).toBe('ltr');
    expect(m.start_url).toBe('/?source=pwa');
    expect(m.scope).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.launch_handler?.client_mode).toBe('navigate-existing');
    expect(m.theme_color).toBe('#FF5A1F');
    expect(m.background_color).toBe('#0B0B0B');
    expect(m.prefer_related_applications).toBe(false);
    expect(m.related_applications).toBeUndefined();
  });

  it('includes valid 192px, 512px, maskable, and SVG icons matching real file dimensions', async () => {
    const m = manifest();
    const icons = m.icons ?? [];
    expect(icons.some((i) => i.sizes === '192x192' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '192x192' && i.purpose === 'maskable')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
    expect(icons.some((i) => i.type === 'image/svg+xml')).toBe(true);

    for (const icon of icons) {
      const filePath = path.join(process.cwd(), 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `Missing icon file: ${icon.src}`).toBe(true);
      if (icon.type === 'image/png' && icon.sizes && icon.sizes.includes('x')) {
        const [w, h] = icon.sizes.split('x').map(Number);
        const meta = await sharp(filePath).metadata();
        expect(meta.width, `${icon.src} width`).toBe(w);
        expect(meta.height, `${icon.src} height`).toBe(h);
      }
      if (icon.src === '/icons/icon.svg') {
        const svgContent = fs.readFileSync(filePath, 'utf8');
        expect(svgContent).not.toContain('stroke-dasharray');
        expect(svgContent).not.toContain('fill="#0B0B0B"');
        expect(svgContent).toContain('<svg');
      }
    }
  });

  it('declares both narrow and wide screenshots matching real PNG dimensions', async () => {
    const m = manifest();
    const screenshots = m.screenshots ?? [];
    expect(screenshots.some((s) => s.form_factor === 'narrow')).toBe(true);
    expect(screenshots.some((s) => s.form_factor === 'wide')).toBe(true);

    for (const shot of screenshots) {
      const filePath = path.join(process.cwd(), 'public', shot.src.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `Missing screenshot: ${shot.src}`).toBe(true);
      if (shot.sizes) {
        const [w, h] = shot.sizes.split('x').map(Number);
        const meta = await sharp(filePath).metadata();
        expect(meta.width, `${shot.src} width`).toBe(w);
        expect(meta.height, `${shot.src} height`).toBe(h);
      }
    }
  });

  it('keeps service worker strictly isolated from private, auth, and payment routes', () => {
    const sw = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toContain('paytrail-static-v2');
    expect(sw).toContain('url.origin !== self.location.origin');
    expect(sw).toContain("'/offline'");
    expect(sw).toContain("'/api/'");
    expect(sw).toContain("'/auth/'");
    expect(sw).toContain("'/login'");
    expect(sw).toContain("'/dashboard'");
    expect(sw).toContain("'/deals'");
    expect(sw).toContain("'/invoices'");
    expect(sw).toContain("'/checkout'");
    expect(sw).toContain("'/settings'");
    expect(sw).toContain("'/admin'");
    expect(sw).toContain("'/portal'");
    expect(sw).toContain("networkResponse.type === 'basic'");
    expect(sw).toContain("!contentType.includes('text/html')");
    expect(sw).toContain("SKIP_WAITING");
  });

  it('configures Service-Worker-Allowed, revalidation, and cross-origin CORP headers in next.config.ts', () => {
    const cfg = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(cfg).toContain("source: '/sw.js'");
    expect(cfg).toContain("key: 'Service-Worker-Allowed'");
    expect(cfg).toContain("source: '/manifest.webmanifest'");
    expect(cfg).toContain("source: '/icons/:path*'");
    expect(cfg).toContain("source: '/screenshots/:path*'");
  });

  it('guards PwaRegister against load-event race condition', () => {
    const reg = fs.readFileSync(
      path.join(process.cwd(), 'components/providers/pwa-register.tsx'),
      'utf8'
    );
    expect(reg).toContain("document.readyState === 'complete'");
    expect(reg).toContain("updateViaCache: 'none'");
    expect(reg).toContain("SKIP_WAITING");
  });

  it('centralizes beforeinstallprompt and appinstalled listeners in a single provider', () => {
    const provider = fs.readFileSync(
      path.join(process.cwd(), 'components/providers/pwa-install-provider.tsx'),
      'utf8'
    );
    const getAppSection = fs.readFileSync(
      path.join(process.cwd(), 'components/landing/get-app-section.tsx'),
      'utf8'
    );
    const layout = fs.readFileSync(path.join(process.cwd(), 'app/layout.tsx'), 'utf8');

    expect(provider).toContain("addEventListener('beforeinstallprompt'");
    expect(provider).toContain("removeEventListener('beforeinstallprompt'");
    expect(provider).toContain("addEventListener('appinstalled'");
    expect(provider).toContain("removeEventListener('appinstalled'");
    expect(provider).toContain('event.preventDefault()');
    expect(getAppSection).not.toContain('beforeinstallprompt');
    expect(getAppSection).not.toContain('appinstalled');
    expect(layout).toContain('<PwaInstallProvider>');
    expect(layout).toContain('<PwaRegister />');
  });

  it('serves valid Android Digital Asset Links publicly without auth redirect', () => {
    const assetLinksPath = path.join(process.cwd(), 'public/.well-known/assetlinks.json');
    expect(fs.existsSync(assetLinksPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(assetLinksPath, 'utf8'));
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0].target.namespace).toBe('android_app');
    expect(parsed[0].target.package_name).toBe('online.paytrail.www.twa');
    expect(parsed[0].target.sha256_cert_fingerprints.length).toBeGreaterThan(0);

    const mw = fs.readFileSync(path.join(process.cwd(), 'lib/supabase/middleware.ts'), 'utf8');
    expect(mw).toContain("path === '/.well-known/assetlinks.json'");
  });
});
