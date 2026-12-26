import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
await build({ entryPoints: ['tools/sim.ts'], bundle: true, platform: 'node', format: 'esm', outfile: '.tmp/sim.mjs' });
process.exit(spawnSync(process.execPath, ['.tmp/sim.mjs', ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
