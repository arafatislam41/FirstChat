import { MessageAggregator } from '../analytics/aggregator.js';
import { isReelLink } from '../analytics/count-policy.js';
import { RunContext } from '../core/cancellation.js';
import { parseTimestampEvidence } from '../core/date-evidence.js';

const messageLabel =
  '[aria-label^="Enter, Message sent "],[aria-label^="Message sent "],[aria-label^="মেসেজ পাঠানো"]';
const selector = '[data-message-id],' + messageLabel;
function messageContainer(label, log) {
  if (label.hasAttribute('data-message-id')) return label;
  for (let p = label.parentElement; p && p !== log; p = p.parentElement) {
    if (p.hasAttribute('data-message-id')) return p;
    if (p.querySelectorAll(messageLabel).length !== 1) break;
    const ids = p.querySelectorAll('[data-message-id]');
    if (ids.length === 1) return ids[0];
    if (ids.length > 1) break;
  }
  return label;
}
export function readBatch(log) {
  const rows = [...log.querySelectorAll(selector)].filter(
    (n) =>
      !n.parentElement?.closest(selector) &&
      !n.closest('[aria-hidden=true],[role=separator],[role=progressbar]') &&
      n.getClientRects().length,
  );
  // Pair accessibility controls only with their own bubble. An adjacent
  // unlabelled photo or shared post is still a separate message.
  const pairs = new Map();
  const mounted = new Set(rows);
  for (const row of rows) {
    if (!row.matches?.(messageLabel)) continue;
    const bubble = messageContainer(row, log);
    if (bubble !== row && mounted.has(bubble)) pairs.set(bubble, row);
  }
  const paired = new Set(pairs.values());
  return rows
    .filter((n) => !paired.has(n))
    .map((node) => {
      const labelled =
        pairs.get(node) ||
        (node.matches?.(messageLabel) ? node : node.querySelector(messageLabel) || node);
      const label = labelled.getAttribute('aria-label') || '';
      const sender =
        node.getAttribute('data-sender') ||
        label.match(/^(?:Enter,\s*)?Message sent [^\n]*? by ([^:\n]{1,100})(?::|$)/i)?.[1]?.trim();
      const time = node.querySelector('time[datetime]')?.dateTime || label.split(/ by /i, 1)[0];
      const timestamp = parseTimestampEvidence(time)?.timestamp;
      const links = [
        ...(node.matches?.('a[href]') ? [node] : []),
        ...Array.from(node.querySelectorAll?.('a[href]') || []),
      ]
        .filter((a) => !a.closest('[aria-hidden=true]'))
        .map((a) => a.getAttribute('href') || '');
      const reel = links.some((x) => isReelLink(x) || /^\/(?:share\/r|reels?)\/[\w-]+/i.test(x));
      const link = links.some(
        (x) =>
          /^https?:\/\//i.test(x) &&
          !/^https?:\/\/(?:\w+\.)?facebook\.com\/(?:photo|messages|profile\.php|people)(?:[.?/]|$)/i.test(
            x,
          ),
      );
      const type = reel
        ? 'reel'
        : node.getAttribute('data-message-type') ||
          (link
            ? 'link'
            : node.querySelector('video')
              ? 'video'
              : node.querySelector('audio')
                ? 'audio'
                : node.querySelector('img[alt="Sticker"]')
                  ? 'sticker'
                  : node.querySelector(
                        'img[alt="Photo" i],img[alt="ছবি"],img[alt^="May be an image" i],a[href*="/photo"] img',
                      )
                    ? 'photo'
                    : 'text');
      return {
        id: node.getAttribute('data-message-id') || undefined,
        sender:
          node.getAttribute('data-is-self') === 'true' || /^(you|আপনি)$/i.test(sender || '')
            ? 'You'
            : sender,
        timestamp,
        type,
        ...{
          link: { share: {} },
          reel: { reel: true },
          photo: { photos: [{}] },
          video: { videos: [{}] },
          audio: { audio_files: [{}] },
          sticker: { sticker: {} },
        }[type],
        content: node.innerText || label.match(/ by [^:\n]+:\s*([\s\S]*)/i)?.[1] || undefined,
      };
    });
}
// Keep only the preceding window. Equal text within a single window remains distinct.
export function overlap(previous, current) {
  const pattern = previous.slice(0, Math.min(previous.length, current.length));
  const failure = new Uint32Array(pattern.length);
  for (let i = 1, k = 0; i < pattern.length; i++) {
    while (k && pattern[k] !== pattern[i]) k = failure[k - 1];
    if (pattern[k] === pattern[i]) k++;
    failure[i] = k;
  }
  let k = 0;
  for (const value of current) {
    while (k && (k === pattern.length || pattern[k] !== value)) k = failure[k - 1];
    if (k < pattern.length && pattern[k] === value) k++;
  }
  return k;
}
export class LiveScan {
  constructor(adapter, kind, update) {
    this.a = adapter;
    this.kind = kind;
    this.update = update;
    this.context = new RunContext(crypto.randomUUID());
    this.path = adapter.currentConversationKey();
  }
  pause() {
    this.context.pause();
    this.update({ state: 'PAUSED' });
  }
  resume() {
    this.context.resume();
    this.update({ state: 'RUNNING' });
  }
  stop() {
    this.context.cancel();
  }
  async guard(delay) {
    await this.context.wait(delay);
    for (let i = 0; this.a.document.hidden || this.a.window.navigator.onLine === false; i++) {
      if (i === 240) throw Error('offline');
      await this.context.wait(500);
    }
    if (!this.a.isSameConversation(this.path)) throw Error('route');
  }
  async run() {
    const full = this.kind === 'full',
      agg = new MessageAggregator({
        mode: full ? 'full-history' : 'live',
        selfSenderKey: 'You',
        maxIdentities: 1100000,
      });
    let previous = [],
      idle = 0,
      busy = 0,
      gap = false,
      oldest = Infinity,
      stableBottom = 0,
      lastHeight = -1,
      ready = !full,
      uncertain = false;
    const report = (reason, category = 'PARTIAL_RESULT') => {
      const snapshot = {
        ...agg.snapshot(),
        coverage: full ? 'Partial accessible history' : 'Partial loaded messages',
        identityUncertain: uncertain,
        gap,
      };
      return { snapshot, ...snapshot, category, message: reason, coverage: snapshot.coverage };
    };
    try {
      for (let step = 0; step < 100000; step++) {
        await this.guard(0);
        const log = this.a.transcript(),
          pane = this.a.messageScroller();
        if (!log || !pane || (!log.contains(pane) && !pane.contains(log)))
          return report('Message history unavailable', 'HISTORY_UNAVAILABLE');
        const reverse = this.a.window.getComputedStyle(pane).flexDirection === 'column-reverse';
        const range = Math.max(0, pane.scrollHeight - pane.clientHeight),
          top = reverse ? -range : 0,
          bottom = reverse ? 0 : range;
        if (full && log.querySelector('[aria-busy=true],[role=progressbar]')) {
          if (++busy > 40) return report('History loading stalled', 'HISTORY_LOADING_STALLED');
          this.update({ state: 'WAITING_FOR_MESSENGER' });
          await this.guard(Math.min(1800, 300 + busy * 100));
          continue;
        }
        busy = 0;
        if (!ready) {
          if (Math.abs(pane.scrollTop - bottom) > 2) {
            pane.scrollTop = bottom;
            stableBottom = 0;
          } else stableBottom = lastHeight === pane.scrollHeight ? stableBottom + 1 : 0;
          lastHeight = pane.scrollHeight;
          if (step > 45) return report('Could not establish the latest accessible position.');
          if (stableBottom < 3) {
            await this.guard(450);
            continue;
          }
          ready = true;
        }
        const rows = readBatch(log);
        if (!rows.length) {
          if (full && ++idle < 8) {
            await this.guard(500);
            continue;
          }
          return report('No identifiable records.', 'HISTORY_UNAVAILABLE');
        }
        const keys = rows.map((r) =>
          r.id ? 'id:' + r.id : JSON.stringify([r.sender, r.timestamp, r.type, r.content]),
        );
        const shared = overlap(previous, keys);
        if (
          previous.length &&
          !shared &&
          (!rows.every((r) => r.id) ||
            !keys.some(
              (
                (set) => (k) =>
                  set.has(k)
              )(new Set(previous)),
            ))
        ) {
          gap = true;
          return report('Lost overlap between batches. Count stops before the gap.');
        }
        const changed = keys.length !== previous.length || keys.some((k, i) => k !== previous[i]);
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          if (!r.id) {
            uncertain = true;
            if (i >= rows.length - shared) continue;
          }
          if (i % 250 === 249) await this.guard(0);
          if (Number.isFinite(r.timestamp)) oldest = Math.min(oldest, r.timestamp);
          agg.ingest(r);
        }
        previous = keys;
        const progress = report('Counting');
        delete progress.category;
        delete progress.message;
        progress.status = full ? 'Counting accessible history' : 'Counting loaded records';
        this.update({ ...progress, state: 'RUNNING', oldest: Number.isFinite(oldest) ? oldest : null });
        if (!full) return report('Partial count of loaded messages.');
        if (progress.snapshot.identityLimitReached) return report('Identity budget reached.');
        if (!pane.isConnected) continue;
        if (
          full &&
          (log.matches?.('[aria-busy=true]') || log.querySelector('[aria-busy=true],[role=progressbar]'))
        )
          continue;
        const next = Math.max(top, pane.scrollTop - Math.max(1, pane.clientHeight * 0.65));
        idle = !changed && Math.abs(next - pane.scrollTop) < 2 ? idle + 1 : 0;
        if (idle >= 10) {
          const sample = this.a.sampleHistory(pane);
          if (
            sample.atBoundary &&
            sample.noLoading &&
            (sample.profileHeader || sample.introduction) &&
            sample.earliestTimestamp
          )
            return report(
              'Accessible boundary reached. Coverage remains partial.',
              'EARLIEST_ACCESSIBLE_MESSAGE',
            );
          return report('Earlier history could not be verified.', 'HISTORY_LOADING_STALLED');
        }
        if (next !== pane.scrollTop) pane.scrollTop = next;
        await this.guard(Math.min(1500, 320 + idle * 140));
      }
      return report('Scan safety limit reached.');
    } catch {
      return report(
        this.context.signal.aborted ? 'Cancelled' : 'Scan interrupted',
        this.context.signal.aborted ? 'CANCELLED' : 'PARTIAL_RESULT',
      );
    }
  }
}
