// 絵は ChatGPT が描いた透明 PNG を scripts/slice-art.mjs で切り出した WebP（public/art/）。
// 1 マス = 100×100 の座標へ <image> を置き、画面では 拡大縮小する。
// 色が要る UI（穴の 色分け・きけん マス・ねむりの z）だけは ここで 重ねて描く。
export const INK = '#3b2a3c';
export const FLOOR = '#fbf3e6';
export const HOLE_COLORS: Record<string, string> = { a: '#2fa29a', b: '#d9709a', c: '#e0a93a', d: '#6b8fd9' };
export const CAT_COLORS = { p: '#b08a5a', c: '#ea8a5f', g: '#6b5f70', s: '#8f98a8' } as const;
export const CAT_NAMES = { p: 'じゅんかいねこ', c: 'おいかけねこ', g: 'みはりねこ', s: 'のろまねこ' } as const;
const FONT = "'Noto Sans JP','Yu Gothic',Arial,sans-serif";
const BASE = import.meta.env.BASE_URL;

export type MouseMood = 'normal' | 'rest' | 'win' | 'caught';
const src = (name: string): string => `${BASE}art/${name}.webp`;
const img = (name: string, extra = ''): string => `<image href="${src(name)}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet" ${extra}/>`;

/** ネズミ（100×100）。mood: 通常 / まつ（ふー）/ クリア（万歳）/ つかまった */
export function mouseArt(mood: MouseMood = 'normal'): string {
  return img(mood === 'normal' ? 'mouse' : `mouse-${mood}`);
}

/** 猫（100×100）。kind: p 巡回 c 追跡 g 見張り s 鈍足。絵は 左向き、flip で 右向き。asleep = ねむっている */
export function catArt(kind: 'p' | 'c' | 'g' | 's', o: { asleep?: boolean; flip?: boolean; rest?: boolean } = {}): string {
  const pic = img(`cat-${kind}`, o.asleep ? 'style="filter:saturate(.55) brightness(.92)"' : '');
  const body = o.flip && kind !== 'g' ? `<g transform="translate(100 0) scale(-1 1)">${pic}</g>` : pic;
  const z = o.asleep ? `<text x="70" y="26" font-size="26" font-weight="800" fill="#6b55b8" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="${FONT}">z</text>` : '';
  const dots = !o.asleep && kind === 's' && o.rest ? `<text x="70" y="26" font-size="24" font-weight="800" fill="#6b55b8" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="${FONT}">…</text>` : '';
  return body + z + dots;
}

/** ゴールの 大きな チーズ */
export const goalArt = (): string => img('goal');
/** ちいさな チーズ（とると 猫が ねむる） */
export const cheeseArt = (): string => img('cheese');
/** ネズミ穴。同じ 色の 穴へ ワープするので、足もとに 色の 台と 角の 丸い 印を 付ける */
export function holeArt(ch: string): string {
  const c = HOLE_COLORS[ch] ?? '#2fa29a';
  return `<ellipse cx="50" cy="66" rx="48" ry="32" fill="${c}" stroke="${INK}" stroke-width="2.6"/>${img('hole')}<circle cx="82" cy="20" r="13" fill="${c}" stroke="#fff" stroke-width="3.5"/>`;
}
export const switchArt = (): string => img('switch');
/** しかけの かべ（closed = 閉じている）。石の かべと 見分けるため 木の 色へ ずらす */
export function gateArt(closed: boolean): string {
  if (closed) return `${img('wall', 'style="filter:sepia(1) saturate(2.4) hue-rotate(-12deg) brightness(.95)"')}<rect x="5" y="5" width="90" height="90" rx="10" fill="none" stroke="#a96e34" stroke-width="4" stroke-dasharray="14 6"/>`;
  return `<rect x="12" y="12" width="76" height="76" rx="12" fill="none" stroke="#a96e34" stroke-width="4" stroke-dasharray="7 8"/>`;
}
export const wallArt = (): string => img('wall');

const wrap = (body: string, cls = ''): string => `<svg viewBox="0 0 100 100" aria-hidden="true" class="${cls}">${body}</svg>`;
export const pieceSvg = (kind: string): string => {
  switch (kind) {
    case 'mouse': return wrap(mouseArt(), 'lg-svg');
    case 'p': return wrap(catArt('p'), 'lg-svg');
    case 'c': return wrap(catArt('c'), 'lg-svg');
    case 'g': return wrap(catArt('g'), 'lg-svg');
    case 's': return wrap(catArt('s', { rest: true }), 'lg-svg');
    case 'goal': return wrap(goalArt(), 'lg-svg');
    case 'C': return wrap(cheeseArt(), 'lg-svg');
    case 'h': return wrap(holeArt('a'), 'lg-svg');
    case 'X': return wrap(switchArt(), 'lg-svg');
    case 'W': return wrap(gateArt(true), 'lg-svg');
    case 'danger': return wrap(`<rect x="6" y="6" width="88" height="88" rx="10" fill="#e5484d" fill-opacity=".28" stroke="#d12f3a" stroke-width="4" stroke-dasharray="9 7"/><path d="M14 80 L80 14 M14 50 L50 14 M50 86 L86 50" stroke="#d12f3a" stroke-width="5" opacity=".55"/>`, 'lg-svg');
    default: return wrap('', 'lg-svg');
  }
};

/** ホームの 絵 */
export function heroHtml(): string {
  const s = (inner: string, x: number, y: number, k: number, cls = ''): string => `<g transform="translate(${x} ${y}) scale(${k})"><g class="${cls}">${inner}</g></g>`;
  const body =
    `<rect x="6" y="6" width="288" height="288" rx="26" fill="${FLOOR}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M6 100 H294 M6 200 H294 M100 6 V294 M200 6 V294" stroke="#e7d9c2" stroke-width="3"/>` +
    s(wallArt(), 100, 6, 1) + s(wallArt(), 100, 106, 1) +
    s(catArt('p', { flip: true }), 200, 6, 1, 'hero-cat') + s(catArt('c'), 6, 200, 1, 'hero-cat2') +
    s(mouseArt(), -4, 90, 1.2, 'hero-mouse') + s(goalArt(), 200, 200, 1, 'hero-goal') +
    `<path d="M70 218 Q110 262 150 252 Q180 252 198 240" fill="none" stroke="#ff9d2e" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 12"/>`;
  return `<div class="hero" role="img" aria-label="ネズミが 猫を よけて チーズへ むかう 絵"><svg class="hero-svg" viewBox="0 0 300 300">${body}</svg></div>`;
}
export const FONT_FAMILY = FONT;
