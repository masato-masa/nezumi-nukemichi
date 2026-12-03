// ねずみのぬけみち — ルールの実装（実装 A）。
// 9×9 固定。ネズミが 1 手（上下左右 1 マス or 待機）動くたびに、全部の猫が 1 手ずつ番号順に動く。運の要素はない。
//
// 1 ターン（step）の順番:
//   1. ネズミが動く。穴に入ったら 同じ色の もう一方の穴へ（1 手）。チーズ → 全猫が 3 ターン停止。スイッチ → かべが開閉。
//   2. 見張り猫の危険マスに いたら 失敗（seen）。猫が ねむっている（F>0）あいだは 目をとじている。視線は かべ・閉じたかべで止まる。猫は視線を遮らない。
//   3. ゴールに着いて、そこに猫がいなければ クリア。
//   4. 猫が 番号順に 1 マス動く（巡回 = 決まった順路、追跡 = ネズミへの最短、鈍足 = 2 ターンに 1 回の追跡、見張り = 動かない）。
//   5. 同じマスになる（caught）か 位置が入れ替わる（swap）と 失敗。猫が出て行ったあとのゴールにいれば クリア。

export const W = 9;
export const NN = 81;
export type Dir = 'U' | 'D' | 'L' | 'R';
export type CatDef =
  | { k: 'p'; route: [number, number][]; loop: boolean; ph: number }
  | { k: 'c'; at: [number, number] }
  | { k: 'g'; at: [number, number]; d: Dir }
  | { k: 's'; at: [number, number]; ph: number };
export interface LevelDef {
  id: string;
  /** 9 行 × 9 文字。# かべ . ゆか S スタート G ゴール a-d 穴（同じ文字が 2 つ）C 小チーズ X スイッチ W ふだん閉じるかべ w ふだん開いているかべ */
  map: string[];
  cats: CatDef[];
  tech: string;
  best?: number;
}

export const ACTIONS = 5; // 0 上 1 下 2 左 3 右 4 待機
export const WAIT = 4;
const DR = [-1, 1, 0, 0];
const DC = [0, 0, -1, 1];
export const DIRS: Dir[] = ['U', 'D', 'L', 'R'];

export const EV = { WAIT: 1, BACK: 2, TAIL: 4, LEAD: 8, BLOCK: 16, EDGE: 32, PASS: 64, HOLE: 128, CHEESE: 256, SWITCH: 512 } as const;
export const RES = { PLAY: 0, WIN: 1, CAUGHT: 2, SEEN: 3, SWAP: 4 } as const;
export const SLEEP = 3; // チーズで猫が止まるターン数

export interface Cat {
  k: 'p' | 'c' | 'g' | 's';
  pos0: number;
  seq: number[]; // 巡回の 順路（位相 → マス）
  P: number; // 巡回の 周期
  ph0: number;
  dir: number; // 見張りの 向き
}
export interface Level {
  def: LevelDef;
  wall: Uint8Array;
  gateT: Uint8Array; // 0 なし 1 = W（sw=0 で閉）2 = w（sw=1 で閉）
  holeTo: Int16Array;
  cheeseIdx: Int8Array;
  cheese: number[];
  isSwitch: Uint8Array;
  start: number;
  goal: number;
  cats: Cat[];
  nb: Int16Array; // マス × 4 → となり（盤の外は -1）
  danger: [Uint8Array, Uint8Array];
  hasGuard: boolean;
  hasGate: boolean;
  dist0: Int16Array; // ネズミの 静的な ゴールまでの手数（猫を無視）。届かない = 999
  dAll: [Int8Array | null, Int8Array | null];
  radix: number[];
}
export interface State {
  m: number;
  cp: number[];
  ph: number[];
  sw: number;
  F: number;
  ch: number;
}

export const cellOf = (r: number, c: number): number => r * W + c;
export const rowOf = (i: number): number => (i / W) | 0;
export const colOf = (i: number): number => i % W;
const dirIdx = (d: Dir): number => DIRS.indexOf(d);

