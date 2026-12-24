import { zipSync, unzipSync } from 'fflate';
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import pkg from '../package.json' with { type: 'json' };
const name = 'FirstChat-v' + pkg.version;
const manifest = JSON.parse(read('dist/manifest.json'));
assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'scripting', 'storage']);
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version_name, pkg.version);
assert.equal(manifest.version, pkg.version.split('-')[0]);
for (const key of [
  'host_permissions',
  'optional_permissions',
  'optional_host_permissions',
  'content_scripts',
  'externally_connectable',
])
  assert(!(key in manifest));
const files = [
  'manifest.json',
  'background.js',
  'content.js',
  'settings.js',
  'settings.html',
  'stats.html',
  'stats.js',
  'analytics-worker.js',
  'LICENSE',
  'THIRD-PARTY.txt',
  'CHANGELOG.md',
  'PRIVACY.md',
  'README.txt',
  'assets/logo.svg',
  ...[16, 32, 48, 128].map((n) => 'assets/icons/icon-' + n + '.png'),
];
for (const file of [
  manifest.background.service_worker,
  manifest.options_page,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
])
  assert(files.includes(file));
const entries = Object.create(null);
for (const file of files) {
  const data = read('dist/' + file);
  assert(data.length > 0);
  if (!file.endsWith('.png'))
    assert(
      !/-----BEGIN .*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{20}|github_pat_|AKIA[A-Z0-9]{16}/.test(
        data.toString(),
      ),
      file,
    );
  if (file.endsWith('.js'))
    assert(
      !/\beval\(|\bfetch\(|XMLHttpRequest|document\.cookie|new Function\(/.test(data.toString()),
      file,
    );
  entries[file] = new Uint8Array(data);
}
mkdirSync('artifacts', { recursive: true });
const path = 'artifacts/' + name + '.zip';
write(path, zipSync(entries, { mtime: new Date(2020, 0, 1), level: 9 }));
const bytes = read(path);
assert.deepEqual(unzipSync(bytes), entries);
const checksum = createHash('sha256').update(bytes).digest('hex') + '  ' + name + '.zip';
write('artifacts/' + name + '-SHA256.txt', checksum + '\n');
console.log(bytes.length, checksum);
