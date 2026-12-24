import { APP } from '../shared/config.js';

const COPY = Object.freeze({
  bn: {
    ready: 'কোনো কাজ নির্বাচন করুন',
    find: 'প্রথম বার্তা খুঁজুন',
    counter: 'বার্তা গণনা',
    stats: 'কথোপকথনের পরিসংখ্যান',
    date: 'তারিখে যান',
    settings: 'সেটিংস',
    resume: 'আগের কাজ চালান',
    live: 'লাইভ গণনা',
    full: 'সম্পূর্ণ ইতিহাস',
    offline: 'অফলাইন JSON',
    pause: 'বিরতি',
    resumeTask: 'চালু',
    stop: 'বন্ধ',
    retry: 'আবার চেষ্টা',
    skip: 'এই শব্দটি বাদ দিন',
    back: 'ফিরে যান',
    close: 'বন্ধ করুন',
    minimized: 'FirstChat খুলুন',
  },
  en: {
    ready: 'Choose an action',
    find: 'Find first message',
    counter: 'Message counter',
    stats: 'Conversation statistics',
    date: 'Jump to date',
    settings: 'Settings',
    resume: 'Resume previous session',
    live: 'Live count',
    full: 'Full history scan',
    offline: 'Offline JSON',
    pause: 'Pause',
    resumeTask: 'Resume',
    stop: 'Stop',
    retry: 'Retry',
    skip: 'Skip keyword',
    back: 'Back',
    close: 'Close',
    minimized: 'Open FirstChat',
  },
});

