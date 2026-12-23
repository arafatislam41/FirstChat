import { APP } from '../shared/config.js';

const COPY = Object.freeze({
  bn: {
    ready: 'একটি Messenger চ্যাট খুলে শুরু করুন',
    start: 'শুরু',
    pause: 'বিরতি',
    resume: 'চালু',
    stop: 'বন্ধ',
    jump: 'এখনই যান',
    settings: 'সেটিংস',
    candidates: 'যাচাইকৃত ফল',
    working: 'কাজ চলছে',
    minimized: 'FirstChat খুলুন',
    steps: 'স্ক্রল ধাপ',
  },
  en: {
    ready: 'Open a Messenger conversation and start',
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    jump: 'Jump now',
    settings: 'Settings',
    candidates: 'Verified candidates',
    working: 'Working',
    minimized: 'Open FirstChat',
    steps: 'scroll steps',
  },
});

export function clampPanelPosition(position, viewport, size) {
  if (!position || !Number.isFinite(position.left) || !Number.isFinite(position.top)) return null;
  return {
    left: Math.max(0, Math.min(viewport.width - size.width, Math.round(position.left))),
    top: Math.max(0, Math.min(viewport.height - size.height, Math.round(position.top))),
  };
}

export function panelProgress(data = {}) {
  const total = Math.max(0, Number(data.total) || 0);
  const completed = Math.max(0, Math.min(total, Number(data.completed) || 0));
  return { total, completed, value: total ? completed : 0 };
}

