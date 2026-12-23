import { execFileSync } from 'node:child_process';
import { readFileSync, globSync } from 'node:fs';
import { check, resolveConfig } from 'prettier';
for (const file of globSync('{src,scripts,tests}/**/*.js')) {
  execFileSync(process.execPath, ['--check', file]);
  if (!(await check(readFileSync(file, 'utf8'), { ...(await resolveConfig(file)), filepath: file })))
    throw Error('Run npm run format for ' + file);
}
