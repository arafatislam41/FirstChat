import { MessengerAdapter } from '../messenger/adapter.js';
import { FirstChatRunner } from '../engine/runner.js';
import { LiveScan } from '../live/scan.js';
import { getCheckpoint, getSettings, saveSettings } from '../storage/storage-manager.js';
import { Panel } from '../ui/panel.js';

const GLOBAL_KEY = '__firstChatV5Controller__';
const openSettings = () => {
  try {
    globalThis.chrome?.runtime?.sendMessage({ type: 'firstchat:open-options' })?.catch(() => undefined);
  } catch {
    /* Extension may be reloading. */
  }
};

async function bootstrap(pending) {
  const route = pending.route;
  const settings = await getSettings();
  if (location.pathname !== route) {
    pending.stop();
    return;
  }
  if (pending.cancelled || globalThis[GLOBAL_KEY] !== pending) return;

  let runner = null;
  let panel = null;
  let disposed = false;
  const persist = async (patch) => {
    Object.assign(settings, patch);
    await saveSettings(patch).catch(() => {});
  };
  const stop = () => {
    if (disposed) return;
    disposed = true;
    clearInterval(watch);
    runner?.stop();
    runner = null;
    panel?.destroy();
    panel = null;
    if (globalThis[GLOBAL_KEY]?.stop === stop) delete globalThis[GLOBAL_KEY];
  };
  const watch = setInterval(() => {
    if (location.pathname !== route || !panel?.host.isConnected || !chrome.runtime?.id) stop();
  }, 450);
  let snapshot = null,
    serial = 0;
  const cancel = () => {
    serial++;
    runner?.stop();
    runner = null;
  };
  const home = () => {
    cancel();
    panel.showHome();
  };
  const openStats = async (value) => {
    if (
      !(await chrome.runtime
        .sendMessage({ type: 'firstchat:open-stats', snapshot: value })
        .catch(() => false))
    )
      panel.result({ category: 'ERROR', message: 'Unable to open report.' });
  };
  const start = async (kind, date) => {
    if (runner || disposed || location.pathname !== route) return;
    panel.data = {};
    const token = ++serial;
    const active = () => token === serial && !disposed && location.pathname === route;
    runner = { stop() {} };
    const started = Date.now();
    const update = (data) => {
      if (active()) {
        if (data.snapshot) snapshot = data.snapshot;
        panel.update({ ...data, active: true, kind, elapsed: Date.now() - started });
      }
    };
    try {
      const options = { ...(await getSettings()), autoResume: kind === 'resume' };
      if (kind === 'date') {
        options.searchMode = 'target-date';
        options.targetDate = date.replaceAll('_', '-');
      } else if (options.searchMode === 'target-date') options.searchMode = 'exhaustive';
      const adapter = new MessengerAdapter();
      if (kind === 'resume' && !(await getCheckpoint(adapter.currentConversationKey(), options)))
        throw Error('No compatible session for this conversation.');
      if (!active()) return;
      const count = kind === 'live' || kind === 'full';
      if (count) snapshot = null;
      runner = count
        ? new LiveScan(adapter, kind, update)
        : new FirstChatRunner(adapter, options, update);
      update({ state: 'PREPARING' });
      const result = await runner.run();
      if (active()) {
        if (result.snapshot) snapshot = result.snapshot;
        panel.result({ ...result, kind, active: false });
      }
    } catch (e) {
      if (active())
        panel.result({
          category: 'ERROR',
          message:
            e.message === 'No compatible session for this conversation.'
              ? e.message
              : 'Unable to continue safely.',
        });
    } finally {
      if (active()) runner = null;
    }
  };
  panel = new Panel(settings, {
    find: () => start('find'),
    live: () => start('live'),
    full: () => start('full'),
    date: (d) => start('date', d),
    resumeSession: () => start('resume'),
    stats: () => openStats(snapshot),
    offline: () => openStats(null),
    details: () => openStats(snapshot),
    retry: () => runner?.retry?.(),
    skip: () => runner?.skip?.(),
    pause: () => (runner?.context?.paused ? runner.resume() : runner?.pause?.()),
    stop: () => {
      cancel();
      panel.result({ category: 'CANCELLED', active: false, message: 'Stopped' });
    },
    close: stop,
    back: home,
    settings: openSettings,
    help: () =>
      panel.update({
        state: 'HELP',
        status:
          settings.language === 'bn'
            ? 'পূর্ণ চ্যাট খুলে ট্যাব সামনে রাখুন। আটকে গেলে আবার চেষ্টা করুন বা একটি শব্দ বাদ দিন। গণনার ফল আংশিক।'
            : 'Open a full thread and keep this tab visible. Retry stalled terms or skip explicitly. Live counts are partial.',
      }),
    savePosition: (panelPosition) => persist({ panelPosition }),
    saveCompact: (compact) => persist({ compact }),
  });
  globalThis[GLOBAL_KEY] = { stop, route, show: () => panel.setMinimized?.(false) };
}
const current = globalThis[GLOBAL_KEY];
if (current) {
  if (current.route === location.pathname) current.show?.();
  else current.stop?.();
} else {
  const pending = {
    route: location.pathname,
    cancelled: false,
    stop() {
      pending.cancelled = true;
      if (globalThis[GLOBAL_KEY] === pending) delete globalThis[GLOBAL_KEY];
    },
  };
  globalThis[GLOBAL_KEY] = pending;
  bootstrap(pending).catch(() => {
    pending.stop();
  });
}
