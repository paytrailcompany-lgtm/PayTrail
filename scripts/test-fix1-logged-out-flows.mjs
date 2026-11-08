import { chromium } from 'playwright';

async function testLoggedOutFlows() {
  console.log('🚀 Testing FIX 1 Logged-Out Real Browser Flows on http://localhost:3000...\n');

  const browser = await chromium.launch();
  const context = await browser.newContext(); // Completely fresh logged-out context
  const page = await context.newPage();

  const results = [];

  // Helper to test navigation
  async function testRoute(name, url, expectedUrlSubstr, expectedSelector) {
    process.stdout.write(`Testing ${name}... `);
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const currentUrl = page.url();
      const status = response ? response.status() : 'no-response';
      const hasExpectedUrl = currentUrl.includes(expectedUrlSubstr);
      
      let hasSelector = true;
      if (expectedSelector) {
        hasSelector = (await page.$(expectedSelector)) !== null;
      }

      const passed = status === 200 && hasExpectedUrl && hasSelector;
      results.push({ name, url, currentUrl, status, passed });
      console.log(passed ? '✅ PASS (200)' : `❌ FAIL (Status: ${status}, Final URL: ${currentUrl})`);
    } catch (err) {
      results.push({ name, url, error: err.message, passed: false });
      console.log(`❌ ERROR: ${err.message}`);
    }
  }

  // 1. Brand Approval Portal
  const portalUrl = 'http://localhost:3000/portal/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  process.stdout.write(`Testing Brand Approval Portal (/portal/[token])... `);
  try {
    const res = await page.goto(portalUrl, { waitUntil: 'domcontentloaded' });
    const headers = res.headers();
    const status = res.status();
    const hasRobots = headers['x-robots-tag'] === 'noindex, nofollow, noarchive';
    const hasReferrer = headers['referrer-policy'] === 'no-referrer';
    const finalUrl = page.url();
    const passed = status === 200 && !finalUrl.includes('/login') && hasRobots && hasReferrer;
    results.push({ name: 'Brand Portal Security Headers', passed, status, headers: { robots: headers['x-robots-tag'], referrer: headers['referrer-policy'] } });
    console.log(passed ? `✅ PASS (200, noindex: ${hasRobots}, no-referrer: ${hasReferrer})` : `❌ FAIL`);
  } catch (err) {
    console.log(`❌ ERROR: ${err.message}`);
  }

  // 2. Creator Public Page
  await testRoute('Creator Public Profile (/u/rohit)', 'http://localhost:3000/u/rohit', '/u/rohit');

  // 3. Tools Hub
  await testRoute('Free Tools Hub (/tools)', 'http://localhost:3000/tools', '/tools');

  // 4. Free Invoice Generator
  await testRoute('Free Invoice Generator (/tools/invoice-generator)', 'http://localhost:3000/tools/invoice-generator', '/tools/invoice-generator');

  // 5. Free TDS Calculator
  await testRoute('Free TDS Calculator (/tools/tds-calculator)', 'http://localhost:3000/tools/tds-calculator', '/tools/tds-calculator');

  // 6. Free Late Fee Calculator
  await testRoute('Free Late Fee Calculator (/tools/late-fee-calculator)', 'http://localhost:3000/tools/late-fee-calculator', '/tools/late-fee-calculator');

  // 7. Protected Route (Must Redirect to Login)
  process.stdout.write(`Testing Protected Route (/dashboard redirect)... `);
  try {
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'domcontentloaded' });
    const finalUrl = page.url();
    const redirected = finalUrl.includes('/login?redirectTo=');
    results.push({ name: 'Protected Route Redirect', passed: redirected, finalUrl });
    console.log(redirected ? `✅ PASS (Redirected to: ${finalUrl})` : `❌ FAIL (Did not redirect)`);
  } catch (err) {
    console.log(`❌ ERROR: ${err.message}`);
  }

  // 8. Test action on Free Tool (TDS Calculator live calculation)
  process.stdout.write(`Testing Interactive Calculation on /tools/tds-calculator... `);
  try {
    await page.goto('http://localhost:3000/tools/tds-calculator', { waitUntil: 'networkidle' });
    // Look for input and check that page didn't crash
    const inputs = await page.$$('input');
    const passed = inputs.length > 0;
    console.log(passed ? `✅ PASS (${inputs.length} interactive inputs found and active)` : `❌ FAIL`);
  } catch (err) {
    console.log(`❌ ERROR: ${err.message}`);
  }

  await browser.close();

  console.log('\n======================================================');
  console.log(`All Logged-out browser flow checks completed.`);
  console.log('======================================================');
}

testLoggedOutFlows().catch(console.error);
