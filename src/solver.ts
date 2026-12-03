// 幅優先探索（実装 A）。状態 = ネズミ・各猫の位置/位相・スイッチ・チーズ停止残り・食べたチーズ。
// 最短手数・最短の解の数・勝てなくなった状態（詰み）・でたらめ成功率・手筋の必要数を出す。
import { ACTIONS, EV, RES, WAIT, cloneState, decode, encode, initialState, step, type Level, type State } from './engine.ts';

export interface Graph {
  n: number;
  keys: number[];
  nxt: Int32Array; // n × 5。-1 動けない / -2 勝ち / -3 失敗 / 0 以上 = 状態番号
  ev: Uint16Array;
  dist: Int32Array;
  ways: Float64Array;
  alive: Uint8Array;
  D: number; // 最短手数。解なし = -1
  cnt: number; // 最短の解の数
  start: number;
}
export const WIN_E = -2;
export const FAIL_E = -3;

export function explore(L: Level, from?: State, cap = 900_000): Graph | null {
  const s0 = from ?? initialState(L);
  const idx = new Map<number, number>();
  const keys: number[] = [];
  let nxt = new Int32Array(1 << 14);
  let ev = new Uint16Array(1 << 14);
  const add = (k: number): number => {
    const i = keys.length;
    idx.set(k, i);
    keys.push(k);
    if ((i + 1) * ACTIONS > nxt.length) {
      const a = new Int32Array(nxt.length * 2);
      a.set(nxt);
      nxt = a;
      const b = new Uint16Array(ev.length * 2);
      b.set(ev);
      ev = b;
    }
    return i;
  };
  add(encode(L, s0));
  for (let u = 0; u < keys.length; u++) {
    if (keys.length > cap) return null;
    const s = decode(L, keys[u]!);
    for (let a = 0; a < ACTIONS; a++) {
      const o = step(L, s, a);
      const e = u * ACTIONS + a;
      if (!o) {
        nxt[e] = -1;
        continue;
      }
      ev[e] = o.ev;
      if (o.res === RES.WIN) nxt[e] = WIN_E;
      else if (o.res !== RES.PLAY) nxt[e] = FAIL_E;
      else {
        const k = encode(L, o.s);
        let v = idx.get(k);
        if (v === undefined) v = add(k);
        nxt[e] = v;
      }
    }
  }
  const n = keys.length;
  const dist = new Int32Array(n).fill(-1);
  const ways = new Float64Array(n);
  dist[0] = 0;
  ways[0] = 1;
  const order: number[] = [0];
  let D = -1;
  let cnt = 0;
  for (let h = 0; h < order.length; h++) {
    const u = order[h]!;
    if (D >= 0 && dist[u]! + 1 > D) break;
    for (let a = 0; a < ACTIONS; a++) {
      const v = nxt[u * ACTIONS + a]!;
      if (v === WIN_E) {
        if (D < 0) D = dist[u]! + 1;
        if (dist[u]! + 1 === D) cnt += ways[u]!;
      } else if (v >= 0) {
        if (dist[v]! < 0) {
          dist[v] = dist[u]! + 1;
          order.push(v);
        }
        if (dist[v] === dist[u]! + 1) ways[v] = ways[v]! + ways[u]!;
      }
    }
  }
  // 勝てる状態（勝ちから 逆向きに たどる）
  const deg = new Int32Array(n + 1);
  for (let e = 0; e < n * ACTIONS; e++) if (nxt[e]! >= 0) deg[nxt[e]! + 1] = deg[nxt[e]! + 1]! + 1;
  for (let i = 0; i < n; i++) deg[i + 1] = deg[i + 1]! + deg[i]!;
  const radj = new Int32Array(deg[n]!);
  const fill = deg.slice(0, n);
  for (let e = 0; e < n * ACTIONS; e++) if (nxt[e]! >= 0) radj[fill[nxt[e]!]!++] = (e / ACTIONS) | 0;
  const alive = new Uint8Array(n);
  const stack: number[] = [];
  for (let u = 0; u < n; u++)
    for (let a = 0; a < ACTIONS; a++) if (nxt[u * ACTIONS + a] === WIN_E && !alive[u]) {
      alive[u] = 1;
      stack.push(u);
    }
  while (stack.length) {
    const v = stack.pop()!;
    for (let k = deg[v]!; k < deg[v + 1]!; k++) {
      const u = radj[k]!;
      if (!alive[u]) {
        alive[u] = 1;
        stack.push(u);
      }
    }
  }
  return { n, keys, nxt, ev, dist, ways, alive, D, cnt, start: 0 };
}

