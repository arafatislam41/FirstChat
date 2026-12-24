import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
const bundle = await build({
  stdin: {
    contents:
      "export {readBatch,LiveScan} from './src/live/scan.js';export {MessageAggregator} from './src/analytics/aggregator.js';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  globalName: 'mediaTools',
});
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  await page.route('**/*', (r) => r.abort());
  await page.route('https://synthetic.invalid/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto('https://synthetic.invalid/');
  await page.setContent('<main role="log" style="height:150px;overflow:auto"></main>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const counts = await page.evaluate(async () => {
    const log = document.querySelector('main');
    const bubble = (id, html) =>
      '<div style="min-height:44px" data-message-id="' + id + '" data-sender="Test">' + html + '</div>';
    const label =
      '<div role="button" aria-label="Enter, Message sent 9:15 AM by You: Shared" style="height:10px"></div>';
    const photo = '<img alt="Photo"><img alt="Photo">';
    const link = '<a href="https://example.org/post"><img alt="Preview"></a>';
    const reel = '<a href="https://www.facebook.com/reel/123"><video></video><img alt="Photo"></a>';
    const cases = {
      album: bubble('a', photo + 'caption'),
      bareLink: bubble('b', link),
      videoPreview: bubble('c', reel),
      repeated: bubble('c', reel) + bubble('c', reel) + bubble('d', reel),
      nested: bubble('e', bubble('e', photo) + label),
      mixed:
        '<div>' +
        bubble('f', 'text') +
        label +
        '</div>' +
        bubble('g', photo) +
        bubble('h', link) +
        bubble('i', reel),
      bareReel: bubble('j', '<a href="https://www.instagram.com/reel/abc/"><img alt="Preview"></a>'),
      blankThenMedia: bubble('k', '') + bubble('k', photo),
    };
    const results = {};
    for (const [key, html] of Object.entries(cases)) {
      log.innerHTML = html;
      const counter = new mediaTools.MessageAggregator({ selfSenderKey: 'You' });
      for (const row of mediaTools.readBatch(log)) counter.ingest(row);
      const s = counter.snapshot();
      results[key] = [
        s.totalMessages,
        s.typeCounts.photo,
        s.typeCounts.link,
        s.typeCounts.reel ?? 0,
        s.duplicates,
      ];
    }
    log.innerHTML = cases.mixed + cases.repeated;
    const scan = new mediaTools.LiveScan(
      {
        document,
        window,
        currentConversationKey: () => '/test',
        isSameConversation: () => true,
        transcript: () => log,
        messageScroller: () => log,
        sampleHistory: () => ({
          atBoundary: true,
          noLoading: true,
          profileHeader: true,
          earliestTimestamp: { timestamp: 1 },
        }),
      },
      'full',
      () => {},
    );
    scan.context.wait = async () => {};
    const { snapshot: v } = await scan.run();
    results.history = [
      v.totalMessages,
      v.typeCounts.photo,
      v.typeCounts.link,
      v.typeCounts.reel,
      v.myMessages + v.otherMessages + v.unknownMessages === v.totalMessages && v.duplicates > 0 ? 1 : 0,
    ];
    return results;
  });
  console.log('Media [total, photo, link, reel, duplicate IDs or history reconciliation flag]', counts);
  assert.deepEqual(counts, {
    history: [6, 1, 1, 3, 1],
    album: [1, 1, 0, 0, 0],
    bareLink: [1, 0, 1, 0, 0],
    videoPreview: [1, 0, 0, 1, 0],
    repeated: [2, 0, 0, 2, 1],
    nested: [1, 1, 0, 0, 0],
    mixed: [4, 1, 1, 1, 0],
    bareReel: [1, 0, 0, 1, 0],
    blankThenMedia: [1, 1, 0, 0, 0],
  });
} finally {
  await browser.close();
}
