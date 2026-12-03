// タッチ判定（src/ui/touch.ts）を 画面なしで 大量に 測る（常設）。  npm run touchsim
// ぶれモデル（仮定）: 狙いの ずれ z0 ~ N(0, σ²)、そのあと AR(1)（ρ=0.8、定常 σ）で ゆれて 離す。
//   タップ: ネズミの となりの マスの まんなかを 狙って タップ → その 向きに 動いたか（誤爆 = 別の 向き、不発 = 動かない）
//   スワイプ: ネズミから 1.5 マス ぶんの 長さを その 向きに なぞる → その 向きに 動いたか
// 素朴な 方式（?naive 相当）と 今の 方式を 同じ 乱数で くらべる。
import { classify, TUNES, type Pt } from '../src/ui/touch.ts';

const mulberry = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gauss = (r: () => number): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const N = Number(process.env.N ?? 20000);
const VEC: Pt[] = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function run(tune: string, sigma: number, kind: 'tap' | 'swipe', t: number): { ok: number; wrong: number; none: number } {
  const r = mulberry(1234 + sigma * 7 + (kind === 'tap' ? 0 : 99));
  const res = { ok: 0, wrong: 0, none: 0 };
  const rho = 0.8;
  const k = Math.sqrt(1 - rho * rho);
  for (let a = 0; a < N; a++) {
    const d = Math.floor(r() * 4);
    const mx = (Math.floor(r() * 9) + 0.5) * t;
    const my = (Math.floor(r() * 9) + 0.5) * t;
    const [vx, vy] = VEC[d]!;
    let pts: Pt[];
    if (kind === 'tap') {
      const cx = mx + vx * t;
      const cy = my + vy * t;
      pts = Array.from({ length: 7 }, () => [cx, cy] as Pt);
    } else pts = Array.from({ length: 9 }, (_, q) => [mx + vx * t * 1.5 * (q / 8), my + vy * t * 1.5 * (q / 8)] as Pt);
    let zx = gauss(r) * sigma;
    let zy = gauss(r) * sigma;
    const path: Pt[] = [];
    pts.forEach(([px, py], i) => {
      if (i > 0) {
        zx = rho * zx + k * sigma * gauss(r);
        zy = rho * zy + k * sigma * gauss(r);
      }
      path.push([px + zx, py + zy]);
    });
    const got = classify(path, { t, mx, my, tune: TUNES[tune]! });
    if (got === d) res.ok++;
    else if (got < 0) res.none++;
    else res.wrong++;
  }
  return res;
}
const SIZES = (process.env.TS ?? '34,40,42').split(',').map(Number);
console.log(`${N} 回ずつ（σ = 指の ぶれ px。t = 1 マスの px。320 幅で 34、375 幅で 40）`);
console.log('操作 | t | σ | 方式 | 成功 % | 誤爆 % | 不発 %');
for (const kind of ['tap', 'swipe'] as const)
  for (const t of SIZES)
    for (const sigma of [5, 7])
      for (const name of ['naive', 'new']) {
        const x = run(name, sigma, kind, t);
        const f = (v: number): string => ((100 * v) / N).toFixed(2);
        console.log(`${kind === 'tap' ? 'タップ' : 'スワイプ'} | ${t} | ${sigma} | ${name === 'naive' ? '素朴' : '現方式'} | ${f(x.ok)} | ${f(x.wrong)} | ${f(x.none)}`);
      }
