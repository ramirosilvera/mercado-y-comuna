/**
 * Bando contra bando: siempre una facción capitalista contra una comunista, alternando de lado.
 *   node tools/sim.mjs bandos N [semilla] [nivel] [mapa]   (25 cruces × N partidas; con SOLO=demanda,huelga, solo los cruces donde está alguna)
 * Con EXIGIR=1 termina con error si un bando gana fuera de 43–57% o la diferencia de puntaje al minuto 10 pasa de 8%.
 */
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { bloqueDe, CIV_IDS, type CivId, type MapKind } from '../src/sim/data';
import { createGame, type PlayerSetup } from '../src/sim/state';

import { step } from '../src/sim/step';
import { puntos, type Puntos } from '../src/sim/victoria';

const M = CIV_IDS.filter((c) => bloqueDe(c) === 'mercado'), C = CIV_IDS.filter((c) => bloqueDe(c) === 'comuna');
interface Cruce { m: CivId; c: CivId; k: number; semilla: number; nivel: 'facil' | 'normal' | 'dificil'; mapa?: MapKind }
interface Salida { m: CivId; c: CivId; gana: boolean; por: string; min: number; fotos: Record<string, [Puntos, Puntos]> }

function jugar({ m, c, k, semilla, nivel, mapa }: Cruce): Salida {
  const lado = k % 2, favorite = (['comida', 'materiales', 'metal'] as const)[(k >> 1) % 3];
  const va = (que: string) => !process.env.VIEJO && !(process.env.SACAR ?? '').includes(que); // SACAR=sellos,ovejas: para ver qué cambia cada novedad
  const s = createGame(semilla + (k >> 1) + 100 * (M.indexOf(m) * C.length + C.indexOf(c)), ((): [PlayerSetup, PlayerSetup] => { const j = (civ: CivId) => ({ civ, bot: nivel, favorite }); return lado ? [j(c), j(m)] : [j(m), j(c)]; })(), { reglas: 'ideas', sucesos: !process.env.SIN, pensadores: va('pensadores'), ovejas: va('ovejas'), sellos: va('sellos'), ...(mapa ? { kind: mapa } : {}) });
  const fotos: Salida['fotos'] = {}, foto = (): [Puntos, Puntos] => [puntos(s, lado), puntos(s, 1 - lado)];
  while (s.winner === null) { step(s); if ([3000, 6000, 9000].includes(s.tick)) fotos[s.tick / 600] = foto(); }
  fotos.fin = foto();
  return { m, c, gana: s.winner === lado, por: s.endReason!, min: s.tick / 600, fotos };
}

if (process.argv[2] === 'hijo') process.on('message', (l: Cruce[]) => { process.send!(l.map(jugar), () => process.exit(0)); });
else {
  const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : undefined;
  const [, N = '4', semilla = '90000', nivel = 'normal', mapa] = process.argv.slice(2), lista: Cruce[] = [], n = cpus().length;
  for (let k = 0; k < +N; k++) for (const m of M) for (const c of C) if (!SOLO || SOLO.includes(m) || SOLO.includes(c)) lista.push({ m, c, k, semilla: +semilla, nivel: nivel as Cruce['nivel'], mapa: mapa as MapKind });
  const partes = await Promise.all(Array.from({ length: n }, (_, i) => new Promise<Salida[]>((ok, mal) => {
    const h = fork(process.argv[1], ['hijo']);
    h.on('message', (r) => ok(r as Salida[])); h.on('exit', (q) => q && mal(new Error(`proceso ${q}`)));
    h.send(lista.filter((_, j) => (j + ((j / 5) | 0)) % n === i));
  })));
  const t = partes.flat(), prom = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  const p = (x: Salida[]) => `${(100 * prom(x.map((g) => +g.gana))).toFixed(0)}%`;
  const margen = 100 * 1.96 * Math.sqrt(0.25 / t.length);
  console.log(`gana el Mercado ${p(t)} de ${t.length} (±${margen.toFixed(0)}) · mediana ${t.map((g) => g.min).sort((a, b) => a - b)[t.length >> 1].toFixed(1)} min`);
  for (const m of M) console.log(`  ${m.padEnd(12)} ${p(t.filter((g) => g.m === m))}  ${C.map((c) => `${c} ${p(t.filter((g) => g.m === m && g.c === c))}`).join(' · ')}`);
  for (const c of C) console.log(`  ${c.padEnd(14)} ${(100 - 100 * prom(t.filter((g) => g.c === c).map((g) => +g.gana))).toFixed(0)}% (gana la Comuna)`);
  for (const q of ['idea', 'sede', 'tiempo']) { const x = t.filter((g) => g.por === q); if (x.length) console.log(`  por ${q}: ${x.length}, Mercado ${p(x)}`); }
  for (const q of ['5', '10', '15', 'fin']) {
    const x = t.filter((g) => g.fotos[q]); if (!x.length) continue;
    const media = (b: number, k: keyof Puntos) => prom(x.map((g) => g.fotos[q][b][k])), [a, b] = [media(0, 'total'), media(1, 'total')];
    console.log(`min ${q}: Mercado arriba ${(100 * prom(x.map((g) => +(g.fotos[q][0].total > g.fotos[q][1].total)))).toFixed(0)}% de ${x.length} · diferencia ${(200 * (a - b) / (a + b)).toFixed(1)}% · ${(Object.keys(x[0].fotos[q][0]) as (keyof Puntos)[]).map((k) => `${k} ${media(0, k).toFixed(0)}/${media(1, k).toFixed(0)}`).join(' · ')}`);
  }
  for (const z of [...M, ...C]) { const b = M.includes(z) ? 0 : 1, x = t.filter((g) => (b ? g.c : g.m) === z && g.fotos['10']); if (!x.length) continue; console.log(`  ${z.padEnd(14)} min 10: ${(Object.keys(x[0].fotos['10'][b]) as (keyof Puntos)[]).map((k) => `${k} ${prom(x.map((g) => g.fotos['10'][b][k])).toFixed(0)}`).join(' · ')}`); }
  if (process.env.EXIGIR) {
    const gana = 100 * prom(t.map((g) => +g.gana)), x = t.filter((g) => g.fotos['10']), [a, b] = [0, 1].map((i) => prom(x.map((g) => g.fotos['10'][i].total))), dif = (200 * (a - b)) / (a + b);
    if (gana < 43 || gana > 57 || Math.abs(dif) > 8) { console.error(`BANDOS DESPAREJOS: el Mercado gana ${gana.toFixed(0)}% y al minuto 10 la diferencia es ${dif.toFixed(1)}%`); process.exitCode = 1; }
  }
}
