# コードレビュー: ねずみのぬけみち `src/`（2026-12-13）

- 実行: CCGS 1.3.0 `/code-review`（手動実行）。対象 `src/`（重点 `src/ui/screens/game.ts`・`src/ui/*.ts`・`src/main.ts`・`src/styles/game.css`、正しさの確認に `src/engine.ts`・`src/solver.ts`）
- 設定: stage Polish / rigor full / automation autonomous / engine Web（Vite 7.0.0, TypeScript）。specialists は code・shader・ui とも `lead-programmer`
- autonomous なので質問はせず、判断を記録して進めた（下の「判断の記録」）
- `src/styles/shared/`・`src/ui/shared/` は shared-ui の写しなので書き方は見ていない（不具合だけ見た）。engine/solver/levels.json は 2 実装の audit 済みなので、本当の不具合だけを探した

## 入力の確認

| 入力 | 状態 |
|---|---|
| 対象コード `src/` | FOUND |
| CLAUDE.md / README.md / src/CLAUDE.md | FOUND |
| project.yaml の engine・specialists | FOUND |
| ADR（docs/architecture/adr-*） | ABSENT（tr-registry.yaml のみ）→ NO ADRS FOUND |
| ストーリーファイル | 指定なし → Testability は N/A |
| 実ブラウザ | ABSENT（chromium なし、node_modules 未導入）→ 画面の見え方に関わる指摘は静的な見積もりで、そう明記した |

実際に流したもの:
- `tsc --noEmit`（types を外して src のみ）: エラーは vite の型（`import.meta.env`・CSS の副作用 import）だけ。src 自体の型エラーはなし
- `node --experimental-strip-types scripts/audit.ts`: 「すべて 一致・合格」。同じ出力に「ヒント 1 面ぶんの 最大 3831ms」
- `scripts/touch-sim.ts`: 正答率 99.9〜100%
- 自前の計測（`/tmp` のスクリプト、src は読むだけ）: `firstMove` の所要時間を全 40 面で測定（結果は R-3）

## 判断の記録（autonomous）

- エンジンレビューの補助エージェント: Agent ツールがこの実行環境に無いため、`references/lens-engine.md` と `.claude/agents/lead-programmer.md` の観点でインラインに実施した。指摘はすべて自分でコードを読んで確かめ、確かめられないものは「未検証」と書いた
- レビュー結果の保存先: SKILL は読み取り専用で保存先を決めていないため、依頼どおり `production/qa/code-review-2026-12-13.md` に書いた
- Phase 9 の「次にどうするか」の質問は autonomous なので出さない

---

## Code Review: ねずみのぬけみち（src/）

### Engine Specialist Findings: ISSUES FOUND
（lead-programmer の観点・インライン実施。下の Required Changes / Suggestions に番号つきで載せた）
- コード: 毎フレームの処理はなく（ターン制・CSS transition）、delta 時間の問題はなし。ヒントの探索がメインスレッドで最大 1 秒前後止まる（R-3）
- UI: キーボード操作で、フォーカスしたボタンが Enter/Space で押せない（R-2）。モーダル（クリア・紹介カード・シート）がフォーカスを移さない（R-7）
- ライフサイクル: 紹介カードの keydown リスナーが画面を離れても残る（R-6）

### Testability: N/A — ストーリーの指定なし
参考: 規則とタッチ判定は純粋関数（engine.ts・solver.ts・touch.ts）で、audit と touch-sim が実際に回っている。画面側（game.ts）は 1 つの巨大なクロージャなので、ヒントや保存の流れを単体で試す口はない。

### ADR Compliance: NO ADRS FOUND
ADR への参照なし（docs/architecture に ADR ファイルなし、ヘッダーコメント・コミットにも参照なし）。ADR 準拠の確認は省略。

### Standards Compliance: 2/6
- ✗ 公開関数の doc コメント: `renderGame`（game.ts:26）、`renderHome`（home.ts:6）、`openHelpSheet`/`openSettingsSheet`（sheets.ts:26,45）、`sfx` の一部メソッドに無い
- ✗ 循環的複雑度 10 未満: `act`（game.ts:461-512）、`onClick`（733-749）、`onKey`（750-762）、`drawStatic`（206-240）が超える
- ✗ 40 行以内: `renderGame` は 770 行のクロージャ（内部の関数は概ね短い）
- ○ 依存の注入: 進行状況は `Deps` で渡している（`sfx`・`settings` はモジュール単位の単体だが、ゲーム状態は持たない）
- ✗ 設定値をデータから: 時間（14000ms・420ms・110ms・1100ms）、盤の大きさ（MAX_T/MIN_T）がコードに直書き
- ○ インターフェース: `Deps`・`Tune`・`LevelDef` で受けている
（趣味の Polish 段階なので、ここは作り直しを求めない。参考情報）

