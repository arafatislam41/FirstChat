import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSettings,
  saveSettings,
  resetSettings,
  saveCheckpoint,
  getCheckpoint,
  clearCheckpoint,
  sanitize,
} from '../../src/storage/storage-manager.js';
const data = {};
globalThis.chrome = {
  storage: {
    local: {
      get: async (key) => (key ? { [key]: data[key] } : { ...data }),
      set: async (value) => Object.assign(data, value),
      remove: async (keys) => [keys].flat().forEach((key) => delete data[key]),
    },
  },
};
const path = '/t/synthetic-only',
  s = { searchMode: 'deep', customKeywords: ['example-only'] },
  sample = {
    conversationKey: path,
    completed: 2,
    bestIndex: 0,
    bestTime: 123456789,
    body: 'never-store',
  };
test.beforeEach(async () => {
  await resetSettings();
  await saveCheckpoint(sample, s);
});
test('round trip with strict field allowlist', async () => {
  assert.equal((await getCheckpoint(path, s)).bestIndex, 0);
  for (const value of [path, 'never-store', 'example-only'])
    assert(!JSON.stringify(data).includes(value));
});
test('route isolation', async () => assert.equal(await getCheckpoint('/t/another', s), null));
for (const override of [
  { searchMode: 'quick' },
  { customKeywords: ['changed'] },
  { enabledCategories: ['invalid'] },
  { targetDate: '2024-01-01' },
  { checkpointRetentionDays: 0 },
]) {
  test('plan or retention change ' + JSON.stringify(override), async () => {
    const v = await getCheckpoint(path, { ...s, ...override });
    if (override.enabledCategories) assert.equal(v.completed, 2);
    else assert.equal(v, null);
  });
}
for (const [field, value] of Object.entries({
  savedAt: 0,
  schema: 100,
  completed: 9999,
  bestIndex: 3,
  bestTime: '123',
  plan: 'other',
}))
  test('reject invalid ' + field, async () => {
    Object.values(data)[0][field] = value;
    assert.equal(await getCheckpoint(path, s), null);
  });
test('future records expire', async () => {
  Object.values(data)[0].savedAt = Date.now() + 100000;
  assert.equal(await getCheckpoint(path, s), null);
});
test('retain progress in other tabs', async () => {
  await saveCheckpoint({ ...sample, conversationKey: 'other' }, s);
  await clearCheckpoint(path);
  assert.equal((await getCheckpoint('other', s)).completed, 2);
});
test('clear all preserves preferences', async () => {
  await saveSettings({ theme: 'light' });
  await clearCheckpoint();
  assert.equal((await getSettings()).theme, 'light');
  assert.equal(await getCheckpoint(path, s), null);
});
test('reset removes preferences and progress', async () => {
  await saveSettings({ language: 'en' });
  await resetSettings();
  assert.deepEqual(data, {});
});
test('disabled retention prevents writes', async () => {
  await clearCheckpoint();
  await saveCheckpoint(sample, { checkpointRetentionDays: 0 });
  assert.deepEqual(data, {});
});
for (const [key, value, expected] of [
  ['theme', 'unsafe', 'system'],
  ['targetDate', '2023-02-29', ''],
  ['checkpointRetentionDays', 300, 30],
  ['customKeywords', ['a', 'x\ny', 'valid', 'valid'], ['valid']],
  ['panelPosition', { left: Infinity, top: 2 }, null],
  ['autoResume', 'yes', false],
  ['searchMode', 'bad', 'exhaustive'],
])
  test('sanitize ' + key, () => assert.deepEqual(sanitize({ [key]: value })[key], expected));
