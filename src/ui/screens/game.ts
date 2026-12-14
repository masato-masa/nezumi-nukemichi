import { EV, RES, WAIT, colOf, compile, initialState, legal, previewCats, rowOf, step, type CatMove, type State } from '../../engine.ts';
import { getLevel, nextLevelId, worldIndexOf, ALL_LEVELS } from '../../levels.ts';
import { firstMove } from '../../solver.ts';
import { TECH, WORLD_TEXT } from '../../texts.ts';
import { INK, catArt, pieceSvg, type MouseMood, cheeseArt, gateArt, goalArt, holeArt, mouseArt, switchArt, wallArt } from '../art.ts';
import { iconBack, iconGear, iconHelp, iconHint, iconReset, iconUndo } from '../icons.ts';
import { openHelpSheet, openSettingsSheet } from '../sheets.ts';
import { sfx } from '../sfx.ts';
import { classify, type Pt } from '../touch.ts';
import { INTRO, ROOMS } from '../theme.ts';
import type { Deps } from '../types.ts';


/** 画面の見出し用: 全ステージを通した番号（1 始まり） */
const stageNo = (id: string): number => ALL_LEVELS.findIndex((l) => l.id === id) + 1;
// 矢印の 色（猫の 毛色より 濃い。巡回猫は 道の 点線と 同じ 紫）
const ARROW_COLORS = { p: '#7a58c8', c: '#d9581f', g: '#4a3f52', s: '#5f6b80' } as const;
const stars = (n: number): string => [0, 1, 2].map((i) => `<span class="star${i < n ? ' on' : ''}" aria-hidden="true">${i < n ? '★' : '☆'}</span>`).join('');
const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_T = 80;
const MIN_T = 22;
const PAD = 4;
const SVGNS = 'http://www.w3.org/2000/svg';
const HINT = '#ff7a00';
const ARROW = ['↑', '↓', '←', '→'];
const DIRNAME = ['上', '下', '左', '右'];
/** つかまった わけ（ルールを 教える ことば） */
const WHY: Record<number, string> = { 2: '猫と同じマスになってつかまった', 3: '見張り猫の赤い線に入って見つかった', 4: '猫とすれちがってつかまった（入れ替わりもアウト）' };