### Architecture: MINOR ISSUES
- 依存の向きは正しい（engine ← solver ← UI。engine は UI を読まない）。循環なし
- 画面が手の履歴・失敗・クリア・ヒントの状態を直接持っている（game.ts:43-52）。規則は engine の純粋関数なので実害は小さいが、ヒント計算（solver）を画面がその場で呼んでいるため R-3 の固まりが起きる
- シート（sheets.ts:6-24）と紹介カード（game.ts:650）は `document.body` に直接足され、画面の片付け（cleanup）の管理下にない。ブラウザの戻る・iOS のスワイプで画面が変わると残る（S-7、R-6）

### SOLID: ISSUES FOUND
- 単一責任: `renderGame` が描画・入力・保存・ヒント・演出・紹介カードを全部持つ。直すなら「ヒント」「紹介カード」「入力（盤・長押し・キー）」を別ファイルに出すのが効く
- その他（開放閉鎖など）は規模的に問題にならない

### Game-Specific Concerns
- フレームレート非依存: 該当なし（ターン制。動きは CSS transition/animation）
- ホットパスの確保: 1 手ごとに SVG を innerHTML で作り直すが、1 手 1 回なので問題なし
- null/空の扱い: 保存の読み込みは形を確かめてから使う（storage.ts:93-96）。壊れた手順は途中で打ち切る（game.ts:89-96）。良い
- 後片付け: `later()` のタイマーは管理されている。紹介カードの keydown リスナーだけが漏れる（R-6）
- 演出の重なり: ネズミの `bump` クラスが付いたまま残り、以後の弾み・クリアの弾みを殺す（R-1）

### Positive Observations
- 規則（engine）と探索（solver）が純粋関数で、別実装（bsolver）との突き合わせが `npm test` で通る。40 面すべて最短手数が一致
- タッチ判定を `touch.ts` の純粋関数に分け、touch-sim で数字を取っている。誤爆より不発を選ぶ方針が明確
- `later()` で遅延処理を一か所に集め、dispose で全部止めている（game.ts:75-82, 781-795）
- 保存は `nezumi:` 接頭辞、壊れたデータ・localStorage 不可（プライベートモード）でも落ちない（storage.ts:14-46）
- reduced-motion は JS（`noMotion`）と shared の CSS（全アニメ 1ms）の両方で効いている
- 盤の大きさを ResizeObserver で決め、メッセージ欄を固定の高さにして盤がずれないようにしている

### Required Changes（直すべき不具合。重い順）

**R-1【中〜高・見た目／全面】壁にぶつかった後、ネズミがもう弾まない（クリアの万歳ジャンプも出ない）** — VERIFIED（CSS の詳細度を読んで確認）
- game.ts:466-468 で `mouseG` に `bump` を付けるが、外すのは次にぶつかった時だけ。
- game.css:302 `.actor.bump .actor-in { animation: bump }`（クラス 3 つ）が、528 `.actor-in.hop`・542 `.actor-in.win-hop`（クラス 2 つ）より強い。`bump` が残る限り `animation` は `bump` のままで、`hop`/`win-hop` を付け直しても再生されない。
- 直し方（game.ts:466-468）:
  ```ts
  mouseG.classList.remove('bump');
  void (mouseG as unknown as HTMLElement).getBoundingClientRect();
  mouseG.classList.add('bump');
  mouseG.addEventListener('animationend', () => mouseG.classList.remove('bump'), { once: true });
  ```
  あわせて `place()`（game.ts:194 の if の中）の先頭で `g.classList.remove('bump')` を入れておくと、ぶつかった直後に動いた場合も確実。

