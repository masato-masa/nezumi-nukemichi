// 候補の 面を つくり、ソルバーで 測る（build-levels.ts と 探索用の 道具から 使う）。
// 設計: 先に「正解の 遠回り」を きめ、近道（猫を 無視した 最短ルート）の 上に 猫を おいて 近道を つぶす。
//   1. かべで 盤を つくり、S と G を きめる。2. 近道（最短ルートの 集まり）と、近道の 真ん中を さけた 遠回りの 道を 先に 求める。
//   3. 猫は 近道の 近くに（巡回は 近道を よこぎる ように）おき、遠回りの 道には ほとんど おかない。
//   4. ソルバーで 解けるか・近道が 罠か・手筋が 必要かを 測る。
import { ACTIONS, EV, W, NN, cellOf, colOf, rowOf, compile, type CatDef, type Dir, type LevelDef } from '../src/engine.ts';
import { WIN_E, explore, greedyTrap, minEvents, randomSuccess, shortestAvoiding, type Graph } from '../src/solver.ts';

export type Rng = () => number;
export const pick = <T>(r: Rng, a: T[]): T => a[Math.floor(r() * a.length)]!;
const DR = [-1, 1, 0, 0];
const DC = [0, 0, -1, 1];
const DIRC: Dir[] = ['U', 'D', 'L', 'R'];

export interface WorldSpec {
  w: number; // 1..8
}

type Grid = string[][];
// 遊べる はんい（左上の BH × BW）。そとは ぜんぶ かべ。画面は かべだけの 外側を 見せない（NN-7: 盤を コンパクトに）。
let BH = W;
let BW = W;
export const setBox = (h: number, w: number): void => {
  BH = h;
  BW = w;
};
const mkGrid = (): Grid => Array.from({ length: W }, (_, r) => Array.from({ length: W }, (_, c) => (r < BH && c < BW ? '.' : '#')));
const inb = (r: number, c: number): boolean => r >= 0 && r < BH && c >= 0 && c < BW;

function connected(g: Grid): boolean {
  let first = -1;
  let total = 0;
  for (let i = 0; i < NN; i++) if (g[rowOf(i)]![colOf(i)] !== '#') {
    total++;
    if (first < 0) first = i;
  }
  const seen = new Set<number>([first]);
  const q = [first];
  for (let h = 0; h < q.length; h++) {
    const u = q[h]!;
    for (let a = 0; a < 4; a++) {
      const r = rowOf(u) + DR[a]!;
      const c = colOf(u) + DC[a]!;
      if (!inb(r, c) || g[r]![c] === '#') continue;
      const v = cellOf(r, c);
      if (!seen.has(v)) {
        seen.add(v);
        q.push(v);
      }
    }
  }
  return seen.size === total;
}

/** かべの 板を ならべて、ひろい へやと 細い みちが まざった 盤を つくる */
function genWalls(r: Rng, target: number): Grid {
  for (let tries = 0; tries < 200; tries++) {
    const g = mkGrid();
    let n = 0;
    let guard = 0;
    while (n < target && guard++ < 60) {
      const len = 1 + Math.floor(r() * 4);
      const horiz = r() < 0.5;
      const r0 = Math.floor(r() * BH);
      const c0 = Math.floor(r() * BW);
      const cells: [number, number][] = [];
      for (let k = 0; k < len; k++) cells.push(horiz ? [r0, c0 + k] : [r0 + k, c0]);
      if (cells.some(([a, b]) => !inb(a, b) || g[a]![b] === '#')) continue;
      for (const [a, b] of cells) g[a]![b] = '#';
      if (!connected(g)) {
        for (const [a, b] of cells) g[a]![b] = '.';
        continue;
      }
      n += len;
    }
    if (n >= target - 2) return g;
  }
  return mkGrid();
}

