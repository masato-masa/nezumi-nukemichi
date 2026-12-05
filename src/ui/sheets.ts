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
  const row = (kind: string, name: string, how: string): string => `<li class="help-row"><span class="help-pic">${pieceSvg(kind)}</span><span><b>${name}</b>　${how}</span></li>`;
  const rows = [row('p', 'じゅんかい猫', '決まった順路（点線）を、1ターンに1マスずつ進む。端まで行くと戻り、周回の道なら回り続ける。')];
  if (kinds.includes('c')) rows.push(row('c', 'おいかけ猫', '毎ターン、ネズミへの最短の道を1マス進む。同じ長さの道が複数あるときは 上 → 下 → 左 → 右 の順。'));
  if (kinds.includes('g')) rows.push(row('g', 'みはり猫', '動かない。向いた方向の直線（壁まで）が危険マスで、入ると見つかる。'));
  if (kinds.includes('s')) rows.push(row('s', 'のろま猫', 'おいかけ猫と同じ動きを、2ターンに1回だけする。休むターンは止まっている。'));
  const gimmick: string[] = [];
  if (kinds.includes('h')) gimmick.push('穴は同じ色の穴へワープ');
  if (kinds.includes('C')) gimmick.push('小さなチーズを取ると猫が3ターンねむる');
  if (kinds.includes('X')) gimmick.push('スイッチでかべが開閉する');
  openSheet(
    `<h2 class="sheet-title">遊び方</h2>
     <ul class="help-list" style="list-style:none;padding-left:0"><li>ネズミが1手動くたびに猫も1手動きます。猫に捕まらずチーズまで行こう。</li></ul>
     <ul class="help-list help-cats" style="list-style:none;padding-left:0">${rows.join('')}</ul>
     ${gimmick.length ? `<p class="help-extra">${gimmick.join('。')}。</p>` : ''}
     <button class="sheet-btn sheet-close" type="button">閉じる</button>`,
  );
}

export function openSettingsSheet(): void {
  openSheet(
    `<h2 class="sheet-title">設定</h2>
     <div class="sheet-row static">
       <span>効果音</span>
       <button class="switch mute-toggle" type="button" role="switch" aria-checked="${isOn()}" aria-label="効果音の入切"></button>
     </div>
     <button class="sheet-btn sheet-close" type="button">閉じる</button>`,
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
     <button class="sheet-row danger clear-all" type="button">記録を全部消す</button>
     <p class="dev-status"></p>
     <button class="sheet-link sheet-close" type="button">閉じる</button>`,
    (root) => {
      const status = root.querySelector<HTMLElement>('.dev-status')!;
      root.querySelector('.unlock-all')!.addEventListener('click', () => {
        store.unlockAll();
        status.textContent = '全ステージを開放しました。';
        refresh();
      });
      root.querySelector('.clear-all')!.addEventListener('click', () => {
        if (!window.confirm('記録を全部消しますか？')) return;
        store.clear();
        status.textContent = '記録を消しました。';
        refresh();
      });
    },
  );
}
