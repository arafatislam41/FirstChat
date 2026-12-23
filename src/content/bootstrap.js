import { MessengerAdapter } from '../messenger/adapter.js';
import { FirstChatRunner } from '../engine/runner.js';
import { getSettings, saveSettings } from '../storage/storage-manager.js';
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
  const settings = await getSettings();
  if (pending.cancelled || globalThis[GLOBAL_KEY] !== pending) return;
  const route = location.pathname;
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
  const start = async () => {
    if (runner || disposed || route !== location.pathname) return;
    panel.data = {};
    const activePanel = panel;
    runner = new FirstChatRunner(new MessengerAdapter(), settings, (update) => {
      if (!disposed && panel === activePanel) activePanel.update({ ...update, active: true });
    });
    activePanel.update({ active: true, status: 'Starting FirstChat…' });
    const completedRunner = runner;
    const result = await completedRunner.run();
    if (!disposed && runner === completedRunner && panel === activePanel) activePanel.result(result);
    if (runner === completedRunner) runner = null;
  };
  panel = new Panel(settings, {
    start,
    pause: () => {
      if (!runner) return;
      if (runner.context?.paused) runner.resume();
      else runner.pause();
    },
    jump: () => runner?.requestJump(),
    stop,
    settings: openSettings,
    savePosition: (panelPosition) => persist({ panelPosition }),
    saveCompact: (compact) => persist({ compact }),
  });
  globalThis[GLOBAL_KEY] = { stop, start };
  await start();
}

const current = globalThis[GLOBAL_KEY];
if (current) {
  current.stop?.();
} else {
  const pending = {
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
