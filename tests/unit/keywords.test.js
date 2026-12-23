import assert from 'node:assert/strict';
import test from 'node:test';
import packageMetadata from '../../package.json' with { type: 'json' };
import {
  APP,
  KEYWORD_GROUPS,
  LEGACY_SEARCH_PHRASES,
  SEARCH_MODES,
  createSearchPlan,
  normalizeText,
} from '../../src/shared/config.js';

test('reads the app version from package metadata', () => {
  assert.equal(APP.version, packageMetadata.version);
});

test('normalizes whitespace, Unicode form, and case', () => {
  assert.equal(normalizeText('  Assalamu\u00A0Alaikum  '), 'assalamu alaikum');
  assert.equal(normalizeText('কী   করো'), 'কী করো');
});

test('keeps every v4.2 legacy phrase in deep search', () => {
  assert.equal(LEGACY_SEARCH_PHRASES.length, 48);
  const planned = new Set(createSearchPlan(SEARCH_MODES.DEEP).map((entry) => entry.normalized));
  for (const phrase of LEGACY_SEARCH_PHRASES)
    assert.ok(planned.has(normalizeText(phrase)), `missing legacy phrase: ${phrase}`);
});

test('keeps a curated, meaningful deep-search dictionary', () => {
  const plan = createSearchPlan(SEARCH_MODES.DEEP);
  assert.ok(plan.length >= 150 && plan.length <= 250, `expected 150-250 entries, got ${plan.length}`);
  assert.equal(new Set(plan.map((entry) => entry.normalized)).size, plan.length);
  assert.ok(plan.every((entry) => entry.normalized.length >= 2));
  assert.ok(KEYWORD_GROUPS.every((group) => group.phrases.length > 0));
});

test('quick search takes one representative phrase from tier one and two groups', () => {
  const plan = createSearchPlan(SEARCH_MODES.QUICK);
  const quickGroups = KEYWORD_GROUPS.filter((group) => group.tier <= 2);
  assert.equal(plan.length, quickGroups.length);
  assert.ok(plan.every((entry) => entry.tier <= 2));
  assert.deepEqual(
    plan.map((entry) => entry.value),
    quickGroups.map((group) => group.phrases[0]),
  );
});

test('smart search excludes only tier five while deep search includes it', () => {
  const smart = createSearchPlan(SEARCH_MODES.SMART);
  const deep = createSearchPlan(SEARCH_MODES.DEEP);
  assert.ok(smart.every((entry) => entry.tier <= 4 || entry.custom));
  assert.ok(deep.some((entry) => entry.tier === 5));
  assert.ok(deep.length > smart.length);
});

test('custom keywords are prioritized, normalized, and safely deduplicated', () => {
  const plan = createSearchPlan(SEARCH_MODES.QUICK, [
    '  Custom   phrase ',
    'custom phrase',
    'x',
    'আরেকটি',
  ]);
  assert.deepEqual(
    plan.slice(0, 2).map((entry) => entry.value),
    ['Custom   phrase', 'আরেকটি'],
  );
  assert.ok(plan.slice(0, 2).every((entry) => entry.custom && entry.tier === 0));
  assert.equal(plan.filter((entry) => entry.normalized === 'custom phrase').length, 1);
});

test('category selection filters groups while retaining custom search priority', () => {
  const plan = createSearchPlan(SEARCH_MODES.DEEP, ['Mine'], ['salam-bn']);
  assert.equal(plan[0].value, 'Mine');
  assert.ok(plan.slice(1).every((entry) => entry.group === 'salam-bn'));
  assert.ok(plan.length > 1);
});

test('an empty category list means every category and invalid inputs fall back safely', () => {
  const all = createSearchPlan(SEARCH_MODES.DEEP, [], []);
  const defaulted = createSearchPlan('not-a-mode', 'not-an-array', 'not-an-array');
  assert.equal(all.length, createSearchPlan(SEARCH_MODES.DEEP).length);
  assert.ok(defaulted.length > 0);
  assert.ok(defaulted.every((entry) => entry.tier <= 4));
});
