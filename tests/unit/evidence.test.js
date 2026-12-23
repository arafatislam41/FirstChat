import test from 'node:test';
import assert from 'node:assert/strict';
import { CandidateStore, rankCandidates } from '../../src/core/candidates.js';
import {
  classifyHistoryBoundary as classify,
  HISTORY_RESULT as R,
} from '../../src/core/history-detector.js';
const strong = {
  atBoundary: true,
  stable: true,
  noLoading: true,
  earliestTimestamp: { timestamp: 200 },
  profileHeader: true,
  encryptionNotice: true,
  introduction: true,
};
for (const key of ['atBoundary', 'stable', 'noLoading', 'earliestTimestamp']) {
  for (const [kind, context] of Object.entries({
    encrypted: { profileHeader: false, introduction: false },
    group: { encryptionNotice: false },
    ordinary: { encryptionNotice: false, introduction: false },
  }))
    test(kind + ' missing ' + key, () =>
      assert.equal(classify({ ...strong, ...context, [key]: false }).category, R.NAVIGATION_STALLED),
    );
}
for (const mask of [0, 1, 2, 3, 4, 5, 6, 7]) {
  const input = {
    ...strong,
    profileHeader: !!(mask & 1),
    encryptionNotice: !!(mask & 2),
    introduction: !!(mask & 4),
  };
  test('header combination ' + mask, () =>
    assert.equal(
      classify(input).category,
      mask ? R.BEGINNING_OF_AVAILABLE_HISTORY : R.POSSIBLE_BEGINNING,
    ),
  );
  test('earlier verified date overrides context ' + mask, () =>
    assert.equal(classify({ ...input, expectedEarlierTimestamp: 100 }).category, R.INCOMPLETE_HISTORY),
  );
}
const types = ['UNKNOWN', 'RELATIVE', 'ESTIMATED', 'VERIFIED_DATE', 'EXACT'];
const make = (p, t) => ({
  fingerprint: 'row',
  evidence: { timestamp: t, precision: p, confidence: types[p] },
});
for (let p = 1; p <= 4; p++) {
  test('chronology at ' + types[p], () =>
    assert.equal(rankCandidates([make(p, 300), make(p, 100), make(p, 200)])[0].evidence.timestamp, 100),
  );
  for (let q = 0; q < p; q++)
    test(types[p] + ' preferred over ' + types[q], () => {
      const store = new CandidateStore();
      store.add(make(q, 100));
      store.add(make(p, 200));
      store.add(make(q, 50));
      assert.equal(store.best().evidence.timestamp, 200);
      assert.equal(store.size, 1);
    });
}
for (const value of [null, NaN, Infinity, undefined, '2024'])
  test('exclude invalid candidate ' + value, () =>
    assert.deepEqual(rankCandidates([make(4, value)]), []),
  );
test('observations bounded for recycled result', () => {
  const store = new CandidateStore();
  for (let i = 1000; i > 0; i--) store.add(make(4, i));
  assert.equal(store.best().observations.length, 8);
  assert.equal(store.best().evidence.timestamp, 1);
});
