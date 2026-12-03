// 絵はすべてコード製の SVG（画像ファイルは持たない）。1 マス = 100×100 の 座標で 描いて、画面では 拡大縮小する。
export const INK = '#3b2a3c';
export const FLOOR = '#fbf3e6';
export const WALL = '#8d7a8a';
export const HOLE_COLORS: Record<string, string> = { a: '#2fa29a', b: '#d9709a', c: '#e0a93a', d: '#6b8fd9' };
export const CAT_COLORS = { p: '#8ea6c9', c: '#ea8a5f', g: '#9a7ac8', s: '#86c796' } as const;
export const CAT_NAMES = { p: 'じゅんかいねこ', c: 'おいかけねこ', g: 'みはりねこ', s: 'のろまねこ' } as const;
const FONT = "'Noto Sans JP','Yu Gothic',Arial,sans-serif";

/** ネズミ（100×100）。向きは なし */
export function mouseArt(): string {
  return (
    `<path d="M24 66 Q6 74 8 90 Q10 98 20 94" fill="none" stroke="#d99aa6" stroke-width="5" stroke-linecap="round"/>` +
    `<ellipse cx="52" cy="62" rx="31" ry="25" fill="#c9c4d6" stroke="${INK}" stroke-width="3.5"/>` +
    `<circle cx="34" cy="38" r="13" fill="#f2b9c4" stroke="${INK}" stroke-width="3.5"/>` +
    `<circle cx="66" cy="38" r="13" fill="#f2b9c4" stroke="${INK}" stroke-width="3.5"/>` +
    `<ellipse cx="50" cy="58" rx="22" ry="19" fill="#d9d4e6" stroke="none"/>` +
    `<circle cx="42" cy="56" r="3.6" fill="${INK}"/><circle cx="60" cy="56" r="3.6" fill="${INK}"/>` +
    `<circle cx="51" cy="66" r="4.2" fill="#e8788a"/>` +
    `<path d="M36 68 H22 M36 72 L23 78 M66 68 H80 M66 72 L79 78" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`
  );
}

/** 猫（100×100）。kind: p 巡回 c 追跡 g 見張り s 鈍足。asleep = ねむっている */
export function catArt(kind: 'p' | 'c' | 'g' | 's', o: { asleep?: boolean; dir?: number; rest?: boolean } = {}): string {
  const col = CAT_COLORS[kind];
  let eyes = '';
  if (o.asleep) eyes = `<path d="M30 56 q7 6 14 0 M56 56 q7 6 14 0" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><text x="74" y="30" font-size="22" font-weight="800" fill="#6b55b8" font-family="${FONT}">z</text>`;
  else if (kind === 'c') eyes = `<circle cx="37" cy="58" r="5.4" fill="${INK}"/><circle cx="63" cy="58" r="5.4" fill="${INK}"/><path d="M27 45 L45 52 M73 45 L55 52" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  else if (kind === 'g') {
    const dx = o.dir === 2 ? -4 : o.dir === 3 ? 4 : 0;
    const dy = o.dir === 0 ? -4 : o.dir === 1 ? 4 : 0;
    eyes = `<circle cx="37" cy="56" r="9" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="63" cy="56" r="9" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="${37 + dx}" cy="${56 + dy}" r="4.6" fill="#d12f3a"/><circle cx="${63 + dx}" cy="${56 + dy}" r="4.6" fill="#d12f3a"/>`;
  } else if (kind === 's') eyes = `<path d="M29 57 h16 M55 57 h16" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M29 57 q8 7 16 0 M55 57 q8 7 16 0" fill="${INK}" stroke="none"/>${o.rest ? `<text x="72" y="30" font-size="20" font-weight="800" fill="#6b55b8" font-family="${FONT}">…</text>` : ''}`;
  else eyes = `<circle cx="37" cy="57" r="5" fill="${INK}"/><circle cx="63" cy="57" r="5" fill="${INK}"/>`;
  return (
    `<path d="M18 52 L22 14 L46 32 Z" fill="${col}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<path d="M82 52 L78 14 L54 32 Z" fill="${col}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<path d="M25 40 L26 24 L38 33 Z M75 40 L74 24 L62 33 Z" fill="#f5c6cf"/>` +
    `<ellipse cx="50" cy="60" rx="35" ry="30" fill="${col}" stroke="${INK}" stroke-width="3.6"/>` +
    eyes +
    `<path d="M45 70 h10 l-5 5 Z" fill="#e8788a"/><path d="M50 75 v4 M50 79 q-6 5 -12 1 M50 79 q6 5 12 1" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` +
    (kind === 'p' ? `<path d="M40 38 v8 M50 36 v9 M60 38 v8" stroke="#5f7aa3" stroke-width="3" stroke-linecap="round"/>` : '')
  );
}

