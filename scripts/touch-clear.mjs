// 公開版（または dev）で 各ワールドの 1 面目と 最終面を、320×568 の タッチ（touchscreen.tap）だけで クリアする。
//   node scripts/touch-clear.mjs <url> [面,面,…]   既定: 1-1,1-5,2-1,2-5,…,8-1,8-5
// 解は ソルバー（最短）から 求め、ネズミの となりを タップ（まつ は ボタン）で 1 手ずつ 入れる。
import { readFileSync } from 'node:fs';
import { compile, initialState, step, RES, colOf, rowOf } from '../src/engine.ts';
import { firstMove } from '../src/solver.ts';
import { launch } from './pw.mjs';
const [url = 'http://localhost:5447', list] = process.argv.slice(2);
const worlds = JSON.parse(readFileSync(new URL('../src/levels.json', import.meta.url), 'utf8'));
const levels = Object.fromEntries(worlds.flatMap((w) => w.levels.map((l) => [l.id, l])));
const ids = list ? list.split(',') : [1, 2, 3, 4, 5, 6, 7, 8].flatMap((w) => [`${w}-1`, `${w}-5`]);
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const pg = await ctx.newPage();
const errors = [];
pg.on('pageerror', (e) => errors.push(String(e)));
await pg.addInitScript(() => { const d = {}; for (let w = 1; w <= 8; w++) for (let l = 1; l <= 5; l++) d[`${w}-${l}`] = { stars: 1, moves: 1 }; localStorage.setItem('nezumi:v1', JSON.stringify(d)); localStorage.removeItem('nezumi:save:v1'); });
let pass = 0;
const VEC = [[0, -1], [0, 1], [-1, 0], [1, 0]];
for (const id of ids) {
  const L = compile(levels[id]);
  await pg.goto(`${url}/?mute#/play/${id}`);
  await pg.reload();
  await pg.waitForSelector('.board');
  await pg.waitForTimeout(300);
  const g = await pg.evaluate(() => { const bd = document.querySelector('.board'), r = bd.getBoundingClientRect(); return { x: r.left + +bd.dataset.gx, y: r.top + +bd.dataset.gy, t: +bd.dataset.t, w: r.width, vw: innerWidth, vh: innerHeight, sh: document.documentElement.scrollHeight }; });
  let s = initialState(L);
  const t0 = Date.now();
  let n = 0;
  for (; n < 120; n++) {
    const fm = firstMove(L, s);
    if (!fm) break;
    const o = step(L, s, fm.a);
    if (fm.a === 4) await pg.tap('.wait-btn');
    else {
      const m = s.m;
      const cx = g.x + (colOf(m) + 0.5 + VEC[fm.a][0]) * g.t, cy = g.y + (rowOf(m) + 0.5 + VEC[fm.a][1]) * g.t;
      await pg.touchscreen.tap(cx, cy);
    }
    await pg.waitForTimeout(40);
    if (o.res === RES.WIN) { n++; break; }
    s = o.s;
  }
  await pg.waitForSelector('.game-message:not([hidden])', { timeout: 6000 }).catch(() => {});
  const done = await pg.evaluate(() => !document.querySelector('.game-message').hidden);
  const stars = await pg.evaluate(() => document.querySelector('.message-stars')?.textContent ?? '');
  const sub = await pg.evaluate(() => document.querySelector('.message-sub')?.textContent ?? '');
  if (done) pass++;
  console.log(`${id} ${done ? 'クリア' : '×未クリア'} ${n}手 ${stars} ${sub} ${Date.now() - t0}ms 盤幅${Math.round(g.w)}/${g.vw} 縦スクロール${g.sh > g.vh ? 'あり' : 'なし'}`);
}
console.log(`${pass}/${ids.length}`, errors.length ? `pageerror: ${errors.join(' / ')}` : 'pageerror なし');
await b.close();
process.exit(pass === ids.length && !errors.length ? 0 : 1);
