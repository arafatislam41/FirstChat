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
  await settings.selectOption('#searchMode', 'quick');
  await settings.locator('#categories input[value="salam-bn"]').check();
  await settings.locator('button[type=submit]').click();
  await settings.waitForFunction(() => document.querySelector('#status').textContent.includes('saved'));
  await settings.close();
  await page.goto('https://www.messenger.com/t/synthetic');
  console.log('Installed', await browser.browser().version(), pkg.version);
  const click = async (id) => {
    for (let i = 0; i < 40; i++) {
      if (await control(id, true)) return;
      await page.waitForTimeout(100);
    }
    throw Error('Missing button ' + id + ' ' + (await control('status')));
  };
  const launch = async () => {
    await action();
    await page.locator('[data-firstchat-panel]').waitFor({ timeout: 5000 });
  };
  await launch();
  await action();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('[data-firstchat-panel]').count(), 1);
  assert.deepEqual(await page.evaluate(() => queries), []);
  await page.screenshot({ path: 'artifacts/light.png' });
  await click('minimize');
  await page.screenshot({ path: 'artifacts/compact.png' });
  await click('restore');
  await page.locator('[role=log]').evaluate((log) => {
    log.innerHTML =
      '<div><div data-message-id="one">Text</div><div role="button" aria-label="Enter, Message sent 9:15 AM by You: Text"></div></div>';
  });
  await click('counter');
  await click('live');
  await page.waitForTimeout(350);
  console.log('Loaded count', await control('details'));
  assert.match(await control('details'), /1 messages • You 1 · Other 0 .*Unknown 0/);
  assert.deepEqual(await page.evaluate(() => queries), []);
  const openReport = page.context().waitForEvent('page', { timeout: 6000 });
  await click('view-details');
  const report = await openReport;
  await report.waitForLoadState();
  await report.waitForTimeout(450);
  console.log('Report', await report.locator('#status').innerText());
  assert.match(await report.locator('#content').innerText(), /1/);
  const payload = {
    thread_path: 'synthetic',
    messages: Array.from({ length: 40 }, (_, i) => ({
      id: i + 1,
      sender_name: i % 3 ? 'Test A' : 'Test B',
      content: 'synthetic-only',
      timestamp_ms: Date.UTC(2022, 0, i + 1, i % 24),
    })),
  };
  await report.locator('#offline-files').setInputFiles({
    name: 'message_1.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await report.waitForFunction(
    () => document.querySelector('#content')?.innerText.includes('40'),
    null,
    { timeout: 6000 },
  );
  assert(!(await report.locator('body').innerText()).includes('synthetic-only'));
  await report.screenshot({ path: 'artifacts/statistics.png', fullPage: true });
  await report.close();
  await page.bringToFront();
  await click('back-task');
  await click('counter');
  await click('full');
  await page.waitForTimeout(2100);
  assert.match(await control('details'), /1|১/);
  assert.deepEqual(await page.evaluate(() => queries), []);
  await click('stop');
  await click('back-task');
  await click('find');
  await page.waitForFunction(() => queries.length === 1, null, { timeout: 5000 });
  await click('pause');
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => queries.length), 1);
  await click('pause');
  await click('stop');
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => queries.length), 1);
  await page.reload();
  await page.setViewportSize({ width: 960, height: 690 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await launch();
  await page.screenshot({ path: 'artifacts/dark.png' });
  await click('find');
  await page.waitForFunction(() => queries.length === 1, null, { timeout: 5000 });
  await page.evaluate(() => history.pushState({}, '', '/t/other'));
  await page.waitForTimeout(850);
  assert.equal(await page.locator('[data-firstchat-panel]').count(), 0);
  assert.equal(await page.evaluate(() => queries.length), 1);
  await page.goto('https://www.messenger.com/t/synthetic');
  await launch();
  await click('find');
  for (let i = 0; i < 150; i++) {
    const phase = await control('phase');
    if (
      /EARLIEST_ACCESSIBLE_MESSAGE|FIRST_MESSAGE_VERIFIED|STALLED|ERROR|HISTORY_UNAVAILABLE|PARTIAL_RESULT|COMPLETED|BEGINNING_OF_AVAILABLE_HISTORY/.test(
        phase,
      )
    )
      break;
    await page.waitForTimeout(250);
  }
  console.log(
    'Result',
    await control('phase'),
    await control('status'),
    await page.evaluate(() => queries.length),
  );
  assert.match(
    await control('phase'),
    /EARLIEST_ACCESSIBLE_MESSAGE|FIRST_MESSAGE_VERIFIED|COMPLETED|BEGINNING_OF_AVAILABLE_HISTORY/,
  );
  await page.screenshot({ path: 'artifacts/completed.png' });
  assert.match(await page.locator('[role=log] [aria-label]').first().getAttribute('aria-label'), /2021/);
  assert.equal(await page.locator('[contenteditable]').innerText(), '');
  assert.deepEqual(errors, []);
  console.log('Toolbar, settings, search, cancellation, route change passed');
} finally {
  await browser.close();
}
