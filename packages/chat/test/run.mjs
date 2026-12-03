import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const files = readdirSync(new URL('.', import.meta.url))
  .filter((name) => name.endsWith('.test.ts'))
  .sort();
for (const name of files) {
  const result = spawnSync('tsx', ['--tsconfig', 'tsconfig.json', `test/${name}`], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error(`FAIL ${name}`);
    process.exit(result.status ?? 1);
  }
}
console.log(`${files.length} test files passed`);
