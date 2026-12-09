import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { root } from './test-harness.mjs';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5173';
const executablePath =
  process.env.TEST_BROWSER_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync);
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
mkdirSync(root + 'docs/validation', { recursive: true });
const checks = [];
function pass(message) {
  checks.push(message);
  console.log('PASS ' + message);
}
try {
  await page.goto(base);
  await page.getByRole('heading', { name: 'Take the grid.' }).waitFor();
  const cyan = page.getByRole('button', { name: 'Volt Cyan', exact: true });
  await cyan.click();
  assert.equal(await cyan.getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Apex Yellow', exact: true }).click();
  const openWheel = page.getByRole('button', { name: 'Open Wheel', exact: true });
  const openWheelFile = page.waitForResponse((response) =>
    response.url().endsWith('/models/open-wheel.glb'),
  );
  await openWheel.click();
  const modelResponse = await openWheelFile;
  assert.ok(modelResponse.ok());
  assert.equal((await modelResponse.body()).subarray(0, 4).toString(), 'glTF');
  assert.equal(await openWheel.getAttribute('aria-pressed'), 'true');
  await page.locator('.podium-row').first().waitFor();
  await page.getByRole('button', { name: 'Watch race cinematic' }).click();
  const reel = page.getByRole('dialog', { name: 'Alpine race cinematic' });
  await reel.getByRole('img', { name: 'Starting lights' }).waitFor();
  await reel.getByRole('button', { name: 'Next shot' }).click();
  await reel.getByRole('img', { name: 'Tunnel exit' }).waitFor();
  assert.ok(
    await reel.getByRole('img', { name: 'Tunnel exit' }).evaluate(async (image) => {
      await image.decode();
      return image.naturalWidth > 0;
    }),
  );
  await reel.getByRole('button', { name: 'Close cinematic' }).click();
  await reel.waitFor({ state: 'hidden' });
  await page.waitForTimeout(700);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    false,
  );
  await page.screenshot({ path: root + 'docs/validation/home-desktop.png', fullPage: true });
  pass('desktop arena loads real leaderboard and fits viewport');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('Email address').fill('neha@demo.com');
  await page.getByLabel('Password', { exact: true }).fill('DemoRace@123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await page.locator('.user-pill').waitFor();
  pass('sign in through the UI');
  await page.getByRole('link', { name: 'My stats' }).click();
  await page.locator('.profile-chart').waitFor();
  await page.locator('.heatmap').waitFor();
  await page.screenshot({ path: root + 'docs/validation/profile-desktop.png', fullPage: true });
  pass('profile charts, history, and keyboard heatmap render');
  await page.getByRole('link', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: 'Start practice' }).waitFor();
  await page.getByRole('button', { name: 'The fastest run' }).click();
  await page.getByRole('button', { name: 'Start practice' }).click();
  await page.locator('.countdown-panel').waitFor();
  const countdownFilm = page.locator('.starting-film img');
  await countdownFilm.waitFor();
  assert.ok(
    await countdownFilm.evaluate(async (image) => {
      await image.decode();
      return (
        image.naturalWidth > 0 && image.getBoundingClientRect().height >= window.innerHeight - 2
      );
    }),
  );
  assert.match(await countdownFilm.getAttribute('src'), /alpine-launch\.webp$/);
  await page.screenshot({ path: root + 'docs/validation/cinematic-countdown.png' });
  await page.locator('.typing-input:enabled').waitFor({ timeout: 12000 });
  await page.evaluate(() => {
    window.cinematicMilestones = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.matches('.race-film')) continue;
          const entry = { scene: node.dataset.scene, loaded: false };
          window.cinematicMilestones.push(entry);
          node
            .querySelector('img')
            .decode()
            .then(() => {
              entry.loaded = true;
            })
            .catch(() => {});
        }
      }
    });
    observer.observe(document.querySelector('.track-panel'), { childList: true, subtree: true });
  });
  assert.equal(await page.locator('.header').isVisible(), false);
  const camera = page.locator('.camera-toggle[aria-pressed]');
  if (await camera.isVisible()) {
    const scenery = page.getByRole('button', { name: 'Change race scenery' });
    await scenery.click();
    await page.locator('.sector-hud strong').filter({ hasText: 'APEX CIRCUIT' }).waitFor();
    await scenery.click();
    await page.locator('.sector-hud strong').filter({ hasText: 'ALPINE PASS' }).waitFor();
    await camera.click();
    assert.equal(await camera.getAttribute('aria-pressed'), 'true');
    await camera.click();
    assert.equal(await camera.getAttribute('aria-pressed'), 'false');
  }
  const text = (await page.locator('.typing-view .letter').allTextContents()).join('');
  assert.ok(text.length >= 80);
  await page.locator('.typing-input').focus();
  await page.keyboard.type('~');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(text.slice(0, 40), { delay: 110 });
  await page.screenshot({ path: root + 'docs/validation/race-desktop.png', fullPage: true });
  assert.ok((await page.locator('.sector-hud b').innerText()) !== '0%');
  await page.setViewportSize({ width: 390, height: 820 });
  const lineStart = await page.locator('.typing-view .letter').evaluateAll((letters) => {
    const rows = [...new Set(letters.map((letter) => letter.getBoundingClientRect().top))];
    const nextRow = rows.find(
      (row, index) =>
        index > 1 && letters.findIndex((letter) => letter.getBoundingClientRect().top === row) > 40,
    );
    return letters.findIndex((letter) => letter.getBoundingClientRect().top === nextRow);
  });
  assert.ok(lineStart > 40 && lineStart < text.length);
  const caretVisible = () =>
    page.locator('.typing-view').evaluate((viewport) => {
      const caret = viewport.querySelector('[data-caret]').getBoundingClientRect();
      const box = viewport.getBoundingClientRect();
      return viewport.scrollTop > 0 && caret.top >= box.top - 1 && caret.bottom <= box.bottom + 1;
    });
  await page.keyboard.type(text.slice(40, lineStart), { delay: 110 });
  await page.waitForFunction(async () => {
    const view = document.querySelector('.typing-view');
    return view && view.scrollTop > 1;
  });
  await page.keyboard.press('Backspace');
  await page.keyboard.type(text[lineStart - 1], { delay: 110 });
  await page.waitForFunction(() => {
    const view = document.querySelector('.typing-view');
    const caret = view?.querySelector('[data-caret]')?.getBoundingClientRect();
    const box = view?.getBoundingClientRect();
    return (
      view?.scrollTop > 0 && caret && caret.top >= box.top - 1 && caret.bottom <= box.bottom + 1
    );
  });
  assert.ok(await caretVisible());
  pass('wrapped passage scrolls and keeps the caret visible after backspace');
  await page.screenshot({ path: root + 'docs/validation/race-wrap-mobile.png' });
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.keyboard.type(text.slice(lineStart), { delay: 110 });
  await page.locator('.results').waitFor({ timeout: 15000 });
  await page.waitForFunction(
    () =>
      window.cinematicMilestones.length === 1 &&
      window.cinematicMilestones.every((entry) => entry.loaded),
  );
  assert.deepEqual(
    await page.evaluate(() => window.cinematicMilestones.map((entry) => entry.scene)),
    ['finish'],
  );
  pass('live track stays visible while typing and the finish cut loads above results');
  await page.locator('.verified-note').waitFor();
  await page.locator('.race-medal').waitFor();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.result-kpis').innerText()).includes('ACCURACY'));
  await page.screenshot({ path: root + 'docs/validation/results-desktop.png', fullPage: true });
  pass('practice countdown, real typing, correction, ghost, and verified result');
  await page.getByRole('link', { name: 'View saved session' }).click();
  await page.locator('.session-run-card').waitFor();
  assert.equal(await page.locator('.session-run-card').count(), 1);
  const savedSessionUrl = page.url();
  await page.reload();
  await page.locator('.session-run-card').waitFor();
  assert.equal(page.url(), savedSessionUrl);
  await page.locator('.session-history tbody .session-checkbox').nth(1).check();
  await page.locator('.session-comparison .run-1').waitFor();
  assert.equal(await page.locator('.session-run-card').count(), 2);
  await page.screenshot({ path: root + 'docs/validation/sessions-desktop.png', fullPage: true });
  const filtered = page.waitForResponse(
    (response) =>
      response.url().includes('/users/me/sessions?') && response.url().includes('type=practice'),
  );
  await page.getByLabel('Session race type').selectOption('practice');
  await (await filtered).finished();
  await page.locator('.session-history tbody tr').first().waitFor();
  for (const row of await page.locator('.session-history tbody tr').allTextContents())
    assert.ok(row.includes('Practice'));
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({ path: root + 'docs/validation/sessions-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1080 });
  pass(
    'new race is saved in Sessions, survives reload, compares two runs, filters practice, and fits 360px',
  );
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Paper', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'paper');
  await page.getByRole('button', { name: 'Carbon', exact: true }).click();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  pass('theme preferences work');
  const mobile = await browser.newContext({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  const phone = await mobile.newPage();
  phone.on('pageerror', (e) => errors.push(e.message));
  for (const path of [
    '/',
    '/leaderboard',
    '/u/neha',
    '/room/new',
    '/practice',
    '/texts/submit',
    '/sessions',
  ]) {
    await phone.goto(base + path);
    await phone.locator('.page').waitFor();
    await phone.waitForTimeout(300);
    assert.equal(
      await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      false,
      'Mobile overflow at ' + path,
    );
  }
  await phone.goto(base);
  await phone.locator('.podium-row').first().waitFor();
  await phone.screenshot({ path: root + 'docs/validation/home-mobile.png', fullPage: true });
  await mobile.close();
  pass('360px layouts fit for arena, leaderboard, profile, create room, practice, submission');
  await page.goto(base);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('Email address').fill('admin@demo.com');
  await page.getByLabel('Password', { exact: true }).fill('DemoRace@123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await page.getByRole('heading', { name: 'Keep the track fair.' }).waitFor();
  await page.getByRole('button', { name: 'Replay', exact: true }).first().click();
  await page.locator('.replay-controls').waitFor();
  await page.getByRole('button', { name: 'Play replay' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: root + 'docs/validation/admin-replay.png', fullPage: true });
  await page.getByRole('button', { name: 'Pause replay' }).waitFor();
  pass('admin opens and plays stored keystroke replay');
  assert.deepEqual(errors, []);
  pass('no browser runtime errors');
  writeFileSync(
    root + 'docs/validation/browser-result.json',
    JSON.stringify({ date: new Date().toISOString(), checks, errors }, null, 2) + '\n',
  );
} finally {
  await browser.close();
}

