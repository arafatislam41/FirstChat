import { chromium } from 'playwright';
import { unzipSync } from 'fflate';
import { readFileSync as read, writeFileSync as write, mkdtempSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import assert from 'node:assert/strict';
import pkg from '../../package.json' with { type: 'json' };
const dir = mkdtempSync(join(process.cwd(), 'artifacts', 'unpacked-'));
for (const [file, data] of Object.entries(
  unzipSync(read('artifacts/FirstChat-v' + pkg.version + '.zip')),
)) {
  assert(/^[a-zA-Z0-9_./-]+$/.test(file) && !file.includes('..') && !file.startsWith('/'));
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  write(join(dir, file), data);
}
const browser = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  serviceWorkers: 'allow',
  args: [
    '--enable-unsafe-extension-debugging',
    '--disable-extensions-except=' + dir,
    '--load-extension=' + dir,
    '--disable-background-networking',
  ],
});
try {
  const worker =
    browser.serviceWorkers()[0] || (await browser.waitForEvent('serviceworker', { timeout: 10000 }));
  const id = new URL(worker.url()).host;
  const errors = [];
  browser.on('weberror', (e) => errors.push(e.error().message));
  const page = browser.pages()[0];
  await browser.route(/^https?:/, (r) =>
    r.request().url() === 'https://www.messenger.com/t/synthetic'
      ? r.fulfill({ path: 'tests/fixtures/chat.html', contentType: 'text/html' })
      : r.abort(),
  );
  const cdp = await browser.newCDPSession(page);
  const { targetInfo } = await cdp.send('Target.getTargetInfo');
  const browserSession = await browser.browser().newBrowserCDPSession();
  const action = async () => {
    const { targetInfos } = await browserSession.send('Target.getTargets', {
      filter: [{ type: 'tab' }],
    });
    assert.equal(targetInfos.length, 1);
    await browserSession.send('Extensions.triggerAction', { id, targetId: targetInfos[0].targetId });
  };
  async function control(name, click = false) {
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
    function panel(node) {
      if (node.attributes?.includes('data-firstchat-panel')) return node.shadowRoots?.[0];
      for (const child of node.children || []) {
        const result = panel(child);
        if (result) return result;
      }
    }
    const shadow = panel(root);
    if (!shadow) return null;
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: shadow.nodeId,
      selector: '#' + name,
    });
    if (!nodeId) return null;
    const { object } = await cdp.send('DOM.resolveNode', { nodeId });
    const { result } = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: click
        ? 'function(){if(this.offsetWidth){this.click();return true}return false}'
        : 'function(){return this.textContent}',
      returnByValue: true,
    });
    return result.value;
  }
  const settings = await browser.newPage();
  await settings.goto('chrome-extension://' + id + '/settings.html');
  await settings.locator('select').first().waitFor({ timeout: 5000 });
  assert((await settings.locator('#categories input').count()) > 0);
  await settings.screenshot({ path: 'artifacts/settings.png', fullPage: true });
  await settings.selectOption('#theme', 'dark');
  await settings.locator('button[type=submit]').click({ timeout: 3000 });
  await settings.waitForFunction(
    () => document.querySelector('#status').textContent.includes('saved'),
    null,
    { timeout: 3000 },
  );
  await settings.reload();
  await settings.waitForFunction(() => document.querySelector('#theme').value === 'dark');
  await settings.click('#reset-settings');
  await settings.waitForFunction(() => document.querySelector('#theme').value === 'system');
  await settings.close();
  await page.goto('https://www.messenger.com/t/synthetic');
  console.log('Installed', await browser.browser().version(), pkg.version);
  await action();
  await page.waitForFunction(() => window.queries.length > 0, null, { timeout: 8000 });
  console.log('Search started');
  await page.screenshot({ path: 'artifacts/light.png' });
  assert(await control('pause', true));
  assert(await control('minimize', true));
  await page.screenshot({ path: 'artifacts/compact.png' });
  assert(await control('restore', true));
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => queries.length), 1);
  assert(await control('pause', true));
  await action();
  const count = await page.evaluate(() => queries.length);
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => queries.length), count);
  assert.equal(await page.locator('[contenteditable]').innerText(), '');
  await page.setViewportSize({ width: 960, height: 690 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await action();
  await page.waitForFunction((n) => queries.length > n, count, { timeout: 8000 });
  await page.screenshot({ path: 'artifacts/dark.png' });
  await page.evaluate(() => history.pushState({}, '', '/t/other'));
  await page.waitForTimeout(800);
  const stopped = await page.evaluate(() => queries.length);
  await page.waitForTimeout(2200);
  assert.equal(await page.evaluate(() => queries.length), stopped);
  await page.goto('https://www.messenger.com/t/synthetic');
  await action();
  let jumped = false;
  for (let i = 0; i < 70; i++) {
    if (await control('jump', true)) {
      jumped = true;
      break;
    }
    await page.waitForTimeout(250);
  }
  console.log('Jump', await control('phase'), await control('status'));
  for (let i = 0; i < 100; i++) {
    if (
      (await control('start', false)) &&
      !/SCROLLING|SEARCHING|VERIFYING|LOADING|RANKING|PREPARING|INITIALIZING/.test(
        await control('phase'),
      )
    )
      break;
    await page.waitForTimeout(250);
  }
  assert(jumped);
  assert.equal(await control('phase'), 'BEGINNING_OF_AVAILABLE_HISTORY');
  console.log('Result', await control('phase'), await control('status'));
  await page.screenshot({ path: 'artifacts/completed.png' });
  assert.match(await page.locator('[role=log] [aria-label]').first().getAttribute('aria-label'), /2021/);
  assert.deepEqual(errors, []);
  console.log('Toolbar, settings, search, cancellation, route change passed');
} finally {
  await browser.close();
}