export function gateClosed(L: Level, c: number, sw: number): boolean {
  const g = L.gateT[c]!;
  return g === 1 ? sw === 0 : g === 2 ? sw === 1 : false;
}
export const mouseOK = (L: Level, c: number, sw: number): boolean => !L.wall[c] && !gateClosed(L, c, sw);
const catOK = (L: Level, c: number, sw: number): boolean => mouseOK(L, c, sw) && L.holeTo[c]! < 0;

export function compile(def: LevelDef): Level {
  const wall = new Uint8Array(NN);
  const gateT = new Uint8Array(NN);
  const holeTo = new Int16Array(NN).fill(-1);
  const cheeseIdx = new Int8Array(NN).fill(-1);
  const isSwitch = new Uint8Array(NN);
  const cheese: number[] = [];
  const holeBy: Record<string, number[]> = {};
  let start = -1;
  let goal = -1;
  for (let r = 0; r < W; r++)
    for (let c = 0; c < W; c++) {
      const ch = def.map[r]![c]!;
      const i = cellOf(r, c);
      if (ch === '#') wall[i] = 1;
      else if (ch === 'S') start = i;
      else if (ch === 'G') goal = i;
      else if (ch === 'W') gateT[i] = 1;
      else if (ch === 'w') gateT[i] = 2;
      else if (ch === 'X') isSwitch[i] = 1;
      else if (ch === 'C') {
        cheeseIdx[i] = cheese.length;
        cheese.push(i);
      } else if (ch >= 'a' && ch <= 'd') (holeBy[ch] ??= []).push(i);
    }
  for (const arr of Object.values(holeBy)) {
    if (arr.length !== 2) throw new Error(`穴は 2 つ一組: ${def.id}`);
    holeTo[arr[0]!] = arr[1]!;
    holeTo[arr[1]!] = arr[0]!;
  }
  const nb = new Int16Array(NN * 4).fill(-1);
  for (let i = 0; i < NN; i++)
    for (let a = 0; a < 4; a++) {
      const r = rowOf(i) + DR[a]!;
      const c = colOf(i) + DC[a]!;
      if (r >= 0 && r < W && c >= 0 && c < W) nb[i * 4 + a] = cellOf(r, c);
    }
  const cats: Cat[] = def.cats.map((cd) => {
    if (cd.k === 'p') {
      const R = cd.route.map(([r, c]) => cellOf(r, c));
      const k = R.length;
      const P = cd.loop ? k : 2 * (k - 1);
      const seq: number[] = [];
      for (let t = 0; t < P; t++) seq.push(cd.loop || t < k ? R[t]! : R[P - t]!);
      return { k: 'p', pos0: seq[cd.ph % P]!, seq, P, ph0: cd.ph % P, dir: 0 };
    }
    const at = cellOf(cd.at[0], cd.at[1]);
    if (cd.k === 'g') return { k: 'g', pos0: at, seq: [], P: 1, ph0: 0, dir: dirIdx(cd.d) };
    if (cd.k === 's') return { k: 's', pos0: at, seq: [], P: 2, ph0: cd.ph & 1, dir: 0 };
    return { k: 'c', pos0: at, seq: [], P: 1, ph0: 0, dir: 0 };
  });
  const L: Level = {
    def, wall, gateT, holeTo, cheeseIdx, cheese, isSwitch, start, goal, cats, nb,
    danger: [new Uint8Array(NN), new Uint8Array(NN)],
    hasGuard: cats.some((c) => c.k === 'g'),
    hasGate: gateT.some((g) => g > 0),
    dist0: new Int16Array(NN).fill(999),
    dAll: [null, null],
    radix: [],
  };
  for (let sw = 0; sw < 2; sw++)
    for (const g of cats)
      if (g.k === 'g') {
        let c = g.pos0;
        for (;;) {
          c = nb[c * 4 + g.dir]!;
          if (c < 0 || !mouseOK(L, c, sw)) break;
          L.danger[sw]![c] = 1;
        }
      }
  // 静的な 距離（ゴールから 逆向きに）
  const rev: number[][] = Array.from({ length: NN }, () => []);
  for (let u = 0; u < NN; u++) {
    if (!mouseOK(L, u, 0)) continue;
    for (let a = 0; a < 4; a++) {
      const t = nb[u * 4 + a]!;
      if (t < 0 || !mouseOK(L, t, 0)) continue;
      const v = holeTo[t]! >= 0 ? holeTo[t]! : t;
      rev[v]!.push(u);
    }
  }
  L.dist0[goal] = 0;
  const q = [goal];
  for (let h = 0; h < q.length; h++) {
    const v = q[h]!;
    for (const u of rev[v]!) if (L.dist0[u] === 999) {
      L.dist0[u] = L.dist0[v]! + 1;
      q.push(u);
    }
  }
  if (cats.some((c) => c.k === 'c' || c.k === 's')) {
    L.dAll[0] = allDist(L, 0);
    if (L.hasGate) L.dAll[1] = allDist(L, 1);
  }
  L.radix = cats.map((c) => (c.k === 'p' ? c.P : c.k === 'c' ? NN : c.k === 's' ? NN * 2 : 1));
  return L;
}

