import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeExportFiles } from '../../src/analytics/offline-json.js';

const exportFile = (name, messages, thread = ['inbox', 'synthetic_chat']) => ({
  name,
  text: JSON.stringify({ thread_path: thread, messages }),
});

test('offline analysis processes multiple export parts locally and reports metadata coverage', async () => {
  const result = await analyzeExportFiles(
    [
      exportFile('message_1.json', [
        { id: '1', sender_name: 'আমি', content: 'হ্যালো', timestamp_ms: 1_700_000_000_000 },
      ]),
      exportFile('message_2.json', [
        { id: '2', senderName: 'Other', photos: [{}], timestamp: 1_700_000_001_000 },
      ]),
    ],
    { selfSenderKey: 'আমি', batchSize: 1 },
  );
  assert.equal(result.totalMessages, 2);
  assert.equal(result.myMessages, 1);
  assert.equal(result.otherMessages, 1);
  assert.equal(result.typeCounts.photo, 1);
  assert.deepEqual(result.export.missingParts, []);
  assert.equal(result.export.coverage, 'complete-selected-export');
  assert.equal(result.coverage, 'complete-selected-export');
});

test('offline analysis rejects unrelated conversations and malformed exports', async () => {
  await assert.rejects(
    analyzeExportFiles([
      exportFile('message_1.json', []),
      exportFile('message_2.json', [], ['inbox', 'other']),
    ]),
    /different conversations/u,
  );
  await assert.rejects(
    analyzeExportFiles([{ name: 'message_1.json', text: '{bad json' }]),
    /Invalid JSON/u,
  );
  await assert.rejects(
    analyzeExportFiles([{ name: 'message_1.json', text: '{}' }]),
    /No messages array/u,
  );
  await assert.rejects(
    analyzeExportFiles([
      exportFile('message_1.json', []),
      { name: 'message_2.json', text: JSON.stringify({ messages: [] }) },
    ]),
    /Cannot verify/u,
  );
  await assert.rejects(analyzeExportFiles([exportFile('message_100001.json', [])]), /part numbers/u);
  await assert.rejects(
    analyzeExportFiles([exportFile('message_1.json', [])], { batchSize: 0 }),
    /batchSize/u,
  );
});

test('missing parts and duplicated stable export records are surfaced accurately', async () => {
  const result = await analyzeExportFiles(
    [
      exportFile('message_1.json', [{ id: 'same', sender_name: 'Me', content: 'A' }]),
      exportFile('message_3.json', [{ id: 'same', sender_name: 'Me', content: 'A' }]),
    ],
    { selfSenderKey: 'Me' },
  );
  assert.equal(result.totalMessages, 1);
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.export.missingParts, [2]);
  assert.equal(result.export.coverage, 'partial-export-missing-parts');
});

test('offline analysis reports incremental progress and accepts File-like values', async () => {
  const progress = [];
  const result = await analyzeExportFiles(
    [
      {
        name: 'message_1.json',
        text: async () =>
          JSON.stringify({
            thread_path: ['x'],
            messages: [
              { id: '1', content: 'one' },
              { id: '2', content: 'two' },
            ],
          }),
      },
    ],
    { batchSize: 1, onProgress: (update) => progress.push(update) },
  );
  assert.equal(result.processedRecords, 2);
  assert.equal(progress.length, 2);
});
test('albums and previews count per message, including repeated reel shares across export parts', async () => {
  const reel = {
    sender_name: 'A',
    share: { link: 'https://www.facebook.com/share/r/ABC/' },
    videos: [{}],
    photos: [{}],
    content: 'Preview',
  };
  const result = await analyzeExportFiles(
    [
      exportFile('message_1.json', [
        { ...reel, id: '1' },
        { id: '2', sender_name: 'B', photos: [{}, {}], content: 'caption', reactions: [{}] },
        { id: '3', sender_name: 'B', share: { link: 'https://example.org/post' }, photos: [{}] },
      ]),
      exportFile('message_2.json', [
        { ...reel, id: '1' },
        { ...reel, id: '4' },
        { id: '5', sender_name: 'A', content: 'https://www.instagram.com/reel/demo/' },
        { id: '6', sender_name: 'B', content: 'https://example.org/reel/demo/' },
      ]),
    ],
    { selfSenderKey: 'A' },
  );
  assert.deepEqual(
    [result.totalMessages, result.myMessages, result.otherMessages, result.duplicates],
    [6, 3, 3, 1],
  );
  assert.deepEqual([result.typeCounts.reel, result.typeCounts.photo, result.typeCounts.link], [3, 1, 2]);
  assert.equal(
    Object.values(result.typeCounts).reduce((a, b) => a + b),
    6,
  );
  assert(!JSON.stringify(result).includes('https://'));
});
