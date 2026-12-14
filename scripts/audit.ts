// 検算（npm test）。実装 A（src/engine.ts・src/solver.ts）と 実装 B（scripts/bsolver.ts、独立）で 40 面とも
// 最短手数・解の数・近道の 罠（種類と深さ）・でたらめ成功率・手筋の 最少回数が 一致するか、
// 設計の 原則（1 面目は 要素なしで 解けない・各ワールドに 罠の近道と 勝つ近道・難しさが 単調）を 確かめる。
import { readFileSync } from 'node:fs';
import { cloneState, compile, initialState, step, RES, type LevelDef } from '../src/engine.ts';
import { firstMove } from '../src/solver.ts';
import { TECH } from '../src/texts.ts';
import { PLAN } from './plan.ts';
import { evaluate, type Metrics } from './gen-core.ts';
import { solveB, type BResult } from './bsolver.ts';
import { GIMMICK, SPREAD, tooSimilar } from './build-levels.ts';

interface Lv extends LevelDef {
  best: number;
}
const data = JSON.parse(readFileSync(new URL('../src/levels.json', import.meta.url), 'utf8')) as { name: string; levels: Lv[] }[];
let bad = 0;
const fail = (msg: string): void => {
  bad++;
  console.log(`× ${msg}`);
};
const diffOf = (p: number): number => -Math.log10(Math.max(p, 1e-12));
const techOk = (k: string, m: Metrics): boolean => {
  const T = TECH[k]!;
  return m.ev[T.ev]! >= T.min && (!T.and || m.ev[T.and.ev]! >= T.and.min);
};
const isDeep = (wi: number, m: { trap: string; depth: number }): boolean => m.depth >= 2 && (m.trap === 'trap' || (wi < 2 && m.trap === 'bump'));

if (data.length !== 8) fail(`ワールドが ${data.length} 個`);
const rows: { id: string; a: Metrics; b: BResult; tech: string }[][] = [];
let maxStates = 0;
const t0 = Date.now();
data.forEach((w, wi) => {
  if (w.levels.length !== 5) fail(`W${wi + 1} の 面が ${w.levels.length}`);
  const row: (typeof rows)[number] = [];
  w.levels.forEach((l, li) => {
    const id = `${wi + 1}-${li + 1}`;
    if (l.id !== id) fail(`${l.id} の 番号が ${id} と ちがう`);
    if (l.map.length !== 9 || l.map.some((r) => r.length !== 9)) fail(`${id} 盤が 9×9 でない`);
    // 遊べる はんい（かべ以外の 外接の 長方形）が 設計図の box に 収まる（NN-7）
    {
      const box = PLAN[wi]!.params.box ?? [9, 9];
      let h = 0;
      let wd = 0;
      let r0 = 9;
      let c0 = 9;
      l.map.forEach((rw, r) => [...rw].forEach((ch, c) => ch !== '#' && ((h = Math.max(h, r + 1)), (wd = Math.max(wd, c + 1)), (r0 = Math.min(r0, r)), (c0 = Math.min(c0, c)))));
      if (r0 !== 0 || c0 !== 0 || h > box[0] || wd > box[1]) fail(`${id} 遊べる はんいが box ${box[0]}×${box[1]} を こえる（${h}×${wd}、左上 ${r0},${c0}）`);
    }
    const a = evaluate(l, 400_000, true);
    const b = solveB(l as never, 600_000);
    if (!a || !b) {
      fail(`${id} 解けない（A=${!!a} B=${!!b}）`);
      return;
    }
    maxStates = Math.max(maxStates, a.n);
    if (a.n !== b.states) fail(`${id} 到達状態数 A=${a.n} B=${b.states}`);
    if (a.D !== b.D) fail(`${id} 最短手数 A=${a.D} B=${b.D}`);
    if (a.cnt !== b.cnt) fail(`${id} 解の数 A=${a.cnt} B=${b.cnt}`);
    if (a.trap !== b.kind || a.depth !== b.depth) fail(`${id} 近道の罠 A=${a.trap}/${a.depth} B=${b.kind}/${b.depth}`);
    if (Math.abs(a.p - b.p) > 1e-9) fail(`${id} でたらめ成功率 A=${a.p} B=${b.p}`);
    if (a.ev.WAIT !== b.minWait || a.ev.HOLE !== b.minHole || a.ev.CHEESE !== b.minCheese || a.ev.SWITCH !== b.minSwitch || a.ev.BACK !== b.minBack)
      fail(`${id} 手筋の最少回数 A(待${a.ev.WAIT} 穴${a.ev.HOLE} チ${a.ev.CHEESE} ス${a.ev.SWITCH} 戻${a.ev.BACK}) B(待${b.minWait} 穴${b.minHole} チ${b.minCheese} ス${b.minSwitch} 戻${b.minBack})`);
    if (l.best !== a.D) fail(`${id} best=${l.best} だが 最短は ${a.D}`);
    if (!techOk(l.tech, a)) fail(`${id} 手筋「${TECH[l.tech]?.name}」が 必要でない`);
    row.push({ id, a, b, tech: l.tech });
    const L = compile(l);
    if (L.start < 0 || L.goal < 0) fail(`${id} S か G が ない`);
    if (L.hasGuard && L.danger[0]![L.start]) fail(`${id} スタートが 見張りの 線の 上`);
    for (const c of L.cats) if (c.pos0 === L.start) fail(`${id} スタートに 猫`);
  });
  rows.push(row);
});