/** 追跡猫が 通れる マスの 上の 距離。dAll[b*81+a] = b から a まで。 */
function allDist(L: Level, sw: number): Int8Array {
  const t = new Int8Array(NN * NN).fill(-1);
  const q = new Int16Array(NN);
  for (let b = 0; b < NN; b++) {
    if (L.wall[b] || gateClosed(L, b, sw)) continue;
    const o = b * NN;
    t[o + b] = 0;
    let h = 0;
    let e = 0;
    q[e++] = b;
    while (h < e) {
      const u = q[h++]!;
      for (let a = 0; a < 4; a++) {
        const v = L.nb[u * 4 + a]!;
        if (v < 0 || t[o + v]! >= 0 || !catOK(L, v, sw)) continue;
        t[o + v] = t[o + u]! + 1;
        q[e++] = v;
      }
    }
  }
  return t;
}

export function initialState(L: Level): State {
  return { m: L.start, cp: L.cats.map((c) => c.pos0), ph: L.cats.map((c) => c.ph0), sw: 0, F: 0, ch: 0 };
}
export const cloneState = (s: State): State => ({ m: s.m, cp: s.cp.slice(), ph: s.ph.slice(), sw: s.sw, F: s.F, ch: s.ch });

export function encode(L: Level, s: State): number {
  let k = s.m;
  for (let i = 0; i < L.cats.length; i++) {
    const c = L.cats[i]!;
    if (c.k === 'p') k = k * c.P + s.ph[i]!;
    else if (c.k === 'c') k = k * NN + s.cp[i]!;
    else if (c.k === 's') k = k * (NN * 2) + s.cp[i]! * 2 + s.ph[i]!;
  }
  return ((k * 2 + s.sw) * 4 + s.F) * (1 << L.cheese.length) + s.ch;
}
export function decode(L: Level, key: number): State {
  const nc = 1 << L.cheese.length;
  const ch = key % nc;
  key = (key - ch) / nc;
  const F = key % 4;
  key = (key - F) / 4;
  const sw = key % 2;
  key = (key - sw) / 2;
  const n = L.cats.length;
  const cp = new Array<number>(n);
  const ph = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const c = L.cats[i]!;
    if (c.k === 'p') {
      const v = key % c.P;
      key = (key - v) / c.P;
      ph[i] = v;
      cp[i] = c.seq[v]!;
    } else if (c.k === 'c') {
      const v = key % NN;
      key = (key - v) / NN;
      cp[i] = v;
    } else if (c.k === 's') {
      const v = key % (NN * 2);
      key = (key - v) / (NN * 2);
      cp[i] = (v / 2) | 0;
      ph[i] = v & 1;
    } else cp[i] = c.pos0;
  }
  return { m: key, cp, ph, sw, F, ch };
}

