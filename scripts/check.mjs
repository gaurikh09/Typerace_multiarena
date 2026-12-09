import { spawnSync } from 'node:child_process';
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this check through npm run check.');
for (const script of ['lint', 'test', 'build', 'test:integration']) {
  console.log('\nChecking: ' + script);
  const result = spawnSync(process.execPath, [npm, 'run', script], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log('\nAll project checks passed.');
