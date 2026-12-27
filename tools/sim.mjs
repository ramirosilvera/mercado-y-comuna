import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
const bandos = process.argv[2] === 'bandos';
await build({ entryPoints: [bandos ? 'tools/bandos.ts' : 'tools/sim.ts'], bundle: true, platform: 'node', format: 'esm', outfile: bandos ? '.tmp/sim-bandos.mjs' : '.tmp/sim.mjs' });
process.exit(spawnSync(process.execPath, [bandos ? '.tmp/sim-bandos.mjs' : '.tmp/sim.mjs', ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
