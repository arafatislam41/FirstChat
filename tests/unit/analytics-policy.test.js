import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COUNTER_MODES,
  classifyMessageRecord,
  normalizeSender,
} from '../../src/analytics/count-policy.js';
import { MessageAggregator } from '../../src/analytics/aggregator.js';

test('one record with multiple attachments counts once with a deterministic primary type', () => {
  const counter = new MessageAggregator({ mode: COUNTER_MODES.LIVE, selfSenderKey: 'Me' });
  counter.ingest({
    id: 'a',
    sender_name: 'Me',
    content: 'caption',
    photos: [{}],
    videos: [{}],
    timestamp_ms: 1_700_000_000_000,
  });
  const result = counter.snapshot();
  assert.equal(result.totalMessages, 1);
  assert.equal(result.myMessages, 1);
  assert.equal(result.typeCounts.video, 1);
  assert.equal(result.typeCounts.text, 0);
});

test('events and reactions are excluded from message totals', () => {
  const counter = new MessageAggregator();
  for (const record of [
    { id: 'r', type: 'reaction' },
    { id: 'c', call_duration: 30, call_type: 'video' },
    { id: 's', type: 'Subscribe' },
    { id: 'u', is_unsent: true },
  ])
    counter.ingest(record);
  const result = counter.snapshot();
  assert.equal(result.totalMessages, 0);
  assert.deepEqual(result.eventCounts, { reaction: 1, 'video-call': 1, system: 1, unsent: 1 });
});

test('stable identifiers prevent double counting while legitimate repeated text remains separate', () => {
  const counter = new MessageAggregator({ selfSenderKey: 'me' });
  counter.ingest({ id: 'same', sender_name: 'me', content: 'Hi' });
  counter.ingest({ id: 'same', sender_name: 'me', content: 'Hi' });
  counter.ingest({ sender_name: 'other', content: 'Hi' });
  counter.ingest({ sender_name: 'other', content: 'Hi' });
  const result = counter.snapshot();
  assert.equal(result.totalMessages, 3);
  assert.equal(result.duplicates, 1);
  assert.equal(result.myMessages + result.otherMessages + result.unknownMessages, result.totalMessages);
});

test('unknown senders are never silently assigned to another participant', () => {
  const counter = new MessageAggregator({ selfSenderKey: 'me' });
  counter.ingest({ id: 'unknown', content: 'Hello' });
  const result = counter.snapshot();
  assert.equal(result.unknownMessages, 1);
  assert.equal(result.otherMessages, 0);
  assert.equal(result.participants.length, 0);
});

test('identity and bucket limits are reported rather than hidden', () => {
  const counter = new MessageAggregator({ maxIdentities: 1, maxBuckets: 1 });
  counter.ingest({ id: 'one', content: 'a', timestamp_ms: Date.UTC(2025, 0, 1) });
  counter.ingest({ id: 'two', content: 'b', timestamp_ms: Date.UTC(2025, 1, 1) });
  const result = counter.snapshot();
  assert.equal(result.identityLimitReached, true);
  assert.equal(result.bucketLimitReached, true);
  assert.equal(result.coverage, 'partial-deduplication');
});

test('classification distinguishes unsupported non-message records', () => {
  assert.deepEqual(classifyMessageRecord({ type: 'reaction' }), {
    countable: false,
    eventKind: 'reaction',
  });
  assert.deepEqual(classifyMessageRecord({ files: [{}] }), { countable: true, kind: 'file' });
  assert.equal(classifyMessageRecord({}).countable, false);
  assert.equal(classifyMessageRecord({ type: 'typing' }).countable, false);
  assert.equal(classifyMessageRecord({ type: 'timestamp_separator' }).countable, false);
  assert.equal(normalizeSender('à¦†à¦®à¦¿'), 'আমি');
});
