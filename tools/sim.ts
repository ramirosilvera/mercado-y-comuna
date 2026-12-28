/**
 * Partidas bot contra bot. Con MAPA=cuenca (u otro) se juegan en ese terreno.
 *   node tools/sim.mjs dificultad N   (Difícil vs Fácil)
 *   node tools/sim.mjs civs N [civ]   (cruce de civilizaciones, bot Normal; con civ, solo sus cruces)
 *   node tools/sim.mjs normal N       (Normal vs Fácil, por facción del Normal)
 *   node tools/sim.mjs una civA civB nivelA nivelB semilla
 */
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { CIV_IDS, DT, type CivId, type MapKind, type Res } from '../src/sim/data';
import { createGame, popUsed } from '../src/sim/state';
import { step } from '../src/sim/step';
import { avanceIdea, puntos } from '../src/sim/victoria';
import type { Player } from '../src/sim/types';

type Level = NonNullable<Player['bot']>;
interface Match { civ: [CivId, CivId]; bot: [Level, Level]; seed: number; key: string; a: number }
interface Result { key: string; aWon: boolean; civ0: string; va?: [number, number]; m10?: [number, number][]; lider15?: boolean; ganoCiv: string; min: number; reason: string; winner: number; stuck: boolean }

const N = CIV_IDS.length;
const FAVORITES: Res[] = ['comida', 'materiales', 'metal'];

function play(m: Match, log = false): Result {
  const s = createGame(m.seed, [
    { civ: m.civ[0], bot: m.bot[0], favorite: FAVORITES[m.seed % 3] },
    { civ: m.civ[1], bot: m.bot[1], favorite: FAVORITES[m.seed % 3] },
  ], { reglas: process.env.REGLAS === 'conquista' ? 'conquista' : 'ideas', sucesos: !process.env.SIN, pensadores: !process.env.VIEJO, ovejas: !process.env.VIEJO, sellos: !process.env.VIEJO, kind: process.env.MAPA as MapKind | undefined });
  let stuck = false, a15 = -1, m10: [number, number][] | undefined;
  while (s.winner === null) {
    step(s);
    if (s.tick === 6000) m10 = [0, 1].map((p) => [s.players[p].stats.gathered, popUsed(s, p)]);
    if (s.tick === 9000) a15 = puntos(s, 0).total >= puntos(s, 1).total ? 0 : 1;
    if (s.tick % 600 === 0) {
      for (const p of [0, 1]) {
        const workers = s.ents.filter((e) => e.owner === p && (e.type === 'trabajador' || (e.kind === 'building' && e.inside.some((u) => u.type === 'trabajador')))).length;
        const sede = s.ents.find((e) => e.owner === p && e.type === 'sede');
        if (!workers && sede && sede.kind === 'building' && !sede.queue.length && s.players[p].res.comida < 50) stuck = true;
      }
      if (log) {
        console.log(`min ${s.tick * DT / 60}: ` + [0, 1].map((p) => {
          const pl = s.players[p];
          const n: Record<string, number> = {};
          for (const e of s.ents) if (e.owner === p) n[e.type] = (n[e.type] ?? 0) + 1;
          const sede = s.ents.find((e) => e.owner === p && e.type === 'sede');
          return `[${pl.civ} e${pl.era} pop${popUsed(s, p)} ${Object.values(pl.res).map(Math.round).join('/')} sede${Math.round(sede?.hp ?? 0)} ${(s.bots[p] as { mode: string })?.mode} ${JSON.stringify(n)}]`;
        }).join('\n        '));
      }
    }
  }
  return { key: m.key, civ0: m.civ[0], aWon: s.winner === m.a, min: s.tick * DT / 60, reason: s.endReason!, winner: s.winner, stuck, ganoCiv: m.civ[s.winner], m10, va: [avanceIdea(s, 0), avanceIdea(s, 1)], lider15: a15 < 0 ? undefined : a15 === s.winner };
}

