import test from 'node:test';
import assert from 'node:assert/strict';
import { overlap, LiveScan } from '../../src/live/scan.js';
import { analyzeExportFiles } from '../../src/analytics/offline-json.js';
for (const [a, b, n] of [
  ['abc', 'zab', 2],
  ['aaa', 'aaaa', 3],
  ['abc', 'abc', 3],
  ['abc', 'zzz', 0],
  ['aba', 'aaba', 3],
  ['', 'abc', 0],
])
  test('batch alignment ' + a + ' ' + b, () => assert.equal(overlap([...a], [...b]), n));
function fixture(reverse = false) {
  const items = Array.from({ length: 10 }, (_, i) => ({
    parentElement: null,
    closest: () => false,
    getClientRects: () => [1],
    getAttribute: (k) => ({ 'data-message-id': String(i), 'data-sender': i % 2 ? 'You' : null })[k],
    querySelector: () => null,
    innerText: 'Hi',
  }));
  const log = {
    isConnected: true,
    scrollHeight: 400,
    clientHeight: 100,
    scrollTop: reverse ? 0 : 300,
    contains: () => true,
    querySelector: () => null,
    querySelectorAll: () => {
      const start = Math.floor((log.scrollTop + (reverse ? 300 : 0)) / 50);
      return items.slice(start, start + 4);
    },
  };
  const adapter = {
    document: {},
    currentConversationKey: () => '/test',
    isSameConversation: () => true,
    window: {
      navigator: { onLine: true },
      getComputedStyle: () => ({ flexDirection: reverse ? 'column-reverse' : 'column' }),
    },
    transcript: () => log,
    messageScroller: () => log,
    sampleHistory: () => ({
      atBoundary: true,
      noLoading: true,
      profileHeader: true,
      earliestTimestamp: { timestamp: 1 },
    }),
  };
  return adapter;
}
for (const reverse of [true, false])
  for (const mode of ['live', 'full'])
    test('count ' + mode + ' reverse=' + reverse, async () => {
      const scan = new LiveScan(fixture(reverse), mode, () => {});
      scan.context.wait = async () => {};
      const { snapshot: s } = await scan.run();
      assert.equal(s.totalMessages, mode === 'live' ? 4 : 10);
      assert.equal(s.myMessages, s.totalMessages / 2);
      assert.equal(s.unknownMessages, s.totalMessages / 2);
      assert.match(s.coverage, /Partial/);
    });
test('large real File parses in streaming mode', async () => {
  const messages = Array.from({ length: 20000 }, (_, i) => ({
    sender_name: 'আমি',
    message_id: i + 1,
    content: 'হাই হাই হাই',
  }));
  const file = new File([JSON.stringify({ thread_path: 'test', messages })], 'message_1.json');
  assert(file.size > 1048576);
  const result = await analyzeExportFiles([file], { selfSenderKey: 'আমি' });
  assert.equal(result.myMessages, 20000);
  assert(!JSON.stringify(result).includes('হাই'));
});
