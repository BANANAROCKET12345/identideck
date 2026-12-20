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
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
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

async function rowOrder(page) {
  return page.$$eval('[data-testid^="binding-row-"]', (els) =>
    els.filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-testid')),
  );
}

async function rowNames(page) {
  return page.$$eval('[data-testid^="binding-row-"]', (els) =>
    els.filter((e) => e.getClientRects().length).map((e) => e.querySelector('span')?.textContent?.trim() ?? ''),
  );
}

async function swipeLeft(page, row) {
  const box = await row.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 30, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(box.x + box.width - 30 - i * 25, y);
  await page.mouse.up();
  await page.waitForTimeout(500);
}

async function interactionChecks(page, tag, kind) {
  // Sort menu: price order should differ from default (demo data has free + paid apps)
  const before = await rowOrder(page);
  await page.getByTestId('sort-menu-trigger').first().click();
  await page.waitForTimeout(250);
  await snap(page, tag, '16-sort-menu');
  await page.getByTestId('sort-option-name').click();
  await page.waitForTimeout(600);
  const names = await rowNames(page);
  const sortedNames = [...names].sort(new Intl.Collator('zh-Hans', { sensitivity: 'base', numeric: true }).compare);
  if (names.join('|') !== sortedNames.join('|')) fail(tag, `name sort is not A–Z by shown name: ${names.join(' / ')}`);
  await snap(page, tag, '17-sorted-by-name');
  // Renewal order must actually reorder the demo rows (soonest renewal first)
  await page.getByTestId('sort-menu-trigger').first().click();
  await page.getByTestId('sort-option-renewal').click();
  await page.waitForTimeout(600);
  if ((await rowOrder(page)).join() === before.join()) fail(tag, 'sort by renewal did not change row order');
  await page.getByTestId('sort-menu-trigger').first().click();
  await page.getByTestId('sort-option-default').click();
  await page.waitForTimeout(500);
  if ((await rowOrder(page)).join() !== before.join()) fail(tag, 'default sort did not restore order');

  // Command actions in search
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000 });
  await page.keyboard.type(tag.endsWith('dark') ? '浅色' : '深色');
  await page.waitForTimeout(250);
  if (!(await page.getByTestId('cmd-action-theme').isVisible())) fail(tag, 'theme command not offered');
  await snap(page, tag, '18-cmd-actions');
  const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (wasDark === isDark) fail(tag, 'theme command did not toggle theme');
  await snap(page, tag, '19-after-theme-command');
  // switch back so the rest of the tour stays in the requested theme
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000 });
  await page.keyboard.type('theme');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const backDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (backDark !== tag.endsWith('dark')) fail(tag, 'reopening search right after a command did not run the second command: ' + JSON.stringify(await page.evaluate(() => ({ inputs: [...document.querySelectorAll('[role=dialog] input')].map((i) => i.value), dialogs: document.querySelectorAll('[role=dialog]').length, inert: [...document.querySelectorAll('[role=dialog]')].map((d) => d.hasAttribute('inert')), active: document.activeElement?.tagName, text: document.querySelector('[role=dialog]')?.innerText.slice(0, 200) }))));
  let left = 1;
  for (let i = 0; i < 15 && left; i += 1) {
    left = await dialogCount(page);
    if (left) await page.waitForTimeout(100);
  }
  if (left) fail(tag, 'search still open after running a command');

  const firstRow = page.locator('[data-testid^="binding-row-"]:visible').first();
  const rowId = (await firstRow.getAttribute('data-testid')).replace('binding-row-', '');
  if (kind === 'desktop') {
    // Right-click context menu
    await firstRow.click({ button: 'right' });
    await page.waitForTimeout(250);
    if (!(await page.getByTestId('row-context-menu').isVisible())) fail(tag, 'context menu did not open');
    await snap(page, tag, '20-context-menu');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if (await page.getByTestId('row-context-menu').isVisible().catch(() => false)) fail(tag, 'context menu did not close on Escape');
    // Keyboard: Shift+F10 opens it from the focused row, Edit opens the editor
    await firstRow.focus();
    await page.keyboard.press('Shift+F10');
    await page.waitForTimeout(250);
    await page.getByTestId('row-menu-edit').click();
    await page.waitForTimeout(500);
    if ((await dialogCount(page)) !== 1) fail(tag, 'menu Edit did not open the editor');
    await pressEscapeAndExpect(page, tag, 'menu-edit', 0);
  } else {
    const shownName = (await rowNames(page))[0];
    // Swipe left, then a tap elsewhere must close it again
    await swipeLeft(page, firstRow);
    if (!(await page.getByTestId(`swipe-${rowId}`).getAttribute('data-swipe-open'))) fail(tag, 'swipe did not reveal actions');
    await page.getByTestId('sort-menu-trigger').first().boundingBox().then((b) => page.mouse.click(b.x - 120, b.y + b.height / 2));
    await page.waitForTimeout(400);
    if (await page.getByTestId(`swipe-${rowId}`).getAttribute('data-swipe-open')) fail(tag, 'tap elsewhere did not close the swiped row');
    // Swipe again and delete
    await swipeLeft(page, firstRow);
    const open = await page.getByTestId(`swipe-${rowId}`).getAttribute('data-swipe-open');
    await snap(page, tag, '20-swipe-actions');
    if (!open) {
      fail(tag, 'swipe did not reveal actions');
      return;
    }
    await page.getByTestId(`swipe-${rowId}-delete`).click();
    await page.waitForTimeout(500);
    if (!(await page.getByTestId('undo-toast').isVisible().catch(() => false))) fail(tag, 'delete via swipe showed no undo toast');
    else if (!(await page.getByTestId('undo-toast').innerText()).includes(shownName)) fail(tag, `undo toast does not name the row as shown ("${shownName}")`);
    await snap(page, tag, '21-swipe-deleted-undo');
    await page.getByTestId('undo-restore-btn').click();
    await page.waitForTimeout(500);
    if (!(await page.getByTestId(`binding-row-${rowId}`).isVisible().catch(() => false))) fail(tag, 'undo did not restore the swiped row');
  }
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

