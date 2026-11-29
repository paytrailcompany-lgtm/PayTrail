import { chromium } from 'playwright';
import path from 'path';

const artifactsDir = 'C:/Users/kkmah/.gemini/antigravity/brain/26c9836f-0dc4-451b-b963-9397140fa8db';
const baseUrl = 'http://localhost:3007';

async function run() {
  console.log('Launching browser...');
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });

  const viewports = [
    { width: 390, height: 844, name: '390' },
    { width: 820, height: 1180, name: '820' },
    { width: 1280, height: 900, name: '1280' },
  ];

  const results = {
    overflows: [],
    tests: [],
  };

  // 1. Capture Viewports & Themes
  for (const vp of viewports) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: theme,
      });
      const page = await context.newPage();

      // Go to signup
      await page.goto(`${baseUrl}/signup`, { waitUntil: 'networkidle' });

      // Enforce theme class on html
      await page.evaluate((t) => {
        const html = document.documentElement;
        if (t === 'dark') {
          html.classList.add('dark');
          html.classList.remove('light');
        } else {
          html.classList.add('light');
          html.classList.remove('dark');
        }
      }, theme);
      await page.waitForTimeout(300);

      // Check horizontal overflow
      const overflow = await page.evaluate(() => {
        const docWidth = document.documentElement.clientWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        const bodyScrollWidth = document.body.scrollWidth;
        return {
          clientWidth: docWidth,
          scrollWidth,
          bodyScrollWidth,
          hasOverflow: scrollWidth > docWidth || bodyScrollWidth > docWidth,
        };
      });

      console.log(`Viewport ${vp.name} (${theme}): Overflow = ${overflow.hasOverflow} (client: ${overflow.clientWidth}, scroll: ${overflow.scrollWidth})`);
      results.overflows.push({ viewport: vp.name, theme, ...overflow });

      // Screenshot
      const screenshotPath = path.join(artifactsDir, `after_signup_${vp.name}_${theme}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.log(`Saved screenshot: ${screenshotPath}`);

      await context.close();
    }
  }

  // 2. Functional & Interaction Tests on Desktop Viewport
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/signup`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
  });
  await page.waitForTimeout(300);

  // Test A: Click "Continue with Google" without ticking boxes -> should open GoogleConsentModal
  console.log('Testing Google Consent Modal...');
  const googleBtn = page.getByRole('button', { name: /continue with google/i });
  await googleBtn.click();
  await page.waitForTimeout(300);

  const modalHeading = await page.$('h3:has-text("Confirm to continue")');
  const isModalVisible = Boolean(modalHeading);
  console.log('Google Consent Modal visible:', isModalVisible);
  results.tests.push({ name: 'Google Consent Modal Trigger', passed: isModalVisible });

  if (isModalVisible) {
    const modalShotPath = path.join(artifactsDir, 'after_signup_google_modal.png');
    await page.screenshot({ path: modalShotPath });
    console.log(`Saved modal screenshot: ${modalShotPath}`);

    // Close modal
    const closeBtn = page.getByRole('button', { name: /close dialog/i });
    if (await closeBtn.count() > 0) {
      await closeBtn.click();
    } else {
      const cancelBtn = page.getByRole('button', { name: /cancel/i });
      await cancelBtn.click();
    }
    await page.waitForTimeout(300);
  }

  // Test B: Click "What data we collect and why" -> opens DataNoticeSheet
  console.log('Testing Data Notice Sheet...');
  const noticeLink = page.getByRole('button', { name: /what data we collect and why/i });
  await noticeLink.click();
  await page.waitForTimeout(300);

  const sheetHeading = await page.$('h3:has-text("Data Notice Summary")');
  const isSheetVisible = Boolean(sheetHeading);
  console.log('Data Notice Sheet visible:', isSheetVisible);
  results.tests.push({ name: 'Data Notice Sheet Trigger', passed: isSheetVisible });

  if (isSheetVisible) {
    const sheetShotPath = path.join(artifactsDir, 'after_signup_sidesheet.png');
    await page.screenshot({ path: sheetShotPath });
    console.log(`Saved side sheet screenshot: ${sheetShotPath}`);

    // Test Escape key closes sheet
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const sheetAfterEsc = await page.$('h3:has-text("Data Notice Summary")');
    const closedViaEsc = !sheetAfterEsc;
    console.log('Data Notice Sheet closed via Escape key:', closedViaEsc);
    results.tests.push({ name: 'Side Sheet Close via Escape', passed: closedViaEsc });
  }

  // Test C: Submit form without checking required checkboxes -> inline validation error and focus
  console.log('Testing Form Submission Consent Gating...');
  await page.fill('#fullName', 'Rohan Sharma');
  await page.fill('#email', 'rohan@example.com');
  await page.fill('#password', 'SecretPass123');

  const submitBtn = page.getByRole('button', { name: /create free account/i });
  await submitBtn.click();
  await page.waitForTimeout(300);

  const errorAlert = await page.$('div[role="alert"]:has-text("Please confirm that you are 18 years of age or older")');
  const hasConsentError = Boolean(errorAlert);
  console.log('Inline consent validation error shown:', hasConsentError);
  results.tests.push({ name: 'Inline Consent Validation', passed: hasConsentError });

  // Test D: Check login page in 1280px light and dark
  for (const theme of ['light', 'dark']) {
    await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
    await page.evaluate((t) => {
      const html = document.documentElement;
      if (t === 'dark') {
        html.classList.add('dark');
        html.classList.remove('light');
      } else {
        html.classList.add('light');
        html.classList.remove('dark');
      }
    }, theme);
    await page.waitForTimeout(300);
    const loginShotPath = path.join(artifactsDir, `after_login_1280_${theme}.png`);
    await page.screenshot({ path: loginShotPath, fullPage: true });
    console.log(`Saved login screenshot: ${loginShotPath}`);
  }

  await browser.close();

  console.log('\n=== ALL E2E VERIFICATION RESULTS ===');
  console.log(JSON.stringify(results, null, 2));

  const allPassed =
    results.overflows.every((o) => !o.hasOverflow) &&
    results.tests.every((t) => t.passed);

  if (!allPassed) {
    console.error('Some tests failed!');
    process.exit(1);
  }

  console.log('ALL PLAYWRIGHT TESTS PASSED WITH 0 ERRORS!');
}

run().catch((err) => {
  console.error('Fatal error during E2E verification:', err);
  process.exit(1);
});