/** 手筋の 必要数: 勝ち方すべての うち、ev のビットが 立つ 手の 最少回数（0-1 幅優先） */
export function minEvents(g: Graph, bit: number): number {
  const INF = 1e9;
  const d = new Int32Array(g.n).fill(INF);
  d[g.start] = 0;
  const deq: number[] = [g.start];
  // 0-1 BFS（両端キューを 配列 2 本で）
  const front: number[] = [];
  let best = INF;
  const seen = new Uint8Array(g.n);
  let cur: number[] = [g.start];
  let level = 0;
  while (cur.length && level < best) {
    const next: number[] = [];
    const stk = cur.slice();
    while (stk.length) {
      const u = stk.pop()!;
      if (seen[u] || d[u] !== level) continue;
      seen[u] = 1;
      for (let a = 0; a < ACTIONS; a++) {
        const e = u * ACTIONS + a;
        const v = g.nxt[e]!;
        if (v === -1 || v === FAIL_E) continue;
        const w = g.ev[e]! & bit ? 1 : 0;
        if (v === WIN_E) {
          if (level + w < best) best = level + w;
        } else if (level + w < d[v]!) {
          d[v] = level + w;
          if (w) next.push(v);
          else stk.push(v);
        }
      }
    }
    cur = next;
    level++;
  }
  void deq;
  void front;
  return best >= INF ? -1 : best;
}

/** ある 種類の 手（ev の ビット）を 1 回も 使わずに 勝つ 最短手数。999 = 解けない */
export function shortestAvoiding(g: Graph, bit: number): number {
  const d = new Int32Array(g.n).fill(-1);
  d[g.start] = 0;
  const q = [g.start];
  for (let h = 0; h < q.length; h++) {
    const u = q[h]!;
    for (let a = 0; a < ACTIONS; a++) {
      const e = u * ACTIONS + a;
      const v = g.nxt[e]!;
      if (v === -1 || v === FAIL_E || g.ev[e]! & bit) continue;
      if (v === WIN_E) return d[u]! + 1;
      if (d[v]! < 0) {
        d[v] = d[u]! + 1;
        q.push(v);
      }
    }
  }
  return 999;
}

/** でたらめに 動く（動ける 手を 同じ 確率で えらぶ）ネズミの 成功率（厳密。値の 反復） */
export function randomSuccess(g: Graph): number {
  const n = g.n;
  let V = new Float64Array(n);
  let V2 = new Float64Array(n);
  const cnt = new Uint8Array(n);
  for (let u = 0; u < n; u++) {
    let c = 0;
    for (let a = 0; a < ACTIONS; a++) if (g.nxt[u * ACTIONS + a] !== -1) c++;
    cnt[u] = c;
  }
  for (let it = 0; it < 4000; it++) {
    let delta = 0;
    for (let u = 0; u < n; u++) {
      let sum = 0;
      for (let a = 0; a < ACTIONS; a++) {
        const v = g.nxt[u * ACTIONS + a]!;
        if (v === WIN_E) sum += 1;
        else if (v >= 0) sum += V[v]!;
      }
      const x = sum / cnt[u]!;
      V2[u] = x;
      const dd = Math.abs(x - V[u]!);
      if (dd > delta) delta = dd;
    }
    [V, V2] = [V2, V];
    if (delta < 1e-15) break;
  }
  return V[g.start]!;
}

