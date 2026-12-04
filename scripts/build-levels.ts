// 面を つくる（固定コマンド）。  K=… node --experimental-strip-types scripts/build-levels.ts <1-8>   →  build/world-N.json
//                              node --experimental-strip-types scripts/build-levels.ts combine       →  src/levels.json
// 手順: ① 乱数で 候補を あつめる ② 目標（近道の 罠・手筋・勝つ近道）ごとに 山登りで ふやす
//       ③ 5 面ぶんを 動的計画法で 選ぶ（解の数・でたらめ難度・手数の 目標は「重み」。条件は 手筋の 必要数と 要素の 必須性だけ）
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { hash2, mulberry32 } from '../src/rng.ts';
import { compile, type LevelDef } from '../src/engine.ts';
import { EV_NAMES, evaluate, goalScore, makeCandidate, mutate, setBox, type Goal, type Metrics } from './gen-core.ts';
import { elementOk } from './element.ts';
import { PLAN, TECH } from './plan.ts';

const POOL_CAP = 80_000; // 状態が これを こえる 面は 候補に しない（ヒントの 計算も 軽く）
export interface Entry {
  def: LevelDef;
  m: Metrics;
}
const key = (d: LevelDef): string => d.map.join('') + JSON.stringify(d.cats);
const techOk = (k: string, m: Metrics): boolean => {
  const T = TECH[k]!;
  return m.ev[T.ev]! >= T.min && (!T.and || m.ev[T.and.ev]! >= T.and.min);
};
/** 深い罠: 巡回猫だけの ワールド（1・2）は「近道が 2 手以上 進んでから 失敗」、ほかは「詰んでも まだ 生きている」 */
export const isDeep = (wi: number, m: Metrics): boolean => m.depth >= 2 && (m.trap === 'trap' || (wi < 2 && m.trap === 'bump'));
const startSafe = (d: LevelDef): boolean => {
  const L = compile(d);
  return !(L.hasGuard && L.danger[0]![L.start]);
};
const nearStart = (d: LevelDef): number => {
  let s = -1;
  d.map.forEach((row, r) => [...row].forEach((ch, c) => ch === 'S' && (s = r * 9 + c)));
  let n = 0;
  for (const c of d.cats) {
    const cells = c.k === 'p' ? c.route : [c.at];
    if (cells.some(([r, cc]) => Math.abs(r - Math.floor(s / 9)) + Math.abs(cc - (s % 9)) <= 2)) n++;
  }
  return n;
};
const diffOf = (m: Metrics): number => -Math.log10(Math.max(m.p, 1e-12));
void EV_NAMES;

export function buildWorld(wi: number, K: number): { pool: Entry[]; chosen: Entry[]; relaxed: string } {
  const P = PLAN[wi]!;
  setBox(P.params.box?.[0] ?? 9, P.params.box?.[1] ?? 9);
  const r = mulberry32(hash2(wi + 1, 20261203));
  const pool = new Map<string, Entry>();
  const addEntry = (d: LevelDef): Entry | null => {
    const k = key(d);
    const hit = pool.get(k);
    if (hit) return hit;
    const m = evaluate(d, POOL_CAP, true);
    if (!m) return null;
    if (m.D < P.Dlo - 2 || m.D > P.Dhi + 3) return null;
    const e = { def: d, m };
    pool.set(k, e);
    return e;
  };
  for (let i = 0; i < K; i++) {
    const d = makeCandidate(r, P.params, '');
    if (d) addEntry(d);
  }
  const goals: Goal[] = ['deep', 'win', ...[...new Set(P.slots)].map((k) => ({ tech: k, ev: TECH[k]!.ev, min: TECH[k]!.min, and: TECH[k]!.and }))];
  const steps = Math.max(100, Math.floor(K / 2));
  for (const goal of goals) {
    const seeds = [...pool.values()].sort((a, b) => goalScore(goal, b.m, P.Dlo, P.Dhi) - goalScore(goal, a.m, P.Dlo, P.Dhi)).slice(0, 8);
    for (const seed of seeds) {
      let cur = seed;
      let curS = goalScore(goal, cur.m, P.Dlo, P.Dhi);
      for (let t = 0; t < steps; t++) {
        const d = mutate(cur.def, r);
        if (!d) continue;
        const e = addEntry(d);
        if (!e) continue;
        const s2 = goalScore(goal, e.m, P.Dlo, P.Dhi);
        if (s2 >= curS) {
          cur = e;
          curS = s2;
        }
      }
    }
  }
  return { pool: [...pool.values()], ...select(wi, [...pool.values()]) };
}

