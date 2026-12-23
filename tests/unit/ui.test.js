import assert from 'node:assert/strict';
import test from 'node:test';
import { clampPanelPosition, panelProgress } from '../../src/ui/panel.js';
import { normalizeSettingsInput, sanitizeCustomKeywords } from '../../src/ui/settings.js';

test('panel position is clamped inside the visible viewport', () => {
  assert.deepEqual(
    clampPanelPosition(
      { left: -20, top: 900 },
      { width: 600, height: 400 },
      { width: 340, height: 180 },
    ),
    { left: 0, top: 220 },
  );
  assert.equal(
    clampPanelPosition(
      { left: Number.NaN, top: 2 },
      { width: 600, height: 400 },
      { width: 340, height: 180 },
    ),
    null,
  );
});

test('progress never exposes an invalid completed count', () => {
  assert.deepEqual(panelProgress({ total: 12, completed: 20 }), { total: 12, completed: 12, value: 12 });
  assert.deepEqual(panelProgress({ total: -4, completed: -1 }), { total: 0, completed: 0, value: 0 });
});

test('custom keywords are normalized, bounded, and de-duplicated', () => {
  const values = sanitizeCustomKeywords('  Hello   there \nhello there\nআসসালামু আলাইকুম\nx\n');
  assert.deepEqual(values, ['Hello there', 'আসসালামু আলাইকুম']);
  assert.equal(
    sanitizeCustomKeywords(Array.from({ length: 55 }, (_, index) => `keyword ${index}`).join('\n'))
      .length,
    50,
  );
  assert.equal(sanitizeCustomKeywords('a'.repeat(101)).length, 0);
});

test('settings input only persists supported, privacy-safe values', () => {
  const settings = normalizeSettingsInput({
    searchMode: 'deep',
    language: 'en',
    theme: 'dark',
    targetDate: '2025-09-13',
    customKeywords: 'Hello\nhello\ncustom',
    enabledCategories: ['hello', 'unknown'],
    checkpointRetentionDays: '0',
    autoResume: true,
    panelPosition: { left: 10, top: 20 },
    compact: true,
  });
  assert.equal(settings.searchMode, 'deep');
  assert.equal(settings.checkpointRetentionDays, 0);
  assert.deepEqual(settings.customKeywords, ['Hello', 'custom']);
  assert.deepEqual(settings.enabledCategories, ['hello']);
  assert.equal(settings.compact, true);
});
