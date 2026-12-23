import { getSettings } from '../storage/storage-manager.js';

export const isConversation = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) return false;
    if (/^(?:www\.)?facebook\.com$/u.test(parsed.hostname))
      return /^\/messages\/(?:e2ee\/)?t\/[^/]+\/?$/u.test(parsed.pathname);
    return (
      /^(?:www\.)?messenger\.com$/u.test(parsed.hostname) &&
      /^\/(?:e2ee\/)?t\/[^/]+\/?$/u.test(parsed.pathname)
    );
  } catch {
    return false;
  }
};

chrome.action.onClicked.addListener(async (tab) => {
  const target = { tabId: tab.id };
  try {
    if (!isConversation(tab.url || '')) {
      await chrome.action.setBadgeText({ ...target, text: 'Chat' });
      await chrome.action.setBadgeBackgroundColor({ ...target, color: '#854451' });
      return;
    }
    await chrome.action.setBadgeText({ ...target, text: '' });
    await chrome.scripting.executeScript({ target, files: ['content.js'] });
  } catch {
    await chrome.action.setBadgeText({ ...target, text: '!' }).catch(() => {});
    await chrome.action.setBadgeBackgroundColor({ ...target, color: '#854451' }).catch(() => {});
  }
});

// This allows storage migration and retention checks without a persistent worker.
chrome.runtime.onStartup.addListener(() => {
  getSettings().catch(() => undefined);
});
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'firstchat:open-options')
    chrome.runtime.openOptionsPage().catch(() => undefined);
});