export function select(wi: number, all: Entry[]): { chosen: Entry[]; relaxed: string } {
  const P = PLAN[wi]!;
  const slotCand: Entry[][] = P.slots.map((k, s) => {
    const T = TECH[k]!;
    const Dt = P.Dlo + ((P.Dhi - P.Dlo) * s) / 4;
    const dt = P.diff - P.slope / 2 + (P.slope * s) / 4;
    const ok = all.filter((e) => startSafe(e.def) && techOk(k, e.m) && e.m.D >= P.Dlo && e.m.D <= P.Dhi);
    const cost = (e: Entry): number => 0.5 * Math.log2(e.m.cnt) + 2.0 * Math.abs(diffOf(e.m) - dt) + 0.25 * Math.abs(e.m.D - Dt) + 1.5 * nearStart(e.def);
    ok.sort((a, b) => cost(a) - cost(b));
    // 1 面目は 要素の 必須性（ablation）を 確かめた ものだけ。深い罠・勝つ近道の 候補も 別に 確保する
    const out: Entry[] = [];
    const seen = new Set<Entry>();
    const take = (pred: (e: Entry) => boolean, n: number): void => {
      let c = 0;
      for (const e of ok) {
        if (c >= n) break;
        if (seen.has(e) || !pred(e)) continue;
        if (s === 0 && !elementOk(wi, e.def, e.m)) continue;
        seen.add(e);
        out.push(e);
        c++;
      }
    };
    take(() => true, 40);
    take((e) => isDeep(wi, e.m), 25);
    take((e) => e.m.trap === 'win', 15);
    return out;
  });
  for (let s = 0; s < 5; s++) if (!slotCand[s]!.length) return { chosen: [], relaxed: `slot ${s + 1} に 候補なし（${P.slots[s]}）` };
  const run = (needDeep: number, needWin: number): Entry[] | null => {
    const INF = 1e18;
    // dp[s][i][deep][win]
    const dp: number[][][][] = slotCand.map((c) => c.map(() => [[INF, INF], [INF, INF], [INF, INF]]));
    const from: number[][][][] = slotCand.map((c) => c.map(() => [[-1, -1], [-1, -1], [-1, -1]]));
    const fromState: number[][][][][] = slotCand.map((c) => c.map(() => [[[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] as unknown as number[][][]));
    void fromState;
    const kinds = (e: Entry): [number, number] => [isDeep(wi, e.m) ? 1 : 0, e.m.trap === 'win' ? 1 : 0];
    const own = (e: Entry, s: number): number => {
      const T = TECH[P.slots[s]!]!;
      void T;
      return 0.5 * Math.log2(e.m.cnt) + 2.0 * Math.abs(diffOf(e.m) - (P.diff - P.slope / 2 + (P.slope * s) / 4)) + 0.25 * Math.abs(e.m.D - (P.Dlo + ((P.Dhi - P.Dlo) * s) / 4)) - (isDeep(wi, e.m) ? 0.3 * Math.min(e.m.depth, 4) : 0) + 1.5 * nearStart(e.def);
    };
    const prevPack: [number, number, number][][][][] = slotCand.map((c) => c.map(() => [[[-1, 0, 0], [-1, 0, 0]], [[-1, 0, 0], [-1, 0, 0]], [[-1, 0, 0], [-1, 0, 0]]]));
    slotCand[0]!.forEach((e, i) => {
      const [dk, wk] = kinds(e);
      dp[0]![i]![dk]![wk] = own(e, 0);
    });
    for (let s = 1; s < 5; s++)
      slotCand[s]!.forEach((e, i) => {
        const [dk, wk] = kinds(e);
        const k = key(e.def);
        slotCand[s - 1]!.forEach((pe, pi) => {
          if (key(pe.def) === k) return;
          const pd = diffOf(pe.m);
          const cd = diffOf(e.m);
          const tr = 3 * Math.max(0, pd - cd - 0.4) + 1.0 * Math.max(0, cd - pd - 1.6) + 1.5 * Math.max(0, pe.m.D - e.m.D - 1);
          for (let d0 = 0; d0 < 3; d0++)
            for (let w0 = 0; w0 < 2; w0++) {
              const base = dp[s - 1]![pi]![d0]![w0]!;
              if (base >= INF) continue;
              const nd = Math.min(2, d0 + dk);
              const nw = Math.min(1, w0 + wk);
              const v = base + tr + own(e, s);
              if (v < dp[s]![i]![nd]![nw]!) {
                dp[s]![i]![nd]![nw] = v;
                prevPack[s]![i]![nd]![nw] = [pi, d0, w0];
              }
            }
        });
      });
    let best = INF;
    let bi = -1;
    for (let i = 0; i < slotCand[4]!.length; i++)
      for (let d = needDeep; d < 3; d++)
        for (let w = needWin; w < 2; w++) if (dp[4]![i]![d]![w]! < best) {
          best = dp[4]![i]![d]![w]!;
          bi = i * 10 + d * 2 + w;
        }
    if (bi < 0) return null;
    let i = Math.floor(bi / 10);
    let d = Math.floor((bi % 10) / 2);
    let w = bi % 2;
    const out: Entry[] = [];
    for (let s = 4; s >= 0; s--) {
      out[s] = slotCand[s]![i]!;
      const pk = prevPack[s]![i]![d]![w]!;
      i = pk[0];
      d = pk[1];
      w = pk[2];
    }
    return out;
  };
  const a = run(2, 1);
  if (a) return { chosen: a, relaxed: '' };
  const b = run(1, 1);
  if (b) return { chosen: b, relaxed: '深い罠 1 面に 緩めた' };
  const c = run(1, 0);
  if (c) return { chosen: c, relaxed: '深い罠 1 面・勝つ近道 なしに 緩めた' };
  return { chosen: [], relaxed: '選べなかった' };
}

if (process.argv[1]?.endsWith('build-levels.ts')) {
  const arg = process.argv[2];
  mkdirSync('build', { recursive: true });
  if (arg === 'combine') {
    const out = [];
    for (let w = 1; w <= 8; w++) {
      const f = `build/world-${w}.json`;
      if (!existsSync(f)) throw new Error(`${f} が ない`);
      out.push(JSON.parse(readFileSync(f, 'utf8')));
    }
    writeFileSync('src/levels.json', JSON.stringify(out));
    console.log('src/levels.json を つくった');
  } else {
    const wi = Number(arg) - 1;
    const K = Number(process.env.K ?? 1500);
    const t0 = Date.now();
    let pool: Entry[];
    let chosen: Entry[];
    let relaxed: string;
    if (process.argv[3] === 'select' && existsSync(`build/pool-${wi + 1}.json`)) {
      pool = JSON.parse(readFileSync(`build/pool-${wi + 1}.json`, 'utf8')) as Entry[]; // 選びなおし（候補は 前回の まま）
      ({ chosen, relaxed } = select(wi, pool));
    } else {
      ({ pool, chosen, relaxed } = buildWorld(wi, K));
      writeFileSync(`build/pool-${wi + 1}.json`, JSON.stringify(pool));
    }
    console.log(`W${wi + 1}: 候補 ${pool.length}、選んだ ${chosen.length}${relaxed ? `（${relaxed}）` : ''} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    const levels = chosen.map((e, i) => ({ id: `${wi + 1}-${i + 1}`, map: e.def.map, cats: e.def.cats, tech: PLAN[wi]!.slots[i]!, best: e.m.D }));
    writeFileSync(`build/world-${wi + 1}.json`, JSON.stringify(levels.length ? { name: '', levels } : { name: '', levels: [] }));
    const cnt: Record<string, number> = {};
    for (const e of pool) for (const [k, v] of Object.entries(e.m.ev)) if (v >= 1) cnt[`${k}≥1`] = (cnt[`${k}≥1`] ?? 0) + 1;
    for (const e of pool) if (e.m.ev.WAIT! >= 2) cnt['WAIT≥2'] = (cnt['WAIT≥2'] ?? 0) + 1;
    for (const e of pool) { if (isDeep(wi, e.m)) cnt['deep'] = (cnt['deep'] ?? 0) + 1; if (e.m.trap === 'win') cnt['win'] = (cnt['win'] ?? 0) + 1; }
    console.log(JSON.stringify(cnt));
    for (const e of chosen) console.log(`  D=${e.m.D} cnt=${e.m.cnt} diff=${diffOf(e.m).toFixed(2)} trap=${e.m.trap}/${e.m.depth} n=${e.m.n}`);
  }
}