export interface Trap {
  win: boolean; // ねこを 無視した 最短ルート（待たない）で 勝てる ものが ある
  depth: number; // 勝てない とき、近道を いちばん 深く 進めた 手数（詰み・つかまる 手の 1 つ前まで）。trap = 詰んだあとも 生きている / bump = そのまま つかまる
  kind: 'none' | 'win' | 'bump' | 'trap';
  routes: number; // 最短ルートの 本数（延べ）
}
/** 近道（猫を 無視した 静的な 最短ルート）の 評価。罠 = 詰みの あとも ネズミが まだ 生きている */
export function greedyTrap(L: Level, g: Graph): Trap {
  if (L.dist0[L.start]! >= 999) return { win: false, depth: 0, kind: 'none', routes: 0 };
  const memo = new Map<number, { win: boolean; trap: number; bump: number }>();
  const total = (u: number): number => L.dist0[L.start]! - L.dist0[decode(L, g.keys[u]!).m]!;
  const rec = (u: number): { win: boolean; trap: number; bump: number } => {
    const hit = memo.get(u);
    if (hit) return hit;
    const s = decode(L, g.keys[u]!);
    let win = false;
    let trap = 0; // 詰みに なる 手の 番号 k（0 = なし）
    let bump = -1; // つかまる 手の 前に 進めた 手数
    for (let a = 0; a < 4; a++) {
      const e = u * ACTIONS + a;
      const v = g.nxt[e]!;
      if (v === -1) continue;
      // 静的距離が ちょうど 1 へる 手だけ
      const t = L.nb[s.m * 4 + a]!;
      const land = L.holeTo[t]! >= 0 ? L.holeTo[t]! : t;
      if (L.dist0[land] !== L.dist0[s.m]! - 1) continue;
      if (v === WIN_E) win = true;
      else if (v === FAIL_E) bump = Math.max(bump, total(u));
      else if (v >= 0) {
        if (!g.alive[v]) trap = Math.max(trap, total(u) + 1);
        else {
          const r = rec(v);
          if (r.win) win = true;
          if (r.trap > trap) trap = r.trap;
          if (r.bump > bump) bump = r.bump;
        }
      }
    }
    const out = { win, trap, bump };
    memo.set(u, out);
    return out;
  };
  const r = rec(0);
  if (r.win) return { win: true, depth: 0, kind: 'win', routes: 0 };
  if (r.trap > 0) return { win: false, depth: r.trap - 1, kind: 'trap', routes: 0 };
  return { win: false, depth: Math.max(0, r.bump), kind: 'bump', routes: 0 };
}

/** 最短の 解の 1 本（ヒントなどの 表示用）。途中の 状態からも */
export function firstMove(L: Level, s: State): { a: number; len: number } | null {
  const g = explore(L, s);
  if (!g || g.D < 0) return null;
  // g.start = 0。最短で 勝つ 手を えらぶ（待機は 最後に）
  const D = g.D;
  // 逆向きの 距離を 求める
  const n = g.n;
  const rem = new Int32Array(n).fill(1e9);
  // 勝ちの 手を もつ 状態 = 1
  const q: number[] = [];
  for (let u = 0; u < n; u++)
    for (let a = 0; a < ACTIONS; a++) if (g.nxt[u * ACTIONS + a] === WIN_E) rem[u] = 1;
  // 逆辺を 作る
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
  const order = [0, 1, 2, 3, WAIT];
  for (const a of order) {
    const v = g.nxt[a]!;
    if (v === WIN_E && D === 1) return { a, len: 1 };
    if (v >= 0 && rem[v]! + 1 === D) return { a, len: D };
  }
  return null;
}
export { EV, cloneState };