// ---- 1 面目: その 要素なしでは 解けない ----
const strip = (d: LevelDef, f: (c: LevelDef['cats'][number], i: number) => boolean): LevelDef => ({ ...d, cats: d.cats.filter(f) });
data.forEach((w, wi) => {
  const l = w.levels[0]!;
  const a = rows[wi]?.[0]?.a;
  if (!a) return;
  const W = wi + 1;
  if (W === 1 && a.ev.WAIT! < 1) fail('1-1 待機なしで 解ける');
  if (W === 3 && a.ev.LEAD! < 1) fail('3-1 追跡猫を 遠回りさせなくても 解ける');
  if (W === 6 && a.ev.HOLE! < 1) fail('6-1 穴なしで 解ける');
  if (W === 7 && a.ev.CHEESE! < 1) fail('7-1 チーズなしで 解ける');
  if (W === 8 && a.ev.SWITCH! < 1) fail('8-1 スイッチなしで 解ける');
  if (W === 2) {
    const ps = l.cats.map((c, i) => (c.k === 'p' ? i : -1)).filter((i) => i >= 0);
    if (ps.length < 2) fail('2-1 巡回猫が 2 ひき いない');
    for (const i of ps) {
      const b2 = solveB(strip(l, (_, j) => j !== i) as never);
      if (!b2 || !(b2.D < a.D || b2.minWait < a.ev.WAIT!)) fail(`2-1 猫 ${i} を 取っても 同じ（要素が 効いていない）`);
    }
  }
  if (W === 4) {
    const b2 = solveB(strip(l, (c) => c.k !== 'g') as never);
    if (!b2 || !(b2.D < a.D)) fail('4-1 見張りを 取っても 手数が かわらない');
  }
  if (W === 5) {
    const d2 = { ...l, cats: l.cats.map((c) => (c.k === 's' ? ({ k: 'c', at: c.at } as const) : c)) } as LevelDef;
    const b2 = solveB(d2 as never);
    if (b2 && !(b2.D > a.D)) fail('5-1 鈍足を ふつうの 追跡猫に しても 解ける（のろまが 効いていない）');
  }
});

