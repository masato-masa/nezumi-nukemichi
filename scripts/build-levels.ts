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
/** W6〜8 は 全部の 面で その ワールドの 仕掛けを 1 回以上 使う（提案 2、2026-12-14 持ち主 OK） */
export const GIMMICK: (keyof typeof import('../src/engine.ts').EV | null)[] = [null, null, null, null, null, 'HOLE', 'CHEESE', 'SWITCH'];
export const gimmickOk = (wi: number, m: Metrics): boolean => !GIMMICK[wi] || m.ev[GIMMICK[wi]!]! >= 1;
/** 編集距離（最短の 解どうし） */
export function editDist(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}
const mapDiff = (a: LevelDef, b: LevelDef): number => {
  let n = 0;
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (a.map[r]![c] !== b.map[r]![c]) n++;
  return n;
};
/** 兄弟の 面として 近すぎる（提案 1）: 最短の 解が 2 手以内の ちがい、または 盤の ちがいが 4 マス以下 */
/** ワールドの 中の でたらめ難度の 幅の 上限（提案 3） */
export const SPREAD = 1.8;
export const tooSimilar = (a: Entry, b: Entry): boolean => editDist(a.m.sol, b.m.sol) <= 2 || mapDiff(a.def, b.def) <= 4;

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
  const G = GIMMICK[wi];
  const goals: Goal[] = ['deep', 'win', ...(wi === 7 ? (['winhard'] as Goal[]) : []), ...[...new Set(P.slots)].map((k) => ({ tech: k, ev: TECH[k]!.ev, min: TECH[k]!.min, and: TECH[k]!.and ?? (G && TECH[k]!.ev !== G ? { ev: G, min: 1 } : undefined) }))];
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
    const ok = all.filter((e) => startSafe(e.def) && techOk(k, e.m) && gimmickOk(wi, e.m) && e.m.D >= P.Dlo && e.m.D <= P.Dhi);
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
  if (process.env.DEBUG) console.log("slotCand", slotCand.map((c) => c.length), slotCand.map((c) => c.filter((e) => isDeep(wi, e.m)).length), slotCand.map((c) => c.filter((e) => e.m.trap === "win").length));
  for (let s = 0; s < 5; s++) if (!slotCand[s]!.length) return { chosen: [], relaxed: `slot ${s + 1} に 候補なし（${P.slots[s]}）` };
  // 何度も 呼ぶので 面ごとの 値は 覚えておく
  const ownMemo = new Map<string, number>();
  const keyMemo = new Map<string, string>();
  let ownFn: ((e: Entry, s: number) => number) | null = null;
  const ownOf = (s: number, i: number, e: Entry): number => {
    const k = `${s}:${i}`;
    let v = ownMemo.get(k);
    if (v === undefined) ownMemo.set(k, (v = ownFn!(e, s)));
    return v;
  };
  const keyOf = (s: number, i: number, e: Entry): string => {
    const k = `${s}:${i}`;
    let v = keyMemo.get(k);
    if (v === undefined) keyMemo.set(k, (v = key(e.def)));
    return v;
  };
  const run = (needDeep: number, needWin: number, bans: Set<string>): { out: Entry[]; cost: number } | null => {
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
    ownFn = own;
    const prevPack: [number, number, number][][][][] = slotCand.map((c) => c.map(() => [[[-1, 0, 0], [-1, 0, 0]], [[-1, 0, 0], [-1, 0, 0]], [[-1, 0, 0], [-1, 0, 0]]]));
    slotCand[0]!.forEach((e, i) => {
      if (bans.has(`0:${i}`)) return;
      const [dk, wk] = kinds(e);
      dp[0]![i]![dk]![wk] = ownOf(0, i, e);
    });
    for (let s = 1; s < 5; s++)
      slotCand[s]!.forEach((e, i) => {
        if (bans.has(`${s}:${i}`)) return;
        const [dk, wk] = kinds(e);
        const k = keyOf(s, i, e);
        slotCand[s - 1]!.forEach((pe, pi) => {
          if (keyOf(s - 1, pi, pe) === k) return;
          const pd = diffOf(pe.m);
          const cd = diffOf(e.m);
          const tr = 3 * Math.max(0, pd - cd - 0.4) + 1.0 * Math.max(0, cd - pd - 1.6) + 3.0 * Math.max(0, cd - pd - 1.0) + 1.5 * Math.max(0, pe.m.D - e.m.D - 1); // 提案 3: 1 面で +1.0 を こえる 上がりを 強く 減点
          for (let d0 = 0; d0 < 3; d0++)
            for (let w0 = 0; w0 < 2; w0++) {
              const base = dp[s - 1]![pi]![d0]![w0]!;
              if (base >= INF) continue;
              const nd = Math.min(2, d0 + dk);
              const nw = Math.min(1, w0 + wk);
              const v = base + tr + ownOf(s, i, e);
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
    const cost = best;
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
    return { out, cost };
  };
  // 兄弟の 面が 近すぎる 組（提案 1）を 外しながら いちばん 安い 並びを さがす（最良優先。外すほど 高くなる）
  const solve = (needDeep: number, needWin: number): Entry[] | null => {
    const idx = (s: number, e: Entry): number => slotCand[s]!.indexOf(e);
    const heap: { bans: Set<string>; r: { out: Entry[]; cost: number } }[] = [];
    const seenB = new Set<string>();
    const push = (bans: Set<string>): void => {
      const k = [...bans].sort().join(',');
      if (seenB.has(k)) return;
      seenB.add(k);
      const r = run(needDeep, needWin, bans);
      if (r) heap.push({ bans, r });
    };
    push(new Set());
    for (let it = 0; it < 3000 && heap.length; it++) {
      heap.sort((x, y) => x.r.cost - y.r.cost);
      const { bans, r } = heap.shift()!;
      let clash: [number, number] | null = null;
      for (let i = 0; i < 5 && !clash; i++) for (let j = i + 1; j < 5 && !clash; j++) if (tooSimilar(r.out[i]!, r.out[j]!)) clash = [i, j];
      if (!clash) {
        // 提案 3: ワールドの 中の 難しさの 幅（いちばん 易しい 面 〜 いちばん 難しい 面）を SPREAD 以内に
        const ds = r.out.map((e) => diffOf(e.m));
        const lo = ds.indexOf(Math.min(...ds));
        const hi = ds.indexOf(Math.max(...ds));
        if (ds[hi]! - ds[lo]! > SPREAD) clash = [lo, hi];
      }
      if (process.env.DEBUG && it % 200 === 0) console.log("it", it, r.cost.toFixed(2), clash, r.out.map((e) => diffOf(e.m).toFixed(2)).join(" "));
      if (!clash) return r.out;
      // 近すぎる 組: 片方の 枠から「もう片方に 近い 候補」を まとめて 外す（似た 候補が 多いので 1 つずつだと 終わらない）。幅の 超過は その 1 つだけ
      const [ci, cj] = clash;
      const similar = tooSimilar(r.out[ci]!, r.out[cj]!);
      for (const [s, o] of [[cj, ci], [ci, cj]] as [number, number][]) {
        const add = similar ? slotCand[s]!.map((e, k) => (tooSimilar(e, r.out[o]!) ? `${s}:${k}` : '')).filter(Boolean) : [`${s}:${idx(s, r.out[s]!)}`];
        push(new Set([...bans, ...add]));
      }
    }
    return null;
  };
  const a = solve(2, 1);
  if (a) return { chosen: a, relaxed: '' };
  const b = solve(1, 1);
  if (b) return { chosen: b, relaxed: '深い罠 1 面に 緩めた' };
  const c = solve(1, 0);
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
