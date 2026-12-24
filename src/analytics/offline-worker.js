import { analyzeExportFiles } from './offline-json.js';

const cancelledRuns = new Set();

self.addEventListener('message', async (event) => {
  const { type, runId, files, options = {} } = event.data || {};
  if (type === 'cancel' && runId) {
    cancelledRuns.add(runId);
    return;
  }
  if (type !== 'analyze' || !runId) return;
  cancelledRuns.delete(runId);
  try {
    const result = await analyzeExportFiles(files, {
      ...options,
      shouldCancel: () => cancelledRuns.has(runId),
      onProgress: (progress) => self.postMessage({ type: 'progress', runId, progress }),
    });
    self.postMessage({ type: 'complete', runId, result });
  } catch (error) {
    self.postMessage({
      type: 'error',
      runId,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    cancelledRuns.delete(runId);
  }
});