function matches(mode: string, n: number): Match[] {
  const out: Match[] = [];
  if (mode === 'dificultad') {
    for (let i = 0; i < n; i++) {
      const civ = CIV_IDS[i % N], other = CIV_IDS[Math.floor(i / N) % N];
      const a = i % 2; // Difícil alterna de lado.
      const bot: [Level, Level] = a ? ['facil', 'dificil'] : ['dificil', 'facil'];
      out.push({ civ: a ? [other, civ] : [civ, other], bot, seed: 1000 + i, key: 'dificil-vs-facil', a });
    }
  } else if (mode === 'normal') {
    for (let i = 0; i < N; i++) for (let k = 0; k < n; k++) {
      const civ = CIV_IDS[i], other = CIV_IDS[k % N], a = Math.floor(k / N) % 2; // El Normal alterna de lado.
      out.push({ civ: a ? [other, civ] : [civ, other], bot: a ? ['facil', 'normal'] : ['normal', 'facil'], seed: 3000 + k, key: `normal con ${civ}`, a });
    }
  } else {
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      if (process.argv[4] && ![CIV_IDS[i], CIV_IDS[j]].includes(process.argv[4] as CivId)) continue;
      for (let k = 0; k < n; k++) {
        const a = k % 2;
        const civ: [CivId, CivId] = a ? [CIV_IDS[j], CIV_IDS[i]] : [CIV_IDS[i], CIV_IDS[j]];
        out.push({ civ, bot: ['normal', 'normal'], seed: 5000 + Number(process.env.SEMILLA ?? 0) + (k >> 1) + (i * N + j) * 100, key: `${CIV_IDS[i]}>${CIV_IDS[j]}`, a });
      }
    }
  }
  return out;
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === 'hijo') {
    process.on('message', (list: Match[]) => { process.send!(list.map((m) => play(m)), () => process.exit(0)); });
    return;
  }
  if (mode === 'una') {
    const [a, b, la, lb, seed] = rest;
    console.log(play({ civ: [a as CivId, b as CivId], bot: [la as Level, lb as Level], seed: Number(seed), key: '', a: 0 }, true));
    return;
  }
  const list = matches(mode, Number(rest[0] ?? 100)).filter((m) => !rest[1] || m.key.includes(rest[1]));
  const k = cpus().length;
  const started = Date.now();
  const results = (await Promise.all(Array.from({ length: k }, (_, i) => new Promise<Result[]>((ok, fail) => {
    const child = fork(process.argv[1], ['hijo']);
    child.on('message', (r) => ok(r as Result[]));
    child.on('error', fail);
    child.on('exit', (code) => code && fail(new Error(`proceso ${code}`)));
    child.send(list.filter((_, j) => j % k === i));
  })))).flat();

  const groups = new Map<string, Result[]>();
  for (const r of results) groups.set(r.key, [...(groups.get(r.key) ?? []), r]);
  const pct = (x: number, n: number) => `${((100 * x) / n).toFixed(1)}%`;
  for (const [key, rs] of [...groups].sort()) {
    console.log(`${key.padEnd(24)} gana el primero ${pct(rs.filter((r) => r.aWon).length, rs.length)} (${rs.length} partidas)`);
  }
  if (mode === 'civs') {
    // Al minuto 10, contra el promedio de todas: mucho menos ruidoso que contar victorias.
    const en10 = (c: CivId | null, k: 0 | 1) => { const l = results.flatMap((r) => (r.m10 ?? []).filter((_, p) => !c || (r.key.split('>').includes(c) && (r.civ0 === c) === (p === 0))).map((x) => x[k])); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
    const ind = (c: CivId, k: 0 | 1) => `${((100 * en10(c, k)) / en10(null, k)).toFixed(0)}%`;
    for (const c of CIV_IDS) {
      let w = 0, n = 0;
      for (const r of results) {
        const [x, y] = r.key.split('>');
        if (x === c) { n++; if (r.aWon) w++; }
        if (y === c) { n++; if (!r.aWon) w++; }
      }
      const g = results.filter((r) => r.ganoCiv === c), por = (q: string) => g.filter((r) => r.reason === q).length;
      const va = results.filter((r) => r.key.split('>').includes(c)).map((r) => r.va![r.civ0 === c ? 0 : 1]).sort((q, z) => q - z);
      console.log(`TOTAL ${c.padEnd(13)} ${pct(w, n).padStart(6)} de ${n} · min 10: junta ${ind(c, 0)}, gente ${ind(c, 1)} · por su idea ${pct(por('idea'), Math.max(1, g.length)).padStart(6)} · por tiempo ${por('tiempo')} (minuto ${g.filter((r) => r.reason === 'idea').map((r) => r.min).sort((q, z) => q - z).filter((_, i, l) => i === l.length >> 1).map((m) => m.toFixed(0))[0] ?? '-'}) · avance mediano ${pct(va[va.length >> 1] ?? 0, 1)}`);
    }
  }
  const mins = results.map((r) => r.min).sort((a, b) => a - b);
  console.log(`duración: mediana ${mins[mins.length >> 1].toFixed(1)} min, p10 ${mins[Math.floor(mins.length / 10)].toFixed(1)}, máx ${mins[mins.length - 1].toFixed(1)}`);
  const con15 = results.filter((r) => r.lider15 !== undefined);
  console.log(`por idea: ${pct(results.filter((r) => r.reason === 'idea').length, results.length)} · quien lideraba el puntaje a los 15 min ganó ${pct(con15.filter((r) => r.lider15).length, Math.max(1, con15.length))} de ${con15.length}`);
  console.log(`por tiempo: ${pct(results.filter((r) => r.reason === 'tiempo').length, results.length)} · gana el lado 0: ${pct(results.filter((r) => r.winner === 0).length, results.length)} · trabadas: ${results.filter((r) => r.stuck).length}`);
  console.log(`(${results.length} partidas en ${((Date.now() - started) / 1000).toFixed(0)} s con ${k} procesos)`);
}
main();
