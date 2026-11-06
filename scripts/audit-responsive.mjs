import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('test-results/audit-screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const WIDTHS = [
  { name: 'phone-360', width: 360, height: 740 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'phone-412', width: 412, height: 915 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-portrait-820', width: 820, height: 1180 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'tablet-landscape-1180', width: 1180, height: 820 },
  { name: 'desktop-1280', width: 1280, height: 800 },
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
  { path: '/design-system', name: 'design-system' },
  { path: '/offline', name: 'offline' },
];

async function runAudit() {
  console.log('🚀 Starting Comprehensive Responsive Audit on http://localhost:3002...');
  const browser = await chromium.launch();
  const auditResults = [];

  for (const pageConfig of PAGES_TO_TEST) {
    console.log(`\n📄 Auditing page: ${pageConfig.path} (${pageConfig.name})`);

    for (const size of WIDTHS) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width: size.width, height: size.height },
          colorScheme: theme,
        });
        const page = await context.newPage();

        try {
          await page.goto(`http://localhost:3002${pageConfig.path}`, {
            waitUntil: 'domcontentloaded',
            timeout: 10000,
          });

          // Allow fonts/styles to stabilize
          await page.waitForTimeout(300);

          // Force dark class if needed
          if (theme === 'dark') {
            await page.evaluate(() => {
              document.documentElement.classList.add('dark');
              document.documentElement.classList.remove('light');
            });
            await page.waitForTimeout(100);
          }

          // Evaluate layout issues
          const issues = await page.evaluate((viewportWidth) => {
            const detected = [];

            // 1. Horizontal Scroll Check
            const scrollWidth = document.documentElement.scrollWidth;
            const clientWidth = document.documentElement.clientWidth;
            if (scrollWidth > viewportWidth + 1) {
              // Find overflowing elements
              const overflowingElements = [];
              const allElements = document.querySelectorAll('*');
              for (const el of allElements) {
                const rect = el.getBoundingClientRect();
                if (rect.right > viewportWidth + 2) {
                  const tag = el.tagName.toLowerCase();
                  const cls = (el.className && typeof el.className === 'string') ? el.className.slice(0, 50) : '';
                  const id = el.id ? `#${el.id}` : '';
                  overflowingElements.push({
                    selector: `${tag}${id}.${cls.split(' ').slice(0, 2).join('.')}`,
                    right: Math.round(rect.right),
                    overflowBy: Math.round(rect.right - viewportWidth),
                  });
                  if (overflowingElements.length >= 5) break;
                }
              }
              detected.push({
                type: 'horizontal_overflow',
                scrollWidth,
                viewportWidth,
                overflowAmount: scrollWidth - viewportWidth,
                elements: overflowingElements,
              });
            }

            // 2. Small Touch Targets (< 44x44px for buttons & interactive elements)
            const buttons = document.querySelectorAll('button, a[role="button"], input[type="submit"]');
            let smallButtonsCount = 0;
            const smallButtonsList = [];
            for (const b of buttons) {
              const rect = b.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0 && (rect.width < 40 || rect.height < 40)) {
                smallButtonsCount++;
                if (smallButtonsList.length < 3) {
                  smallButtonsList.push({
                    text: b.textContent?.trim().slice(0, 30) || b.getAttribute('aria-label') || 'Icon button',
                    width: Math.round(rect.width),
                    height: Math.round(rect.height),
                  });
                }
              }
            }
            if (smallButtonsCount > 0) {
              detected.push({
                type: 'small_touch_targets',
                count: smallButtonsCount,
                examples: smallButtonsList,
              });
            }

            // 3. Small font size inputs (< 16px triggers iOS auto-zoom)
            const inputs = document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, textarea');
            const smallInputs = [];
            for (const inp of inputs) {
              const fontSize = window.getComputedStyle(inp).fontSize;
              const sizeVal = parseFloat(fontSize);
              if (sizeVal < 16) {
                smallInputs.push({
                  name: inp.name || inp.id || inp.placeholder || 'input',
                  fontSize,
                });
                if (smallInputs.length >= 3) break;
              }
            }
            if (smallInputs.length > 0) {
              detected.push({
                type: 'input_font_size_below_16px',
                inputs: smallInputs,
              });
            }

            return detected;
          }, size.width);

          // Capture screenshot for key widths
          if (['phone-360', 'phone-390', 'tablet-portrait-768', 'desktop-1280'].includes(size.name)) {
            const screenshotPath = path.join(
              SCREENSHOT_DIR,
              `${pageConfig.name}_${size.name}_${theme}.png`
            );
            await page.screenshot({ path: screenshotPath, fullPage: false });
          }

          if (issues.length > 0) {
            auditResults.push({
              page: pageConfig.path,
              pageName: pageConfig.name,
              device: size.name,
              width: size.width,
              theme,
              issues,
            });
          }
        } catch (err) {
          console.error(`Error auditing ${pageConfig.path} at ${size.name}:`, err.message);
        } finally {
          await context.close();
        }
      }
    }
  }

  await browser.close();

  // Save report
  const reportPath = path.resolve('test-results/responsive-audit-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(auditResults, null, 2), 'utf-8');
  console.log(`\n✅ Audit complete! Recorded ${auditResults.length} breakpoint findings.`);
  console.log(`Detailed JSON saved to: ${reportPath}`);
}

runAudit().catch(console.error);
