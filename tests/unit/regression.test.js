import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchPlan, normalizeText } from '../../src/shared/config.js';
import { parseTimestampEvidence as parse } from '../../src/core/date-evidence.js';
import { MessengerAdapter } from '../../src/messenger/adapter.js';
import { RunContext } from '../../src/core/cancellation.js';
import { readFileSync } from 'node:fs';
const legacy = readFileSync('legacy/v4.2/first.js', 'utf8')
  .split('const phraseGroups=[')[1]
  .split('];')[0]
  .matchAll(/'([^']+)'/g);
const plan = createSearchPlan('deep');
for (const [, term] of legacy)
  test('v4.2 search remains reachable: ' + term, () => {
    const match = plan.filter((x) => x.normalized === normalizeText(term));
    assert.equal(match.length, 1);
    const custom = createSearchPlan('quick', [' ' + term.toUpperCase() + ' ']);
    assert.equal(custom[0].normalized, match[0].normalized);
    assert.equal(custom.filter((x) => x.normalized === match[0].normalized).length, 1);
  });
for (const [input, h, m] of [
  ['12:00 AM', 0, 0],
  ['12:00 PM', 12, 0],
  ['11:59 PM', 23, 59],
  ['01:02 AM', 1, 2],
  ['19:30', 19, 30],
  ['00:00', 0, 0],
]) {
  test('message clock ' + input, () =>
    assert.equal(
      parse('Message sent January 12, 2021, ' + input + ' by Example').timestamp,
      +new Date(2021, 0, 12, h, m),
    ),
  );
}
for (const [month, days] of [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].entries()) {
  test('calendar month boundary ' + (month + 1), () => {
    const prefix = '2023-' + String(month + 1).padStart(2, '0') + '-';
    assert.equal(parse(prefix + days).timestamp, +new Date(2023, month, days));
    assert.equal(parse(prefix + (days + 1)), null);
  });
}
const a = new MessengerAdapter(null, null);
for (const [left, right, expected] of [
  ['January 1, 2023', 'January 1, 2020', 1],
  ['January 1, 2020', 'January 1, 2023', 0],
  ['unknown', '2020-01-01', 1],
  ['unknown', 'unknown', -1],
  ['12w', '2h', 0],
  ['1y', '2 years ago', 1],
  ['2020-01-01 12:30', '2020-01-01 12:29', 1],
  ['১৩ সেপ্টেম্বর ২০২৫', 'January 1, 2026', 0],
]) {
  test('row order ' + left + ' / ' + right, () => {
    const rows = [left, right].map((textContent) => ({ querySelector: () => ({ textContent }) }));
    assert.equal(rows.indexOf(a.chooseOldestVisibleRow(rows)), expected);
  });
}
for (const operation of ['pause', 'stop', 'route', 'recycled', 'detached']) {
  test('prevent stale click after scroll: ' + operation, async () => {
    let clicks = 0;
    const row = {
      isConnected: true,
      scrollIntoView() {},
      click() {
        clicks++;
      },
    };
    const adapter = new MessengerAdapter(null, null);
    let route = true;
    Object.assign(adapter, {
      isSameConversation: () => route,
      resultRows: () => [row],
      rowFingerprint: () => '1',
      isVisible: () => row.isConnected,
      visibleTimestampEvidence: () => [],
      rowEvidence: () => null,
    });
    const c = new RunContext('synthetic');
    c.wait = async () => {
      if (operation === 'pause') {
        c.pause();
        c.cancel();
      }
      if (operation === 'stop') c.cancel();
      if (operation === 'route') route = false;
      if (operation === 'recycled') adapter.rowFingerprint = () => '2';
      if (operation === 'detached') row.isConnected = false;
    };
    try {
      await adapter.jumpToRow('Hello', row, c, null, 'thread');
    } catch (e) {
      assert.match(e.message, /cancel|changed/i);
    }
    assert.equal(clicks, 0);
  });
}
