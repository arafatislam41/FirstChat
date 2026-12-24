import test from 'node:test';
import assert from 'node:assert/strict';

import { FirstChatRunner } from '../../src/engine/runner.js';
import { HISTORY_RESULT } from '../../src/core/history-detector.js';
import { RunContext, RunCancelledError } from '../../src/core/cancellation.js';

class SyntheticMessengerAdapter {
  constructor() {
    this.window = { getComputedStyle: () => ({ flexDirection: 'column' }) };
    this.container = { clientHeight: 300, scrollHeight: 1000, scrollTop: 80 };
    this.calls = [];
  }
  currentConversationKey() {
    return '/t/synthetic';
  }
  isSameConversation(key) {
    return key === '/t/synthetic';
  }
  transcript() {
    return {};
  }
  async prepareSearch(context, key) {
    context.wait = async () => {};
    return this.isSameConversation(key);
  }
  findSearchInput() {
    return {};
  }
  setSearchValue(_field, keyword, _context, key) {
    assert.equal(key, '/t/synthetic');
    this.calls.push(['search', keyword]);
  }
  async loadResults(keyword, _context, onProgress) {
    onProgress?.({ discovered: 1 });
    this.lastLoadStatus = 'EXHAUSTED';
    return [{ keyword }];
  }
  chooseOldestVisibleRow(rows) {
    return rows[0] || null;
  }
  rowFingerprint(row) {
    return `synthetic:${row.keyword}`;
  }
  async jumpToRow(keyword, _row, _context, expected, key) {
    assert.equal(key, '/t/synthetic');
    const index = this.calls
      .filter((call) => call[0] === 'search')
      .findIndex((call) => call[1] === keyword);
    return {
      fingerprint: `synthetic:${keyword}`,
      evidence: expected || {
        timestamp: 1_700_000_000_000 - Math.max(index, 0) * 1000,
        precision: 4,
        confidence: 'EXACT',
        source: 'fixture',
      },
      exactMatch: true,
    };
  }
  messageScroller() {
    return this.container;
  }
  sampleHistory() {
    return {
      atBoundary: true,
      noLoading: true,
      earliestTimestamp: {
        timestamp: 1_600_000_000_000,
        precision: 4,
        confidence: 'EXACT',
        source: 'fixture',
      },
      encryptionNotice: true,
      profileHeader: true,
    };
  }
}

test('runner keeps conversation isolation, ranks candidates, and returns verified available-history boundary', async () => {
  const updates = [];
  const adapter = new SyntheticMessengerAdapter();
  const runner = new FirstChatRunner(adapter, { searchMode: 'quick' }, (update) => updates.push(update));
  const result = await runner.run();
  assert.equal(result.category, HISTORY_RESULT.EARLIEST_ACCESSIBLE_MESSAGE);
  assert.equal(result.confidence, 'high');
  assert.ok(adapter.calls.length > 0);
  assert.ok(updates.some((update) => update.state === 'RANKING'));
  assert.ok(updates.some((update) => update.state === 'COMPLETED'));
});

test('cancelling a paused context rejects pending work without a delayed action', async () => {
  const context = new RunContext('fixture');
  context.pause();
  const waiting = context.wait(1000);
  context.cancel('fixture stop');
  await assert.rejects(waiting, RunCancelledError);
});

test('a stalled keyword remains pending until an explicit skip', async () => {
  const adapter = new SyntheticMessengerAdapter();
  const updates = [];
  let loads = 0;
  adapter.loadResults = async (keyword, _context, onProgress) => {
    loads += 1;
    onProgress?.({ discovered: 0 });
    if (loads === 1) {
      adapter.lastLoadStatus = 'STALLED';
      return [];
    }
    adapter.lastLoadStatus = 'EXHAUSTED';
    return [{ keyword }];
  };
  const runner = new FirstChatRunner(adapter, { searchMode: 'quick' }, (update) => updates.push(update));
  const pending = runner.run();
  for (let tick = 0; tick < 20 && !updates.some((update) => update.state === 'STALLED'); tick += 1)
    await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(loads, 1, 'must not advance while the first keyword is stalled');
  assert.ok(updates.some((update) => update.state === 'STALLED'));
  runner.skip();
  await pending;
  assert.ok(loads > 1, 'moves to the next keyword only after explicit skip');
});
