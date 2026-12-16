/*
 * Lighthouse accessibility audit for RepLog.
 *
 * RepLog switches views with React state instead of URLs, so a plain
 * `lighthouse <url>` run only ever sees the login page. This script drives
 * the app with Puppeteer, logs in, clicks through every view and takes a
 * Lighthouse accessibility snapshot of each one.
 *
 * Usage (backend and frontend must be running):
 *   npm run audit:a11y
 *
 * Optional environment variables:
 *   AUDIT_URL       App URL to test (default http://localhost:5173)
 *   AUDIT_EMAIL     Login email (default priya@replog.test, the seeded demo user)
 *   AUDIT_PASSWORD  Login password (default password123)
 *
 * Reports are written to frontend/lighthouse-reports/. The script exits with
 * code 1 if any view has a failing accessibility audit.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { startFlow } from 'lighthouse';

const BASE_URL = process.env.AUDIT_URL || 'http://localhost:5173';
const EMAIL = process.env.AUDIT_EMAIL || 'priya@replog.test';
const PASSWORD = process.env.AUDIT_PASSWORD || 'password123';
const REPORT_DIR = path.resolve('lighthouse-reports');

const NAV_PAGES = [
  'Home',
  'Log Workout',
  'Workout History',
  'Progress',
  'Exercises',
];

const flowConfig = {
  extends: 'lighthouse:default',
  settings: {
    onlyCategories: ['accessibility'],
  },
};

async function settle(page) {
  // Give fetches time to finish, but don't fail the run if the network
  // never goes fully quiet (e.g. a slow request on a hosted backend).
  await page
    .waitForNetworkIdle({ idleTime: 500, timeout: 15000 })
    .catch(() => {});
}

// Waits for a button with this exact text inside the container, then clicks
// it. Waiting matters because the app shows "Loading..." until the backend
// answers /api/auth/me, which can take a few seconds on a real database.
async function clickButton(page, containerSelector, label) {
  let button;
  try {
    button = await page.waitForFunction(
      (selector, text) =>
        [...document.querySelectorAll(`${selector} button`)].find(
          (element) => element.textContent.trim() === text
        ),
      { timeout: 20000 },
      containerSelector,
      label
    );
  } catch {
    const visibleText = await page.evaluate(() =>
      document.body.innerText.slice(0, 300)
    );
    throw new Error(
      `Could not find a "${label}" button in ${containerSelector} after 20s.\n` +
        `The page currently shows:\n${visibleText}`
    );
  }

  await button.evaluate((element) => element.click());
  await settle(page);
}

async function logIn(page) {
  await page.locator('input[type="email"]').fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForSelector('nav', { timeout: 15000 }).catch(() => {
    throw new Error(
      `Login failed for ${EMAIL}. Is the backend running and the database seeded?`
    );
  });
  await settle(page);
}

function failingAudits(lhr) {
  return Object.values(lhr.audits).filter(
    (audit) =>
      audit.score !== null &&
      audit.score < 1 &&
      ['binary', 'numeric', 'metricSavings'].includes(audit.scoreDisplayMode)
  );
}

// Each view shows "Loading..." until its data arrives from the backend.
// Wait for that to disappear so the audit checks the real content, not the
// loading message (a large database on Atlas can take several seconds).
async function waitForContent(page, label) {
  try {
    await page.waitForFunction(
      () => {
        const main = document.querySelector('main');
        return main && !/Loading/i.test(main.innerText);
      },
      { timeout: 60000 }
    );
  } catch {
    throw new Error(
      `The ${label} page was still loading after 60s, so it was not audited. ` +
        'Check that the backend is running and connected to the database.'
    );
  }
  await settle(page);
}

// Fail fast with a clear message if the frontend isn't running.
async function checkAppIsRunning() {
  try {
    await fetch(BASE_URL);
  } catch {
    throw new Error(
      `Nothing is running at ${BASE_URL}.\n` +
        'Start the frontend first (cd frontend && npm run dev) and the backend ' +
        '(cd backend && npm start), then run this audit in a separate terminal.\n' +
        'If Vite printed a different address (e.g. port 5174), run with ' +
        'AUDIT_URL set to that address.'
    );
  }
}

async function main() {
  await checkAppIsRunning();

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1350, height: 940 });

  const flow = await startFlow(page, {
    name: 'RepLog accessibility',
    config: flowConfig,
  });

  // Login page (cold load).
  await flow.navigate(BASE_URL, { name: 'Login page' });

  // Register page.
  await clickButton(page, '.auth-card', 'Register');
  await flow.snapshot({ name: 'Register page' });
  await clickButton(page, '.auth-card', 'Log In');

  // Every view behind the login.
  await logIn(page);
  for (const label of NAV_PAGES) {
    await clickButton(page, 'nav', label);
    await waitForContent(page, label);
    await flow.snapshot({ name: `${label} page` });
  }

  await browser.close();

  const flowResult = await flow.createFlowResult();
  await fs.mkdir(REPORT_DIR, { recursive: true });
  await fs.writeFile(
    path.join(REPORT_DIR, 'a11y-report.html'),
    await flow.generateReport()
  );
  await fs.writeFile(
    path.join(REPORT_DIR, 'a11y-report.json'),
    JSON.stringify(flowResult, null, 2)
  );

  let hasFailures = false;
  console.log('\nLighthouse accessibility results\n');

  for (const step of flowResult.steps) {
    const { lhr, name } = step;
    const score = Math.round(lhr.categories.accessibility.score * 100);
    const failures = failingAudits(lhr);
    console.log(`${failures.length ? '✗' : '✓'} ${name}: ${score}/100`);

    for (const audit of failures) {
      hasFailures = true;
      const count = audit.details?.items?.length ?? 0;
      console.log(`    - [${audit.id}] ${audit.title} (${count} element(s))`);
    }

    for (const warning of lhr.runWarnings) {
      console.log(`    ! warning: ${warning}`);
    }
  }

  console.log(`\nFull report: ${path.join(REPORT_DIR, 'a11y-report.html')}`);
  process.exit(hasFailures ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