**R-2【高・キーボード】フォーカスしたボタンを Enter/Space で押せない。クリア画面の「次へ」がキーボードで押せない** — VERIFIED（コードの流れで確認）
- game.ts:757 `else if (k === ' ' || k === 'Enter') act(WAIT);` のあと 761 で `preventDefault()`。Tab で「次へ」「一つ戻る」「戻る」などに移って Enter/Space を押すと、ボタンは押されず「まつ」になる（クリア後や失敗中は `act` が何もしないので、何も起きない）。751 の除外条件は `.game-message` を除いているので、クリアの画面でもこの処理が走る。
- 直し方（game.ts:752 の直後に追加）:
  ```ts
  if ((k === ' ' || k === 'Enter') && (ev.target as Element | null)?.closest?.('button, a, input, select, textarea')) return;
  ```
  （「まつ」ボタン自身にフォーカスがあるときは、ボタンの click で `act(WAIT)` が呼ばれるので結果は同じ）

**R-3【高・8-5】最終面のヒントで画面が 1 秒前後（スマホでは数秒）固まる。待つ間に押した分が後から効いて「こたえ」が出て、★も減る** — VERIFIED（計測）
- game.ts:618-619 で `firstMove(L, cur)` をメインスレッドで実行。`firstMove` は毎回 `explore` で全状態を作り直す（solver.ts:256-287）。
- 計測（Node 22、PC）: 8-5 は到達状態 73,703、`firstMove` 1 回 925ms（途中の局面から 1,078ms）。6-4 は 118ms、ほかは 40ms 未満。audit の出力も「ヒント 1 面ぶんの 最大 3831ms」。スマホの JS はこの数倍遅い。
- 固まっている間のタップは後でまとめて処理される。2 回目のヒント押下は `curHint.stage === 1` の分岐（607）に入り答えを出してしまう。3 回目は新しいヒントとして数えられ（620）、★が 2→1 になりうる。盤のタップも遅れて動く。
- 直し方（どちらか）:
  1. 面ごとにグラフを 1 回だけ作って使い回す: `explore(L)`（初期局面から）は全到達局面を含むので、1 回作って「勝ちまでの残り手数 `rem`」と `keys→番号` の表を持てば、どの局面でも `encode(L, cur)` を引くだけで 1 手目が出る。solver に `makeHinter(L)` を足し、game.ts では最初のヒントで 1 回だけ作る（または面を開いた直後に `requestIdleCallback` で先に作る）。
  2. `firstMove` を Web Worker で動かす（Vite は `new Worker(new URL('./hint-worker.ts', import.meta.url), { type: 'module' })` で扱える）。
- どちらでも、計算中は二重押しを止める: `let hintBusy = false;` を足し、doHint の 616 の前で `if (hintBusy) return; hintBusy = true; hintBtn.disabled = true;`、`later` の中の最後で戻す。

**R-4【中】失敗中にヒントを押すと何も表示されない／文言の誤字「おそう」** — VERIFIED
- 失敗すると game.ts:506 で `msgEl.hidden = true`。そのあと doHint（603-605）が `setMsg('まず「一つ戻る」をおそう', …)` を書いても見えない。さらに「おそう」は「襲う」と読める。
- 直し方（game.ts:603-606）:
  ```ts
  if (failed) {
    const b = q('.undo1');
    b.classList.remove('need'); void b.offsetWidth; b.classList.add('need');
    later(() => b.classList.remove('need'), 1800);
    return;
  }
  ```
  `.need` の点滅を `.fail-btn` にも効かせるため、game.css:101 を `.tool.need, .fail-btn.need {` にする。文言を残すなら「まず『一つ戻る』を押そう」にして、failBar の上に出す。

**R-5【中・読み上げ】つかまった時の文言が読み上げられない** — VERIFIED
- game.ts:504 で aria-live の `.msg` に「つかまった！」を入れた直後、506 で `.msg` を `hidden` にしている。非表示の live region は読み上げられない。
- 直し方: msg-area に読み上げ専用の要素を足す（game.css:27 の `.sr-only` が既にあるのに使われていない）。118 行を `<div class="msg-area"><p class="msg" aria-live="polite"></p><p class="sr-only fail-say" aria-live="assertive"></p>` にし、504 の後で `q('.fail-say').textContent = msgEl.textContent;`、`hideFail()`（513）で空に戻す。

