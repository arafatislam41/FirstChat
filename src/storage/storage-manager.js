import {
  APP,
  DEFAULT_SETTINGS,
  KEYWORD_GROUPS,
  SEARCH_MODES,
  createSearchPlan,
} from '../shared/config.js';
const KEY = 'firstchat:settings',
  PREFIX = 'firstchat:resume:',
  DAY = 86400000;
const store = () => globalThis.chrome?.storage?.local;
const choose = (item, list, fallback) => (list.includes(item) ? item : fallback);
const unique = (items, valid) => (Array.isArray(items) ? [...new Set(items.filter(valid))] : []);
export function sanitize(value = {}) {
  const v = value ?? {},
    p = v.panelPosition;
  return {
    searchMode: choose(v.searchMode, ['exhaustive', 'deep', 'quick', 'target-date'], 'exhaustive'),
    disabledKeywords: unique(v.disabledKeywords, (x) => typeof x === 'string' && x.length <= 100).slice(
      0,
      1000,
    ),
    theme: choose(v.theme, ['dark', 'light', 'system'], 'system'),
    language: v.language === 'en' ? 'en' : 'bn',
    targetDate:
      typeof v.targetDate === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(v.targetDate) &&
      Number.isFinite(Date.parse(v.targetDate)) &&
      new Date(v.targetDate).toISOString().startsWith(v.targetDate)
        ? v.targetDate
        : '',
    customKeywords: unique(
      v.customKeywords,
      (s) => typeof s === 'string' && s.trim().length >= 2 && s.length <= 100 && !/[\r\n]/.test(s),
    ).slice(0, 500),
    enabledCategories: unique(v.enabledCategories, (s) => KEYWORD_GROUPS.some((g) => g.id === s)),
    checkpointRetentionDays: Number.isInteger(v.checkpointRetentionDays)
      ? Math.min(30, Math.max(0, v.checkpointRetentionDays))
      : DEFAULT_SETTINGS.checkpointRetentionDays,
    autoResume: v.autoResume === true,
    compact: v.compact === true,
    panelPosition:
      p && Number.isFinite(p.left) && Number.isFinite(p.top) ? { left: p.left, top: p.top } : null,
  };
}
export async function getSettings() {
  const settings = sanitize((await store()?.get(KEY))?.[KEY]);
  await prune(settings.checkpointRetentionDays);
  return settings;
}
export async function saveSettings(partial) {
  const next = sanitize({ ...(await getSettings()), ...partial });
  await store()?.set({ [KEY]: next });
  if (!next.checkpointRetentionDays) await clearCheckpoint();
  else await prune(next.checkpointRetentionDays);
  return next;
}
export async function resetSettings() {
  await store()?.remove(KEY);
  await clearCheckpoint();
  return getSettings();
}
async function digest(text) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
    (n) => n.toString(16).padStart(2, '0'),
  ).join('');
}
async function keyFor(path) {
  return PREFIX + (await digest(JSON.stringify([globalThis.location?.origin, path])));
}
async function planFor(s) {
  const terms = createSearchPlan(
    s.searchMode,
    s.customKeywords,
    s.enabledCategories,
    s.disabledKeywords,
  ).map((t) => t.normalized);
  return { size: terms.length, id: await digest(JSON.stringify([s.searchMode, s.targetDate, terms])) };
}
async function prune(days) {
  const entries = Object.entries((await store()?.get(null)) ?? {})
    .filter(([k]) => k.startsWith(PREFIX))
    .sort((a, b) => b[1]?.savedAt - a[1]?.savedAt);
  const expired = entries
    .filter(
      ([, v], i) =>
        i >= 20 ||
        !days ||
        !Number.isFinite(v?.savedAt) ||
        v.savedAt > Date.now() ||
        Date.now() - v.savedAt >= days * DAY ||
        v.schema !== APP.checkpointSchema,
    )
    .map(([k]) => k);
  if (expired.length) await store().remove(expired);
}
export function validateCheckpoint(v, plan) {
  return (
    !!v &&
    v.schema === APP.checkpointSchema &&
    v.plan === plan.id &&
    Number.isInteger(v.completed) &&
    v.completed >= 0 &&
    v.completed <= plan.size &&
    Number.isInteger(v.skipped) &&
    v.skipped >= 0 &&
    Number.isInteger(v.pendingKeywordIndex) &&
    v.pendingKeywordIndex === v.completed + v.skipped &&
    v.pendingKeywordIndex <= plan.size &&
    Array.isArray(v.candidates) &&
    v.candidates.length <= plan.size &&
    v.candidates.every(
      (c) =>
        Number.isInteger(c?.index) &&
        c.index >= 0 &&
        c.index < plan.size &&
        Number.isSafeInteger(c?.time) &&
        c.time > 0 &&
        c.time <= Date.now(),
    ) &&
    ((v.bestIndex == null && v.bestTime == null) ||
      (Number.isInteger(v.bestIndex) &&
        v.bestIndex >= 0 &&
        v.bestIndex <= v.pendingKeywordIndex &&
        v.bestIndex < plan.size &&
        Number.isSafeInteger(v.bestTime) &&
        v.bestTime > 0 &&
        v.bestTime <= Date.now()))
  );
}
export async function getCheckpoint(path, settings) {
  if (!store()) return null;
  const s = sanitize(settings);
  await prune(s.checkpointRetentionDays);
  const key = await keyFor(path),
    v = (await store().get(key))[key];
  return validateCheckpoint(v, await planFor(s)) ? v : null;
}
export async function saveCheckpoint(
  {
    conversationKey,
    completed,
    bestIndex,
    bestTime,
    skipped = 0,
    pendingKeywordIndex = completed + skipped,
    candidates = [],
  },
  settings,
) {
  if (!store() || !conversationKey) return;
  const s = sanitize(settings);
  if (!s.checkpointRetentionDays) return;
  const plan = await planFor(s);
  const v = {
    schema: APP.checkpointSchema,
    plan: plan.id,
    skipped,
    pendingKeywordIndex,
    candidates: candidates.map(({ index, time }) => ({ index, time })),
    completed,
    bestIndex: Number.isInteger(bestIndex) && bestIndex >= 0 ? bestIndex : null,
    bestTime: bestTime ?? null,
    savedAt: Date.now(),
  };
  if (validateCheckpoint(v, plan)) await store().set({ [await keyFor(conversationKey)]: v });
}
export async function clearCheckpoint(path) {
  if (path) await store()?.remove(await keyFor(path));
  else await prune(0);
}