function bfsFrom(g: Grid, src: number): Int16Array {
  const d = new Int16Array(NN).fill(-1);
  d[src] = 0;
  const q = [src];
  for (let h = 0; h < q.length; h++) {
    const u = q[h]!;
    for (let a = 0; a < 4; a++) {
      const rr = rowOf(u) + DR[a]!;
      const cc = colOf(u) + DC[a]!;
      if (!inb(rr, cc) || g[rr]![cc] === '#') continue;
      const v = cellOf(rr, cc);
      if (d[v]! < 0) {
        d[v] = d[u]! + 1;
        q.push(v);
      }
    }
  }
  return d;
}

/** 近道の 集まり: S から G への 最短ルート上の マス（に なりうる マス） */
function shortcutCells(g: Grid, s: number, goal: number): Set<number> {
  const ds = bfsFrom(g, s);
  const dg = bfsFrom(g, goal);
  const out = new Set<number>();
  for (let i = 0; i < NN; i++) if (ds[i]! >= 0 && ds[i]! + dg[i]! === ds[goal]!) out.add(i);
  return out;
}

export interface Params {
  walls: [number, number]; // かべの マス数（範囲）
  dmin: number; // S-G の 静的な 距離
  dmax: number;
  cats: ('p' | 'c' | 'g' | 's')[][]; // 猫の 組み合わせの 候補
  holes: number; // 穴の 組の 数（0/1/2）
  cheese: number;
  gate: boolean;
  box?: [number, number]; // 遊べる はんい（たて, よこ）。なければ 9×9
}

function floorCells(g: Grid): number[] {
  const out: number[] = [];
  for (let i = 0; i < NN; i++) if (g[rowOf(i)]![colOf(i)] === '.') out.push(i);
  return out;
}

function patrolRoute(r: Rng, g: Grid, near: Set<number>, avoid: Set<number>): { route: [number, number][]; loop: boolean } | null {
  for (let t = 0; t < 40; t++) {
    const useLoop = r() < 0.3;
    if (useLoop) {
      const h = 2 + Math.floor(r() * 2);
      const w = 2 + Math.floor(r() * 2);
      const r0 = Math.floor(r() * Math.max(1, BH - h + 1));
      const c0 = Math.floor(r() * Math.max(1, BW - w + 1));
      const cells: [number, number][] = [];
      for (let c = 0; c < w; c++) cells.push([r0, c0 + c]);
      for (let k = 1; k < h; k++) cells.push([r0 + k, c0 + w - 1]);
      for (let c = w - 2; c >= 0; c--) cells.push([r0 + h - 1, c0 + c]);
      for (let k = h - 2; k >= 1; k--) cells.push([r0 + k, c0]);
      if (cells.some(([a, b]) => g[a]![b] !== '.')) continue;
      const hit = cells.filter(([a, b]) => near.has(cellOf(a, b))).length;
      if (!hit || cells.some(([a, b]) => avoid.has(cellOf(a, b)))) continue;
      return { route: cells, loop: true };
    }
    const len = 3 + Math.floor(r() * 5);
    let a = Math.floor(r() * BH);
    let b = Math.floor(r() * BW);
    if (g[a]![b] !== '.') continue;
    let dir = Math.floor(r() * 4);
    const cells: [number, number][] = [[a, b]];
    const used = new Set<number>([cellOf(a, b)]);
    while (cells.length < len) {
      if (r() < 0.25) dir = Math.floor(r() * 4);
      const na = a + DR[dir]!;
      const nb = b + DC[dir]!;
      if (!inb(na, nb) || g[na]![nb] !== '.' || used.has(cellOf(na, nb))) {
        dir = Math.floor(r() * 4);
        if (r() < 0.2) break;
        continue;
      }
      a = na;
      b = nb;
      cells.push([a, b]);
      used.add(cellOf(a, b));
    }
    if (cells.length < 3) continue;
    const hit = cells.filter(([x, y]) => near.has(cellOf(x, y))).length;
    if (!hit || cells.some(([x, y]) => avoid.has(cellOf(x, y)))) continue;
    return { route: cells, loop: false };
  }
  return null;
}

