import { APP, DEFAULT_SETTINGS, KEYWORD_GROUPS, SEARCH_MODES } from '../shared/config.js';
import {
  clearCheckpoint,
  getSettings,
  resetSettings,
  saveSettings,
} from '../storage/storage-manager.js';

export function sanitizeCustomKeywords(value) {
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
    .slice(0, 50);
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
    customKeywords: sanitizeCustomKeywords(input.customKeywords),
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
  const apply = (settings) => {
    $('#searchMode').value = settings.searchMode;
    $('#targetDate').value = settings.targetDate || '';
    $('#customKeywords').value = (settings.customKeywords || []).join('\n');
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
