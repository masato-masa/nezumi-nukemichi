// 320px タッチの 誤爆を ブラウザで 測る（常設の 監査）。純粋な 判定の 大量測定は scripts/touch-sim.ts。
//   node scripts/touch-audit.mjs <url> [面] [回数]   例: node scripts/touch-audit.mjs http://localhost:5447 3-1 200
//   NAIVE=1 を つけると ?naive（素朴な 方式）を 測る。
// ぶれモデル（仮定）: 狙いの ずれ z0 ~ N(0, σ²)、そのあと 6 歩で AR(1)（ρ=0.8、定常 σ）に ゆれて 離す。
//   タップ: ネズミの となりの（動ける）マスの まんなかを 狙って タップ → その 向きに 1 マスだけ 動いたか
//   スワイプ: ネズミから 1.5 マス ぶん その 向きに なぞる → その 向きに 動いたか
import { launch } from './pw.mjs';
const [url = 'http://localhost:5447', id = '3-1', count = '200'] = process.argv.slice(2);
const SIGMAS = (process.env.SIGMAS ?? '5,7').split(',').map(Number);
const q = process.env.NAIVE ? 'naive&mute' : 'mute';
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

const b = await launch();
const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const pg = await ctx.newPage();
await pg.addInitScript(() => { const d = {}; for (let w = 1; w <= 8; w++) for (let l = 1; l <= 5; l++) d[`${w}-${l}`] = { stars: 1, moves: 1 }; localStorage.setItem('nezumi:v1', JSON.stringify(d)); localStorage.removeItem('nezumi:save:v1'); });
await pg.goto(`${url}/?${q}#/play/${id}`);
await pg.waitForSelector('.board');
await pg.waitForTimeout(400);
const cdp = await ctx.newCDPSession(pg);
const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const geo = await pg.evaluate(() => { const bd = document.querySelector('.board'), r = bd.getBoundingClientRect(); return { x: r.left + +bd.dataset.gx, y: r.top + +bd.dataset.gy, t: +bd.dataset.t }; });
const { t } = geo;
const lv = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/levels.json', import.meta.url), 'utf8')).flatMap((w) => w.levels).find((l) => l.id === id);
const mouse = () => pg.evaluate(() => +document.querySelector('[data-role=mouse]').dataset.cell);
const m0 = await mouse();
const VEC = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // 上 下 左 右（x, y）
const legal = [0, 1, 2, 3].filter((d) => {
  const r = Math.floor(m0 / 9) + VEC[d][1], c = (m0 % 9) + VEC[d][0];
  return r >= 0 && r < 9 && c >= 0 && c < 9 && lv.map[r][c] !== '#' && !/[Ww]/.test(lv.map[r][c]);
});
const undo = async () => { await pg.evaluate(() => document.querySelector('.undo-btn').click()); await pg.waitForTimeout(4); };
const gesture = async (pts, sigma, r) => {
  const rho = 0.8, k = Math.sqrt(1 - rho * rho);
  let zx = gauss(r) * sigma, zy = gauss(r) * sigma;
  await touch('touchStart', pts[0][0] + zx, pts[0][1] + zy);
  for (const [px, py] of pts.slice(1)) { zx = rho * zx + k * sigma * gauss(r); zy = rho * zy + k * sigma * gauss(r); await touch('touchMove', px + zx, py + zy); }
  await touch('touchEnd', 0, 0);
};
const centre = (i) => [geo.x + ((i % 9) + 0.5) * t, geo.y + (Math.floor(i / 9) + 0.5) * t];
const out = { id, t, naive: !!process.env.NAIVE, legal, tap: {}, swipe: {} };
for (const kind of ['tap', 'swipe']) {
  for (const sigma of SIGMAS) {
    const r = mulberry(kind === 'tap' ? 1234 + sigma : 99 + sigma);
    let ok = 0, wrong = 0, none = 0;
    const N = +count;
    for (let a = 0; a < N; a++) {
      const d = legal[Math.floor(r() * legal.length)];
      const [cx, cy] = centre(m0);
      const [vx, vy] = VEC[d];
      let pts;
      if (kind === 'tap') pts = [[cx + vx * t, cy + vy * t], ...Array(6).fill([cx + vx * t, cy + vy * t])];
      else pts = Array.from({ length: 9 }, (_, k) => [cx + vx * t * 1.5 * (k / 8), cy + vy * t * 1.5 * (k / 8)]);
      await gesture(pts, sigma, r);
      await pg.waitForTimeout(8);
      const m1 = await mouse();
      const want = m0 + vx + vy * 9;
      if (m1 === want) ok++; else if (m1 === m0) none++; else wrong++;
      await undo();
    }
    out[kind][sigma] = { N, ok, wrong, none, okPct: +(100 * ok / N).toFixed(1), wrongPct: +(100 * wrong / N).toFixed(1), nonePct: +(100 * none / N).toFixed(1) };
  }
}
console.log(JSON.stringify(out));
await b.close();
