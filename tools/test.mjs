import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';

rmSync('.tmp/tests', { recursive: true, force: true });
const entryPoints = readdirSync('tests').filter((f) => f.endsWith('.test.ts')).map((f) => `tests/${f}`);
await build({ entryPoints, bundle: true, platform: 'node', format: 'esm', outdir: '.tmp/tests', outExtension: { '.js': '.mjs' } });
const out = readdirSync('.tmp/tests').map((f) => `.tmp/tests/${f}`);
process.exit(spawnSync(process.execPath, ['--test', ...out], { stdio: 'inherit' }).status ?? 1);
