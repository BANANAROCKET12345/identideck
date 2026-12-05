#!/usr/bin/env node
/**
 * Real-browser tour: desktop (1440×900) and iPhone 17 Pro Max (430×932, DPR 3),
 * dark and light. Opens every main screen and dialog, checks for console errors,
 * page errors, failed same-origin requests and horizontal overflow, and runs a
 * few interaction checks (Escape closes only the top layer, keyboard shortcuts,
 * paste-to-recognise, focus returns to the trigger).
 *
 * Usage:
 *   npm run build && npm run preview -- --port 4319 --strictPort &
 *   npm run e2e -- --url http://127.0.0.1:4319 [--shots ./e2e-shots]
 *
 * Uses your installed Chrome via playwright-core (no browser download).
 * Override the binary with CHROME_PATH=/path/to/chrome.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = arg('url', 'http://127.0.0.1:4173');
const SHOTS = args.includes('--shots') ? resolve(arg('shots', 'e2e-shots')) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!executablePath) {
  console.error('Chrome not found. Set CHROME_PATH.');
  process.exit(2);
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  iphone: {
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
  },
};

const results = [];
const failures = [];
const fail = (where, msg) => failures.push(`[${where}] ${msg}`);

async function overflowOf(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

async function snap(page, tag, name) {
  const ov = await overflowOf(page);
  if (ov > 1) fail(tag, `${name}: horizontal overflow ${ov}px`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${tag}-${name}.png`) });
  results.push({ tag, screen: name, overflow: ov });
}

async function dialogCount(page) {
  return page.locator('[role="dialog"]:visible').count();
}

async function pressEscapeAndExpect(page, tag, name, expectedAfter) {
  await page.keyboard.press('Escape');
  // Wait for exit animations (up to 1.5s) before counting.
  let n = await dialogCount(page);
  for (let i = 0; i < 15 && n !== expectedAfter; i += 1) {
    await page.waitForTimeout(100);
    n = await dialogCount(page);
  }
  if (n !== expectedAfter) fail(tag, `${name}: expected ${expectedAfter} dialog(s) after Escape, got ${n}`);
}

async function tour(browser, kind, theme) {
  const tag = `${kind}-${theme}`;
  const context = await browser.newContext({ ...VIEWPORTS[kind], colorScheme: theme });
  await context.addInitScript((t) => {
    localStorage.setItem('identideck_theme', t);
    sessionStorage.setItem('identideck_vibe_intro_seen_v1', '1');
  }, theme);
  const page = await context.newPage();
  const origin = new URL(BASE).origin;
  page.on('console', (m) => {
    if (m.type() === 'error') fail(tag, `console: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => fail(tag, `pageerror: ${e.message.slice(0, 200)}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(origin)) fail(tag, `HTTP ${r.status()} ${r.url()}`);
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await snap(page, tag, '01-home');

  // Privacy mode
  await page.getByTestId('privacy-toggle').first().click();
  await page.waitForTimeout(250);
  await snap(page, tag, '02-privacy');
  await page.getByTestId('privacy-toggle').first().click();

  // Quick pick + paste to recognise
  const addBtn = page.getByTestId('quick-pick-btn').first();
  await addBtn.click();
  await page.waitForTimeout(400);
  await snap(page, tag, '03-quickpick');
  await page.getByTestId('paste-import-toggle').click();
  await page.getByTestId('paste-import-text').fill('Netflix RM54.90 每月3号\nSpotify USD 11.99 21st\nlinear.app $8\n买菜 23.50');
  await page.getByTestId('paste-import-run').click();
  await page.waitForTimeout(300);
  const recognised = await page.getByTestId('paste-import-results').locator('li').count();
  if (recognised !== 3) fail(tag, `paste: expected 3 recognised apps, got ${recognised}`);
  await snap(page, tag, '04-paste-preview');
  await page.getByTestId('paste-import-apply').click();
  await page.waitForTimeout(350);
  if (!(await page.getByTestId('batch-paid-rows').isVisible())) fail(tag, 'paste: per-app rows not shown');
  await snap(page, tag, '05-quickpick-details');
  await pressEscapeAndExpect(page, tag, 'quickpick', 0);

  // Focus returns to the trigger after closing (desktop keyboard users)
  if (kind === 'desktop') {
    const focusedTestId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
    if (focusedTestId !== 'quick-pick-btn') fail(tag, `focus did not return to trigger (got ${focusedTestId})`);
  }

  // Subscription overview
  await page.getByTestId('global-spend-pill').first().click().catch(() => {});
  await page.waitForTimeout(400);
  if (await page.getByTestId('subscription-overview-modal').isVisible().catch(() => false)) {
    await snap(page, tag, '06-subscriptions');
    await pressEscapeAndExpect(page, tag, 'subscriptions', 0);
  }

  // Search
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000 });
  await page.keyboard.type('net');
  await page.waitForTimeout(200);
  await snap(page, tag, '07-search');
  await pressEscapeAndExpect(page, tag, 'search', 0);

  // Sync / backup, both tabs
  await page.getByTestId('sync-trigger').first().click();
  await page.waitForTimeout(400);
  await snap(page, tag, '08-sync-cloud');
  await page.getByRole('button', { name: /本地 JSON 备份|Local JSON Backup/ }).click();
  await page.waitForTimeout(300);
  await snap(page, tag, '09-sync-local');
  await pressEscapeAndExpect(page, tag, 'sync', 0);

  // Migration checklist
  await page.getByTestId('migration-btn').first().click().catch(() => {});
  await page.waitForTimeout(400);
  if ((await dialogCount(page)) > 0) {
    await snap(page, tag, '10-migration');
    await pressEscapeAndExpect(page, tag, 'migration', 0);
  }

  // Atlas
  await page.getByTestId('open-ecosystem-atlas-btn').first().click().catch(() => {});
  await page.waitForTimeout(500);
  if ((await dialogCount(page)) > 0) {
    await snap(page, tag, '11-atlas');
    await pressEscapeAndExpect(page, tag, 'atlas', 0);
  }

  // Graph
  if (kind === 'desktop') {
    await page.keyboard.press('g');
  } else {
    await page.locator('button:has-text("关系图"):visible').first().click();
  }
  await page.waitForTimeout(700);
  if (!(await page.getByTestId('graph-mode-switcher').isVisible().catch(() => false))) {
    fail(tag, 'graph did not open');
  } else {
    await snap(page, tag, '12-graph');
    await page.locator('main button:has-text("主力个人邮箱"):visible').first().click().catch(() => {});
    await page.waitForTimeout(500);
    await snap(page, tag, '13-graph-isolated');
  }

  // Back to wallet, keyboard shortcuts (desktop)
  if (kind === 'desktop') {
    await page.keyboard.press('Escape');
    await page.keyboard.press('g');
    await page.waitForTimeout(600);
    const before = await page.getByTestId('active-identity-identifier').innerText().catch(() => '');
    await page.keyboard.press(']');
    await page.waitForTimeout(600);
    const after = await page.getByTestId('active-identity-identifier').innerText().catch(() => '');
    if (!before || before === after) fail(tag, `"]" did not switch card (${before} → ${after})`);
    await snap(page, tag, '14-next-card');
    await page.keyboard.press('[');
    await page.waitForTimeout(400);

    // P must not toggle privacy while a dialog is open
    await page.keyboard.press('n');
    await page.waitForTimeout(400);
    if ((await dialogCount(page)) !== 1) fail(tag, '"n" did not open add-apps');
    const privacyBefore = await page.getByTestId('privacy-toggle').first().getAttribute('aria-pressed');
    await page.keyboard.press('p');
    const privacyAfter = await page.getByTestId('privacy-toggle').first().getAttribute('aria-pressed');
    if (privacyBefore !== privacyAfter) fail(tag, '"p" toggled privacy behind an open dialog');
    await pressEscapeAndExpect(page, tag, 'n-quickpick', 0);

    // Settings popover with shortcut hints
    await page.getByTestId('settings-trigger').first().click();
    await page.waitForTimeout(300);
    await snap(page, tag, '15-settings');
    await page.keyboard.press('Escape');
  } else {
    await page.locator('button:has-text("卡包"):visible').first().click().catch(() => {});
    await page.waitForTimeout(500);
    await page.getByTestId('mobile-card-more-btn').first().click().catch(() => {});
    await page.waitForTimeout(300);
    await snap(page, tag, '14-mobile-more');
    await page.keyboard.press('Escape');
    // Mobile drawer
    await page.getByTestId('mobile-menu-trigger').first().click().catch(() => {});
    await page.waitForTimeout(400);
    if ((await dialogCount(page)) > 0) {
      await snap(page, tag, '15-mobile-drawer');
      await pressEscapeAndExpect(page, tag, 'drawer', 0);
    }
  }

  await context.close();
}

const browser = await chromium.launch({ executablePath, headless: true });
try {
  for (const kind of Object.keys(VIEWPORTS)) {
    for (const theme of ['dark', 'light']) {
      try {
        await tour(browser, kind, theme);
      } catch (err) {
        fail(`${kind}-${theme}`, `aborted: ${String(err?.message ?? err).split('\n')[0]}`);
      }
    }
  }
} finally {
  await browser.close();
}

const screens = results.length;
console.log(JSON.stringify({ screens, failures }, null, 2));
if (SHOTS) console.log(`Screenshots: ${SHOTS}`);
process.exit(failures.length ? 1 : 0);