const manh = (a: number, b: number): number => Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));
const bfsBlocked = new Int8Array(NN);
const bfsQ = new Int16Array(NN);
/** 他の猫を かべと みなした ときの、m から の 距離 */
function distAvoiding(L: Level, m: number, sw: number, occ: number[], skip: number): Int8Array {
  const d = bfsBlocked.fill(-1);
  const blocked = new Uint8Array(NN);
  for (let j = 0; j < occ.length; j++) if (j !== skip) blocked[occ[j]!] = 1;
  d[m] = 0;
  let h = 0;
  let e = 0;
  bfsQ[e++] = m;
  while (h < e) {
    const u = bfsQ[h++]!;
    for (let a = 0; a < 4; a++) {
      const v = L.nb[u * 4 + a]!;
      if (v < 0 || d[v]! >= 0 || blocked[v] || !catOK(L, v, sw)) continue;
      d[v] = d[u]! + 1;
      bfsQ[e++] = v;
    }
  }
  return d;
}
/** 追跡: 猫 i（マス c）の 次の マス。-1 = その場。flags に BLOCK / LEAD を足す */
function chaseTarget(L: Level, i: number, c: number, m: number, sw: number, occ: number[]): { to: number; ev: number } {
  const T = L.dAll[sw]!;
  const d = T[m * NN + c]!;
  if (d <= 0) return { to: -1, ev: 0 };
  let obstructed = false;
  for (let j = 0; j < occ.length; j++) {
    if (j === i) continue;
    const x = occ[j]!;
    const dm = T[m * NN + x]!;
    if (dm >= 0 && dm + T[c * NN + x]! === d) {
      obstructed = true;
      break;
    }
  }
  let free = -1;
  for (let a = 0; a < 4; a++) {
    const n = L.nb[c * 4 + a]!;
    if (n >= 0 && catOK(L, n, sw) && T[m * NN + n] === d - 1) {
      free = n;
      break;
    }
  }
  let to = free;
  let ev = 0;
  if (obstructed) {
    const d2 = distAvoiding(L, m, sw, occ, i);
    const dc = d2[c]!;
    to = -1;
    if (dc > 0)
      for (let a = 0; a < 4; a++) {
        const n = L.nb[c * 4 + a]!;
        if (n >= 0 && catOK(L, n, sw) && d2[n] === dc - 1 && !occ.some((o, j) => j !== i && o === n)) {
          to = n; // 猫の いる マスには（ネズミの マスでも）入れない
          break;
        }
      }
    if (to !== free) ev |= EV.BLOCK;
  }
  if (to >= 0 && manh(to, m) >= manh(c, m)) ev |= EV.LEAD;
  return { to, ev };
}

export interface CatMove {
  from: number;
  to: number;
  rest: boolean; // 鈍足猫が 休む ターン
}
/** 猫の 1 ターン。mouse = ネズミの マス。s を 書きかえる。*/
export function catPhase(L: Level, s: State, mouse: number, moves?: CatMove[]): number {
  let ev = 0;
  if (s.F > 0) {
    s.F--;
    if (moves) for (let i = 0; i < L.cats.length; i++) moves.push({ from: s.cp[i]!, to: s.cp[i]!, rest: false });
    return 0;
  }
  const occ = s.cp;
  for (let i = 0; i < L.cats.length; i++) {
    const cat = L.cats[i]!;
    const from = occ[i]!;
    let to = from;
    let rest = false;
    if (cat.k === 'p') {
      const nt = (s.ph[i]! + 1) % cat.P;
      const tg = cat.seq[nt]!;
      let taken = false;
      for (let j = 0; j < occ.length; j++) if (j !== i && occ[j] === tg) taken = true;
      if (!taken) {
        s.ph[i] = nt;
        to = tg;
      }
    } else if (cat.k === 'c' || cat.k === 's') {
      let go = true;
      if (cat.k === 's') {
        go = s.ph[i] === 1;
        s.ph[i] = go ? 0 : 1;
        rest = !go;
      }
      if (go) {
        const r = chaseTarget(L, i, from, mouse, s.sw, occ);
        ev |= r.ev;
        if (r.to >= 0) to = r.to;
      }
    }
    occ[i] = to;
    if (moves) moves.push({ from, to, rest });
  }
  return ev;
}