export class Panel {
  constructor(settings, callbacks = {}) {
    this.settings = settings || {};
    this.callbacks = callbacks;
    this.language = this.settings.language === 'en' ? 'en' : 'bn';
    this.words = COPY[this.language];
    this.minimized = Boolean(this.settings.compact);
    this.host = document.createElement('aside');
    this.host.dataset.firstchatPanel = 'true';
    this.host.setAttribute('aria-label', 'FirstChat');
    this.host.style.cssText =
      'all:initial!important;position:fixed!important;z-index:2147483647!important;left:16px!important;bottom:16px!important;';
    this.root = this.host.attachShadow({ mode: 'closed' });
    this.render();
    document.documentElement.append(this.host);
    this.restorePosition();
    this.setMinimized(this.minimized);
    this.enableDrag();
  }
  render() {
    const w = this.words;
    this.root.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box}section{width:min(340px,calc(100vw - 32px));padding:14px;border:1px solid var(--fc-border);border-radius:14px;background:var(--fc-bg);color:var(--fc-fg);box-shadow:0 10px 30px #0007;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}section[data-theme="light"]{--fc-bg:#f7fcff;--fc-fg:#102534;--fc-muted:#476878;--fc-border:#8db9c9;--fc-button:#28647c}section[data-theme="dark"]{--fc-bg:#102534;--fc-fg:#ecf8fc;--fc-muted:#b8d2df;--fc-border:#2e5a71;--fc-button:#28536a}section[data-theme="system"]{--fc-bg:#102534;--fc-fg:#ecf8fc;--fc-muted:#b8d2df;--fc-border:#2e5a71;--fc-button:#28536a}@media(prefers-color-scheme:light){section[data-theme="system"]{--fc-bg:#f7fcff;--fc-fg:#102534;--fc-muted:#476878;--fc-border:#8db9c9;--fc-button:#28647c}}header{display:flex;align-items:center;gap:8px;cursor:grab}h1{font-size:16px;margin:0;color:var(--fc-fg);flex:1}#version{font-size:11px;color:var(--fc-muted)}button{border:0;border-radius:7px;background:var(--fc-button);color:white;padding:7px 9px;cursor:pointer;font:inherit}button:focus-visible{outline:3px solid #6af1db;outline-offset:2px}button[hidden]{display:none}#start{background:#087c70}#stop{background:#79404b}#minimize{padding:3px 7px;background:transparent;color:var(--fc-fg);font-size:18px;line-height:1}progress{width:100%;height:7px;accent-color:#54d5c4;margin:10px 0 5px}p{overflow-wrap:anywhere;margin:5px 0;min-height:40px}.meta{display:flex;justify-content:space-between;gap:8px;color:var(--fc-muted);font-size:12px}.details{display:block;color:var(--fc-muted);white-space:pre-line;overflow-wrap:anywhere}.controls{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.compact{display:none}:host(.minimized) .full{display:none}:host(.minimized) .compact{display:flex;align-items:center;gap:8px}:host(.minimized) section{width:auto;padding:8px 10px}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}</style><section data-theme="${this.settings.theme || 'system'}" role="region" aria-label="FirstChat control panel"><div class="full"><header id="drag-handle"><h1>↟ FirstChat</h1><span id="version">v${APP.version}</span><button id="minimize" aria-label="Minimize">−</button></header><progress id="progress" max="1" value="0" aria-label="Search progress"></progress><div class="meta"><span id="phase">${w.ready}</span><span id="count">0 / 0</span></div><p id="status" role="status" aria-live="polite">${w.ready}</p><small class="details" id="details">${w.candidates}: 0</small><div class="controls"><button id="start">${w.start}</button><button id="pause" hidden>${w.pause}</button><button id="jump" hidden>${w.jump}</button><button id="stop" hidden>${w.stop}</button><button id="copy">${this.language === 'bn' ? 'রিপোর্ট কপি' : 'Copy diagnostics'}</button><button id="settings" aria-label="${w.settings}">⚙</button></div></div><div class="compact"><strong>↟ FirstChat</strong><button id="restore" aria-label="${w.minimized}">+</button></div></section>`;
    this.$ = (selector) => this.root.querySelector(selector);
    this.$('#copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(this.report));
        this.$('#copy').textContent = this.language === 'bn' ? 'কপি হয়েছে' : 'Copied';
      } catch {
        this.$('#copy').textContent = this.language === 'bn' ? 'কপি হয়নি' : 'Copy failed';
      }
    };
    this.$('#start').addEventListener('click', () => this.callbacks.start?.());
    this.$('#pause').addEventListener('click', () => this.callbacks.pause?.());
    this.$('#jump').addEventListener('click', () => this.callbacks.jump?.());
    this.$('#stop').addEventListener('click', () => this.callbacks.stop?.());
    this.$('#settings').addEventListener('click', () => this.callbacks.settings?.());
    this.$('#minimize').addEventListener('click', () => this.setMinimized(true));
    this.$('#restore').addEventListener('click', () => this.setMinimized(false));
  }
  setMinimized(value) {
    this.minimized = Boolean(value);
    this.host.classList.toggle('minimized', this.minimized);
    this.callbacks.saveCompact?.(this.minimized);
  }
  update(data = {}) {
    this.data = { ...this.data, ...data };
    data = this.data;
    const progress = panelProgress(data);
    this.report = {
      version: APP.version,
      mode: this.settings.searchMode,
      state: data.state,
      completed: progress.completed,
      steps: data.steps,
      candidates: data.candidates,
    };
    const bn = this.language === 'bn';
    const messages = {
      SEARCHING: 'সার্চ চলছে',
      LOADING_RESULTS: 'ফল লোড হচ্ছে',
      VALIDATING_RESULTS: 'ফল যাচাই করছি',
      VERIFYING_JUMP: 'তারিখ মিলিয়ে দেখছি',
      RANKING: 'তারিখ তুলনা করছি',
      PAUSED: 'বিরতি চলছে',
      SCROLLING: 'পুরোনো বার্তা খুঁজছি',
      VERIFYING_HISTORY: 'ইতিহাসের শুরু যাচাই করছি',
      BEGINNING_OF_AVAILABLE_HISTORY: 'এই ব্রাউজারে দেখা ইতিহাসের শুরু পাওয়া গেছে।',
      POSSIBLE_BEGINNING: 'ইতিহাসের শুরু হতে পারে। নিশ্চিত করা যায়নি।',
      INCOMPLETE_HISTORY: 'আরও পুরোনো ইতিহাস এখানে দেখা যাচ্ছে না।',
      SEARCH_FAILED: 'কোনো ফলের তারিখ নিশ্চিত করা যায়নি।',
      TARGET_REACHED: 'চাওয়া দিনের বার্তা দেখা যাচ্ছে।',
      NAVIGATION_STALLED: 'আর এগোনো যায়নি।',
      CANCELLED: 'কাজ বন্ধ হয়েছে।',
    };
    if (bn && messages[data.state])
      data = {
        ...data,
        status:
          messages[data.state] +
          (['SEARCHING', 'LOADING_RESULTS'].includes(data.state) ? ' • ' + (data.keyword || '') : ''),
      };
    const active = Boolean(data.active);
    const paused = data.state === 'PAUSED';
    this.$('#progress').max = Math.max(progress.total, 1);
    this.$('#progress').value = progress.value;
    this.$('#count').textContent = progress.total
      ? `${progress.completed} / ${progress.total}`
      : data.steps
        ? `${data.steps} ${this.words.steps}`
        : '';
    this.$('#phase').textContent = data.state || (active ? this.words.working : 'READY');
    this.$('#status').textContent = data.status || this.words.ready;
    const earliest = data.earliest?.timestamp
      ? new Date(data.earliest.timestamp).toLocaleString(
          bn ? 'bn-BD' : 'en-GB',
          data.earliest.confidence === 'EXACT'
            ? { dateStyle: 'medium', timeStyle: 'short' }
            : { dateStyle: 'medium' },
        )
      : '';
    this.$('#details').textContent =
      `${this.words.candidates}: ${Number(data.candidates) || 0}${data.results ? `\n${data.results} ${bn ? 'টি ফল দেখা গেছে' : 'results observed'}` : ''}${earliest ? `\n${earliest}` : ''}`;
    this.$('#start').hidden = active;
    this.$('#pause').hidden = !active;
    this.$('#pause').textContent = paused ? this.words.resume : this.words.pause;
    this.$('#jump').hidden = !active || !(Number(data.candidates) > 0);
    this.$('#stop').hidden = false;
    this.$('#stop').textContent = active ? this.words.stop : bn ? 'বন্ধ' : 'Close';
    this.$('#jump').hidden ||= ![
      'SEARCHING',
      'LOADING_RESULTS',
      'VERIFYING_JUMP',
      'VALIDATING_RESULTS',
    ].includes(data.state);
    this.$('#progress').hidden = !active || !progress.total;
  }
  result(result = {}) {
    this.update({
      active: false,
      status: result.message,
      state: result.category,
      earliest: result.evidence,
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