/** "Add to calendar" in the overview downloads a real .ics without private fields. */
async function calendarExportCheck(page, tag) {
  const btn = page.getByTestId('export-renewal-calendar');
  await btn.scrollIntoViewIfNeeded();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), btn.click()]);
  if (download.suggestedFilename() !== 'identideck-renewals.ics') {
    fail(tag, `calendar: unexpected file name ${download.suggestedFilename()}`);
  }
  const ics = readFileSync(await download.path(), 'utf8');
  const events = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
  if (!ics.startsWith('BEGIN:VCALENDAR\r\n') || events < 4) fail(tag, `calendar: bad file (${events} events)`);
  if (/roy\.dev|@gmail|4829/.test(ics)) fail(tag, 'calendar: leaked an account name or card number');
  await page.waitForTimeout(150);
  const label = await btn.innerText();
  if (!/已导出|Exported/.test(label)) fail(tag, `calendar: no inline confirmation (${label})`);
  await snap(page, tag, '06b-calendar-exported');
}

/** Add a free trial through the real editor, then see it on the row (and the desktop timeline). */
async function trialAndTimelineChecks(page, tag, kind) {
  const id = 'demo-bind-claude';
  await page.getByTestId(`binding-row-${id}`).click();
  await page.getByTestId(`binding-edit-${id}`).click();
  await page.getByTestId('sub-trial-toggle').click();
  const trialEnd = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await page.getByTestId('sub-trial-input').fill(trialEnd);
  await page.getByTestId('sub-trial-input').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await snap(page, tag, '06c-trial-editor');
  await page.getByTestId('quick-pick-confirm-btn').click();
  await page.waitForTimeout(700);
  const hint = await page.getByTestId(`renewal-hint-${id}`).innerText().catch(() => '');
  if (!/试用剩2天|Trial 2d/.test(hint)) fail(tag, `trial: row hint is "${hint}"`);
  await page.getByTestId(`binding-row-${id}`).scrollIntoViewIfNeeded();
  await snap(page, tag, '06d-trial-row');

  const timeline = page.getByTestId('renewal-timeline');
  if (kind !== 'desktop') {
    if (await timeline.count()) fail(tag, 'timeline: should be desktop only');
    return;
  }
  if (!(await timeline.isVisible().catch(() => false))) {
    fail(tag, 'timeline: not shown on desktop');
    return;
  }
  const trialChip = await page.getByTestId(`timeline-item-${id}`).innerText().catch(() => '');
  if (!/试用剩2天|Trial 2d/.test(trialChip)) fail(tag, `timeline: trial chip is "${trialChip}"`);
  // Labels must not overlap each other.
  const overlaps = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('[data-testid^="timeline-item-"]')].map((el) => el.getBoundingClientRect());
    let n = 0;
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i], b = boxes[j];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n += 1;
      }
    return n;
  });
  if (overlaps) fail(tag, `timeline: ${overlaps} overlapping labels`);
  await timeline.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await snap(page, tag, '06e-timeline');
  // A chip on another card switches to that card and reveals the row.
  await page.getByTestId('timeline-item-demo-bind-spotify').click().catch(() => fail(tag, 'timeline: no Spotify chip'));
  await page.waitForTimeout(900);
  if (!(await page.getByTestId('binding-drawer-demo-bind-spotify').isVisible().catch(() => false))) {
    fail(tag, 'timeline: clicking a chip did not reveal its row');
  }
  await snap(page, tag, '06f-timeline-jump');
  await page.keyboard.press('[');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