export function renderGame(root: HTMLElement, levelId: string, deps: Deps): () => void {
  const def = getLevel(levelId);
  if (!def) {
    deps.go({ screen: 'home' });
    return () => {};
  }
  const level = def;
  const L = compile(level);
  const wi = worldIndexOf(level.id);
  const li = Number(level.id.split('-')[1]) - 1;
  const next = nextLevelId(level.id);
  const noMotion = reduced();
  const tech = TECH[level.tech]!;
  const room = ROOMS[wi] ?? ROOMS[0]!;
  const worldSize = ALL_LEVELS.filter((l) => worldIndexOf(l.id) === wi).length;

  // ---- 状態 ----
  let cur: State = initialState(L);
  let hist: State[] = []; // 動く前の 状態
  let acts: number[] = [];
  let stash: { hist: State[]; acts: number[] } | null = null;
  let failed: { s: State; res: number } | null = null;
  let cleared = false;
  let lastWait = false; // 直前の 手が「まつ」なら ネズミは 「ふー」
  let disposed = false;
  let hintsUsed = 0;
  let curHint: { a: number; stage: 1 | 2; ev: number; dest: number; wait: boolean } | null = null;
  let hintBusy = false;
  const hintCache = new Map<string, { a: number; len: number } | null>();
  let noteTimer = 0;
  let overlayTimer = 0;
  let introClose: (() => void) | null = null;
  let t = 36;
  let gl = PAD;
  let gt = PAD;
  // 盤は 9×9 のまま だが、外側が ぜんぶ かべの ぶぶんは 見せない（かべ以外が ある 外接の 長方形だけ。2026-12-05 NN-7）
  let br0 = 8;
  let br1 = 0;
  let bc0 = 8;
  let bc1 = 0;
  level.map.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') return;
    br0 = Math.min(br0, r);
    br1 = Math.max(br1, r);
    bc0 = Math.min(bc0, c);
    bc1 = Math.max(bc1, c);
  }));
  const bh = br1 - br0 + 1;
  const bw = bc1 - bc0 + 1;
  const inBox = (i: number): boolean => rowOf(i) >= br0 && rowOf(i) <= br1 && colOf(i) >= bc0 && colOf(i) <= bc1;
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number): void => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!disposed) fn();
    }, ms);
    timers.add(id);
  };
  // 保存の 手を たどりなおす
  const saved = deps.store.progress(level.id);
  if (saved) {
    let s = cur;
    const a2: number[] = [];
    const h2: State[] = [];
    for (const ch of saved.a) {
      const a = Number(ch);
      const o = step(L, s, a);
      if (!o || o.res !== RES.PLAY) break;
      h2.push(s);
      a2.push(a);
      s = o.s;
    }
    cur = s;
    hist = h2;
    acts = a2;
    hintsUsed = saved.h;
  }

  // ---- DOM ----
  root.innerHTML = `
    <div class="app game-screen" data-level="${level.id}" data-world="${wi + 1}" style="--room-bg:${room.bg};--room-frame:${room.frame}">
      <header class="header">
        <div class="header-row">
          <div class="header-left"><button class="icon-btn back-btn" type="button" aria-label="戻る">${iconBack()}</button></div>
          <h1 class="title">ステージ ${stageNo(level.id)}</h1>
          <div class="header-actions">
            <button class="icon-btn help-btn" type="button" aria-label="遊びかた">${iconHelp()}</button>
            <button class="icon-btn settings-btn" type="button" aria-label="設定">${iconGear()}</button>
          </div>
        </div>
        <div class="status-bar"><span class="stat room-tag" aria-label="場所"><span class="room-name">${room.name}</span><span class="stat-label">${li + 1}/${worldSize}</span></span><span class="stat" aria-label="手数"><span class="stat-label">手数</span><span class="stat-num moves-now">0</span></span><span class="stat best-stat" aria-label="最短の手数"><span class="stat-label">最短</span><span class="stat-num">${level.best}</span></span><span class="stat sleepy" hidden aria-label="猫が眠っている残りターン"><span class="stat-label">眠り あと</span><span class="stat-num sleep-now">0</span></span></div>
      </header>
      <div class="board-wrap"><div class="stage"><svg class="board" xmlns="${SVGNS}" role="img" aria-label="盤。タップかスワイプでネズミを 1 マス動かす"></svg><p class="caught-why" hidden></p></div>
        <div class="msg-area"><p class="msg" aria-live="polite"></p>
          <div class="fail-bar" hidden><button class="fail-btn undo1" type="button">一つ戻る</button><button class="fail-btn quiet restart1" type="button">最初から</button></div>
          <p class="sr-only live-alert" role="status" aria-live="assertive"></p>
        </div>
      </div>
      <footer class="dock">
        <div class="footer tools">
          <button class="tool undo-btn" type="button" aria-label="一つ戻る（長押しで続けて戻る）" disabled>${iconUndo()}</button>
          <button class="wait-btn" type="button" aria-label="まつ（その場で 1 ターン待つ）"><span class="wait-z">…</span>まつ</button>
          <button class="tool retry-btn" type="button" aria-label="最初から">${iconReset()}</button>
          <button class="tool hint-btn" type="button" aria-label="ヒント">${iconHint()}</button>
        </div>
      </footer>
      <div class="overlay game-message" hidden>
        <div class="sheet message-card" role="dialog" aria-modal="true" aria-labelledby="clear-title">
          <img class="message-mouse" src="${import.meta.env.BASE_URL}art/mouse-win.webp" alt="" width="120" height="120" />
          <p class="message-title" id="clear-title">チーズに届いた！</p>
          <p class="message-best" hidden>最短！</p>
          <p class="message-stars"></p>
          <p class="message-sub"></p>
          <div class="message-buttons">
            <button class="sheet-btn next-btn" type="button">次へ</button>
            <button class="sheet-btn quiet again-btn" type="button">もう一度</button>
            <button class="sheet-btn quiet select-btn" type="button">ステージへ</button>
          </div>
        </div>
      </div>
    </div>`;
  const q = <T extends HTMLElement>(sel: string): T => root.querySelector<T>(sel)!;
  const wrap = q('.board-wrap');
  const stage = q('.stage');
  const board = root.querySelector<SVGSVGElement>('.board')!;
  const msgEl = q('.msg');
  const failBar = q('.fail-bar');
  const undoBtn = q<HTMLButtonElement>('.undo-btn');
  const hintBtn = q<HTMLButtonElement>('.hint-btn');
  const waitBtn = q<HTMLButtonElement>('.wait-btn');
  const movesEl = q('.moves-now');
  const sleepyEl = q('.sleepy');
  const sleepNum = q('.sleep-now');
  const bestStat = q('.best-stat');
  const whyEl = q('.caught-why');
  const liveEl = q('.live-alert');
  const undo1 = q<HTMLButtonElement>('.undo1');
  if (!next) q('.next-btn').setAttribute('hidden', '');

  const mk = (tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
    parent?.appendChild(e);
    return e;
  };
  const defs = mk('defs', {}, board);
  defs.innerHTML = `<pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#e5484d" fill-opacity="0.22"/><path d="M0 0 V10" stroke="#d12f3a" stroke-width="3" stroke-opacity="0.55"/></pattern><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="context-stroke"/></marker>`;
  const gStatic = mk('g', { class: 'l-static', 'pointer-events': 'none' }, board);
  const gDanger = mk('g', { class: 'l-danger', 'pointer-events': 'none' }, board);
  const gMoves = mk('g', { class: 'l-moves', 'pointer-events': 'none' }, board);
  const gGhost = mk('g', { class: 'l-ghost', 'pointer-events': 'none' }, board);
  const gAct = mk('g', { class: 'l-act', 'pointer-events': 'none' }, board);
  const gHint = mk('g', { class: 'l-hint', 'pointer-events': 'none' }, board);
  const gMark = mk('g', { class: 'l-mark', 'pointer-events': 'none' }, board);
  const f1 = (n: number): number => Math.round(n * 10) / 10;
  const ox = (i: number): number => gl + (colOf(i) - bc0) * t;
  const oy = (i: number): number => gt + (rowOf(i) - br0) * t;
  const at = (inner: string, i: number, extra = ''): string => `<g transform="translate(${ox(i)} ${oy(i)}) scale(${t / 100})" ${extra}>${inner}</g>`;

  // 動く もの（ネズミ・猫）は 残して CSS で 動かす
  const actors: SVGGElement[] = [];
  const mouseG = mk('g', { class: 'actor mouse', 'data-role': 'mouse' }, gAct) as SVGGElement;
  const mouseIn = mk('g', { class: 'actor-in' }, mouseG) as SVGGElement;
  // 弾み（進めない）の 印は アニメが 終わったら 外す（残ると 次の 弾みが 出ない）
  mouseG.addEventListener('animationend', () => mouseG.classList.remove('bump'));
  L.cats.forEach((c, i) => {
    const g = mk('g', { class: `actor cat cat-${c.k}`, 'data-role': 'cat', 'data-i': i }, gAct) as SVGGElement;
    mk('g', { class: 'actor-in' }, g);
    actors.push(g);
  });
  let lastSig = '';
  const place = (g: SVGGElement, cell: number, delay: number, animate: boolean): void => {
    g.style.transition = animate && !noMotion ? `transform 0.18s cubic-bezier(0.34, 1.4, 0.5, 1) ${delay}s` : 'none';
    const moved = g.dataset.cell !== undefined && g.dataset.cell !== String(cell);
    g.style.transform = `translate(${ox(cell)}px, ${oy(cell)}px)`;
    g.dataset.cell = String(cell);
    if (animate && moved && !noMotion) {
      const inn = g.firstElementChild as SVGGElement | null;
      if (inn) {
        inn.classList.remove('hop');
        void inn.getBoundingClientRect();
        inn.style.animationDelay = `${delay}s`;
        inn.classList.add('hop');
      }
    }
  };

  // ---- 描く ----
  const drawStatic = (s: State): void => {
    let o = `<rect x="${gl - 1}" y="${gt - 1}" width="${bw * t + 2}" height="${bh * t + 2}" rx="6" fill="${room.a}"/>`;
    // 床は 部屋の 2 色の 市松（マスを 数えやすく する）
    let chk = '';
    for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) if ((r + c) % 2) chk += `M${gl + c * t} ${gt + r * t}h${t}v${t}h${-t}Z`;
    o += `<path d="${chk}" fill="${room.b}"/>`;
    let grid = '';
    for (let a = 1; a < bw; a++) grid += `M${gl + a * t} ${gt}V${gt + bh * t}`;
    for (let a = 1; a < bh; a++) grid += `M${gl} ${gt + a * t}H${gl + bw * t}`;
    o += `<path d="${grid}" stroke="${room.line}" stroke-width="1" fill="none"/>`;
    // 巡回猫の ルート（どこを まわるか。NN-9）
    for (const c of level.cats) {
      if (c.k !== 'p' || c.route.length < 2) continue;
      const pts = c.route.map(([r, cc]) => `${gl + (cc - bc0 + 0.5) * t},${gt + (r - br0 + 0.5) * t}`);
      if (c.loop) pts.push(pts[0]!);
      o += `<polyline points="${pts.join(' ')}" fill="none" stroke="#8a6bd0" stroke-opacity="0.55" stroke-width="${Math.max(3, t * 0.14)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${f1(t * 0.02)} ${f1(t * 0.3)}" />`;
      o += `<circle cx="${gl + (c.route[0]![1] - bc0 + 0.5) * t}" cy="${gt + (c.route[0]![0] - br0 + 0.5) * t}" r="${f1(t * 0.1)}" fill="#8a6bd0" fill-opacity="0.6" />`;
      const e = c.route[c.route.length - 1]!;
      if (!c.loop) o += `<circle cx="${gl + (e[1] - bc0 + 0.5) * t}" cy="${gt + (e[0] - br0 + 0.5) * t}" r="${f1(t * 0.1)}" fill="#8a6bd0" fill-opacity="0.6" />`;
    }
    for (let i = 0; i < 81; i++) {
      if (!inBox(i)) continue;
      const ch = level.map[rowOf(i)]![colOf(i)]!;
      if (ch === '#') o += at(wallArt(), i);
      else if (ch === 'G') o += at(goalArt(), i, 'data-role="goal"');
      else if (ch === 'X') o += at(switchArt(), i, 'data-role="switch"');
      else if (ch === 'W' || ch === 'w') o += at(gateArt((ch === 'W') === (s.sw === 0)), i, `data-role="gate" data-closed="${(ch === 'W') === (s.sw === 0) ? 1 : 0}"`);
      else if (ch >= 'a' && ch <= 'd') o += at(holeArt(ch), i, `data-role="hole" data-c="${ch}"`);
      else if (ch === 'C') {
        const idx = L.cheeseIdx[i]!;
        if (!((s.ch >> idx) & 1)) o += at(cheeseArt(), i, 'data-role="cheese"');
      }
    }
    gStatic.innerHTML = o;
  };
  const drawDanger = (s: State): void => {
    gDanger.replaceChildren();
    if (!L.hasGuard) return;
    const dg = L.danger[s.sw]!;
    const asleep = s.F > 0;
    for (let i = 0; i < 81; i++)
      if (dg[i] && inBox(i)) mk('rect', { x: ox(i) + 1, y: oy(i) + 1, width: t - 2, height: t - 2, rx: 4, fill: asleep ? 'none' : 'url(#hatch)', stroke: '#d12f3a', 'stroke-opacity': asleep ? 0.25 : 0.7, 'stroke-width': 1.6, 'stroke-dasharray': asleep ? '4 4' : '0', 'data-role': 'danger', 'data-cell': i }, gDanger);
  };
  const facing: boolean[] = L.cats.map(() => false); // 絵は 左向き。true = 右へ 向ける
  const catSvg = (i: number, s: State, rest: boolean, flip = facing[i]!): string => {
    const c = L.cats[i]!;
    return `<g transform="scale(${t / 100})">${catArt(c.k, { asleep: s.F > 0, flip, rest })}</g>`;
  };
  let preview: CatMove[] = [];
  const drawActors = (s: State, animate: boolean, fresh: boolean): void => {
    const mouseCell = s.m;
    const mood: MouseMood = cleared ? 'win' : failed ? 'caught' : lastWait ? 'rest' : 'normal';
    mouseIn.innerHTML = `<g transform="scale(${t / 100})">${mouseArt(mood)}</g>`;
    place(mouseG, mouseCell, 0, animate);
    const mv = failed ? [] : previewCats(L, s);
    preview = mv;
    mv.forEach((m, i) => {
      const dx = colOf(m.to) - colOf(m.from);
      if (dx !== 0) facing[i] = dx > 0;
    });
    actors.forEach((g, i) => {
      const inn = g.firstElementChild as SVGGElement;
      inn.innerHTML = catSvg(i, s, !!mv[i]?.rest);
      place(g, s.cp[i]!, animate ? 0.12 : 0, animate);
      g.classList.toggle('asleep', s.F > 0);
    });
    void fresh;
  };
  // 猫の 次の 動き先は 矢印だけで 見せる（コピーの 猫は 置かない。2026-12-14 持ち主の 指摘）。
  // 巡回猫 = 実線（決まった 動き）、追いかけ猫・のろま猫 = 点線（ネズミが 待った 場合。ネズミが 動くと 変わる）
  const drawGhosts = (s: State): void => {
    void s;
    gGhost.replaceChildren();
    if (failed || cleared) return;
    preview.forEach((m, i) => {
      if (m.to === m.from) return;
      const c = L.cats[i]!;
      const col = ARROW_COLORS[c.k];
      const x1 = ox(m.from) + t / 2;
      const y1 = oy(m.from) + t / 2;
      const x2 = ox(m.to) + t / 2;
      const y2 = oy(m.to) + t / 2;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const sw = Math.max(4, t * 0.13);
      const hw = sw * 1.3; // 矢じりの 半幅
      const hl = sw * 2.1; // 矢じりの 長さ
      // 根もとは 猫の 体の 端、先は 行き先の マスの 中ほど
      const sx = x1 + ux * t * 0.4;
      const sy = y1 + uy * t * 0.4;
      const tx = x2 + ux * t * 0.08;
      const ty = y2 + uy * t * 0.08;
      const bx = tx - ux * hl;
      const by = ty - uy * hl;
      const g = mk('g', { class: 'cat-arrow', 'data-role': 'arrow', 'data-i': i, 'data-to': m.to, 'data-kind': c.k }, gGhost);
      const dash = c.k === 'c' || c.k === 's' ? `${f1(sw * 1.1)} ${f1(sw * 0.7)}` : '0';
      const head = `${f1(tx)},${f1(ty)} ${f1(bx - uy * hw)},${f1(by + ux * hw)} ${f1(bx + uy * hw)},${f1(by - ux * hw)}`;
      // 白い ふちどり（床の 市松の 上でも 見える）
      mk('line', { x1: f1(sx), y1: f1(sy), x2: f1(bx + ux), y2: f1(by + uy), stroke: '#fff', 'stroke-width': sw + 4, 'stroke-linecap': 'round', 'stroke-opacity': 0.9 }, g);
      mk('polygon', { points: head, fill: '#fff', stroke: '#fff', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-opacity': 0.9 }, g);
      mk('line', { x1: f1(sx), y1: f1(sy), x2: f1(bx + ux), y2: f1(by + uy), stroke: col, 'stroke-width': sw, 'stroke-linecap': dash === '0' ? 'round' : 'butt', 'stroke-dasharray': dash }, g);
      mk('polygon', { points: head, fill: col, stroke: INK, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, g);
    });
  };
  // ネズミが 動ける となりの マス（足あとの 印）。安全かどうかは 出さない
  const drawMoves = (): void => {
    gMoves.replaceChildren();
    if (failed || cleared) return;
    const m = cur.m;
    for (let a = 0; a < 4; a++) {
      if (!legal(L, cur, a)) continue;
      const n = L.nb[m * 4 + a]!;
      if (n < 0) continue;
      const cx = ox(n) + t / 2;
      const cy = oy(n) + t / 2;
      const g = mk('g', { class: 'move-dot', 'data-role': 'move', 'data-cell': n }, gMoves);
      const r = Math.max(2.2, t * 0.055);
      const dx = [0, 0, -1, 1][a]!;
      const dy = [-1, 1, 0, 0][a]!;
      // 進む 向きに ならぶ 2 つの 足あと
      mk('circle', { cx: cx - dx * t * 0.12 - dy * t * 0.07, cy: cy - dy * t * 0.12 - dx * t * 0.07, r, fill: INK, 'fill-opacity': 0.3 }, g);
      mk('circle', { cx: cx + dx * t * 0.12 + dy * t * 0.07, cy: cy + dy * t * 0.12 + dx * t * 0.07, r, fill: INK, 'fill-opacity': 0.3 }, g);
    }
  };
  // つかまった ときの「！」
  const drawMarks = (): void => {
    gMark.replaceChildren();
    if (!failed) return;
    const s = failed.s;
    const all = L.cats.map((_, i) => i);
    // つかまえた 猫だけに 「！」。見張りは ネズミと 同じ 行か 列に いる 見張り猫
    let who = failed.res === RES.SEEN
      ? all.filter((i) => L.cats[i]!.k === 'g' && (rowOf(s.cp[i]!) === rowOf(s.m) || colOf(s.cp[i]!) === colOf(s.m)))
      : failed.res === RES.SWAP
        ? all.filter((i) => s.cp[i] === cur.m)
        : all.filter((i) => s.cp[i] === s.m);
    if (!who.length) who = all.filter((i) => Math.abs(rowOf(s.cp[i]!) - rowOf(s.m)) + Math.abs(colOf(s.cp[i]!) - colOf(s.m)) <= 1);
    for (const i of who) {
      const c = s.cp[i]!;
      const x = ox(c) + t * 0.78;
      const y = oy(c) + t * 0.08;
      const g = mk('g', { class: 'catch-mark', 'data-role': 'catch' }, gMark);
      mk('circle', { cx: x, cy: y + t * 0.1, r: t * 0.17, fill: '#e5484d', stroke: '#fff', 'stroke-width': Math.max(1.5, t * 0.04) }, g);
      const tx = mk('text', { x, y: y + t * 0.18, 'text-anchor': 'middle', 'font-size': t * 0.24, 'font-weight': 900, fill: '#fff' }, g);
      tx.textContent = '！';
    }
  };
  const drawHint = (): void => {
    gHint.replaceChildren();
    waitBtn.classList.remove('glow');
    const h = curHint;
    if (!h) return;
    const m = cur.m;
    // 1 段目: どの あたりか（ネズミの まわり 2 マスの はんい + 近い 猫）
    const r0 = Math.max(br0, rowOf(m) - 2);
    const r1 = Math.min(br1, rowOf(m) + 2);
    const c0 = Math.max(bc0, colOf(m) - 2);
    const c1 = Math.min(bc1, colOf(m) + 2);
    mk('rect', { x: gl + (c0 - bc0) * t + 2, y: gt + (r0 - br0) * t + 2, width: (c1 - c0 + 1) * t - 4, height: (r1 - r0 + 1) * t - 4, rx: 8, fill: 'none', stroke: HINT, 'stroke-width': 2.8, 'stroke-dasharray': '7 5', class: 'hint-ring', 'data-role': 'hint-area' }, gHint);
    L.cats.forEach((_, i) => {
      const cc = cur.cp[i]!;
      if (Math.abs(rowOf(cc) - rowOf(m)) + Math.abs(colOf(cc) - colOf(m)) <= 5) mk('circle', { cx: ox(cc) + t / 2, cy: oy(cc) + t / 2, r: t * 0.5, fill: 'none', stroke: HINT, 'stroke-width': 2.4, class: 'hint-ring', 'data-role': 'hint-cat' }, gHint);
    });
    if (h.stage < 2) return;
    // 2 段目: 次の 1 手
    if (h.wait) {
      mk('circle', { cx: ox(m) + t / 2, cy: oy(m) + t / 2, r: t * 0.46, fill: HINT, 'fill-opacity': 0.25, stroke: HINT, 'stroke-width': 3, class: 'hint-ring', 'data-role': 'hint-wait' }, gHint);
      waitBtn.classList.add('glow');
    } else {
      gMoves.querySelector(`[data-cell="${h.dest}"]`)?.remove();
      mk('rect', { x: ox(h.dest) + 1.5, y: oy(h.dest) + 1.5, width: t - 3, height: t - 3, rx: Math.max(3, t * 0.14), fill: HINT, 'fill-opacity': 0.3, stroke: HINT, 'stroke-width': 2.8, class: 'hint-ring', 'data-role': 'hint-ans', 'data-cell': h.dest }, gHint);
      const tx = mk('text', { x: ox(h.dest) + t / 2, y: oy(h.dest) + t * 0.68, 'text-anchor': 'middle', 'font-size': t * 0.56, 'font-weight': 800, fill: HINT, class: 'hint-ring' }, gHint);
      tx.textContent = ARROW[h.a]!;
    }
  };
  const redraw = (animate = false): void => {
    const s = failed ? failed.s : cur;
    const sig = `${s.sw}|${s.ch}|${s.F > 0 ? 1 : 0}|${t}|${gl}`;
    if (sig !== lastSig) {
      lastSig = sig;
      drawStatic(s);
    }
    drawDanger(s);
    drawMoves();
    drawActors(s, animate, false);
    drawMarks();
    drawGhosts(s);
    drawHint();
    movesEl.textContent = String(acts.length);
    sleepyEl.hidden = !(s.F > 0);
    bestStat.hidden = s.F > 0; // 眠っている あいだは 最短の 欄に 残りターンを 出す（行が 折り返さない）
    sleepNum.textContent = String(s.F);
    undoBtn.disabled = (hist.length === 0 && !stash && !failed) || cleared;
    root.dataset.moves = String(acts.length);
    root.dataset.state = cleared ? 'clear' : failed ? 'fail' : 'play';
    mouseG.classList.toggle('dead', !!failed);
  };
  const layout = (): void => {
    const w = wrap.clientWidth - 2;
    const h = wrap.clientHeight - q('.msg-area').offsetHeight - 6;
    t = Math.max(MIN_T, Math.min(MAX_T, Math.floor(Math.min((w - PAD * 2) / bw, (h - PAD * 2) / bh))));
    gl = PAD;
    gt = PAD;
    const Wd = gl * 2 + bw * t;
    const Ht = gt * 2 + bh * t;
    stage.style.width = `${Wd}px`;
    stage.style.height = `${Ht}px`;
    board.setAttribute('width', String(Wd));
    board.setAttribute('height', String(Ht));
    board.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`);
    board.dataset.t = String(t);
    // 測定用: 盤の (0,0) マス（切りとる前の 左上）の 位置
    board.dataset.gx = String(gl - bc0 * t);
    board.dataset.gy = String(gt - br0 * t);
    lastSig = '';
    redraw(false);
  };

  // ---- 表示 ----
  const baseMsg = (): string => (li === 0 ? WORLD_TEXT[wi]!.teach : `手筋「${tech.name}」― ${tech.look}`);
  const setMsg = (text: string, note = false, ms = 0): void => {
    window.clearTimeout(noteTimer);
    msgEl.textContent = text;
    msgEl.classList.toggle('note', note);
    if (ms) noteTimer = window.setTimeout(() => setMsg(baseMsg()), ms);
  };
  const persist = (): void => {
    if (cleared) return;
    if (!acts.length && hintsUsed === 0) deps.store.dropSave(level.id);
    else deps.store.setProgress(level.id, { a: acts.join(''), h: hintsUsed });
  };
  const clearHint = (): void => {
    curHint = null;
    delete hintBtn.dataset.stage;
    gHint.replaceChildren();
    waitBtn.classList.remove('glow');
  };

  // ---- クリア ----
  const win = (): void => {
    cleared = true;
    clearHint();
    setMsg('');
    const stn = deps.store.record(level.id, hintsUsed, acts.length, level.best);
    redraw(true);
    board.classList.add('solved');
    root.classList.add('is-cleared');
    if (!noMotion) mouseIn.classList.add('win-hop');
    later(() => sfx.clear(), noMotion ? 0 : 300);
    if (!noMotion) {
      for (let i = 0; i < 14; i++) {
        const sp = document.createElement('i');
        sp.className = 'spark';
        sp.style.left = `${6 + Math.random() * 88}%`;
        sp.style.top = `${6 + Math.random() * 88}%`;
        sp.style.animationDelay = `${0.3 + Math.random() * 0.5}s`;
        sp.textContent = '✦';
        stage.appendChild(sp);
      }
    }
    overlayTimer = window.setTimeout(() => {
      if (disposed) return;
      const starsEl = q('.message-stars');
      starsEl.innerHTML = stars(stn);
      starsEl.setAttribute('aria-label', `星 ${stn} / 3`);
      starsEl.setAttribute('role', 'img');
      q('.message-best').hidden = acts.length > level.best;
      const gap = acts.length - level.best;
      q('.message-sub').textContent = `${acts.length} 手（${gap > 0 ? `最短まであと ${gap} 手` : '最短'}）${hintsUsed ? `・ヒント ${hintsUsed} 回` : '・ヒントなし'}`;
      if (!next) q('.message-title').textContent = 'ぜんぶのステージをクリア！';
      q('.game-message').hidden = false;
      (next ? q<HTMLButtonElement>('.next-btn') : q<HTMLButtonElement>('.again-btn')).focus();
    }, noMotion ? 300 : 1100);
  };

  // ---- 1 手 ----
  const act = (a: number): void => {
    if (cleared || disposed) return;
    if (failed) return;
    const o = step(L, cur, a, true);
    if (!o) {
      mouseG.classList.remove('bump');
      void (mouseG as unknown as HTMLElement).getBoundingClientRect();
      mouseG.classList.add('bump');
      return;
    }
    if (curHint) clearHint();
    stash = null;
    if (o.res === RES.PLAY || o.res === RES.WIN) {
      hist.push(cur);
      acts.push(a);
      cur = o.s;
    }
    lastWait = a === WAIT && (o.res === RES.PLAY);
    if (a === WAIT) sfx.wait();
    else sfx.step();
    if (o.ev & EV.HOLE) sfx.warp();
    if (o.ev & EV.CHEESE) sfx.cheese();
    if (o.ev & EV.SWITCH) sfx.sw();
    if (o.moves?.some((m) => m.to !== m.from)) sfx.cat();
    if (o.res === RES.WIN) {
      persist();
      win();
      return;
    }
    if (o.res !== RES.PLAY) {
      failed = { s: o.s, res: o.res };
      sfx.caught();
      redraw(true);
      if (!noMotion) {
        stage.classList.remove('caught');
        void stage.offsetWidth;
        stage.classList.add('caught');
      }
      try {
        navigator.vibrate?.(70);
      } catch {
        /* 無視 */
      }
      const why = WHY[o.res] ?? 'つかまった';
      whyEl.textContent = why;
      whyEl.hidden = false;
      liveEl.textContent = `${why}。一つ戻るか、最初からやり直せる`;
      failBar.hidden = false;
      msgEl.hidden = true;
      return;
    }
    redraw(true);
    persist();
    if (msgEl.classList.contains('note')) setMsg(baseMsg());
  };
  const hideFail = (): void => {
    failBar.hidden = true;
    msgEl.hidden = false;
    whyEl.hidden = true;
    liveEl.textContent = '';
    undo1.classList.remove('need');
  };
  const undo = (): void => {
    if (cleared) return;
    clearHint();
    if (failed) {
      failed = null;
      stage.classList.remove('caught');
      hideFail();
    } else if (hist.length) {
      cur = hist.pop()!;
      acts.pop();
    } else if (stash) {
      const sh = stash;
      acts = sh.acts;
      // 最後の 手の あとの 状態を とりもどす
      cur = replay(acts);
      hist = histOf(acts);
      stash = null;
    } else return;
    lastWait = false;
    sfx.back();
    setMsg(baseMsg());
    redraw(true);
    persist();
  };
  const replay = (list: number[]): State => {
    let s = initialState(L);
    for (const a of list) s = step(L, s, a)!.s;
    return s;
  };
  const histOf = (list: number[]): State[] => {
    const out: State[] = [];
    let s = initialState(L);
    for (const a of list) {
      out.push(s);
      s = step(L, s, a)!.s;
    }
    return out;
  };
  const retry = (): void => {
    if (cleared) return;
    clearHint();
    if (!acts.length && !failed) return;
    stash = { hist: hist.slice(), acts: acts.slice() };
    failed = null;
    stage.classList.remove('caught');
    hideFail();
    hist = [];
    acts = [];
    cur = initialState(L);
    lastWait = false;
    sfx.back();
    setMsg(baseMsg());
    redraw(true);
    persist();
  };

  // ---- ヒント（2 段）----
  const moveName = (ev: number): string => {
    if (ev & EV.HOLE) return TECH.hole!.name;
    if (ev & EV.CHEESE) return TECH.cheese!.name;
    if (ev & EV.SWITCH) return TECH.sw!.name;
    if (ev & EV.WAIT) return TECH.matsu!.name;
    if (ev & EV.BACK) return TECH.hiki!.name;
    if (ev & EV.TAIL) return TECH.tail!.name;
    return tech.name;
  };
  const lookOf = (ev: number): string => {
    if (ev & EV.HOLE) return TECH.hole!.look;
    if (ev & EV.CHEESE) return TECH.cheese!.look;
    if (ev & EV.SWITCH) return TECH.sw!.look;
    if (ev & EV.WAIT) return TECH.matsu!.look;
    if (ev & EV.BACK) return TECH.hiki!.look;
    if (ev & EV.TAIL) return TECH.tail!.look;
    return tech.look;
  };
  const becauseOf = (ev: number): string => {
    if (ev & EV.HOLE) return TECH.hole!.because;
    if (ev & EV.CHEESE) return TECH.cheese!.because;
    if (ev & EV.SWITCH) return TECH.sw!.because;
    if (ev & EV.WAIT) return TECH.matsu!.because;
    if (ev & EV.BACK) return TECH.hiki!.because;
    if (ev & EV.TAIL) return TECH.tail!.because;
    return tech.because;
  };
  // ヒントは 次の 1 手を 動かすまで 出しっぱなし（自動では 消さない）
  const keyOf = (st: State): string => `${st.m}|${st.cp.join(',')}|${st.sw}|${st.ch}|${st.F}|${st.ph.join(',')}`;
  const doHint = (): void => {
    if (cleared || hintBusy) return;
    if (failed) {
      setMsg('つかまったところ。まず「一つ戻る」を押そう', true, 3000);
      undo1.classList.add('need');
      return;
    }
    if (curHint && curHint.stage === 1) {
      curHint.stage = 2;
      delete hintBtn.dataset.stage;
      sfx.hint();
      const why = curHint.wait ? TECH.matsu!.because : becauseOf(curHint.ev);
      setMsg(curHint.wait ? `次は「まつ」（その場で 1 ターン）― ${why}` : `次は${DIRNAME[curHint.a]}へ（${ARROW[curHint.a]}）― ${why}`, true);
      drawHint();
      return;
    }
    if (curHint) {
      // もう こたえまで 出ている。数えなおさず、もう一度 見せる
      drawHint();
      return;
    }
    const key = keyOf(cur);
    const show = (fm: { a: number; len: number } | null): void => {
      hintsUsed++;
      sfx.hint();
      persist();
      if (!fm) {
        setMsg('このままでは行き止まり。「一つ戻る」で戻ろう', true);
        undoBtn.classList.add('need');
        later(() => undoBtn.classList.remove('need'), 2500);
        return;
      }
      const o = step(L, cur, fm.a)!;
      const wait = fm.a === WAIT;
      // 矢印は となりの マスに 出す（穴で ワープする 手でも 入口の マス）
      const dest = wait ? cur.m : L.nb[cur.m * 4 + fm.a]!;
      curHint = { a: fm.a, stage: 1, ev: o.ev, dest: dest >= 0 ? dest : o.s.m, wait };
      hintBtn.dataset.stage = '1';
      setMsg(`手筋「${moveName(o.ev)}」― ${lookOf(o.ev)}`, true);
      drawHint();
    };
    if (hintCache.has(key)) {
      show(hintCache.get(key)!);
      return;
    }
    hintBusy = true;
    hintBtn.disabled = true;
    setMsg('考え中…', true);
    later(() => {
      const fm = firstMove(L, cur);
      hintCache.set(key, fm);
      hintBusy = false;
      hintBtn.disabled = false;
      show(fm);
    }, 30);
  };

  // ---- ワールドの 紹介（1 面目を はじめて 開いた とき 1 回だけ）----
  function showIntro(): void {
    const key = 'nezumi:intro:v1';
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(key) ?? '[]') as string[];
    } catch {
      seen = [];
    }
    if (seen.includes(String(wi + 1))) return;
    const it = INTRO[wi];
    if (!it) return;
    const ov = document.createElement('div');
    ov.className = 'overlay intro-overlay';
    ov.innerHTML = `<div class="sheet intro-card" role="dialog" aria-modal="true" aria-labelledby="intro-title"><p class="intro-room">ワールド ${wi + 1}・${room.name}</p><div class="intro-pic">${pieceSvg(it.kind)}</div><h2 class="sheet-title" id="intro-title">${it.title}</h2><p class="intro-text">${it.text}</p><button class="sheet-btn intro-ok" type="button">わかった</button></div>`;
    document.body.appendChild(ov);
    const close = (): void => {
      ov.remove();
      document.removeEventListener('keydown', onEsc);
      introClose = null;
      try {
        // ほかの タブで 見た ぶんも 消さないよう 読みなおして 足す
        const now = JSON.parse(localStorage.getItem(key) ?? '[]') as string[];
        localStorage.setItem(key, JSON.stringify([...new Set([...now, String(wi + 1)])]));
      } catch {
        /* 無視 */
      }
    };
    const onEsc = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape' || ev.key === 'Enter') {
        ev.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onEsc);
    ov.addEventListener('click', (ev) => {
      const t2 = ev.target as HTMLElement;
      if (t2 === ov || t2.closest('.intro-ok')) {
        sfx.back();
        close();
      }
    });
    introClose = (): void => {
      ov.remove();
      document.removeEventListener('keydown', onEsc);
    };
    ov.querySelector<HTMLButtonElement>('.intro-ok')?.focus();
  }

  // ---- ポインタ ----（判定は ui/touch.ts。測定は scripts/touch-sim.ts）
  let path: Pt[] | null = null;
  let downId = -1;
  const local = (ev: PointerEvent): Pt => {
    const r = board.getBoundingClientRect();
    return [ev.clientX - r.left - gl, ev.clientY - r.top - gt];
  };
  const onDown = (ev: PointerEvent): void => {
    if (cleared || path || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    ev.preventDefault();
    path = [local(ev)];
    downId = ev.pointerId;
    try {
      board.setPointerCapture(ev.pointerId);
    } catch {
      /* 無視 */
    }
  };
  const onMove = (ev: PointerEvent): void => {
    if (!path || ev.pointerId !== downId) return;
    const evs = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [];
    for (const e2 of evs.length ? evs : [ev]) path.push(local(e2));
  };
  const onUp = (ev: PointerEvent): void => {
    const p = path;
    if (!p || ev.pointerId !== downId) return;
    path = null;
    p.push(local(ev));
    const m = cur.m;
    const d = classify(p, { t, mx: (colOf(m) - bc0) * t + t / 2, my: (rowOf(m) - br0) * t + t / 2 });
    if (d >= 0) act(d);
  };
  const onCancel = (ev: PointerEvent): void => {
    if (path && ev.pointerId === downId) path = null;
  };

  // もどすを おしつづけると 連続で もどる
  let holdTimer = 0;
  let holdRepeat = false;
  const stopHold = (): void => {
    window.clearTimeout(holdTimer);
    window.clearInterval(holdTimer);
  };
  const onHoldDown = (ev: PointerEvent): void => {
    if (!(ev.target as HTMLElement).closest('.undo-btn') || undoBtn.disabled) return;
    holdRepeat = false;
    stopHold();
    holdTimer = window.setTimeout(() => {
      holdRepeat = true;
      undo();
      holdTimer = window.setInterval(() => {
        if (undoBtn.disabled) stopHold();
        else undo();
      }, 110);
    }, 420);
  };
  const onClick = (ev: Event): void => {
    const el = ev.target as HTMLElement;
    if (el.closest('.undo-btn') && holdRepeat) {
      holdRepeat = false;
      return;
    }
    if (el.closest('.back-btn')) deps.go({ screen: 'select' });
    else if (el.closest('.help-btn')) openHelpSheet(WORLD_TEXT[wi]!.kinds);
    else if (el.closest('.settings-btn')) openSettingsSheet();
    else if (el.closest('.undo-btn') || el.closest('.undo1')) undo();
    else if (el.closest('.retry-btn') || el.closest('.restart1')) retry();
    else if (el.closest('.hint-btn')) doHint();
    else if (el.closest('.wait-btn')) act(WAIT);
    else if (el.closest('.next-btn') && next) deps.go({ screen: 'play', levelId: next });
    else if (el.closest('.again-btn')) deps.go({ screen: 'play', levelId: level.id });
    else if (el.closest('.select-btn')) deps.go({ screen: 'select' });
  };
  const onKey = (ev: KeyboardEvent): void => {
    if (document.querySelector('.overlay:not([hidden]):not(.game-message)') || ev.ctrlKey || ev.metaKey) return;
    const k = ev.key;
    // フォーカス中の ボタンなどの Enter / Space は そのボタンに まかせる
    if ((k === ' ' || k === 'Enter') && (ev.target as HTMLElement | null)?.closest?.('button, a, input, select, textarea')) return;
    if (k === 'ArrowUp' || k === 'w') act(0);
    else if (k === 'ArrowDown' || k === 's') act(1);
    else if (k === 'ArrowLeft' || k === 'a') act(2);
    else if (k === 'ArrowRight' || k === 'd') act(3);
    else if (k === ' ' || k === 'Enter') act(WAIT);
    else if (k === 'z') undo();
    else if (k === 'r') retry();
    else return;
    ev.preventDefault();
  };

  board.addEventListener('pointerdown', onDown);
  board.addEventListener('pointermove', onMove);
  board.addEventListener('pointerup', onUp);
  board.addEventListener('pointercancel', onCancel);
  board.addEventListener('lostpointercapture', onCancel);
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onHoldDown);
  root.addEventListener('pointerup', stopHold);
  root.addEventListener('pointercancel', stopHold);
  undoBtn.addEventListener('pointerleave', stopHold);
  document.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => layout());
  ro.observe(wrap);
  layout();
  setMsg(baseMsg());
  if (li === 0 && !cleared && !deps.store.isCleared(level.id)) showIntro();

  return () => {
    disposed = true;
    introClose?.();
    stopHold();
    window.clearTimeout(noteTimer);
    window.clearTimeout(overlayTimer);
    for (const id of timers) window.clearTimeout(id);
    ro.disconnect();
    document.removeEventListener('keydown', onKey);
    root.removeEventListener('click', onClick);
    root.removeEventListener('pointerdown', onHoldDown);
    root.removeEventListener('pointerup', stopHold);
    root.removeEventListener('pointercancel', stopHold);
    board.removeEventListener('lostpointercapture', onCancel);
  };
}