**R-6【中】紹介カードを閉じずに画面を離れると keydown リスナーが残り、後で別の世界の「紹介済み」を消してしまう** — VERIFIED
- dispose（783）は `introClose` = `ov.remove()`（674）だけで、`onEsc`（663-666）を外さない。iOS のスワイプやブラウザの戻るで離れると、次の画面で Enter/Esc を押した時に古い `close()`（654-662）が走り、古い `seen` の写しで `nezumi:intro:v1` を上書きする。その間に別の世界の紹介を見ていれば、それが消えてまた出る。逆に、見ていない世界が「見た」扱いにもなる。
- 直し方（game.ts:654-674）: 片付け用の関数を分ける。
  ```ts
  const detach = (): void => { ov.remove(); document.removeEventListener('keydown', onEsc); };
  const close = (): void => {
    detach();
    try {
      const now = JSON.parse(localStorage.getItem(key) ?? '[]') as string[]; // 閉じる時に読み直す
      if (!now.includes(String(wi + 1))) localStorage.setItem(key, JSON.stringify([...now, String(wi + 1)]));
    } catch { /* 無視 */ }
  };
  …
  introClose = detach;
  ```

**R-7【中・アクセシビリティ】クリア画面・紹介カードにフォーカスが移らず、ダイアログとして名乗らない**
- game.ts:130-131（クリア）と 652（紹介）に `role="dialog"`・`aria-modal`・見出しとの関連づけが無く、表示してもフォーカスは盤の下のボタンに残る。R-2 と合わさり、キーボードだけではクリア後に進めない。
- 直し方: 130 を `<div class="overlay game-message" role="dialog" aria-modal="true" aria-labelledby="msg-title" hidden>`、133 の `<p class="message-title">` に `id="msg-title"`。456 の直後に `(next ? q('.next-btn') : q('.again-btn')).focus();`。紹介カードも同様に `role="dialog" aria-modal="true"` と、`appendChild` の後に `ov.querySelector<HTMLButtonElement>('.intro-ok')!.focus()`。

### Suggestions（軽いもの・確度の低いもの）

**S-1【中・見積もり】チーズを取ると状態バーが 2 行に折り返し、盤がずれる（未検証：ブラウザ無しで幅を見積もり）**
- game.ts:380 で「ねむりあと」を出すと、状態バーは 4 つの丸ラベル（場所・手数・最短・ねむりあと）になる。chrome.css:134-141 は `flex-wrap: wrap`。見積もり幅は「しょくりょうこ 3/5」約 140px＋手数・最短 各 70px＋ねむりあと 約 100px＋すき間 30px ≒ 410px で、320px はもちろん 390px でも折り返す。ヘッダーが約 28px 伸び、盤が縦にずれる（高さで決まる画面では縮む）。3 ターン後に戻る。CLAUDE.md の「操作で 1px も動かない」に反する。
- 直し方: 「ねむりあと」を別の丸にせず「最短」の丸の中身を一時的に入れ替える（`.best-stat` のラベルを「ねむり」、数字を残りターンに）か、`.game-screen .status-bar { flex-wrap: nowrap; }` にしてラベルを「ねむり」に短くする。390×844・320×568 で W7・W8 のチーズ面を開いて確認。

**S-2【中】ヒントの答えの印が、穴を使う手ではワープ先のマスに付く**
- game.ts:630 `dest: o.s.m` は穴を通った後の位置。360-363 で答えの四角と矢印がワープ先に出るので、遠いマスを押しても（ななめなら）反応しない。押すべきは隣の穴のマス。
- 直し方: 630 を `dest: L.nb[cur.m * 4 + fm.a]!` に（待つ手は `wait` で別に描くので影響なし）。

**S-3【低】答えを見た後にもう一度ヒントを押すと、同じ答えのために回数が増える**
- 607-616: 2 段目のあとに押すと新しいヒントとして `hintsUsed++`（620）。2 段目の状態なら `armHint()` で表示を延ばすだけにする: `if (curHint && curHint.stage === 2) { drawHint(); armHint(); return; }` を 607 の前に。

**S-4【低】ヒント計算の 20ms の間に動いて失敗・クリアすると、失敗中／クリア後の盤にヒントが出る**
- 618 の `later` の中の先頭に `if (failed || cleared) return;` を足す（`hintsUsed` も増えなくなる）。

