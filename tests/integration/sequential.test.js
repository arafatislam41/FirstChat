import test from 'node:test';
import assert from 'node:assert/strict';
import { traverse } from '../../src/messenger/traverse.js';
function fixture(size, config = {}) {
  let tick = 0,
    elapsed = 0,
    max = 0;
  const pane = { clientHeight: 100, scrollHeight: Math.ceil(size / 50) * 75 + 25, scrollTop: 0 };
  const a = {
    window: {},
    currentConversationKey: () => '/t/test',
    isSameConversation: () => true,
    inspect: () => config.status?.(tick) ?? { end: true },
    resultRows() {
      if (tick < (config.delay || 0) || config.empty?.includes(tick)) return [];
      const offset = Math.round(pane.scrollTop / 75) * 50;
      return Array.from({ length: Math.min(50, size - offset) }, (_, i) => ({ id: i + offset }));
    },
    resultPane: () => pane,
    rowEvidence: (r) => ({ timestamp: size - r.id }),
    rowFingerprint: (r) => String(r.id),
  };
  const ctx = {
    throwIfCancelled() {
      if (config.cancel === tick) throw Error('stop');
    },
    wait: async (ms) => {
      elapsed += ms;
      tick++;
    },
  };
  return {
    a,
    run: () =>
      traverse(a, 'hello', ctx, (p) => {
        max = Math.max(max, p.discovered);
      }),
    get: () => ({ tick, elapsed, max }),
  };
}
for (const size of [1, 100, 5000])
  test('process ' + size + ' rows with end marker at actual bottom', async () => {
    const f = fixture(size);
    const rows = await f.run();
    assert.equal(f.a.lastLoadStatus, 'EXHAUSTED');
    assert.equal(f.get().max, size);
    assert.equal(rows.at(-1).id, size - 1);
    if (size > 2000) assert(f.get().tick > 30);
  });
test('delayed empty DOM past four seconds', async () => {
  const f = fixture(1, { delay: 12 });
  await f.run();
  assert(f.get().elapsed > 4000);
  assert.equal(f.a.lastLoadStatus, 'EXHAUSTED');
});
test('temporary disappearance', async () => {
  const f = fixture(100, { empty: [1, 2, 3] });
  await f.run();
  assert.equal(f.get().max, 100);
});
test('late spinner defers exhaustion', async () => {
  const f = fixture(1, { status: (t) => ({ busy: t >= 2 && t < 10, end: true }) });
  await f.run();
  assert(f.get().tick >= 13);
});
for (const [name, status, size, expected] of [
  ['explicit zero', { zero: true }, 0, 'NO_RESULTS'],
  ['temporary blank', {}, 0, 'STALLED'],
  ['detached input', { missing: true }, 1, 'STALLED'],
  ['still busy', { busy: true, zero: true }, 0, 'STALLED'],
  ['no further evidence', {}, 1, 'STALLED'],
  ['disabled older button', { older: { disabled: true } }, 1, 'EXHAUSTED'],
]) {
  test(name, async () => {
    const f = fixture(size, { status: () => status });
    await f.run();
    assert.equal(f.a.lastLoadStatus, expected);
  });
}
test('cancel while waiting', async () => {
  const f = fixture(0, { cancel: 3 });
  await assert.rejects(f.run(), /stop/);
});
for (const wrap of [true, false])
  test('button traversal wrap=' + wrap, async () => {
    const f = fixture(0);
    let index = 1;
    f.a.inspect = () => ({
      index,
      total: 3,
      older: {
        disabled: !wrap && index === 3,
        click() {
          index = index === 2 && wrap ? 1 : index + 1;
        },
      },
    });
    f.a.visibleTimestampEvidence = () => [
      { exactMatch: true, evidence: { timestamp: 100 - index, precision: 4 } },
    ];
    const rows = await f.run();
    assert.equal(f.a.lastLoadStatus, wrap ? 'STALLED' : 'EXHAUSTED');
    if (!wrap) assert.equal(rows[0].time, 97);
  });
test('identical previews can satisfy an explicit total only when mounted together', async () => {
  for (const total of [3, 4]) {
    const f = fixture(3, { status: () => ({ total }) });
    f.a.rowFingerprint = () => 'same';
    await f.run();
    assert.equal(f.a.lastLoadStatus, total === 3 ? 'EXHAUSTED' : 'STALLED');
  }
});