function guardSpot(r: Rng, g: Grid, near: Set<number>, avoid: Set<number>): { at: [number, number]; d: Dir } | null {
  for (let t = 0; t < 60; t++) {
    const a = Math.floor(r() * BH);
    const b = Math.floor(r() * BW);
    if (g[a]![b] !== '.' || avoid.has(cellOf(a, b))) continue;
    const d = Math.floor(r() * 4);
    let na = a;
    let nb = b;
    let n = 0;
    let hit = 0;
    for (;;) {
      na += DR[d]!;
      nb += DC[d]!;
      if (!inb(na, nb) || g[na]![nb] === '#') break;
      n++;
      if (near.has(cellOf(na, nb))) hit++;
    }
    if (n >= 3 && hit >= 1) return { at: [a, b], d: DIRC[d]! };
  }
  return null;
}

export function makeCandidate(r: Rng, P: Params, id: string): LevelDef | null {
  setBox(P.box?.[0] ?? W, P.box?.[1] ?? W);
  const target = P.walls[0] + Math.floor(r() * (P.walls[1] - P.walls[0] + 1));
  const g = genWalls(r, target);
  const fl = floorCells(g);
  // S と G
  let s = -1;
  let goal = -1;
  for (let t = 0; t < 80; t++) {
    const a = pick(r, fl);
    const d = bfsFrom(g, a);
    const cand = fl.filter((c) => d[c]! >= P.dmin && d[c]! <= P.dmax);
    if (cand.length) {
      s = a;
      goal = pick(r, cand);
      break;
    }
  }
  if (s < 0) return null;
  const short = shortcutCells(g, s, goal);
  // 近道の 真ん中を さけた 遠回りの 道（先に きめる）
  const ds = bfsFrom(g, s);
  const mid = [...short].filter((c) => ds[c]! >= 2 && ds[c]! <= ds[goal]! - 2);
  const block = new Set<number>();
  if (mid.length) block.add(pick(r, mid));
  const g2 = g.map((row) => row.slice());
  for (const b of block) g2[rowOf(b)]![colOf(b)] = '#';
  const dd = bfsFrom(g2, s);
  const route = new Set<number>();
  if (dd[goal]! >= 0) {
    const dg2 = bfsFrom(g2, goal);
    for (let i = 0; i < NN; i++) if (dd[i]! >= 0 && dd[i]! + dg2[i]! === dd[goal]!) route.add(i);
  }
  g[rowOf(s)]![colOf(s)] = 'S';
  g[rowOf(goal)]![colOf(goal)] = 'G';
  const taken = new Set<number>([s, goal]);
  const avoid = new Set<number>([s, goal]);
  // S の まわり（1 マス）には 猫を おかない
  for (let a = 0; a < 4; a++) {
    const rr = rowOf(s) + DR[a]!;
    const cc = colOf(s) + DC[a]!;
    if (inb(rr, cc)) avoid.add(cellOf(rr, cc));
  }
  const free = (): number[] => floorCells(g).filter((c) => !taken.has(c));
  const place = (cands: number[]): number => {
    const c = pick(r, cands);
    taken.add(c);
    return c;
  };
  const cats: CatDef[] = [];
  // 近道の 近く（2 マス以内）を 重く
  const nearShort = new Set<number>();
  for (const c of short) {
    nearShort.add(c);
  }
  const combo = pick(r, P.cats);
  // 穴・チーズ・スイッチ
  for (let h = 0; h < P.holes; h++) {
    const f = free();
    const a = place(f);
    const da = bfsFrom(g, a);
    const far = f.filter((c) => c !== a && !taken.has(c) && da[c]! >= 6);
    if (!far.length) return null;
    const b = place(far);
    const ch = 'abcd'[h]!;
    g[rowOf(a)]![colOf(a)] = ch;
    g[rowOf(b)]![colOf(b)] = ch;
  }
  for (let k = 0; k < P.cheese; k++) {
    const c = place(free().filter((x) => !avoid.has(x)));
    g[rowOf(c)]![colOf(c)] = 'C';
  }
  if (P.gate) {
    const midc = [...short].filter((c) => !taken.has(c) && ds[c]! >= 2 && ds[c]! <= ds[goal]! - 2);
    if (!midc.length) return null;
    const first = pick(r, midc);
    taken.add(first);
    g[rowOf(first)]![colOf(first)] = 'W';
    if (r() < 0.5) {
      const ng = [0, 1, 2, 3]
        .map((a) => [rowOf(first) + DR[a]!, colOf(first) + DC[a]!] as [number, number])
        .filter(([a, b]) => inb(a, b) && g[a]![b] === '.' && !taken.has(cellOf(a, b)));
      if (ng.length) {
        const [a, b] = pick(r, ng);
        g[a]![b] = r() < 0.6 ? 'W' : 'w';
        taken.add(cellOf(a, b));
      }
    }
    const f = free().filter((c) => !avoid.has(c));
    if (!f.length) return null;
    const sc = place(f);
    g[rowOf(sc)]![colOf(sc)] = 'X';
  }
  for (const kind of combo) {
    if (kind === 'p') {
      const rt = patrolRoute(r, g, nearShort, new Set([...avoid, ...route].filter((c) => r() < 0.7 && c !== -1).concat([...taken])));
      if (!rt) return null;
      for (const [a, b] of rt.route) taken.add(cellOf(a, b));
      const k = rt.route.length;
      const P2 = rt.loop ? k : 2 * (k - 1);
      cats.push({ k: 'p', route: rt.route, loop: rt.loop, ph: Math.floor(r() * P2) });
    } else if (kind === 'g') {
      const gs = guardSpot(r, g, nearShort, new Set([...avoid, ...taken]));
      if (!gs) return null;
      taken.add(cellOf(gs.at[0], gs.at[1]));
      cats.push({ k: 'g', at: gs.at, d: gs.d });
    } else {
      const f = free().filter((c) => !avoid.has(c) && (ds[c] ?? 0) >= 3);
      if (!f.length) return null;
      // 近道の 近くを 好む
      const nearF = f.filter((c) => [...short].some((x) => Math.abs(rowOf(x) - rowOf(c)) + Math.abs(colOf(x) - colOf(c)) <= 2));
      const c = place(nearF.length && r() < 0.7 ? nearF : f);
      cats.push(kind === 'c' ? { k: 'c', at: [rowOf(c), colOf(c)] } : { k: 's', at: [rowOf(c), colOf(c)], ph: Math.floor(r() * 2) });
    }
  }
  const map = g.map((row) => row.join(''));
  return { id, map, cats, tech: '' };
}

