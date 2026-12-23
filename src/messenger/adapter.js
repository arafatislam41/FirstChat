import { normalizeText } from '../shared/config.js';
import { parseTimestampEvidence } from '../core/date-evidence.js';

const SEARCH_SELECTORS = [
  'input[placeholder="Search in conversation"]',
  'input[aria-label="Search in conversation"]',
  'input[placeholder="কথোপকথনে অনুসন্ধান করুন"],input[aria-label="কথোপকথনে অনুসন্ধান করুন"]',
];
const MESSAGE_LABEL = '[aria-label*="Message sent"], [aria-label*="মেসেজ পাঠানো"],time[datetime]';
const safeText = (element) => normalizeText(element?.innerText || element?.textContent || '');
const rectangle = (element) => element.getBoundingClientRect();

export class MessengerAdapter {
  constructor(document = globalThis.document, window = globalThis.window) {
    this.document = document;
    this.window = window;
  }
  all(selector, root = this.document) {
    return [...root.querySelectorAll(selector)];
  }
  isVisible(element) {
    if (!element?.isConnected) return false;
    const box = rectangle(element);
    const style = this.window.getComputedStyle(element);
    return (
      box.width > 0 &&
      box.height > 0 &&
      box.bottom > 0 &&
      box.top < this.window.innerHeight &&
      box.right > 0 &&
      box.left < this.window.innerWidth &&
      style.visibility !== 'hidden' &&
      style.display !== 'none'
    );
  }
  currentConversationKey() {
    return this.window.location.pathname.replace(/\/+$/u, '');
  }
  isSameConversation(key) {
    return Boolean(key) && this.currentConversationKey() === key;
  }
  transcript() {
    return (
      this.all('[role="log"], [role="grid"]')
        .filter(
          (node) =>
            !node.closest('nav,[role=navigation],aside') &&
            (node.role === 'log' ||
              node.getAttribute('role') === 'log' ||
              node.querySelector(MESSAGE_LABEL)) &&
            this.isVisible(node) &&
            rectangle(node).width > 180 &&
            rectangle(node).height > 100,
        )
        .sort((a, b) => rectangle(b).height - rectangle(a).height)[0] || null
    );
  }
  findSearchInput() {
    return (
      SEARCH_SELECTORS.flatMap((selector) => this.all(selector)).find(
        (node) =>
          this.isVisible(node) &&
          ['search', 'text'].includes(node.type) &&
          !node.disabled &&
          !node.readOnly &&
          !node.closest(
            '[contenteditable],form,nav,[role=navigation],[role=log],[role=grid],[role=row]',
          ),
      ) || null
    );
  }
  buttonByLabel(labels) {
    const expected = new Set(labels.map(normalizeText));
    return (
      this.all('[role="button"], button').find(
        (node) =>
          this.isVisible(node) &&
          (!labels.includes('Search') || rectangle(node).left > this.window.innerWidth * 0.5) &&
          !node.closest(
            '[role=grid],form,[contenteditable],[role="log"],nav,[role="navigation"],[role="row"]',
          ) &&
          expected.has(normalizeText(node.getAttribute('aria-label') || node.innerText)),
      ) || null
    );
  }
  async waitFor(find, context, attempts = 12, delay = 250) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      context.throwIfCancelled();
      const value = find();
      if (value) return value;
      await context.wait(delay);
    }
    return null;
  }
  async prepareSearch(context, conversationKey) {
    if (!this.isSameConversation(conversationKey))
      throw new Error('Conversation changed before search could be opened.');
    if (this.findSearchInput()) return true;
    let search = this.buttonByLabel(['Search', 'সার্চ']);
    if (!search) {
      const information = this.buttonByLabel(['Conversation information', 'চ্যাটের তথ্য']);
      if (!information) return false;
      context.throwIfCancelled();
      if (!this.isSameConversation(conversationKey))
        throw new Error('Conversation changed before opening search.');
      information.click();
      search = await this.waitFor(() => this.buttonByLabel(['Search', 'সার্চ']), context);
    }
    if (!search) return false;
    context.throwIfCancelled();
    if (!this.isSameConversation(conversationKey))
      throw new Error('Conversation changed before opening search.');
    search.click();
    return Boolean(await this.waitFor(() => this.findSearchInput(), context));
  }
  setSearchValue(input, value, context, conversationKey) {
    context.throwIfCancelled();
    if (!this.isSameConversation(conversationKey))
      throw new Error('Conversation changed before search input.');
    if (input !== this.findSearchInput() || input.closest('[contenteditable="true"]'))
      throw new Error('Conversation search field was replaced.');
    input.focus({ preventScroll: true });
    const setter = Object.getOwnPropertyDescriptor(this.window.HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('Unable to set the conversation search field.');
    const verify = () => {
      context.throwIfCancelled();
      if (!this.isSameConversation(conversationKey) || input !== this.findSearchInput())
        throw Error('Search changed');
    };
    verify();
    setter.call(input, value);
    input.dispatchEvent(new this.window.Event('input', { bubbles: true }));
    if (!value) return;
    verify();
    if (input.value !== value) throw Error('Search value changed');
    input.dispatchEvent(
      new this.window.KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    );
    verify();
    if (input.value !== value) throw Error('Search value changed');
    input.dispatchEvent(
      new this.window.KeyboardEvent('keyup', {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    );
  }
  resultRows(keyword) {
    const field = this.findSearchInput();
    if (!field || normalizeText(field.value) !== normalizeText(keyword)) return [];
    const fieldBox = rectangle(field);
    const unique = new Set();
    for (const abbr of this.all('abbr', field.closest('aside,[role=complementary]') || this.document)) {
      const row = abbr.closest('[role="button"]');
      if (
        !row ||
        row.closest('[role=grid],[role=log],nav,[role=navigation],a,form,[contenteditable]') ||
        row.querySelector('input,button,a,[role=button]') ||
        /^(send|call|delete|block|report)\b/i.test(row.getAttribute('aria-label') || '')
      )
        continue;
      const box = rectangle(row);
      const text = safeText(row);
      if (
        box.width < 105 ||
        box.height < 24 ||
        box.height > 240 ||
        box.right < fieldBox.left ||
        box.left > fieldBox.right ||
        box.left < fieldBox.left - 150 ||
        !text.includes(normalizeText(keyword))
      )
        continue;
      unique.add(row);
    }
    return [...unique].sort((a, b) => rectangle(a).top - rectangle(b).top);
  }
  rowEvidence(row) {
    return parseTimestampEvidence(row?.querySelector('abbr')?.textContent || '', {
      source: 'search-result-date',
    });
  }
  rowFingerprint(row) {
    return `${safeText(row).slice(0, 180)}|${row.querySelector('abbr')?.textContent?.trim() || ''}`;
  }
  chooseOldestVisibleRow(rows) {
    const dated = rows
      .map((row) => ({ row, evidence: this.rowEvidence(row) }))
      .filter((item) => Number.isFinite(item.evidence?.timestamp));
    if (dated.length)
      return dated.sort(
        (a, b) =>
          (this.target
            ? Math.abs(a.evidence.timestamp - this.target) - Math.abs(b.evidence.timestamp - this.target)
            : a.evidence.timestamp - b.evidence.timestamp) ||
          rectangle(b.row).top - rectangle(a.row).top,
      )[0].row;
    return rows.length === 1 ? rows[0] : null;
  }
  scrollParent(element, reject = () => false) {
    for (
      let parent = element?.parentElement;
      parent && parent !== this.document.body;
      parent = parent.parentElement
    ) {
      const style = this.window.getComputedStyle(parent);
      if (
        parent.clientHeight > 80 &&
        parent.scrollHeight > parent.clientHeight + 1 &&
        /auto|scroll/u.test(style.overflowY) &&
        !reject(parent)
      )
        return parent;
    }
    return null;
  }
  resultPane(row) {
    return this.scrollParent(
      row,
      (parent) =>
        parent.contains(this.findSearchInput()) || Boolean(parent.querySelector('[role="log"]')),
    );
  }
  async loadResults(keyword, context, onProgress) {
    let rows = await this.waitFor(
      () => (this.resultRows(keyword).length ? this.resultRows(keyword) : null),
      context,
      16,
      250,
    );
    if (!rows) return [];
    const path = this.currentConversationKey();
    const fingerprints = new Set();
    let oldest = null;
    let stable = 0;
    let prior = '';
    let mutations = 0;
    const observer = this.window.MutationObserver
      ? new this.window.MutationObserver(() => {
          mutations += 1;
        })
      : null;
    try {
      observer?.observe(rows[0].parentElement, { childList: true, subtree: true });
      for (let round = 0; round < 30; round += 1) {
        context.throwIfCancelled();
        rows = this.resultRows(keyword);
        if (!rows.length) return [];
        const pane = this.resultPane(rows.at(-1));
        for (const row of rows) {
          const fingerprint = this.rowFingerprint(row);
          if (fingerprints.size < 2048) fingerprints.add(fingerprint);
          const time = this.rowEvidence(row)?.timestamp;
          if (
            Number.isFinite(time) &&
            (!oldest ||
              (this.target
                ? Math.abs(time - this.target) < Math.abs(oldest.time - this.target)
                : time < oldest.time))
          )
            oldest = { fingerprint, time, offset: pane?.scrollTop ?? 0 };
        }
        const signature = `${rows.length}|${pane?.scrollHeight || 0}|${this.rowFingerprint(rows[0])}|${this.rowFingerprint(rows.at(-1))}|${mutations}`;
        onProgress?.({ visible: rows.length, discovered: fingerprints.size, round });
        stable = signature === prior ? stable + 1 : 0;
        prior = signature;
        if (!this.isSameConversation(path)) throw Error('Conversation changed');
        if (rows[0].parentElement.querySelector('[aria-busy=true],[role=progressbar]')) {
          stable = 0;
          await context.wait(600);
          continue;
        }
        if (
          stable >= (pane ? 5 : 3) &&
          (!pane || pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 3)
        )
          break;
        if (pane)
          pane.scrollTop = Math.min(
            pane.scrollHeight,
            pane.scrollTop + Math.max(1, pane.clientHeight * 0.9),
          );
        await context.wait(pane ? 450 : 300);
      }
      const current = this.resultRows(keyword);
      if (!oldest || current.some((row) => this.rowFingerprint(row) === oldest.fingerprint))
        return current;
      const pane = current.length && this.resultPane(current.at(-1));
      if (!pane) return [];
      context.throwIfCancelled();
      pane.scrollTop = oldest.offset;
      return (
        (await this.waitFor(
          () => {
            const restored = this.resultRows(keyword);
            return restored.some((row) => this.rowFingerprint(row) === oldest.fingerprint)
              ? restored
              : null;
          },
          context,
          8,
          200,
        )) ?? []
      );
    } finally {
      observer?.disconnect();
    }
  }
  visibleTimestampEvidence(keyword = '') {
    const log = this.transcript();
    if (!log) return [];
    const bounds = rectangle(log);
    const word = normalizeText(keyword);
    const output = [];
    for (const node of this.all(MESSAGE_LABEL, log)) {
      const box = rectangle(node);
      if (box.height <= 0 || box.bottom <= bounds.top || box.top >= bounds.bottom) continue;
      const evidence = parseTimestampEvidence(
        node.getAttribute('datetime') || node.getAttribute('aria-label') || '',
        { source: 'message-accessibility-label' },
      );
      if (evidence?.precision >= 3 && Number.isFinite(evidence.timestamp))
        output.push({
          evidence,
          exactMatch: word ? safeText(node).includes(word) : false,
          distance: Math.abs((box.top + box.bottom - bounds.top - bounds.bottom) / 2),
        });
    }
    return output.sort((a, b) => Number(b.exactMatch) - Number(a.exactMatch) || a.distance - b.distance);
  }
  async jumpToRow(keyword, row, context, expectedEvidence, conversationKey) {
    const fingerprint = this.rowFingerprint(row);
    const current = this.resultRows(keyword).find((item) => this.rowFingerprint(item) === fingerprint);
    if (!current || !current.isConnected) return null;
    context.throwIfCancelled();
    if (!this.isSameConversation(conversationKey)) throw new Error('Conversation changed before jump.');
    current.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    await context.wait(200);
    context.throwIfCancelled();
    if (!this.isSameConversation(conversationKey)) throw new Error('Conversation changed before jump.');
    if (
      !this.isVisible(current) ||
      !this.resultRows(keyword).includes(current) ||
      this.rowFingerprint(current) !== fingerprint
    )
      return null;
    const before = this.visibleTimestampEvidence(keyword);
    const rowDate = this.rowEvidence(current);
    let prior = null;
    current.click();
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await context.wait(350);
      if (!this.isSameConversation(conversationKey))
        throw new Error('Conversation changed while verifying a jump.');
      const entries = this.visibleTimestampEvidence(keyword);
      const selected = entries.find((entry) => {
        const t = entry.evidence.timestamp;
        if (!Number.isFinite(t) || !entry.exactMatch) return false;
        if (expectedEvidence?.timestamp != null) return t === expectedEvidence.timestamp;
        if (rowDate?.lowerBound != null && (t < rowDate.lowerBound || t > rowDate.upperBound))
          return false;
        return (
          !before.some((old) => old.exactMatch && old.evidence.timestamp === t) ||
          (rowDate?.confidence === 'EXACT' && t === rowDate.timestamp)
        );
      });
      if (!selected) {
        prior = null;
        continue;
      }
      if (prior === selected.evidence.timestamp)
        return { fingerprint, evidence: selected.evidence, exactMatch: true };
      prior = selected.evidence.timestamp;
    }
    return null;
  }
  messageScroller() {
    const transcript = this.transcript();
    if (!transcript) return null;
    if (
      this.scroller &&
      transcript.contains(this.scroller) &&
      this.isVisible(this.scroller) &&
      this.scroller.scrollHeight > this.scroller.clientHeight
    )
      return this.scroller;
    const candidates = [transcript, ...this.all('div', transcript)].filter(
      (node) =>
        node.clientHeight > 100 &&
        node.scrollHeight > node.clientHeight + 2 &&
        /auto|scroll/u.test(this.window.getComputedStyle(node).overflowY),
    );
    return (this.scroller = candidates.sort((a, b) => b.clientHeight - a.clientHeight)[0] || transcript);
  }
  sampleHistory(container) {
    const transcript = this.transcript();
    if (!transcript || !container) return { atBoundary: false, stable: false, noLoading: false };
    const reverse = this.window.getComputedStyle(container).flexDirection === 'column-reverse';
    const top = reverse ? container.clientHeight - container.scrollHeight : 0;
    const messages = this.all(MESSAGE_LABEL, transcript).filter((node) => this.isVisible(node));
    const first = messages.sort((a, b) => rectangle(a).top - rectangle(b).top)[0];
    const earliestTimestamp = first
      ? parseTimestampEvidence(
          first.getAttribute('datetime') || first.getAttribute('aria-label') || '',
          { source: 'message-accessibility-label' },
        )
      : null;
    const firstTop = rectangle(first || transcript).top;
    const headers = this.all('header,[role=banner],[role=heading],h2,h3,[role=note]', transcript).filter(
      (e) =>
        this.isVisible(e) &&
        !e.closest(MESSAGE_LABEL + ',[role=row],[role=article]') &&
        !e.querySelector(MESSAGE_LABEL) &&
        rectangle(e).bottom <= firstTop + 1,
    );
    const head = headers.map(safeText).join(' ').slice(0, 600);
    return {
      atBoundary: Math.abs(container.scrollTop - top) <= 3,
      noLoading: !transcript.querySelector('[aria-busy="true"],[role="progressbar"]'),
      earliestTimestamp,
      profileHeader: headers.some(
        (h) => h.querySelector('img') && h.querySelector('h2,h3,[role=heading]'),
      ),
      encryptionNotice: /end.to.end encryption|secured with end.to.end|এন্ড টু এন্ড এনক্রিপ/u.test(head),
      introduction: /started a conversation|conversation began|কথোপকথন শুরু/u.test(head),
    };
  }
}
