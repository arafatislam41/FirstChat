import { build } from 'esbuild';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
import pkg from '../package.json' with { type: 'json' };
import template from '../manifest.template.json' with { type: 'json' };
const manifest = {
  ...template,
  version: pkg.version.split('-')[0],
  version_name: pkg.version,
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'none'; connect-src 'none'",
  },
};
mkdirSync('dist/assets/icons', { recursive: true });
write('dist/THIRD-PARTY.txt', read('node_modules/@streamparser/json/LICENSE'));
write('dist/manifest.json', JSON.stringify(manifest, null, 2));
for (const size of [16, 32, 48, 128])
  write(
    'dist/' + manifest.icons[size],
    new Resvg(read('assets/logo.svg'), { fitTo: { mode: 'width', value: size } }).render().asPng(),
  );
for (const file of [
  'LICENSE',
  'README.txt',
  'PRIVACY.md',
  'CHANGELOG.md',
  'src/ui/settings.html',
  'src/ui/stats.html',
  'assets/logo.svg',
])
  write('dist/' + (file.startsWith('src/') ? file.split('/').at(-1) : file), read(file));
await build({
  entryPoints: {
    background: 'src/background/service-worker.js',
    content: 'src/content/bootstrap.js',
    settings: 'src/ui/settings.js',
    stats: 'src/ui/stats.js',
    'analytics-worker': 'src/analytics/offline-worker.js',
  },
  outdir: 'dist',
  bundle: true,
  target: 'chrome120',
  format: 'iife',
  charset: 'utf8',
  legalComments: 'none',
});