const w8 = (wi: number, i: number): LevelDef => data[wi]!.levels[i]!;
// ---- ワールドごとの 表 ----
console.log('\nW | 面の 罠(近道が正解/詰む/ぶつかる) | 深い罠 | 近道の深さ(最大) | でたらめ成功率 −log10 平均（各面）| 最短手数 | 解の数 最大');
const means: number[] = [];
rows.forEach((row, wi) => {
  if (row.length !== 5) return;
  const ds = row.map((r) => diffOf(r.a.p));
  const mean = ds.reduce((x, y) => x + y, 0) / 5;
  means.push(mean);
  const win = row.filter((r) => r.a.trap === 'win').length;
  const trap = row.filter((r) => r.a.trap === 'trap').length;
  const bump = row.filter((r) => r.a.trap === 'bump').length;
  const deep = row.filter((r) => isDeep(wi, r.a)).length;
  console.log(
    `W${wi + 1} | ${win}/${trap}/${bump} | ${deep} | ${Math.max(...row.map((r) => r.a.depth))} | ${mean.toFixed(2)}（${ds.map((d) => d.toFixed(1)).join(' ')}）| ${row.map((r) => r.a.D).join(' ')} | ${Math.max(...row.map((r) => r.a.cnt))}`,
  );
  if (win < 1) fail(`W${wi + 1} 近道が 正解の 面が ない`);
  if (deep < 2) fail(`W${wi + 1} 近道が 罠の 面（2 手以上 すすんでから 失敗/詰み）が ${deep} 面しか ない`);
  if (wi >= 2 && trap < 1) fail(`W${wi + 1} 詰んでも 生きている 罠が ない`);
  for (let i = 1; i < 5; i++) {
    const up = ds[i]! - ds[i - 1]!;
    if (up > 2.2) fail(`W${wi + 1} ${i}→${i + 1} 面で でたらめ難度が +${up.toFixed(2)}（急な山）`);
    if (up < -0.7) fail(`W${wi + 1} ${i}→${i + 1} 面で でたらめ難度が ${up.toFixed(2)}（逆転）`);
  }
  // 提案 1〜3（2026-12-14 持ち主 OK）: 兄弟の 面が 近すぎない・W6〜8 は 全面で 仕掛けを 使う・難しさの 幅
  for (let i = 0; i < 5; i++)
    for (let j = i + 1; j < 5; j++)
      if (tooSimilar({ def: w8(wi, i), m: row[i]!.a }, { def: w8(wi, j), m: row[j]!.a })) fail(`${row[i]!.id} と ${row[j]!.id} が 近すぎる（解 ${row[i]!.a.sol} / ${row[j]!.a.sol}）`);
  const G = GIMMICK[wi];
  if (G) for (const r of row) if (r.a.ev[G]! < 1) fail(`${r.id} ワールドの 仕掛けを 使わなくても 解ける`);
  if (Math.max(...ds) - Math.min(...ds) > SPREAD) fail(`W${wi + 1} 難しさの 幅が ${(Math.max(...ds) - Math.min(...ds)).toFixed(2)}（上限 ${SPREAD}）`);
  for (let i = 1; i < 5; i++) if (row[i]!.a.D + 3 < row[i - 1]!.a.D) fail(`W${wi + 1} ${i + 1} 面の 手数が 前の 面より 3 以上 短い`);
  for (const r of row) {
    if (r.a.cnt > 64) fail(`${r.id} 解の数 ${r.a.cnt}`);
    if (r.a.D < 8) fail(`${r.id} 盤が 薄い（最短 ${r.a.D} 手）`);
  }
});
for (let i = 1; i < means.length; i++) if (!(means[i]! > means[i - 1]! + 0.3)) fail(`W${i} → W${i + 1} の 平均難度が 単調に 上がっていない（${means[i - 1]!.toFixed(2)} → ${means[i]!.toFixed(2)}）`);

// ---- ヒントで 全面 完走（最短で 勝つ）----
let hintMax = 0;
data.forEach((w, wi) =>
  w.levels.forEach((l, li) => {
    const L = compile(l);
    let s = initialState(L);
    const t = Date.now();
    let n = 0;
    for (; n < 80; n++) {
      const h = firstMove(L, s);
      if (!h) {
        fail(`${wi + 1}-${li + 1} ヒントが 出ない`);
        return;
      }
      const o = step(L, cloneState(s), h.a)!;
      if (o.res === RES.WIN) {
        n++;
        break;
      }
      if (o.res !== RES.PLAY) {
        fail(`${wi + 1}-${li + 1} ヒントの 手で 失敗`);
        return;
      }
      s = o.s;
    }
    hintMax = Math.max(hintMax, Date.now() - t);
    if (n !== l.best) fail(`${wi + 1}-${li + 1} ヒントで ${n} 手（最短 ${l.best}）`);
  }),
);
console.log(`\n到達状態数 最大 ${maxStates}、ヒント 1 面ぶんの 最大 ${hintMax}ms、${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log(bad ? `\n${bad} 件 だめ` : '\nすべて 一致・合格');
process.exit(bad ? 1 : 0);
