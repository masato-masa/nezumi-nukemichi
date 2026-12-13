// 遊びかた・設定・開発者メニュー。素の DOM で、開くときに作って body に足し、閉じるときに外す。
import { pieceSvg } from './art.ts';
import { isOn, setOn } from './sfx.ts';
import type { Progress } from './storage.ts';

function openSheet(body: string, wire?: (root: HTMLElement, close: () => void) => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${body}</div>`;
  document.body.appendChild(overlay);
  overlay.querySelector<HTMLElement>('.sheet-close')?.focus();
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
  const rows = [row('p', '巡回猫', '決まった順路（紫の点線）を、1 ターンに 1 マスずつ進む。端まで行くと戻り、輪になった道なら回り続ける。')];
  if (kinds.includes('c')) rows.push(row('c', '追いかけ猫', '毎ターン、ネズミへの最短の道を 1 マス進む。同じ長さの道がいくつかあるときは 上 → 下 → 左 → 右 の順。'));
  if (kinds.includes('g')) rows.push(row('g', '見張り猫', '動かない。向いた方向の直線（壁まで）が赤いしま模様の危険マスで、入ると見つかる。'));
  if (kinds.includes('s')) rows.push(row('s', 'のろま猫', '追いかけ猫と同じ動きを、2 ターンに 1 回だけする。休むターンは止まっている。'));
  const gimmick: string[] = [];
  if (kinds.includes('h')) gimmick.push('穴に入ると同じ色の穴へワープする（猫は通れない）');
  if (kinds.includes('C')) gimmick.push('小さなチーズを取ると猫が 3 ターン眠る');
  if (kinds.includes('X')) gimmick.push('スイッチを踏むと、しかけの壁が開いたり閉じたりする');
  openSheet(
    `<h2 class="sheet-title">遊び方</h2>
     <div class="help-body">
     <ul class="help-list">
       <li>ネズミが 1 手動くたびに、猫も 1 手動く。猫につかまらずにチーズまで行こう。</li>
       <li>盤をスワイプするか、ネズミのとなりのマスをタップして 1 マス動かす。足あとの印が動けるマス。</li>
       <li>「まつ」はその場で 1 ターン。待っているあいだも猫は動く。</li>
     </ul>
     <h3 class="help-h">盤の見かた</h3>
     <ul class="help-list">
       <li>うすい猫と矢印は、次のターンに猫が動く先。実線は決まった道、点線はネズミを追う動き。</li>
       <li>猫のとなりのマスは安全。つかまるのは、猫と同じマスになったときと、猫とすれちがった（入れ替わった）とき。見張り猫の赤い線に入ったときも見つかる。</li>
     </ul>
     <ul class="help-list help-cats" style="list-style:none;padding-left:0">${rows.join('')}</ul>
     ${gimmick.length ? `<p class="help-extra">${gimmick.join('。')}。</p>` : ''}
     <h3 class="help-h">星とヒント</h3>
     <ul class="help-list">
       <li>ヒントは 2 段。1 回目でどのあたりか、もう一度押すと次の 1 手がわかる。</li>
       <li>クリアの星は、ヒントなしで ★3、ヒント 1〜2 回で ★2、3 回以上で ★1。</li>
       <li>キーボード: 矢印キーで移動、スペースでまつ、Z で一つ戻る、R で最初から。</li>
     </ul>
     </div>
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
