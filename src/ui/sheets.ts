// 遊びかた・設定・開発者メニュー。素の DOM で、開くときに作って body に足し、閉じるときに外す。
import { pieceSvg } from './art.ts';
import { isOn, setOn } from './sfx.ts';
import type { Progress } from './storage.ts';

function openSheet(body: string, wire?: (root: HTMLElement, close: () => void) => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="sheet">${body}</div>`;
  document.body.appendChild(overlay);
  const close = (): void => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t === overlay || t.closest('.sheet-close')) close();
  });
  wire?.(overlay, close);
}

export function openHelpSheet(kinds = 'p'): void {
  const cell = (kind: string, name: string, how: string): string => `<div class="lg-cell"><span class="lg-pic">${pieceSvg(kind)}</span><span class="lg-name">${name}</span><span class="lg-how">${how}</span></div>`;
  const items = [cell('mouse', 'ネズミ', 'あなた'), cell('goal', 'チーズ', 'ここへ'), cell('p', 'じゅんかい', '決まった 道を まわる')];
  if (kinds.includes('c')) items.push(cell('c', 'おいかけ', 'ネズミへ 近い 道で'));
  if (kinds.includes('g')) items.push(cell('g', 'みはり', '動かない。目の 線が 危険'), cell('danger', 'きけん', '入ると 見つかる'));
  if (kinds.includes('s')) items.push(cell('s', 'のろま', '2 ターンに 1 回'));
  if (kinds.includes('h')) items.push(cell('h', 'あな', '同じ 色へ ワープ'));
  if (kinds.includes('C')) items.push(cell('C', 'チーズ（小）', '猫が 3 ターン ねる'));
  if (kinds.includes('X')) items.push(cell('X', 'スイッチ', 'かべが 開閉'), cell('W', 'しかけ', 'かべ'));
  openSheet(
    `<h2 class="sheet-title">遊びかた</h2>
     <ul class="help-list">
       <li>ネズミが <b>1 手</b> 動くたびに、猫も <b>1 手</b> 動く。<b>チーズ</b>まで 行けば クリア。</li>
       <li><b>タップ</b>（行きたい 向き）か <b>スワイプ</b>で 1 マス。その場で 待つなら <b>まつ</b>。</li>
       <li>猫の <b>矢印</b>は つぎの 動き。おいかけ猫の 矢印は「待った とき」の 動き。</li>
       <li>同じ マスに なる・すれちがう・見張りの <b>線</b>に 入る と つかまる。</li>
     </ul>
     <div class="lg-grid">${items.join('')}</div>
     <button class="sheet-btn sheet-close" type="button">とじる</button>`,
  );
}

export function openSettingsSheet(): void {
  openSheet(
    `<h2 class="sheet-title">設定</h2>
     <div class="sheet-row static">
       <span>効果音</span>
       <button class="switch mute-toggle" type="button" role="switch" aria-checked="${isOn()}" aria-label="効果音の入切"></button>
     </div>
     <button class="sheet-btn sheet-close" type="button">とじる</button>`,
    (root) => {
      const t = root.querySelector<HTMLButtonElement>('.mute-toggle')!;
      t.addEventListener('click', () => {
        const next = !isOn();
        setOn(next);
        t.setAttribute('aria-checked', String(next));
      });
    },
  );
}

export function openDevSheet(store: Progress, refresh: () => void): void {
  openSheet(
    `<h2 class="sheet-title">テストツール</h2>
     <p class="dev-note">本番では使わない、動作確認用のボタンです。</p>
     <button class="sheet-row unlock-all" type="button">全ステージ開放</button>
     <button class="sheet-row danger clear-all" type="button">きろくを ぜんぶ けす</button>
     <p class="dev-status"></p>
     <button class="sheet-link sheet-close" type="button">とじる</button>`,
    (root) => {
      const status = root.querySelector<HTMLElement>('.dev-status')!;
      root.querySelector('.unlock-all')!.addEventListener('click', () => {
        store.unlockAll();
        status.textContent = '全ステージを開放しました。';
        refresh();
      });
      root.querySelector('.clear-all')!.addEventListener('click', () => {
        if (!window.confirm('きろくを ぜんぶ けしますか？')) return;
        store.clear();
        status.textContent = 'きろくを消しました。';
        refresh();
      });
    },
  );
}