export function clampPanelPosition(position, viewport, size) {
  if (!position || !Number.isFinite(position.left) || !Number.isFinite(position.top)) return null;
  return {
    left: Math.max(0, Math.min(viewport.width - size.width, Math.round(position.left))),
    top: Math.max(0, Math.min(viewport.height - size.height, Math.round(position.top))),
  };
}
export function normalizeTargetDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/u.test(String(value || '')) ? String(value).replaceAll('-', '_') : null;
}
export function panelProgress(data = {}) {
  const total = Math.max(0, Number(data.total) || 0);
  const completed = Math.max(0, Math.min(total, Number(data.completed) || 0));
  return { total, completed, value: total ? completed : 0 };
}
export function formatElapsed(value) {
  const seconds = Math.max(0, Math.floor(Number(value) / 1000 || 0));
  return `${seconds >= 3600 ? `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:` : ''}${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export class Panel {
  constructor(settings = {}, callbacks = {}) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.language = settings.language === 'en' ? 'en' : 'bn';
    this.words = COPY[this.language];
    this.data = {};
    this.view = 'home';
    this.minimized = Boolean(settings.compact);
    this.host = document.createElement('aside');
    this.host.dataset.firstchatPanel = 'true';
    this.host.setAttribute('aria-label', 'FirstChat Messenger Tools');
    this.host.style.cssText =
      'all:initial!important;position:fixed!important;z-index:2147483647!important;left:16px!important;bottom:16px!important;';
    this.root = this.host.attachShadow({ mode: 'closed' });
    this.render();
    document.documentElement.append(this.host);
    this.restorePosition();
    this.setMinimized(this.minimized, false);
    this.enableDrag();
  }
  render() {
    const w = this.words;
    this.root.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}#shell{width:min(360px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;padding:14px;border:1px solid #2e5a71;border-radius:16px;background:#102534;color:#edf9fc;box-shadow:0 12px 34px #0006;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}#shell[data-theme="light"]{background:#f7fcff;color:#102534;border-color:#8db9c9}header{display:flex;align-items:center;gap:8px;cursor:grab}h1{font-size:17px;margin:0;color:inherit;flex:1}button,input{font:inherit}button{border:0;border-radius:8px;background:#28536a;color:#fff;padding:8px 10px;cursor:pointer;text-align:left}button:focus-visible,input:focus-visible{outline:3px solid #6af1db;outline-offset:2px}#minimize{padding:3px 8px;background:transparent;color:inherit;font-size:18px}.status{display:grid;gap:3px;padding:10px 0;border-bottom:1px solid #2e5a71;margin-bottom:11px}.phase{font-size:12px;color:#b8d2df}#status{margin:0;min-height:20px;overflow-wrap:anywhere}.actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}.actions button:first-child{grid-column:span 2;background:#087c70}.task-controls{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}.danger{background:#854451!important}.secondary{background:transparent;border:1px solid #587b8b;color:inherit}.compact{display:none;align-items:center;gap:8px}.is-minimized .full{display:none}.is-minimized .compact{display:flex}.is-minimized{width:auto!important;padding:8px 10px!important}.counter-grid{display:grid;gap:8px}.date-row{display:flex;gap:7px;margin-top:10px}.date-row input{min-width:0;flex:1;border:1px solid #587b8b;border-radius:7px;padding:7px;background:transparent;color:inherit}.footer{display:flex;gap:7px;margin-top:12px}.footer button{flex:1}@media(prefers-color-scheme:light){#shell[data-theme="system"]{background:#f7fcff;color:#102534;border-color:#8db9c9}#shell[data-theme="system"] .phase{color:#486776}}@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}</style><section id="shell" data-theme="${this.settings.theme || 'system'}" role="region"><div class="full"><header id="drag-handle"><h1>↟ FirstChat · Messenger Tools</h1><span>v${APP.version}</span><button id="minimize" aria-label="Minimize">−</button></header><div class="status"><span id="phase" class="phase">READY</span><p id="status" role="status" aria-live="polite">${w.ready}</p></div><div id="home"><div class="actions"><button id="find">↟ ${w.find}</button><button id="counter">▤ ${w.counter}</button><button id="stats">◔ ${w.stats}</button><button id="date">⌕ ${w.date}</button><button id="settings">⚙ ${w.settings}</button><button id="help">? Help</button></div><div id="date-row" class="date-row" hidden><input id="target-date" type="date"><button id="date-go">Go</button></div><div class="task-controls"><button id="resumeSession" class="secondary">↻ ${w.resume}</button><button id="close" class="secondary">${w.close}</button></div></div><div id="counter-view" hidden><h2>${w.counter}</h2><p class="phase">${this.language === 'bn' ? 'লাইভ গণনা শুধু এখন দেখা বার্তা গণনা করে।' : 'Live count only measures currently visible messages.'}</p><div class="counter-grid"><button id="live">${w.live}</button><button id="full">${w.full}</button><button id="offline">${w.offline}</button></div><div class="footer"><button id="back" class="secondary">← ${w.back}</button></div></div><div id="task-view" hidden><progress id="progress" max="1" value="0"></progress><p id="details" class="phase"></p><div class="task-controls"><button id="pause">${w.pause}</button><button id="retry" hidden>${w.retry}</button><button id="skip" hidden>${w.skip}</button><button id="view-details" class="secondary">View details</button><button id="stop" class="danger">${w.stop}</button></div><div class="footer"><button id="back-task" class="secondary">← ${w.back}</button></div></div></div><div class="compact"><strong>↟ FirstChat</strong><button id="restore" aria-label="${w.minimized}">+</button></div></section>`;
    this.$ = (selector) => this.root.querySelector(selector);
    const call =
      (name) =>
      (...args) =>
        this.callbacks[name]?.(...args);
    this.$('#find').onclick = () => {
      this.showTask();
      call('find')();
    };
    this.$('#counter').onclick = () => this.showCounter();
    this.$('#stats').onclick = call('stats');
    this.$('#settings').onclick = call('settings');
    this.$('#help').onclick = call('help');
    this.$('#resumeSession').onclick = () => {
      this.showTask();
      call('resumeSession')();
    };
    this.$('#live').onclick = () => {
      this.showTask();
      call('live')();
    };
    this.$('#full').onclick = () => {
      this.showTask();
      call('full')();
    };
    this.$('#offline').onclick = call('offline');
    this.$('#date').onclick = () => {
      const row = this.$('#date-row');
      row.hidden = !row.hidden;
      if (!row.hidden) this.$('#target-date').focus();
    };
    this.$('#date-go').onclick = () => {
      const date = normalizeTargetDate(this.$('#target-date').value);
      if (date) {
        this.showTask();
        call('date')(date);
      } else this.$('#status').textContent = 'Choose a valid date.';
    };
    this.$('#pause').onclick = call('pause');
    this.$('#retry').onclick = call('retry');
    this.$('#skip').onclick = call('skip');
    this.$('#view-details').onclick = call('details');
    this.$('#stop').onclick = call('stop');
    this.$('#close').onclick = call('close');
    this.$('#back').onclick = () => this.showHome();
    this.$('#back-task').onclick = () => {
      call('back')();
      this.showHome();
    };
    this.$('#minimize').onclick = () => this.setMinimized(true);
    this.$('#restore').onclick = () => this.setMinimized(false);
  }
  showHome() {
    this.data = {};
    this.update({ state: 'READY', active: false });
    this.view = 'home';
    this.$('#home').hidden = false;
    this.$('#counter-view').hidden = true;
    this.$('#task-view').hidden = true;
  }
  showCounter() {
    this.view = 'counter';
    this.$('#home').hidden = true;
    this.$('#counter-view').hidden = false;
    this.$('#task-view').hidden = true;
  }
  showTask() {
    this.view = 'task';
    this.$('#home').hidden = true;
    this.$('#counter-view').hidden = true;
    this.$('#task-view').hidden = false;
  }
  setMinimized(value, persist = true) {
    this.minimized = Boolean(value);
    this.host.classList.toggle('minimized', this.minimized);
    this.$('#shell').classList.toggle('is-minimized', this.minimized);
    if (persist) this.callbacks.saveCompact?.(this.minimized);
  }
  update(data = {}) {
    this.data = { ...this.data, ...data };
    const value = this.data;
    const state = value.active ? value.state : value.category || value.state;
    const progress = panelProgress(value);
    const active = Boolean(value.active);
    const stalled = state === 'STALLED';
    const paused = state === 'PAUSED';
    const snapshot = value.snapshot || {};
    this.$('#phase').textContent = state || (active ? 'RUNNING' : 'READY');
    this.$('#status').textContent = value.message || value.status || this.words.ready;
    this.$('#progress').max = Math.max(1, progress.total);
    this.$('#progress').value = progress.value;
    this.$('#progress').hidden = !active || !progress.total;
    const total = snapshot.totalMessages ?? value.counts?.total;
    const count = Number.isFinite(Number(total))
      ? `${total} messages`
      : progress.total
        ? `${progress.completed} / ${progress.total}`
        : '';
    const people = Number.isFinite(Number(snapshot.myMessages))
      ? `You ${snapshot.myMessages} · Other ${snapshot.otherMessages ?? 0}`
      : '';
    this.$('#details').textContent = [
      count,
      people,
      value.keyword,
      value.results ? `${value.results} results` : '',
      Number.isFinite(Number(value.skipped)) ? `${value.skipped} skipped` : '',
      snapshot.coverage || '',
      snapshot.unknownMessages != null ? 'Unknown ' + snapshot.unknownMessages : '',
      snapshot.totalMessages
        ? 'You ' +
          ((snapshot.myMessages / snapshot.totalMessages) * 100).toFixed(1) +
          '% · Other ' +
          ((snapshot.otherMessages / snapshot.totalMessages) * 100).toFixed(1) +
          '%'
        : '',
      snapshot.firstTimestamp ? new Date(snapshot.firstTimestamp).toLocaleDateString() : '',
      value.earliest?.timestamp ? new Date(value.earliest.timestamp).toLocaleDateString() : '',
      value.steps ? `${value.steps} steps` : '',
      value.elapsed ? formatElapsed(value.elapsed) : '',
    ]
      .filter(Boolean)
      .join(' • ');
    this.$('#pause').hidden = !active || stalled;
    this.$('#pause').textContent = paused ? this.words.resumeTask : this.words.pause;
    this.$('#retry').hidden = !stalled;
    this.$('#skip').hidden = !stalled;
    this.$('#stop').hidden = !active && !stalled;
  }
  result(data = {}) {
    this.update({
      ...data,
      state: data.category || data.state,
      status: data.message || data.status,
      active: false,
    });
  }
  destroy() {
    this.host.remove();
  }
  restorePosition() {
    const position = clampPanelPosition(
      this.settings.panelPosition,
      { width: window.innerWidth, height: window.innerHeight },
      { width: this.host.offsetWidth, height: this.host.offsetHeight },
    );
    if (position) this.applyPosition(position);
  }
  applyPosition(position) {
    this.host.style.left = `${position.left}px`;
    this.host.style.top = `${position.top}px`;
    this.host.style.bottom = 'auto';
  }
  enableDrag() {
    let origin = null;
    const handle = this.$('#drag-handle');
    handle.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      origin = {
        x: event.clientX,
        y: event.clientY,
        left: this.host.offsetLeft,
        top: this.host.offsetTop,
      };
      handle.setPointerCapture?.(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (!origin) return;
      const position = clampPanelPosition(
        { left: origin.left + event.clientX - origin.x, top: origin.top + event.clientY - origin.y },
        { width: window.innerWidth, height: window.innerHeight },
        { width: this.host.offsetWidth, height: this.host.offsetHeight },
      );
      if (position) this.applyPosition(position);
    });
    const save = () => {
      if (!origin) return;
      origin = null;
      this.callbacks.savePosition?.({ left: this.host.offsetLeft, top: this.host.offsetTop });
    };
    handle.addEventListener('pointerup', save);
    handle.addEventListener('pointercancel', save);
  }
}
