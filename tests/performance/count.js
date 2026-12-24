import { performance } from 'node:perf_hooks';
import { MessageAggregator } from '../../src/analytics/aggregator.js';

const sizes = [10_000, 50_000, 100_000, 500_000, 1_000_000];
const results = [];
for (const size of sizes) {
  const before = process.memoryUsage().heapUsed;
  const started = performance.now();
  const counter = new MessageAggregator({
    mode: 'offline-export',
    selfSenderKey: 'me',
    maxIdentities: size,
  });
  for (let index = 0; index < size; index += 1) {
    counter.ingest({
      id: `synthetic-${index}`,
      sender_name: index % 2 ? 'me' : 'other',
      content: 'synthetic',
      timestamp_ms: Date.UTC(2025, 0, 1) + index * 60000,
    });
  }
  const snapshot = counter.snapshot();
  if (
    snapshot.totalMessages !== size ||
    snapshot.myMessages + snapshot.otherMessages + snapshot.unknownMessages !== size
  )
    throw new Error(`Counter invariant failed at ${size}`);
  results.push({
    messages: size,
    milliseconds: Number((performance.now() - started).toFixed(2)),
    heapDeltaBytes: process.memoryUsage().heapUsed - before,
    totalMessages: snapshot.totalMessages,
  });
}
console.log(JSON.stringify({ benchmark: 'synthetic-metadata-count', results }, null, 2));
