import { parseTimestampEvidence } from '../../src/core/date-evidence.js';
import assert from 'node:assert/strict';
for (const size of [10000, 50000, 100000, 250000, 500000, 1000000]) {
  const start = performance.now(),
    cpu = process.cpuUsage(),
    heap = process.memoryUsage().heapUsed;
  let earliest = Infinity,
    windows = 0;
  for (let end = size; end > 0; end -= 40) {
    const rows = Array.from({ length: Math.min(end, 40) }, (_, i) =>
      new Date(Date.UTC(2021, 0, 1, 0, end - i - 1)).toISOString(),
    );
    windows++;
    const item = parseTimestampEvidence(rows.at(-1), { source: 'time' });
    assert(Number.isFinite(item?.timestamp) && item.timestamp < earliest);
    earliest = item.timestamp;
  }
  const used = process.cpuUsage(cpu);
  console.log({
    size,
    windows,
    wallMs: Math.round(performance.now() - start),
    cpuMs: Math.round((used.user + used.system) / 1000),
    heapDelta: process.memoryUsage().heapUsed - heap,
  });
}
