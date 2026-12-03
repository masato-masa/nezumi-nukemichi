// 実装 B（独立）。src/engine.ts・src/solver.ts を 読まずに、README の ルールだけから 書き直した もの。
// 座標は (行, 列)、状態は 文字列、猫の 追跡は 毎回 幅優先で 探す（表を 使わない）、詰みは 繰り返しの 不動点で 求める。
type P = [number, number];
interface BDef {
  map: string[];
  cats: ({ k: 'p'; route: P[]; loop: boolean; ph: number } | { k: 'c'; at: P } | { k: 'g'; at: P; d: string } | { k: 's'; at: P; ph: number })[];
}
const VEC: Record<string, P> = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
const ORDER = ['U', 'D', 'L', 'R'];
const SZ = 9;
const eq = (a: P, b: P): boolean => a[0] === b[0] && a[1] === b[1];
const inside = (p: P): boolean => p[0] >= 0 && p[0] < SZ && p[1] >= 0 && p[1] < SZ;
const add = (p: P, d: string): P => [p[0] + VEC[d]![0], p[1] + VEC[d]![1]];
const man = (a: P, b: P): number => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

interface BS {
  mouse: P;
  cats: { pos: P; ph: number }[];
  sw: number;
  sleep: number;
  eaten: number[];
}
export interface BResult {
  states: number;
  D: number;
  cnt: number;
  kind: 'none' | 'win' | 'bump' | 'trap';
  depth: number;
  p: number;
  minWait: number;
  minHole: number;
  minCheese: number;
  minSwitch: number;
  minBack: number;
}

