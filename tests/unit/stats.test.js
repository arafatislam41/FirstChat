import assert from 'node:assert/strict';
import test from 'node:test';
import { csvEscape, normalizeSnapshot, snapshotCsv } from '../../src/ui/stats.js';
import { formatElapsed, normalizeTargetDate } from '../../src/ui/panel.js';

test('statistics snapshot accepts only aggregate, numeric fields', () => {
  const stats = normalizeSnapshot({
    coverage: 'PARTIAL',
    totalMessages: '12',
    myMessages: 5,
    otherMessages: 6,
    unknownMessages: 1,
    participants: [{ key: 'Synthetic', count: 4 }],
    typeCounts: { text: 10, photo: '2' },
    monthlyCounts: { '2025-01': 12 },
  });
  assert.equal(stats.totalMessages, 12);
  assert.equal(stats.participants[0].key, 'Synthetic');
  assert.deepEqual(stats.typeCounts, { text: 10, photo: 2 });
  assert.equal(normalizeSnapshot(null), null);
});

test('CSV export quotes potentially unsafe aggregate labels', () => {
  assert.equal(csvEscape('a,"b"'), '"a,""b"""');
  const csv = snapshotCsv(normalizeSnapshot({ participants: [{ key: 'Name, comma', count: 1 }] }));
  assert.match(csv, /"participant:Name, comma",1/u);
  assert.doesNotMatch(csv, /message body/u);
});

test('date targets and elapsed labels are deterministic', () => {
  assert.equal(normalizeTargetDate('2025-09-13'), '2025_09_13');
  assert.equal(normalizeTargetDate('13/09/2025'), null);
  assert.equal(formatElapsed(125000), '02:05');
  assert.equal(formatElapsed(3723000), '01:02:03');
});