export interface StepOut {
  s: State;
  res: number;
  ev: number;
  moves?: CatMove[];
}
/** a が 動ける 手か（かべ・盤の外は だめ。待機は いつでも） */
export function legal(L: Level, s: State, a: number): boolean {
  if (a === WAIT) return true;
  const t = L.nb[s.m * 4 + a]!;
  return t >= 0 && mouseOK(L, t, s.sw);
}

export function step(L: Level, s0: State, a: number, wantMoves = false): StepOut | null {
  if (!legal(L, s0, a)) return null;
  const s = cloneState(s0);
  const m1 = s0.m;
  let ev = 0;
  let m2 = m1;
  if (a === WAIT) ev |= EV.WAIT;
  else {
    const t = L.nb[m1 * 4 + a]!;
    m2 = t;
    if (L.holeTo[t]! >= 0) {
      m2 = L.holeTo[t]!;
      ev |= EV.HOLE;
    }
    if (L.dist0[m2]! > L.dist0[m1]! && L.dist0[m1]! < 999) ev |= EV.BACK;
    const ci = L.cheeseIdx[m2]!;
    if (ci >= 0 && !((s.ch >> ci) & 1)) {
      s.ch |= 1 << ci;
      s.F = SLEEP;
      ev |= EV.CHEESE;
    }
    if (L.isSwitch[m2]) {
      const nsw = 1 - s.sw;
      let ok = true;
      for (let c = 0; c < NN; c++)
        if (L.gateT[c] && !gateClosed(L, c, s.sw) && gateClosed(L, c, nsw) && s.cp.includes(c)) ok = false;
      if (ok) {
        s.sw = nsw;
        ev |= EV.SWITCH;
      }
    }
  }
  s.m = m2;
  if (s.F === 0 && L.hasGuard) {
    const dg = L.danger[s.sw]!;
    if (dg[m2]) return { s, res: RES.SEEN, ev };
    for (let k = 0; k < 4; k++) {
      const n = L.nb[m2 * 4 + k]!;
      if (n >= 0 && dg[n]) {
        ev |= EV.EDGE;
        break;
      }
    }
  }
  if (m2 === L.goal && !s.cp.includes(m2)) return { s, res: RES.WIN, ev };
  const old = s.cp.slice();
  const wasF = s.F;
  const restBefore = s.ph.slice();
  const moves: CatMove[] | undefined = wantMoves ? [] : undefined;
  ev |= catPhase(L, s, m2, moves);
  for (let i = 0; i < L.cats.length; i++) {
    if (s.cp[i] === m2) return { s, res: RES.CAUGHT, ev, moves };
    if (old[i] === m2 && s.cp[i] === m1 && m1 !== m2) return { s, res: RES.SWAP, ev, moves };
  }
  for (let i = 0; i < L.cats.length; i++) if (old[i] === m2 && s.cp[i] !== m2) ev |= EV.TAIL;
  if (wasF === 0)
    for (let i = 0; i < L.cats.length; i++)
      if (L.cats[i]!.k === 's' && restBefore[i] === 0 && manh(old[i]!, m2) === 1) ev |= EV.PASS;
  if (m2 === L.goal) return { s, res: RES.WIN, ev, moves };
  return { s, res: RES.PLAY, ev, moves };
}

/** 画面の 予告用: ネズミが その場で 待った ときの 猫の 動き */
export function previewCats(L: Level, s: State): CatMove[] {
  const t = cloneState(s);
  const moves: CatMove[] = [];
  catPhase(L, t, s.m, moves);
  return moves;
}
/** 見張りの 危険マス（ねむっている あいだは なし） */
export function dangerNow(L: Level, s: State): Uint8Array | null {
  return L.hasGuard ? L.danger[s.sw]! : null;
}
export function parseLevel(def: LevelDef): Level {
  return compile(def);
}
