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

// 遊び方は ページ送り（スクロールしない。2026-12-14 持ち主の 決まり「画面スクロールは入れない」）
export function openHelpSheet(kinds = 'p'): void {
  const row = (kind: string, name: string, lines: string[]): string =>
    `<li class="help-row"><span class="help-pic">${pieceSvg(kind)}</span><span><b>${name}</b><ul class="help-sub">${lines.map((l) => `<li>${l}</li>`).join('')}</ul></span></li>`;
  const cats: string[] = [
    row('p', '巡回猫', ['紫の点線の道を 1 ターンに 1 マス進む。', '道の端で折り返す。輪になった道は回り続ける。', '次のマスに別の猫がいると、その場で待つ。']),
  ];
  if (kinds.includes('c'))
    cats.push(row('c', '追いかけ猫', ['ネズミが動いたあと、ネズミまでいちばん近い道を 1 マス進む。', '近い道がいくつかあるときは 上 → 下 → 左 → 右 の順に選ぶ。', 'ほかの猫がじゃまなときは、よけて回れる道を選ぶ。', '穴と閉じた壁は通れない。別の猫が立っているマスにも入らない。']));
  if (kinds.includes('g')) cats.push(row('g', '見張り猫', ['動かない。向いた方向のまっすぐ、壁までが赤いしまの危険マス。', 'ほかの猫は視線をさえぎらない（さえぎるのは壁だけ）。']));
  if (kinds.includes('s')) cats.push(row('s', 'のろま猫', ['追いかけ猫と同じ動きを、2 ターンに 1 回だけする。', '頭の上に「…」が出ている猫は、次のターンは休む。']));
  const catPages: string[] = [];
  for (let i = 0; i < cats.length; i += 2) catPages.push(`<ul class="help-cats">${cats.slice(i, i + 2).join('')}</ul>`);
  const gimmick: string[] = [];
  if (kinds.includes('h')) gimmick.push('<li><b>ネズミ穴</b>　入ると同じ色のもう一方の穴へ移り、その穴の上に立つ（1 手）。猫は穴に入れないので、穴の上は安全。</li>');
  if (kinds.includes('C')) gimmick.push('<li><b>小さなチーズ</b>　取ると猫が全員 3 ターン眠る（取ったターンも入る）。眠っているあいだは見張り猫も目を閉じる。</li>');
  if (kinds.includes('X')) gimmick.push('<li><b>スイッチ</b>　踏むたびに、しかけの壁が開いたり閉じたりする。猫の通れる道も変わる。</li>');
  const pages: { title: string; body: string }[] = [
    {
      title: '遊び方',
      body: `<ul class="help-list">
        <li>ネズミが 1 手動くと、そのあと猫が順番に 1 マスずつ動く。チーズに着けばクリア。</li>
        <li>盤をスワイプするか、ネズミのとなりのマスをタップして 1 マス動く。足あとの印が動けるマス。</li>
        <li>「まつ」はその場で 1 ターン。待っているあいだも猫は動く。</li>
        <li>つかまるのは、猫と同じマスになったとき・猫とすれちがった（入れ替わった）とき・見張り猫の赤いしまに入ったとき。猫のとなりは安全。</li>
      </ul>`,
    },
    {
      title: '猫の次の動き',
      body: `<ul class="help-list">
        <li>猫から出ている<b>矢印</b>が、次のターンに猫が進むマス。</li>
        <li><b>実線</b>は巡回猫。かならず矢印のとおりに動く。</li>
        <li><b>点線</b>は追いかけ猫とのろま猫。ネズミが「まつ」をしたときの動き。ネズミが動くと、動いた先へ向きを変えることがある。</li>
        <li>矢印のない猫は、次のターンは動かない。</li>
        <li>紫の点線は巡回猫の通る道。赤いしまは見張り猫に見つかるマス。</li>
      </ul>`,
    },
    ...catPages.map((b, i) => ({ title: catPages.length > 1 ? `猫の動き（${i + 1}/${catPages.length}）` : '猫の動き', body: b })),
    ...(gimmick.length ? [{ title: 'しかけ', body: `<ul class="help-list help-plain">${gimmick.join('')}</ul>` }] : []),
    {
      title: '星とヒント',
      body: `<ul class="help-list">
        <li>ヒントなし・最短の手数でクリアすると ★3。</li>
        <li>最短より多い手数だと ★ が 1 つ減る。ヒントを使うと 1 つ減り、3 回以上で 2 つ減る（いちばん少なくて ★1）。</li>
        <li>ヒントは 2 段。1 回目でどのあたりか、もう一度押すと次の 1 手がわかる。</li>
        <li>キーボード: 矢印キーで移動、スペースでまつ、Z で一つ戻る、R で最初から。</li>
      </ul>`,
    },
  ];
  const n = pages.length;
  openSheet(
    `<h2 class="sheet-title help-title" id="help-title">${pages[0]!.title}</h2>
     <div class="help-pages">${pages.map((p, i) => `<section class="help-page" data-i="${i}" aria-label="${p.title}"${i ? ' hidden' : ''}>${p.body}</section>`).join('')}</div>
     <div class="help-nav">
       <button class="help-prev" type="button" aria-label="前のページ" disabled>‹ 前へ</button>
       <span class="help-dots" aria-live="polite"><span class="sr-only help-count">1 / ${n}</span>${pages.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</span>
       <button class="help-next" type="button" aria-label="次のページ">次へ ›</button>
     </div>
     <button class="sheet-btn sheet-close" type="button">閉じる</button>`,
    (root, close) => {
      void close;
      let cur = 0;
      const prev = root.querySelector<HTMLButtonElement>('.help-prev')!;
      const nextB = root.querySelector<HTMLButtonElement>('.help-next')!;
      const go = (i: number): void => {
        cur = Math.max(0, Math.min(n - 1, i));
        root.querySelectorAll<HTMLElement>('.help-page').forEach((el, j) => (el.hidden = j !== cur));
        root.querySelectorAll('.help-dots i').forEach((el, j) => el.classList.toggle('on', j === cur));
        root.querySelector('.help-title')!.textContent = pages[cur]!.title;
        root.querySelector('.help-count')!.textContent = `${cur + 1} / ${n}`;
        prev.disabled = cur === 0;
        nextB.disabled = cur === n - 1;
      };
      prev.addEventListener('click', () => go(cur - 1));
      nextB.addEventListener('click', () => go(cur + 1));
      const onKey = (ev: KeyboardEvent): void => {
        if (ev.key === 'ArrowRight') go(cur + 1);
        else if (ev.key === 'ArrowLeft') go(cur - 1);
      };
      document.addEventListener('keydown', onKey);
      const obs = new MutationObserver(() => {
        if (!root.isConnected) {
          document.removeEventListener('keydown', onKey);
          obs.disconnect();
        }
      });
      obs.observe(document.body, { childList: true });
    },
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
