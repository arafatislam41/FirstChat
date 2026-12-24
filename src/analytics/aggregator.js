import {
  COUNTER_MODES,
  MESSAGE_KINDS,
  classifyMessageRecord,
  normalizeSender,
  stableMessageIdentity,
  timestampMilliseconds,
} from './count-policy.js';

const DEFAULT_IDENTITY_LIMIT = 1_000_000;
const DEFAULT_BUCKET_LIMIT = 12_000;

function increment(object, key) {
  object[key] = (object[key] || 0) + 1;
}

function highestBucket(buckets) {
  return Object.entries(buckets).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || null;
}

function coverageFor(mode, identityLimitReached) {
  if (identityLimitReached) return 'partial-deduplication';
  if (mode === COUNTER_MODES.LIVE) return 'partial-live-dom';
  if (mode === COUNTER_MODES.FULL_HISTORY) return 'in-progress-history-scan';
  return 'selected-export';
}

/**
 * Aggregates metadata only. It neither retains message bodies nor guesses a sender.
 * Identity storage is intentionally capped; a cap is surfaced rather than hidden.
 */
export class MessageAggregator {
  constructor({
    mode = COUNTER_MODES.LIVE,
    selfSenderKey = '',
    maxIdentities = DEFAULT_IDENTITY_LIMIT,
    maxBuckets = DEFAULT_BUCKET_LIMIT,
  } = {}) {
    this.mode = Object.values(COUNTER_MODES).includes(mode) ? mode : COUNTER_MODES.LIVE;
    this.selfSenderKey = normalizeSender(selfSenderKey);
    this.maxIdentities = Math.max(
      0,
      Number.isSafeInteger(maxIdentities) ? maxIdentities : DEFAULT_IDENTITY_LIMIT,
    );
    this.maxBuckets = Math.max(1, Number.isSafeInteger(maxBuckets) ? maxBuckets : DEFAULT_BUCKET_LIMIT);
    this.identities = new Set();
    this.participants = new Map();
    this.typeCounts = Object.fromEntries(MESSAGE_KINDS.map((kind) => [kind, 0]));
    this.eventCounts = Object.create(null);
    this.dailyCounts = Object.create(null);
    this.monthlyCounts = Object.create(null);
    this.hourlyCounts = Object.create(null);
    this.processedRecords = 0;
    this.totalMessages = 0;
    this.myMessages = 0;
    this.otherMessages = 0;
    this.unknownMessages = 0;
    this.duplicates = 0;
    this.identityLimitReached = false;
    this.bucketLimitReached = false;
    this.firstTimestamp = null;
    this.lastTimestamp = null;
  }

  ingest(record = {}) {
    this.processedRecords += 1;
    const identity = stableMessageIdentity(record);
    if (identity && this.identities.has(identity)) {
      this.duplicates += 1;
      return { accepted: false, duplicate: true };
    }
    const classification = classifyMessageRecord(record);
    if (!classification.countable) {
      increment(this.eventCounts, classification.eventKind);
      return { accepted: false, eventKind: classification.eventKind };
    }

    if (identity && this.identities.size < this.maxIdentities) this.identities.add(identity);
    else if (identity) this.identityLimitReached = true;

    this.totalMessages += 1;
    increment(this.typeCounts, classification.kind);
    const sender = normalizeSender(record.sender_name ?? record.senderName ?? record.sender);
    let role = 'unknown';
    if (sender && this.selfSenderKey && sender === this.selfSenderKey) {
      this.myMessages += 1;
      role = 'self';
    } else if (sender && this.selfSenderKey) {
      this.otherMessages += 1;
      role = 'other';
    } else this.unknownMessages += 1;
    if (sender) {
      const participant = this.participants.get(sender) || { key: sender, count: 0, role };
      participant.count += 1;
      participant.role = role;
      this.participants.set(sender, participant);
    }
    this.#recordTimestamp(timestampMilliseconds(record.timestamp_ms ?? record.timestamp));
    return { accepted: true, kind: classification.kind, role };
  }

  #recordTimestamp(timestamp) {
    if (!timestamp || !Number.isFinite(new Date(timestamp).getTime())) return;
    this.firstTimestamp =
      this.firstTimestamp == null ? timestamp : Math.min(this.firstTimestamp, timestamp);
    this.lastTimestamp =
      this.lastTimestamp == null ? timestamp : Math.max(this.lastTimestamp, timestamp);
    const date = new Date(timestamp);
    const day = date.toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    const hour = String(date.getUTCHours()).padStart(2, '0');
    for (const [buckets, key] of [
      [this.dailyCounts, day],
      [this.monthlyCounts, month],
      [this.hourlyCounts, hour],
    ]) {
      if (Object.hasOwn(buckets, key) || Object.keys(buckets).length < this.maxBuckets)
        increment(buckets, key);
      else this.bucketLimitReached = true;
    }
  }

  snapshot(extra = {}) {
    const total = this.totalMessages;
    const participants = [...this.participants.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    );
    return {
      mode: this.mode,
      coverage: coverageFor(this.mode, this.identityLimitReached),
      processedRecords: this.processedRecords,
      totalMessages: total,
      myMessages: this.myMessages,
      otherMessages: this.otherMessages,
      unknownMessages: this.unknownMessages,
      participants,
      contributionPercentages: {
        mine: total ? (this.myMessages / total) * 100 : null,
        other: total ? (this.otherMessages / total) * 100 : null,
        unknown: total ? (this.unknownMessages / total) * 100 : null,
      },
      typeCounts: { ...this.typeCounts },
      eventCounts: { ...this.eventCounts },
      duplicates: this.duplicates,
      identityLimitReached: this.identityLimitReached,
      bucketLimitReached: this.bucketLimitReached,
      firstTimestamp: this.firstTimestamp,
      lastTimestamp: this.lastTimestamp,
      activeDays: Object.keys(this.dailyCounts).length,
      dailyCounts: { ...this.dailyCounts },
      monthlyCounts: { ...this.monthlyCounts },
      hourlyCounts: { ...this.hourlyCounts },
      mostActiveDay: highestBucket(this.dailyCounts),
      mostActiveMonth: highestBucket(this.monthlyCounts),
      mostActiveHour: highestBucket(this.hourlyCounts),
      ...extra,
    };
  }
}
