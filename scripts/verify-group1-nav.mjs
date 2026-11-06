import { chromium } from 'playwright';
import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 3003;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http.get(url, (res) => {
        if (res.statusCode) {
          resolve(true);
        } else {
          retry();
        }
      }).on('error', () => {
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timeout waiting for server at ${url}`));
      } else {
        setTimeout(check, 800);
      }
    };
    check();
  });
}

async function run() {
  console.log(`Starting Next.js dev server on port ${PORT}...`);
  const server = spawn('npm.cmd', ['run', 'dev', '--', '-p', String(PORT)], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    shell: true,
    stdio: 'pipe',
  });

  server.stdout.on('data', (d) => {
    const text = d.toString();
    if (text.includes('Ready') || text.includes('ready')) {
      console.log('Dev server ready signal received.');
    }
  });

  try {
    await waitForServer(BASE_URL);
    console.log(`Dev server is responding at ${BASE_URL}`);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const widths = [360, 390, 412, 768, 820, 1024, 1180, 1280];
    const results = [];

    const outDir = path.resolve('test-results/group1-verification');
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    // 1. Verify Landing Page (/)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });

      const metrics = await page.evaluate(() => {
        return {
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      console.log(`Landing page @ ${width}px: scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth}, overflow=${metrics.overflow}px`);
      results.push({ page: '/', width, ...metrics, pass: metrics.overflow <= 0 });

      await page.screenshot({
        path: path.join(outDir, `landing-${width}px.png`),
        fullPage: false,
      });
    }

    // 2. Verify Login Page (/login)
    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });

      const metrics = await page.evaluate(() => {
        return {
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      console.log(`Login page @ ${width}px: scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth}, overflow=${metrics.overflow}px`);
      results.push({ page: '/login', width, ...metrics, pass: metrics.overflow <= 0 });

      await page.screenshot({
        path: path.join(outDir, `login-${width}px.png`),
        fullPage: false,
      });
    }

    // 3. Test Mobile Hamburger Drawer on Landing Page @ 390px
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    const hamburger = page.locator('button[aria-label="Toggle navigation menu"]');
    if (await hamburger.isVisible()) {
      await hamburger.click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(outDir, `landing-390px-menu-open.png`),
      });
      console.log('Mobile menu opened and captured.');
    }

    await browser.close();

    const allPassed = results.every(r => r.pass);
    console.log(`\nVerification Summary: ${allPassed ? 'ALL PASSED (0px overflow across all tested breakpoints!)' : 'SOME FAILED'}`);
    fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));

    return allPassed ? 0 : 1;
  } finally {
    console.log('Stopping dev server...');
    server.kill();
    // On Windows, kill any remaining process on PORT
    try {
      const { execSync } = await import('child_process');
      execSync(`powershell -Command "Get-Process -Id (Get-NetTCPConnection -LocalPort ${PORT} -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force"`);
    } catch {}
  }
}

run().then((code) => {
  process.exit(code || 0);
}).catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
