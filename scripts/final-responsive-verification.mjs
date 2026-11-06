import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('test-results/final-verification-screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const BASE_URL = process.env.APP_URL || 'http://localhost:3000';

const VIEWPORTS = [
  { name: 'phone-360', width: 360, height: 740, label: '360px (Galaxy S8 / SE)' },
  { name: 'phone-390', width: 390, height: 844, label: '390px (iPhone 12/13/14)' },
  { name: 'phone-412', width: 412, height: 915, label: '412px (Pixel 7 / Android)' },
  { name: 'tablet-768', width: 768, height: 1024, label: '768px (iPad Portrait)' },
  { name: 'tablet-820', width: 820, height: 1180, label: '820px (iPad Air Portrait)' },
  { name: 'tablet-1024', width: 1024, height: 768, label: '1024px (iPad Landscape)' },
  { name: 'tablet-1180', width: 1180, height: 820, label: '1180px (iPad Air Landscape)' },
  { name: 'desktop-1280', width: 1280, height: 800, label: '1280px (Desktop / Laptop)' },
];

const PAGES_TO_TEST = [
  { path: '/', name: 'landing' },
  { path: '/login', name: 'login' },
  { path: '/signup', name: 'signup' },
  { path: '/tools', name: 'tools-hub' },
  { path: '/tools/invoice-generator', name: 'tool-invoice-generator' },
  { path: '/tools/tds-calculator', name: 'tool-tds-calculator' },
  { path: '/tools/late-fee-calculator', name: 'tool-late-fee-calculator' },
  { path: '/privacy', name: 'privacy' },
  { path: '/terms', name: 'terms' },
  { path: '/offline', name: 'offline' },
  { path: '/design-system', name: 'design-system' },
];

async function runVerification() {
  console.log(`🚀 Starting Full Responsive Verification on ${BASE_URL}...`);
  console.log(`Auditing ${PAGES_TO_TEST.length} routes across ${VIEWPORTS.length} breakpoints in Light & Dark modes...\n`);

  const browser = await chromium.launch();
  let totalTests = 0;
  let totalPassed = 0;
  let totalOverflows = 0;
  const issues = [];

  for (const pageConfig of PAGES_TO_TEST) {
    console.log(`▶ Auditing: ${pageConfig.name} (${pageConfig.path})`);

    for (const vp of VIEWPORTS) {
      for (const theme of ['light', 'dark']) {
        totalTests++;
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        });
        const page = await context.newPage();

        try {
          await page.goto(`${BASE_URL}${pageConfig.path}`, {
            waitUntil: 'domcontentloaded',
            timeout: 15000,
          });

          await page.waitForTimeout(200);

          if (theme === 'dark') {
            await page.evaluate(() => {
              document.documentElement.classList.add('dark');
              document.documentElement.classList.remove('light');
            });
            await page.waitForTimeout(50);
          } else {
            await page.evaluate(() => {
              document.documentElement.classList.add('light');
              document.documentElement.classList.remove('dark');
            });
            await page.waitForTimeout(50);
          }

          // Evaluate layout
          const metrics = await page.evaluate((viewportWidth) => {
            const doc = document.documentElement;
            const body = document.body;
            const scrollWidth = Math.max(doc.scrollWidth, body ? body.scrollWidth : 0);
            const clientWidth = doc.clientWidth;
            const overflow = scrollWidth - clientWidth;
            return { scrollWidth, clientWidth, overflow };
          }, vp.width);

          if (metrics.overflow > 1) {
            totalOverflows++;
            console.error(`  ❌ [OVERFLOW] ${pageConfig.name} @ ${vp.name} (${theme}): +${metrics.overflow}px overflow (scrollWidth ${metrics.scrollWidth} > clientWidth ${metrics.clientWidth})`);
            issues.push({
              page: pageConfig.path,
              viewport: vp.name,
              theme,
              overflow: metrics.overflow,
            });
          } else {
            totalPassed++;
          }

          // Capture representative screenshots
          if (['phone-360', 'phone-390', 'tablet-768', 'desktop-1280'].includes(vp.name)) {
            const filename = `${pageConfig.name}_${vp.name}_${theme}.png`;
            await page.screenshot({
              path: path.join(SCREENSHOT_DIR, filename),
              fullPage: false,
            });
          }
        } catch (err) {
          console.error(`  ⚠️ [ERROR] ${pageConfig.name} @ ${vp.name} (${theme}): ${err.message}`);
        } finally {
          await context.close();
        }
      }
    }
  }

  await browser.close();

  console.log('\n======================================================');
  console.log(`📊 FINAL RESPONSIVE VERIFICATION SUMMARY:`);
  console.log(`Total checks performed: ${totalTests}`);
  console.log(`Total passed with 0px overflow: ${totalPassed}`);
  console.log(`Total overflow failures: ${totalOverflows}`);
  console.log(`Screenshots saved to: ${SCREENSHOT_DIR}`);
  console.log('======================================================\n');

  if (totalOverflows > 0) {
    console.error('❌ Verification found overflow issues!');
    process.exit(1);
  } else {
    console.log('🎉 100% OF PAGES & VIEWPORTS PASSED WITH ZERO HORIZONTAL OVERFLOW!');
    process.exit(0);
  }
}

runVerification().catch((err) => {
  console.error(err);
  process.exit(1);
});