export function solveB(def: BDef, cap = 400_000): BResult | null {
  const cell = (p: P): string => def.map[p[0]]![p[1]]!;
  let S: P = [0, 0];
  let G: P = [0, 0];
  const holes: Record<string, P[]> = {};
  const cheeses: P[] = [];
  for (let r = 0; r < SZ; r++)
    for (let c = 0; c < SZ; c++) {
      const ch = def.map[r]![c]!;
      if (ch === 'S') S = [r, c];
      if (ch === 'G') G = [r, c];
      if (ch >= 'a' && ch <= 'd') (holes[ch] ??= []).push([r, c]);
      if (ch === 'C') cheeses.push([r, c]);
    }
  const holeOther = (p: P): P | null => {
    const ch = cell(p);
    if (!(ch >= 'a' && ch <= 'd')) return null;
    const l = holes[ch]!;
    return eq(l[0]!, p) ? l[1]! : l[0]!;
  };
  const closed = (p: P, sw: number): boolean => {
    const ch = cell(p);
    return ch === '#' || (ch === 'W' && sw === 0) || (ch === 'w' && sw === 1);
  };
  // 巡回の 順路（位相 → 位置）
  const track = def.cats.map((c) => {
    if (c.k !== 'p') return [] as P[];
    if (c.loop) return c.route.slice();
    return [...c.route, ...c.route.slice(1, -1).reverse()];
  });
  const guardCells = (sw: number): P[] => {
    const out: P[] = [];
    for (const c of def.cats)
      if (c.k === 'g') {
        let p = add(c.at, c.d);
        while (inside(p) && !closed(p, sw)) {
          out.push(p);
          p = add(p, c.d);
        }
      }
    return out;
  };
  const isSeen = (p: P, sw: number): boolean => guardCells(sw).some((q) => eq(q, p));
  // 追跡: m に いちばん 近づく 1 マス（他の猫は かべ）
  const chase = (from: P, m: P, sw: number, others: P[]): P => {
    const passable = (p: P): boolean => inside(p) && !closed(p, sw) && !holeOther(p) && !others.some((o) => eq(o, p));
    const dist = new Map<string, number>([[m.join(), 0]]);
    const q: P[] = [m];
    for (let h = 0; h < q.length; h++) {
      const u = q[h]!;
      for (const d of ORDER) {
        const v = add(u, d);
        if (!passable(v) || dist.has(v.join())) continue;
        dist.set(v.join(), dist.get(u.join())! + 1);
        q.push(v);
      }
    }
    const dc = dist.get(from.join());
    if (dc === undefined || dc === 0) return from;
    for (const d of ORDER) {
      const v = add(from, d);
      if (passable(v) && dist.get(v.join()) === dc - 1) return v;
    }
    return from;
  };
  const key = (s: BS): string => `${s.mouse}|${s.cats.map((c, i) => (def.cats[i]!.k === 'g' ? '' : def.cats[i]!.k === 'p' ? c.ph : `${c.pos}/${c.ph}`)).join(';')}|${s.sw}${s.sleep}|${s.eaten.join('')}`;
  const init: BS = {
    mouse: S,
    cats: def.cats.map((c, i) => (c.k === 'p' ? { pos: track[i]![c.ph % track[i]!.length]!, ph: c.ph % track[i]!.length } : c.k === 's' ? { pos: c.at, ph: c.ph & 1 } : { pos: c.at, ph: 0 })),
    sw: 0,
    sleep: 0,
    eaten: cheeses.map(() => 0),
  };
  const ACT = ['U', 'D', 'L', 'R', 'W'];
  type Out = { s: BS; res: 'play' | 'win' | 'fail'; wait: number; hole: number; cheese: number; sw: number };
  const turn = (s0: BS, a: string): Out | null => {
    let m: P = s0.mouse;
    const s: BS = { mouse: m, cats: s0.cats.map((c) => ({ pos: c.pos, ph: c.ph })), sw: s0.sw, sleep: s0.sleep, eaten: s0.eaten.slice() };
    let hole = 0;
    let cheese = 0;
    let swc = 0;
    if (a !== 'W') {
      const t = add(m, a);
      if (!inside(t) || closed(t, s.sw)) return null;
      const o = holeOther(t);
      if (o) {
        m = o;
        hole = 1;
      } else m = t;
      const ci = cheeses.findIndex((c) => eq(c, m));
      if (ci >= 0 && !s.eaten[ci]) {
        s.eaten[ci] = 1;
        s.sleep = 3;
        cheese = 1;
      }
      if (cell(m) === 'X') {
        const nsw = 1 - s.sw;
        let ok = true;
        for (let r = 0; r < SZ; r++)
          for (let c = 0; c < SZ; c++) {
            const p: P = [r, c];
            if ((cell(p) === 'W' || cell(p) === 'w') && !closed(p, s.sw) && closed(p, nsw) && s.cats.some((k) => eq(k.pos, p))) ok = false;
          }
        if (ok) {
          s.sw = nsw;
          swc = 1;
        }
      }
    }
    s.mouse = m;
    const base = { wait: a === 'W' ? 1 : 0, hole, cheese, sw: swc };
    if (s.sleep === 0 && isSeen(m, s.sw)) return { s, res: 'fail', ...base };
    if (eq(m, G) && !s.cats.some((k) => eq(k.pos, m))) return { s, res: 'win', ...base };
    const before = s.cats.map((c) => c.pos);
    if (s.sleep > 0) s.sleep--;
    else
      for (let i = 0; i < def.cats.length; i++) {
        const dc = def.cats[i]!;
        const me = s.cats[i]!;
        const others = s.cats.filter((_, j) => j !== i).map((c) => c.pos);
        if (dc.k === 'p') {
          const np = (me.ph + 1) % track[i]!.length;
          const target = track[i]![np]!;
          if (!others.some((o) => eq(o, target))) {
            me.ph = np;
            me.pos = target;
          }
        } else if (dc.k === 'c') me.pos = chase(me.pos, m, s.sw, others);
        else if (dc.k === 's') {
          if (me.ph === 1) {
            me.pos = chase(me.pos, m, s.sw, others);
            me.ph = 0;
          } else me.ph = 1;
        }
      }
    for (let i = 0; i < def.cats.length; i++) {
      if (eq(s.cats[i]!.pos, m)) return { s, res: 'fail', ...base };
      if (eq(before[i]!, m) && eq(s.cats[i]!.pos, s0.mouse) && !eq(m, s0.mouse)) return { s, res: 'fail', ...base };
    }
    if (eq(m, G)) return { s, res: 'win', ...base };
    return { s, res: 'play', ...base };
  };
  // 幅優先
  const idx = new Map<string, number>();
  const sts: BS[] = [init];
  idx.set(key(init), 0);
  const edges: { to: number; act: number; res: string; o: Out }[][] = [];
  for (let u = 0; u < sts.length; u++) {
    if (sts.length > cap) return null;
    const list: { to: number; act: number; res: string; o: Out }[] = [];
    for (let a = 0; a < 5; a++) {
      const o = turn(sts[u]!, ACT[a]!);
      if (!o) continue;
      let to = -1;
      if (o.res === 'play') {
        const k = key(o.s);
        let v = idx.get(k);
        if (v === undefined) {
          v = sts.length;
          sts.push(o.s);
          idx.set(k, v);
        }
        to = v;
      }
      list.push({ to, act: a, res: o.res, o });
    }
    edges.push(list);
  }


  const n = sts.length;
  // 層ごとの 最短手数・解の数
  const lay = new Array<number>(n).fill(-1);
  const ways = new Array<number>(n).fill(0);
  lay[0] = 0;
  ways[0] = 1;
  let frontier = [0];
  let D = -1;
  let cnt = 0;
  for (let d = 0; frontier.length && D < 0; d++) {
    const nxt: number[] = [];
    for (const u of frontier)
      for (const e of edges[u]!) {
        if (e.res === 'win') {
          D = d + 1;
          cnt += ways[u]!;
        } else if (e.res === 'play') {
          if (lay[e.to]! < 0) {
            lay[e.to] = d + 1;
            nxt.push(e.to);
          }
          if (lay[e.to] === d + 1) ways[e.to] = ways[e.to]! + ways[u]!;
        }
      }
    frontier = nxt;
  }
  if (D < 0) return null;
  // 勝てる 状態（不動点）
  const alive = new Array<boolean>(n).fill(false);
  for (let changed = true; changed; ) {
    changed = false;
    for (let u = n - 1; u >= 0; u--) {
      if (alive[u]) continue;
      if (edges[u]!.some((e) => e.res === 'win' || (e.res === 'play' && alive[e.to]!))) {
        alive[u] = true;
        changed = true;
      }
    }
  }
  // 静的な 距離（ゴールまで。ベルマン・フォード）
  const dist: number[][] = Array.from({ length: SZ }, () => Array<number>(SZ).fill(999));
  dist[G[0]]![G[1]] = 0;
  for (let ch = true; ch; ) {
    ch = false;
    for (let r = 0; r < SZ; r++)
      for (let c = 0; c < SZ; c++) {
        const p: P = [r, c];
        if (closed(p, 0)) continue;
        for (const d of ORDER) {
          const t = add(p, d);
          if (!inside(t) || closed(t, 0)) continue;
          const land = holeOther(t) ?? t;
          const v = dist[land[0]]![land[1]]! + 1;
          if (v < dist[r]![c]!) {
            dist[r]![c] = v;
            ch = true;
          }
        }
      }
  }
  // 近道: 静的距離が 1 ずつ へる 手だけの すべての 列
  let kind: BResult['kind'] = 'none';
  let depth = 0;
  if (dist[S[0]]![S[1]]! < 999) {
    let anyWin = false;
    let trapD = -1;
    let bumpD = -1;
    const dfs = (u: number, moved: number): void => {
      const here = sts[u]!.mouse;
      for (let a = 0; a < 4; a++) {
        const e = edges[u]!.find((x) => x.act === a);
        if (!e) continue;
        const t = add(here, ORDER[a]!);
        const land = holeOther(t) ?? t;
        if (dist[land[0]]![land[1]] !== dist[here[0]]![here[1]]! - 1) continue;
        if (e.res === 'win') anyWin = true;
        else if (e.res === 'fail') bumpD = Math.max(bumpD, moved);
        else if (!alive[e.to]) trapD = Math.max(trapD, moved);
        else dfs(e.to, moved + 1);
      }
    };
    dfs(0, 0);
    if (anyWin) kind = 'win';
    else if (trapD >= 0) {
      kind = 'trap';
      depth = trapD;
    } else {
      kind = 'bump';
      depth = Math.max(0, bumpD);
    }
  }
  // でたらめ成功率
  let V = new Array<number>(n).fill(0);
  for (let it = 0; it < 4000; it++) {
    const V2 = new Array<number>(n);
    let delta = 0;
    for (let u = 0; u < n; u++) {
      let sum = 0;
      for (const e of edges[u]!) sum += e.res === 'win' ? 1 : e.res === 'play' ? V[e.to]! : 0;
      V2[u] = sum / edges[u]!.length;
      delta = Math.max(delta, Math.abs(V2[u]! - V[u]!));
    }
    V = V2;
    if (delta < 1e-15) break;
  }
  // 手の 最少回数（ダイクストラ風に 緩和）
  const minOf = (pick: (o: Out) => number): number => {
    const d = new Array<number>(n).fill(1e9);
    d[0] = 0;
    let best = 1e9;
    for (let ch = true; ch; ) {
      ch = false;
      for (let u = 0; u < n; u++) {
        if (d[u]! >= 1e9) continue;
        for (const e of edges[u]!) {
          const w = pick(e.o);
          if (e.res === 'win') {
            if (d[u]! + w < best) best = d[u]! + w;
          } else if (e.res === 'play' && d[u]! + w < d[e.to]!) {
            d[e.to] = d[u]! + w;
            ch = true;
          }
        }
      }
    }
    return best >= 1e9 ? -1 : best;
  };
  const backOf = (u: number, e: { act: number; o: Out }): number => {
    if (e.act === 4) return 0;
    const here = sts[u]!.mouse;
    const t = add(here, ORDER[e.act]!);
    const land = holeOther(t) ?? t;
    return dist[land[0]]![land[1]]! > dist[here[0]]![here[1]]! && dist[here[0]]![here[1]]! < 999 ? 1 : 0;
  };
  // BACK は 辺ごとに 決まるので 別に 緩和
  const dB = new Array<number>(n).fill(1e9);
  dB[0] = 0;
  let bestB = 1e9;
  for (let ch = true; ch; ) {
    ch = false;
    for (let u = 0; u < n; u++) {
      if (dB[u]! >= 1e9) continue;
      for (const e of edges[u]!) {
        const w = backOf(u, e);
        if (e.res === 'win') bestB = Math.min(bestB, dB[u]! + w);
        else if (e.res === 'play' && dB[u]! + w < dB[e.to]!) {
          dB[e.to] = dB[u]! + w;
          ch = true;
        }
      }
    }
  }
  return {
    states: n, D, cnt, kind, depth, p: V[0]!,
    minWait: minOf((o) => o.wait), minHole: minOf((o) => o.hole), minCheese: minOf((o) => o.cheese), minSwitch: minOf((o) => o.sw),
    minBack: bestB >= 1e9 ? -1 : bestB,
  };
}
