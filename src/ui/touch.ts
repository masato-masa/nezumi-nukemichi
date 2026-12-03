// タッチの 判定（画面に 依存しない 純粋な 部分）。game.ts と 測定（scripts/touch-sim.ts）が 同じ ものを 使う。
//   スワイプ: はじめ 3 分の 1 と おわり 3 分の 1 の 平均が SWIPE（0.6 マス）以上 はなれたら、そのベクトルの 向き（たて か よこ）。ななめは 反応しない（誤爆より 不発）。
//   タップ: 触って いる あいだの 重心を 見て、ネズミから 見て たて・よこの どちらに 近いかで 1 マス。ネズミの すぐ 上（DEAD 内）と ななめは 反応しない。
//   待機は 専用ボタン（盤の タップでは 待たない）。
// ?naive を つけると 最初の 素朴な 方式（測定の「前」）: 触り始めの マスが ネズミの 4 近傍の ときだけ タップ、スワイプは 10px 動いたら 向きの 大きい 軸。
const q = typeof location === 'undefined' ? '' : location.search;
export const MODE: 'naive' | 'new' = /[?&]naive\b/.test(q) ? 'naive' : 'new';

export interface Tune {
  SWIPE: number; // スワイプと みなす 距離（マス単位）
  RATIO: number; // 主軸が 副軸の この 倍 以上
  DEAD: number; // ネズミの まんなかから この 距離（マス単位）以内の タップは 反応しない
  CENTROID: boolean;
  naive: boolean;
}
export const TUNES: Record<string, Tune> = {
  naive: { SWIPE: 0, RATIO: 1, DEAD: 0, CENTROID: false, naive: true },
  new: { SWIPE: 0.6, RATIO: 1.4, DEAD: 0.5, CENTROID: true, naive: false },
};
export type Pt = [number, number];
export interface Ctx {
  t: number; // 1 マスの px
  mx: number; // ネズミの 中心（盤の 左上が 0,0）
  my: number;
  tune?: Tune;
}
const dirOf = (vx: number, vy: number, ratio: number): number => {
  const ax = Math.abs(vx);
  const ay = Math.abs(vy);
  if (ax >= ay * ratio) return vx > 0 ? 3 : 2;
  if (ay >= ax * ratio) return vy > 0 ? 1 : 0;
  return -1;
};
/** 指の 軌跡（はじめ → おわり）から 動く 向き（0 上 1 下 2 左 3 右）。反応しないなら -1 */
export function classify(path: Pt[], c: Ctx): number {
  const tune = c.tune ?? TUNES[MODE]!;
  if (!path.length) return -1;
  const [x0, y0] = path[0]!;
  const [x1, y1] = path[path.length - 1]!;
  let far = 0;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of path) {
    far = Math.max(far, Math.hypot(x - x0, y - y0));
    sx += x;
    sy += y;
  }
  if (tune.naive) {
    if (far > 10) return dirOf(x1 - x0, y1 - y0, 1.0001);
    const dc = Math.floor(x0 / c.t) - Math.floor(c.mx / c.t);
    const dr = Math.floor(y0 / c.t) - Math.floor(c.my / c.t);
    if (dc === 0 && dr === -1) return 0;
    if (dc === 0 && dr === 1) return 1;
    if (dr === 0 && dc === -1) return 2;
    if (dr === 0 && dc === 1) return 3;
    return -1;
  }
  // はじめ 3 分の 1 と おわり 3 分の 1 の 平均の ちがい（1 点の ぶれに ひきずられない）
  const k = Math.max(1, Math.floor(path.length / 3));
  let ax = 0;
  let ay = 0;
  let bx = 0;
  let by = 0;
  for (let i = 0; i < k; i++) {
    ax += path[i]![0] / k;
    ay += path[i]![1] / k;
    bx += path[path.length - 1 - i]![0] / k;
    by += path[path.length - 1 - i]![1] / k;
  }
  if (Math.hypot(bx - ax, by - ay) >= tune.SWIPE * c.t) return dirOf(bx - ax, by - ay, tune.RATIO);
  const cx = tune.CENTROID ? sx / path.length : x1;
  const cy = tune.CENTROID ? sy / path.length : y1;
  const vx = cx - c.mx;
  const vy = cy - c.my;
  if (Math.hypot(vx, vy) < tune.DEAD * c.t) return -1;
  return dirOf(vx, vy, tune.RATIO);
}
