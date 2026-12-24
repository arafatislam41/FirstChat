import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchPlan, DEFAULT_SETTINGS } from '../../src/shared/config.js';
import { parseTimestampEvidence } from '../../src/core/date-evidence.js';
test('explicit Bangladesh date crosses UTC midnight', () =>
  assert.equal(
    parseTimestampEvidence('2025-09-13 01:00 Asia/Dhaka').timestamp,
    Date.UTC(2025, 8, 12, 19),
  ));
test('individual exclusion wins over custom priority', () => {
  assert.equal(DEFAULT_SETTINGS.searchMode, 'exhaustive');
  const plan = createSearchPlan(undefined, ['Hello', 'My phrase'], [], ['  Hello ']);
  assert(!plan.some((x) => x.normalized === 'hello'));
  assert.equal(plan[0].value, 'My phrase');
  for (const term of ['Hlw', 'আসসালামু আলাইকম', 'Kheyecho', 'Ghumabo', 'Good n8'])
    assert(plan.some((x) => x.value === term));
});
