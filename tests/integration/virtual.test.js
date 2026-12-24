import { MessengerAdapter } from '../../src/messenger/adapter.js';
import assert from 'node:assert/strict';
import test from 'node:test';
for (const [name, target, expected] of [
  ['earliest', null, 100],
  ['target', 290, 300],
  ['replaced', null, null],
]) {
  test('recycled list restores ' + name, async () => {
    const a = new MessengerAdapter(null, {});
    const pane = { clientHeight: 100, scrollHeight: 300, scrollTop: 0 };
    let bottom = false;
    Object.assign(a, {
      target,
      resultStatus: () => (pane.scrollTop >= 200 ? 'EXHAUSTED' : null),
      currentConversationKey: () => '/t/test',
      isSameConversation: () => true,
      resultPane: () => pane,
      rowFingerprint: (r) => String(r.time),
      rowEvidence: (r) => ({ timestamp: r.time }),
      resultRows: () => {
        if (pane.scrollTop >= 200) bottom = true;
        const time = pane.scrollTop === 0 ? 300 : pane.scrollTop < 180 ? 100 : 500;
        return [
          {
            parentElement: { querySelector: () => null },
            time: bottom && name === 'replaced' ? 800 : time,
          },
        ];
      },
    });
    const rows = await a.loadResults('test', { throwIfCancelled() {}, wait: async () => {} });
    assert(bottom);
    assert.equal(a.chooseOldestVisibleRow(rows)?.time ?? null, expected);
  });
}