**S-5【低】「もどす」長押しの連続が、指が外れても止まらない／「最初から」の後に長押しすると一度全部やり直してから戻る**
- 769-771 は `pointerup`/`pointercancel` でしか止めない。ボタンから指（マウス）を外しても連続で戻り続ける。`undoBtn.addEventListener('pointerleave', stopHold)` を足す。
- 「最初から」の直後に長押しすると、1 回目で `stash` が戻って（527-535）手数が満タンになり、そのまま 0 まで戻り続ける。連続の中では `stash` を使わないようにする: 729 を `if (undoBtn.disabled || (!hist.length && !failed)) stopHold(); else undo();` に。
- 531 行は直後の 533 で上書きされる死にコード。消す。

**S-6【低・未検証】盤のポインタ捕捉が `pointercancel` 無しで外れると、以後タップを受けなくなる**
- onDown（685）は `path` が残っていると何もしない。`lostpointercapture` で `path = null` に戻す: `board.addEventListener('lostpointercapture', () => { path = null; });`（dispose でも外す）。

**S-7【低】シート（遊び方・設定）が画面遷移で残る**
- sheets.ts:6-24 の overlay は cleanup に乗っていない。シートを開いたまま戻ると、ステージ選択の上に重なる。`openSheet` が閉じる関数を返し、game.ts の dispose から呼ぶ（または `hashchange` で閉じる）。

**S-8【低・reduced-motion】動きを減らす設定だと「まつ」の光り・「一つ戻る」の催促が見えない**
- chrome.css:767 で全アニメが 1ms・1 回になり、`.wait-btn.glow`（game.css:360）と `.tool.need`（101）は動き以外の見た目を持たないので何も出ない。game.css の reduced-motion の塊に `.wait-btn.glow, .tool.need, .fail-btn.need { box-shadow: 0 0 0 4px rgb(255 157 46 / 0.6); }` を足す。

**S-9【低・iOS・一部未検証】音の開始**
- sfx.ts:30 は `suspended` の時だけ `resume()`。iOS は電話やアプリ切り替えの後 `interrupted` になることがあり、その場合戻らない（未検証・実機要確認）。`if (ctx.state !== 'running') void ctx.resume();` にする。
- 最初の操作がヒントだと、最初の音（`sfx.hint()`、game.ts:621）は `setTimeout` の中で AudioContext を作るので iOS では鳴らない。`doHint` の頭（ボタンの click の中）で一度 `audio()` を呼ぶ口（例: `sfx.unlock()`）を足す。
- 盤の操作は `pointerup` から `act` → `sfx.step()` なので、通常はタップの中で作られる（WebKit が touch 由来の pointerup をユーザー操作と扱う前提。実機要確認）。

**S-10【低・決まりごと】合成音と分かち書き**
- sfx.ts:1「効果音は WebAudio で合成する」。CLAUDE.md の「合成音の素材は持ち主が好まない」に当たる。他のゲーム（6e69092）と同じく録音・生成した音のファイルへの差し替えを検討（持ち主の判断）。
- theme.ts:25-32 の紹介カードの文が分かち書き（「2 ひきの じゅんかい猫」「ネズミへ いちばん近い道で 追ってくる」など）。CLAUDE.md の「分かち書きにしない」に反する。game.ts:24 の `DIRNAME` も「うえ・した・左・右」と混ざっている → 「上・下・左・右」。texts.ts の手筋の `look`（「まつことともどることのりょうほう」など）もひらがなが続いて読みにくい。

**S-11【低】ほか**
- `void legal; void HOLE_COLORS;`（778-779）・`void fresh`（272）は使っていない名前を黙らせるだけ。消す。
- layout（389）は `- 6` を引くが、`.board-wrap` の gap は 8px（game.css:25）。高さで決まる画面で 2px はみ出す。`- 8` に。
- art.ts:23,42 の SVG `<image>` への CSS `filter`（眠る猫の色・しかけの壁の木の色）は、古い Safari では効かない可能性あり（未検証）。しかけの壁は点線の枠でも区別できるので実害は小さい。
- 遊び方のキー（H でヒント、Esc でクリア画面から選択へ）を足すとキーボードで完結する。

### Verdict: CHANGES REQUIRED
理由: Required Changes に R-1〜R-7（遊ぶ人に見える不具合）がある。規則・探索（engine/solver）には不具合は見つからなかった（audit 合格、40 面の最短手数が一致、`firstMove` は全面で最短の 1 手を返すことを確認）。
