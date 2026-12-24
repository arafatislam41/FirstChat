import {
  createSearchPlan,
  normalizeText,
  APP,
  DEFAULT_SETTINGS,
  KEYWORD_GROUPS,
  SEARCH_MODES,
} from '../shared/config.js';
import {
  clearCheckpoint,
  getSettings,
  resetSettings,
  saveSettings,
} from '../storage/storage-manager.js';

export function sanitizeCustomKeywords(value, limit = 50) {
  const seen = new Set();
  return String(value || '')
    .split(/\r?\n/u)
    .map((item) => item.normalize('NFC').replace(/\s+/gu, ' ').trim())
    .filter((item) => {
      const key = item.toLocaleLowerCase();
      if (key.length < 2 || key.length > 100 || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}
export function normalizeSettingsInput(input) {
  const parsedRetention = Number.parseInt(input.checkpointRetentionDays, 10);
  const retention = Number.isFinite(parsedRetention)
    ? Math.max(0, Math.min(30, parsedRetention))
    : DEFAULT_SETTINGS.checkpointRetentionDays;
  return {
    searchMode: Object.values(SEARCH_MODES).includes(input.searchMode)
      ? input.searchMode
      : DEFAULT_SETTINGS.searchMode,
    language: input.language === 'en' ? 'en' : 'bn',
    theme: ['light', 'dark', 'system'].includes(input.theme) ? input.theme : 'system',
    targetDate: /^\d{4}-\d{2}-\d{2}$/u.test(input.targetDate || '') ? input.targetDate : '',
    customKeywords: sanitizeCustomKeywords(input.customKeywords, 500),
    disabledKeywords: input.disabledKeywords ?? [],
    enabledCategories: [
      ...new Set(
        (input.enabledCategories || []).filter((id) => KEYWORD_GROUPS.some((group) => group.id === id)),
      ),
    ],
    checkpointRetentionDays: retention,
    autoResume: Boolean(input.autoResume),
    panelPosition: input.panelPosition || null,
    compact: Boolean(input.compact),
  };
}
async function startSettingsPage() {
  const $ = (selector) => document.querySelector(selector);
  const status = (message) => {
    $('#status').textContent = message;
  };
  $('#version').textContent = `Version ${APP.version}`;
  $('#repository').href = APP.repository;
  const categories = $('#categories');
  for (const group of KEYWORD_GROUPS) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = 'category';
    input.value = group.id;
    label.append(input, document.createTextNode(`${group.id} (Tier ${group.tier})`));
    categories.append(label);
  }
  const disabled = () => [...$('#terms').querySelectorAll('input:not(:checked)')].map((n) => n.value);
  const draw = (off = disabled()) => {
    const fragment = document.createDocumentFragment();
    for (const term of createSearchPlan(
      'exhaustive',
      sanitizeCustomKeywords($('#customKeywords').value, 500),
    )) {
      const label = document.createElement('label'),
        box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !off.includes(term.normalized);
      box.value = term.normalized;
      label.append(box, document.createTextNode(term.value));
      fragment.append(label);
    }
    $('#terms').replaceChildren(fragment);
  };
  $('#customKeywords').onchange = () => draw();
  $('#import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 200000) return status('File too large.');
    const raw = await file.text();
    const terms = sanitizeCustomKeywords(raw, 501);
    if (
      !terms.length ||
      terms.length > 500 ||
      raw.trim().match(/^[{\[]/) ||
      raw.split('\n').some((s) => s.trim().length > 100)
    )
      return status('Use a keyword list with up to 500 phrases, 100 characters each.');
    $('#customKeywords').value = terms.join('\n');
    draw([]);
    status('Review imported terms before saving.');
  };
  $('#export').onclick = () => {
    const list = createSearchPlan(
      $('#searchMode').value,
      sanitizeCustomKeywords($('#customKeywords').value, 500),
      [...categories.querySelectorAll('input:checked')].map((x) => x.value),
      disabled(),
    );
    const a = document.createElement('a');
    a.download = 'FirstChat-keywords.txt';
    a.href = URL.createObjectURL(
      new Blob([list.map((t) => t.value).join('\n')], { type: 'text/plain' }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#clearStats').onclick = async () => {
    await chrome.runtime.sendMessage({ type: 'firstchat:clear-stats' });
    status('Pending statistics cleared. Close open reports to clear their in-memory views.');
  };
  const apply = (settings) => {
    $('#searchMode').value = settings.searchMode;
    $('#targetDate').value = settings.targetDate || '';
    $('#customKeywords').value = (settings.customKeywords || []).join('\n');
    draw(settings.disabledKeywords);
    $('#language').value = settings.language;
    $('#theme').value = settings.theme;
    $('#checkpointRetentionDays').value = settings.checkpointRetentionDays;
    $('#autoResume').checked = Boolean(settings.autoResume);
    for (const input of categories.querySelectorAll('input'))
      input.checked = (settings.enabledCategories || []).includes(input.value);
  };
  apply(await getSettings());
  $('#settings-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const current = await getSettings();
    const value = normalizeSettingsInput({
      ...current,
      disabledKeywords: disabled(),
      searchMode: $('#searchMode').value,
      targetDate: $('#targetDate').value,
      customKeywords: $('#customKeywords').value,
      language: $('#language').value,
      theme: $('#theme').value,
      checkpointRetentionDays: $('#checkpointRetentionDays').value,
      autoResume: $('#autoResume').checked,
      enabledCategories: [...categories.querySelectorAll('input:checked')].map((input) => input.value),
    });
    await saveSettings(value);
    status('Settings saved. New runs use these settings.');
  });
  $('#clear-progress').addEventListener('click', async () => {
    await clearCheckpoint();
    status('Saved progress cleared.');
  });
  $('#reset-position').addEventListener('click', async () => {
    await saveSettings({ ...(await getSettings()), panelPosition: null });
    status('Panel position reset.');
  });
  $('#reset-settings').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'firstchat:clear-stats' });
    await resetSettings();
    apply(await getSettings());
    status('Settings reset.');
  });
}
if (typeof document !== 'undefined')
  startSettingsPage().catch((error) => {
    const target = document.querySelector('#status');
    if (target) target.textContent = `Unable to load settings: ${error.message}`;
  });
