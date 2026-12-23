import test from 'node:test';
import assert from 'node:assert/strict';
const event = { addListener() {} };
globalThis.chrome = { action: { onClicked: event }, runtime: { onStartup: event, onMessage: event } };
const { isConversation } = await import('../../src/background/service-worker.js');
for (const site of [
  'messenger.com',
  'www.messenger.com',
  'facebook.com/messages',
  'www.facebook.com/messages',
]) {
  for (const route of ['/t/test', '/e2ee/t/test/', '/t/test/?foo=1#top']) {
    test('allow ' + site + route, () => assert(isConversation('https://' + site + route)));
  }
}
for (const route of [
  'http://messenger.com/t/demo',
  'https://messenger.com',
  'https://www.facebook.com/t/demo',
  'https://facebook.com/messages',
  'https://messenger.com/t/',
  'https://messenger.com/t/demo/sub',
  'https://messenger.com.invalid/t/demo',
  'https://sub.messenger.com/t/demo',
  'https://facebook.com:9000/messages/t/demo',
  'https://messenger.com/messages/t/demo',
  'https://facebook.com/messages/new',
  'https://www.messenger.com/marketplace',
  'https://www.facebook.com/home',
  'chrome://settings',
  'about:blank',
  'data:text/plain,example',
  'invalid',
  'https://messenger.com@invalid.test/t/demo',
  'https://messenger.com/t//',
  'https://messenger.com/e2ee/t/',
  'https://example.org/?messenger.com/t/demo',
  'https://m.facebook.com/messages/t/demo',
]) {
  test('reject ' + route, () => assert.equal(isConversation(route), false));
}