/** ゴールの 大きな チーズ */
export function goalArt(): string {
  return (
    `<path d="M10 70 L90 70 L90 40 Q50 24 10 56 Z" fill="#ffd45a" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<path d="M10 56 L90 40 L90 70 L10 70 Z" fill="#ffc233" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>` +
    `<circle cx="30" cy="62" r="5" fill="#f0a712"/><circle cx="56" cy="56" r="6" fill="#f0a712"/><circle cx="76" cy="62" r="4" fill="#f0a712"/>` +
    `<path d="M18 30 l4 -10 l4 10 M74 22 l3 -8 l3 8" stroke="#ffb703" stroke-width="3" fill="none" stroke-linecap="round"/>`
  );
}
/** ちいさな チーズ（とると 猫が ねむる） */
export function cheeseArt(): string {
  return (
    `<circle cx="50" cy="52" r="26" fill="#ffe27a" stroke="${INK}" stroke-width="3.4"/>` +
    `<path d="M50 52 L76 38 A30 30 0 0 1 76 66 Z" fill="#fbfaf4" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="40" cy="48" r="4" fill="#f0a712"/><circle cx="46" cy="64" r="3.4" fill="#f0a712"/>` +
    `<text x="62" y="30" font-size="20" font-weight="800" fill="#6b55b8" font-family="${FONT}">z</text>`
  );
}
export function holeArt(ch: string): string {
  const c = HOLE_COLORS[ch] ?? '#2fa29a';
  return `<ellipse cx="50" cy="56" rx="36" ry="30" fill="${c}" stroke="${INK}" stroke-width="3.4"/><ellipse cx="50" cy="58" rx="24" ry="19" fill="#3a2c40"/><ellipse cx="50" cy="62" rx="14" ry="10" fill="#1f1626"/>`;
}
export function switchArt(): string {
  return `<rect x="16" y="22" width="68" height="62" rx="14" fill="#c7bce6" stroke="${INK}" stroke-width="3.4"/><circle cx="50" cy="52" r="19" fill="#ff7a8a" stroke="${INK}" stroke-width="3.4"/><path d="M40 52 h20 m-7 -7 l7 7 l-7 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
}
/** しかけの かべ（closed = 閉じている） */
export function gateArt(closed: boolean): string {
  if (closed) return `<rect x="6" y="6" width="88" height="88" rx="10" fill="#d9a066" stroke="${INK}" stroke-width="3.6"/><path d="M20 12 V88 M38 12 V88 M56 12 V88 M74 12 V88" stroke="#a96e34" stroke-width="7"/><path d="M6 36 H94 M6 66 H94" stroke="${INK}" stroke-width="3"/>`;
  return `<rect x="12" y="12" width="76" height="76" rx="12" fill="none" stroke="#a96e34" stroke-width="4" stroke-dasharray="7 8"/>`;
}
export function wallArt(): string {
  return `<rect x="2" y="2" width="96" height="96" rx="10" fill="${WALL}"/><rect x="8" y="8" width="84" height="40" rx="8" fill="#a08fa0"/><path d="M6 56 H94 M50 56 V92 M30 8 V48" stroke="#76647a" stroke-width="3" opacity=".55"/>`;
}

const wrap = (body: string, cls = ''): string => `<svg viewBox="0 0 100 100" aria-hidden="true" class="${cls}">${body}</svg>`;
export const pieceSvg = (kind: string): string => {
  switch (kind) {
    case 'mouse': return wrap(mouseArt(), 'lg-svg');
    case 'p': return wrap(catArt('p'), 'lg-svg');
    case 'c': return wrap(catArt('c'), 'lg-svg');
    case 'g': return wrap(catArt('g', { dir: 3 }), 'lg-svg');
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
  const s = (inner: string, x: number, y: number, k: number, cls = ''): string => `<g class="${cls}" transform="translate(${x} ${y}) scale(${k})">${inner}</g>`;
  const body =
    `<rect x="6" y="6" width="288" height="288" rx="26" fill="${FLOOR}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M6 100 H294 M6 200 H294 M100 6 V294 M200 6 V294" stroke="#e7d9c2" stroke-width="3"/>` +
    s(wallArt(), 100, 6, 1) + s(wallArt(), 100, 106, 1) +
    s(catArt('p'), 200, 6, 1, 'hero-cat') + s(catArt('c'), 6, 200, 1, 'hero-cat2') +
    s(mouseArt(), 6, 100, 1, 'hero-mouse') + s(goalArt(), 200, 200, 1, 'hero-goal') +
    `<path d="M48 168 Q50 215 150 250 Q180 252 198 240" fill="none" stroke="#ff9d2e" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 12"/>`;
  return `<div class="hero" role="img" aria-label="ネズミが 猫を よけて チーズへ むかう 絵"><svg class="hero-svg" viewBox="0 0 300 300">${body}</svg></div>`;
}
export function iconSvg(): string {
  return (
    `<rect width="100" height="100" fill="#f6f5ef"/><rect x="6" y="6" width="88" height="88" rx="20" fill="#ffffff" stroke="${INK}" stroke-width="4"/>` +
    `<g transform="translate(6 24) scale(.52)">${mouseArt()}</g><g transform="translate(44 8) scale(.5)">${catArt('c')}</g><g transform="translate(44 44) scale(.5)">${goalArt()}</g>` +
    `<path d="M24 76 Q44 84 70 78" fill="none" stroke="#ff9d2e" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`
  );
}
export const FONT_FAMILY = FONT;
