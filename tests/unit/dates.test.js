import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRECISION,
  bengaliDigitsToAscii,
  parseTimestampEvidence,
  validDate,
} from '../../src/core/date-evidence.js';

const NOW = new Date(2025, 2, 31, 15, 30, 0, 0);
const at = (year, month, day, hour = 0, minute = 0) =>
  new Date(year, month, day, hour, minute).getTime();

test('converts Bengali digits without changing other text', () => {
  assert.equal(bengaliDigitsToAscii('১৩ সেপ্টেম্বর ২০২৫'), '13 সেপ্টেম্বর 2025');
});

test('parses Messenger accessibility labels as exact evidence', () => {
  const evidence = parseTimestampEvidence('Message sent September 13, 2025, 11:42 PM', {
    source: 'aria',
  });
  assert.deepEqual(evidence, {
    timestamp: at(2025, 8, 13, 23, 42),
    precision: PRECISION.EXACT,
    confidence: 'EXACT',
    source: 'aria',
    lowerBound: at(2025, 8, 13, 23, 42),
    upperBound: at(2025, 8, 13, 23, 42),
  });
});

test('distinguishes same-day AM and PM messages', () => {
  const morning = parseTimestampEvidence('September 13, 2025 8:05 AM');
  const evening = parseTimestampEvidence('13 September 2025 8:05 PM');
  assert.equal(morning.precision, PRECISION.EXACT);
  assert.equal(evening.precision, PRECISION.EXACT);
  assert.ok(morning.timestamp < evening.timestamp);
});

test('parses ISO dates, 24-hour dates, and retains day-only ranges', () => {
  const zoned = parseTimestampEvidence('2025-09-13T10:15:00Z');
  const local = parseTimestampEvidence('2025-09-13 22:15');
  const dayOnly = parseTimestampEvidence('September 13, 2025');
  assert.equal(zoned.timestamp, Date.parse('2025-09-13T10:15:00Z'));
  assert.equal(zoned.precision, PRECISION.EXACT);
  assert.equal(local.timestamp, at(2025, 8, 13, 22, 15));
  assert.equal(dayOnly.precision, PRECISION.VERIFIED_DATE);
  assert.equal(dayOnly.upperBound - dayOnly.lowerBound, 86400000 - 1);
});

test('marks abbreviated dates without a year as estimates and chooses a non-future year', () => {
  const earlier = parseTimestampEvidence('Sep 13', { now: NOW });
  const futureInYear = parseTimestampEvidence('Apr 1', { now: NOW });
  assert.equal(earlier.timestamp, at(2024, 8, 13));
  assert.equal(futureInYear.timestamp, at(2024, 3, 1));
  assert.equal(earlier.precision, PRECISION.ESTIMATED);
  assert.equal(earlier.yearInferred, true);
});

test('parses Bengali month names and Bengali numerals', () => {
  const dayOnly = parseTimestampEvidence('১৩ সেপ্টেম্বর ২০২৫');
  const withTime = parseTimestampEvidence('১৩ সেপ্টেম্বর ২০২৫ ৯:০৫ PM');
  assert.equal(dayOnly.timestamp, at(2025, 8, 13));
  assert.equal(dayOnly.precision, PRECISION.VERIFIED_DATE);
  assert.equal(withTime.timestamp, at(2025, 8, 13, 21, 5));
  assert.equal(withTime.precision, PRECISION.EXACT);
});

test('handles numeric date ambiguity safely', () => {
  const dmy = parseTimestampEvidence('13/09/2025');
  const mdy = parseTimestampEvidence('09/13/2025');
  const ambiguous = parseTimestampEvidence('09/10/2025');
  assert.equal(dmy.timestamp, at(2025, 8, 13));
  assert.equal(mdy.timestamp, at(2025, 8, 13));
  assert.equal(ambiguous.confidence, 'UNKNOWN');
  assert.equal(ambiguous.timestamp, null);
});

test('rejects impossible dates and invalid clock values', () => {
  assert.equal(validDate(2025, 1, 29), null);
  assert.equal(parseTimestampEvidence('February 29, 2025'), null);
  assert.equal(parseTimestampEvidence('September 13, 2025 25:00'), null);
  assert.equal(parseTimestampEvidence('September 13, 2025 13:00 PM'), null);
});

test('relative values remain relative and use calendar arithmetic for months', () => {
  const minute = parseTimestampEvidence('5m', { now: NOW });
  const month = parseTimestampEvidence('6mo ago', { now: NOW });
  const year = parseTimestampEvidence('2 years ago', { now: NOW });
  assert.equal(minute.precision, PRECISION.RELATIVE);
  assert.equal(minute.timestamp, NOW.getTime() - 5 * 60000);
  assert.equal(month.timestamp, at(2024, 8, 30, 15, 30));
  assert.equal(year.timestamp, at(2023, 2, 31, 15, 30));
  assert.ok(month.lowerBound < month.timestamp && month.upperBound > month.timestamp);
});

test('parses Bengali relative timestamps and calendar labels', () => {
  const relative = parseTimestampEvidence('৩ দিন আগে', { now: NOW });
  const today = parseTimestampEvidence('আজ', { now: NOW });
  const yesterday = parseTimestampEvidence('গতকাল', { now: NOW });
  const monday = parseTimestampEvidence('monday', { now: NOW });
  assert.equal(relative.timestamp, at(2025, 2, 28, 15, 30));
  assert.equal(relative.precision, PRECISION.RELATIVE);
  assert.equal(today.timestamp, at(2025, 2, 31));
  assert.equal(yesterday.timestamp, at(2025, 2, 30));
  assert.equal(monday.timestamp, at(2025, 2, 31));
});

test('returns null for unknown labels and rejects invalid reference clocks', () => {
  assert.equal(parseTimestampEvidence('sometime long ago', { now: NOW }), null);
  assert.throws(() => parseTimestampEvidence('Today', { now: 'not-a-date' }), /valid date/u);
});