/**
 * New user: clear the demo, pick an app in search before any card exists, add a
 * card, and land straight in binding that app (the pick used to be forgotten).
 */
async function emptyStateJourney(browser, kind, theme) {
  const tag = `${kind}-${theme}-new-user`;
  const context = await browser.newContext({ ...VIEWPORTS[kind], colorScheme: theme });
  await context.addInitScript((t) => {
    localStorage.setItem('identideck_theme', t);
    sessionStorage.setItem('identideck_vibe_intro_seen_v1', '1');
  }, theme);
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') fail(tag, `console: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => fail(tag, `pageerror: ${e.message.slice(0, 200)}`));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByTestId('clear-demo-btn').click();
  await page.getByTestId('clear-demo-btn').click();
  await page.waitForTimeout(500);
  await snap(page, tag, '01-empty');

  if (kind === 'desktop') {
    await page.keyboard.press('Control+k');
  } else {
    await page.locator('button:has-text("搜索"):visible').first().click();
  }
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000, polling: 50 });
  await page.keyboard.type('netflix');
  await page.waitForTimeout(250);
  await page.locator('[role="dialog"] button:has-text("绑定"), [role="dialog"] button:has-text("Bind")').first().click();
  await page.waitForTimeout(500);
  await page.locator('#identity-label-input').fill('我的邮箱');
  await page.locator('#identity-identifier-input').fill('me@example.com');
  await snap(page, tag, '02-add-card');
  await page.getByTestId('save-identity-btn').click();
  await page.waitForTimeout(800);
  const continued = await page.getByTestId('quick-pick-confirm-btn').isVisible().catch(() => false);
  const mentionsNetflix = await page.locator('[role="dialog"]:visible').filter({ hasText: /Netflix/ }).count();
  if (!continued || !mentionsNetflix) fail(tag, 'new user: picking an app before adding a card was forgotten');
  await snap(page, tag, '03-continues-to-bind');
  await page.getByTestId('quick-pick-confirm-btn').click();
  await page.waitForTimeout(700);
  if (!(await page.locator('[data-testid^="binding-row-"]').filter({ hasText: /Netflix/ }).count())) {
    fail(tag, 'new user: Netflix was not bound to the new card');
  }
  await snap(page, tag, '04-first-app');
  await context.close();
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
  const focusedInside = await page
    .waitForFunction(() => !!document.activeElement?.closest('[role="dialog"]:not([inert])'), null, { timeout: 1500, polling: 50 })
    .then(() => true, () => false);
  if (!focusedInside) fail(tag, 'quick pick: focus did not move into the dialog on first open');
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
  await page.waitForTimeout(800);
  if (await page.getByTestId('subscription-overview-modal').isVisible().catch(() => false)) {
    await snap(page, tag, '06-subscriptions');
    await calendarExportCheck(page, tag);
    await pressEscapeAndExpect(page, tag, 'subscriptions', 0);
  } else {
    fail(tag, 'subscription overview did not open');
  }

  await trialAndTimelineChecks(page, tag, kind);

  // Search
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.waitForFunction(() => document.activeElement?.tagName === 'INPUT', null, { timeout: 3000 });
  await page.keyboard.type('net');
  await page.waitForTimeout(200);
  await snap(page, tag, '07-search');
  await pressEscapeAndExpect(page, tag, 'search', 0);

  // Sync / backup, both tabs (opened via Settings popover since TopBar status pill hides when online idle)
  await page.getByTestId('settings-trigger').first().click();
  const settingsPopover = page.getByTestId('settings-popover');
  await settingsPopover.waitFor({ state: 'visible', timeout: 3000 });
  await settingsPopover
    .getByRole('button', { name: /加密同步与 JSON 备份|Encrypted Sync & Backup/ })
    .click();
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

    await interactionChecks(page, tag, kind);

    // Settings popover with shortcut hints
    await page.getByTestId('settings-trigger').first().click();
    await page.waitForTimeout(300);
    await snap(page, tag, '15-settings');
    await page.keyboard.press('Escape');
  } else {
    await page.locator('button:has-text("卡包"):visible').first().click().catch(() => {});
    await page.waitForTimeout(500);
    await interactionChecks(page, tag, kind);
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
        fail(`${kind}-${theme}`, `aborted: ${String(err?.message ?? err).split('\n').slice(0, 12).join(' | ')}`);
      }
      try {
        await emptyStateJourney(browser, kind, theme);
      } catch (err) {
        fail(`${kind}-${theme}-new-user`, `aborted: ${String(err?.message ?? err).split('\n').slice(0, 12).join(' | ')}`);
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