export interface Metrics {
  n: number;
  D: number;
  cnt: number;
  d0: number;
  trap: 'none' | 'win' | 'bump' | 'trap';
  depth: number;
  p: number; // でたらめ成功率
  ev: Record<string, number>; // 手筋ごとの 最少回数（-1 = 解なし）
  dfb: Record<string, number>; // その手を 使わない 最短手数（999 = 解けない）
  sol: string; // 最短の 解の 1 本（上下左右待 = UDLR.、ヒントと 同じ 選び方）。兄弟の 面の 重なりを 見る
}
/** 最短の 解の 1 本（ヒントと 同じ 順: 上 下 左 右 待機） */
export function solutionOf(g: Graph): string {
  const n = g.n;
  const rem = new Int32Array(n).fill(1e9);
  const q: number[] = [];
  for (let u = 0; u < n; u++)
    for (let a = 0; a < ACTIONS; a++) if (g.nxt[u * ACTIONS + a] === WIN_E) rem[u] = 1;
  const pred: number[][] = Array.from({ length: n }, () => []);
  for (let e = 0; e < n * ACTIONS; e++) if (g.nxt[e]! >= 0) pred[g.nxt[e]!]!.push((e / ACTIONS) | 0);
  for (let u = 0; u < n; u++) if (rem[u] === 1) q.push(u);
  for (let h = 0; h < q.length; h++) {
    const v = q[h]!;
    for (const u of pred[v]!) if (rem[u]! > rem[v]! + 1) {
      rem[u] = rem[v]! + 1;
      q.push(u);
    }
  }
  let u = 0;
  let out = '';
  for (let k = 0; k < 200; k++) {
    let moved = false;
    for (const a of [0, 1, 2, 3, 4]) {
      const v = g.nxt[u * ACTIONS + a]!;
      if (v === WIN_E && rem[u] === 1) return out + 'UDLR.'[a];
      if (v >= 0 && rem[v]! + 1 === rem[u]) {
        out += 'UDLR.'[a];
        u = v;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return out;
}
export const EV_NAMES = Object.keys(EV) as (keyof typeof EV)[];

export function evaluate(def: LevelDef, cap = 300_000, withEv = true): Metrics | null {
  let L;
  try {
    L = compile(def);
  } catch {
    return null;
  }
  if (L.start < 0 || L.goal < 0) return null;
  if (L.hasGuard && L.danger[0]![L.start]) return null; // スタートが 見張りの 線の 上
  const g = explore(L, undefined, cap);
  if (!g || g.D < 0) return null;
  const tr = greedyTrap(L, g);
  const ev: Record<string, number> = {};
  const dfb: Record<string, number> = {};
  if (withEv)
    for (const k of EV_NAMES) {
      ev[k] = minEvents(g, EV[k]);
      dfb[k] = shortestAvoiding(g, EV[k]);
    }
  return { n: g.n, D: g.D, cnt: g.cnt, d0: L.dist0[L.start]!, trap: tr.kind, depth: tr.depth, p: randomSuccess(g), ev, dfb, sol: solutionOf(g) };
}

// ---- 山登り（ミューテーション）----
function parse(def: LevelDef): Grid {
  return def.map.map((row) => row.split(''));
}
function catCells(c: CatDef): number[] {
  if (c.k === 'p') return c.route.map(([a, b]) => cellOf(a, b));
  return [cellOf(c.at[0], c.at[1])];
}
export function mutate(def: LevelDef, r: Rng): LevelDef | null {
  const g = parse(def);
  const cats: CatDef[] = JSON.parse(JSON.stringify(def.cats));
  const occupied = new Set<number>();
  cats.forEach((c) => catCells(c).forEach((x) => occupied.add(x)));
  let s = -1;
  let goal = -1;
  for (let i = 0; i < NN; i++) {
    const ch = g[rowOf(i)]![colOf(i)]!;
    if (ch === 'S') s = i;
    if (ch === 'G') goal = i;
  }
  const op = Math.floor(r() * 7);
  const flat = new Set<number>();
  for (let i = 0; i < NN; i++) if (g[rowOf(i)]![colOf(i)] !== '#') flat.add(i);
  const short = shortcutCells(g, s, goal);
  if (op <= 1 && cats.length) {
    // 猫を 1 匹 つくりなおす
    const i = Math.floor(r() * cats.length);
    const c = cats[i]!;
    const others = new Set<number>();
    cats.forEach((o, j) => j !== i && catCells(o).forEach((x) => others.add(x)));
    others.add(s);
    others.add(goal);
    if (c.k === 'p') {
      const rt = patrolRoute(r, g, r() < 0.7 ? short : flat, others);
      if (!rt) return null;
      const k = rt.route.length;
      cats[i] = { k: 'p', route: rt.route, loop: rt.loop, ph: Math.floor(r() * (rt.loop ? k : 2 * (k - 1))) };
    } else if (c.k === 'g') {
      const gs = guardSpot(r, g, r() < 0.7 ? short : flat, others);
      if (!gs) return null;
      cats[i] = { k: 'g', at: gs.at, d: gs.d };
    } else {
      const f = [...flat].filter((x) => !others.has(x) && g[rowOf(x)]![colOf(x)] === '.' && Math.abs(rowOf(x) - rowOf(s)) + Math.abs(colOf(x) - colOf(s)) >= 3);
      if (!f.length) return null;
      const x = pick(r, f);
      cats[i] = c.k === 'c' ? { k: 'c', at: [rowOf(x), colOf(x)] } : { k: 's', at: [rowOf(x), colOf(x)], ph: c.ph };
    }
  } else if (op === 2 && cats.length) {
    const i = Math.floor(r() * cats.length);
    const c = cats[i]!;
    if (c.k === 'p') {
      const k = c.route.length;
      c.ph = Math.floor(r() * (c.loop ? k : 2 * (k - 1)));
    } else if (c.k === 's') c.ph = 1 - c.ph;
    else if (c.k === 'g') c.d = pick(r, DIRC);
    else {
      const a = Math.floor(r() * 4);
      const nr = c.at[0] + DR[a]!;
      const nc = c.at[1] + DC[a]!;
      if (!inb(nr, nc) || g[nr]![nc] !== '.' || occupied.has(cellOf(nr, nc))) return null;
      c.at = [nr, nc];
    }
  } else if (op <= 5) {
    // かべを 1 マス かえる
    const rr = Math.floor(r() * BH);
    const cc = Math.floor(r() * BW);
    const x = cellOf(rr, cc);
    const ch = g[rr]![cc]!;
    if (ch === '#') g[rr]![cc] = '.';
    else if (ch === '.' && !occupied.has(x)) {
      g[rr]![cc] = '#';
      if (!connected(g)) return null;
    } else return null;
  } else {
    // S か G を 動かす
    const which = r() < 0.5 ? s : goal;
    const a = Math.floor(r() * 4);
    const nr = rowOf(which) + DR[a]!;
    const nc = colOf(which) + DC[a]!;
    if (!inb(nr, nc) || g[nr]![nc] !== '.' || occupied.has(cellOf(nr, nc))) return null;
    g[nr]![nc] = which === s ? 'S' : 'G';
    g[rowOf(which)]![colOf(which)] = '.';
  }
  // スタートの まわりに 猫を おかない（初手で つかまらない）
  let s2 = -1;
  for (let i = 0; i < NN; i++) if (g[rowOf(i)]![colOf(i)] === 'S') s2 = i;
  for (const c of cats) if (catCells(c).includes(s2)) return null;
  return { id: def.id, map: g.map((row) => row.join('')), cats, tech: def.tech };
}

export type Goal = { tech: string; ev: keyof typeof EV; min: number; and?: { ev: keyof typeof EV; min: number } } | 'deep' | 'win' | 'winhard' | 'plain';
/** 山登りの 点（大きいほど よい）。D の 範囲と 解の数も 少し 見る */
export function goalScore(goal: Goal, m: Metrics, Dlo: number, Dhi: number): number {
  let sc = 0;
  if (goal === 'deep') sc = m.trap === 'trap' ? 20 + 4 * Math.min(m.depth, 4) : m.trap === 'bump' ? 3 + 3 * Math.min(m.depth, 4) : 0;
  else if (goal === 'win') sc = m.trap === 'win' ? 20 : 0;
  else if (goal === 'winhard') sc = m.trap === 'win' ? 20 + 6 * -Math.log10(Math.max(m.p, 1e-12)) : 0; // 勝つ 近道で、でたらめでは 解けにくい 面（W8 の 1 面目。提案 3）
  else if (goal === 'plain') sc = 0;
  else {
    const part = (ev: keyof typeof EV, min: number): number => {
      const e = m.ev[ev]!;
      const gap = Math.min(5, Math.max(0, (m.dfb[ev] ?? 0) - m.D));
      return e >= min ? 30 : 8 * Math.max(0, e) + gap;
    };
    sc = part(goal.ev, goal.min);
    if (goal.and) sc = (sc + part(goal.and.ev, goal.and.min)) / 2;
  }
  sc -= 0.7 * Math.max(0, Dlo - m.D) + 0.7 * Math.max(0, m.D - Dhi);
  sc -= 0.4 * Math.log2(m.cnt);
  return sc;
}
