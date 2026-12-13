# Adoption Plan

> **Generated**: 2026-12-13
> **Project phase**: Polish（`project.yaml`。`production/stage.txt` も Polish で一致。ゲートの記録はなし）
> **Engine**: Web — Vite 7（`project.yaml` は 7.0.0、lockfile は 7.3.8）+ TypeScript 5.9.3
> **Template version**: v1.0+（CCGS 1.3.0）

Work through these steps in order. Check off each item as you complete it.
Re-run `/adopt` anytime to check remaining gaps.

> 実行条件: `/adopt full`、`workflow: full`（rigor: full）、`automation: autonomous`、
> `automation_always_ask`: scope_changes, file_deletions, schema_changes（既定）。
> 問いの場面は自分で決め、末尾の「Decision Log」と `production/session-logs/decision-log.md` に記録した。
> この計画は助言であり、ゲームの規則・40 面・★・保存・絵と音には手を付けない前提（CLAUDE.md の「このゲームの決まりごと」が Game Studios より優先）。

## Adoption Audit Summary

```
Phase detected: Polish（設定値）／成果物から見た段階は Production（project-stage-report.md 参照）
Engine: configured（Web / Vite 7 / TypeScript、code root = src/）
GDDs audited: 0（design/gdd/ は空。候補として README.md と design/gamestudio-polish.md を
               gdd-structure-check.sh にかけたが、どちらも 8 見出し中 0。GDD ではない）
ADRs audited: 0
Stories audited: 0

Gap counts:
  BLOCKING: 0 — 読み取る成果物がまだないので、形式違いで誤動作するものはない
  HIGH:     9 — このままでは /create-stories・/story-readiness・ゲートが材料不足
  MEDIUM:  10 — 品質と追跡が弱くなる（監査中に M11 が増えて 11）
  LOW:      6 — あとでよい改善

Estimated remediation: BLOCKING 0 件。HIGH 9 件はおよそ 8〜10 セッション
（GDD 10 本の書き起こしが大半）、MEDIUM・LOW を合わせて全体で 15 セッション前後。
```

**Gap Preview**
- BLOCKING: なし
- HIGH: 9, MEDIUM: 10, LOW: 6

**監査の結果（Phase 2）の要点**
- 2a GDD: 0 本。仕様の実体は README.md（規則・操作・ワールドと手筋・検証）。
- 2b ADR: 0 本。2c systems-index: なし。2d ストーリー: なし。
- 2e 基盤: TR レジストリはあるが空（`requirements: []`）／コントロールマニフェストなし／`sprint-status.yaml` なし／段階は設定済み（Polish）／エンジン参照 `docs/engine-reference/web/VERSION.md` あり／トレーサビリティ表なし。
- 2f 設定: engine・language は `project.yaml`、rendering（DOM + インライン SVG）・physics（none）は technical-preferences.md にあり設定済み。naming 設定済み。performance は 60fps 以外が未設定。Forbidden Patterns・Allowed Libraries は空。
- 2g v1.0 移行: 不要（`migrate-v1-config.sh --dry-run` → 「project.yaml exists and the legacy files mirror it (values agree)」、exit 0）。
- 参考: `npm test`（audit）を 2026-12-13 に実行して「すべて 一致・合格」（約 40 秒）。`npm run build` は node_modules がなく、この監査では実行していない。

---

## 監査中に増えた成果物（15:09〜15:13 UTC、並行セッションによる）

この監査の最中に、別のセッションが同じリポジトリへ CCGS の文書を書き込んでいた。上の集計（GDD 0 本など）は監査開始時点（15:05 ごろ）のもの。15:13 時点で次が増えている（この計画では中身を書き換えず、形式だけ確かめた）:

| ファイル | 形式の確認 | Status |
|---|---|---|
| `design/gdd/game-concept.md` | Elevator Pitch・Game Pillars ほかあり | Reverse-Documented |
| `design/gdd/core-rules.md` | 8 見出しすべてあり | Reverse-Documented |
| `design/gdd/cats.md` | 8 見出しすべてあり | Reverse-Documented |
| `design/gdd/gimmicks.md` | 8 見出しすべてあり | Reverse-Documented |
| `design/ux/hud.md` | — | In Review |
| `design/accessibility-requirements.md` | Tier 定義・テスト計画ほかあり | Committed |
| `production/qa/code-review-2026-12-13.md` | — | — |

- 2-3（コンセプト）・2-5 の 3 本（ターンと失敗の規則・猫の動き・仕掛け）・M3 の一部（HUD）・M5（アクセシビリティ）は「作成済み・確認待ち」に変わった。下のチェックはそれに合わせて付けた。
- `core-rules.md` は README の世界表が古いこと（最短 12〜23 → 今は 8〜19）を自分で指摘しており、2-2 の判断と一致している。README の修正はまだ。
- 新しい抜け **M11**（下）: GDD 4 本の Status が `Reverse-Documented` で、`/adopt` が有効とみなす値（Draft・In Design・Designed・In Review・Approved・Implemented・Needs Revision）に入っていない。

---

## Step 1: Fix Blocking Gaps

BLOCKING の抜けはない。`design/gdd/`・`docs/architecture/`・`production/epics/` に読む対象がまだないため、形式の違いで CCGS のスキルが黙って誤った結果を出す箇所はない。
ただし Step 2 の 2-2（README のずれ）は、直さずに書き起こしを始めると誤った数字が GDD に入るので、書き起こしの前に必ず済ませること。

---

## Step 2: Fix High-Priority Gaps

### 2-1. テストの置き場と CI がない
**問題**: 強い検算（`scripts/audit.ts`、40 面 × 2 実装）があるのに `tests/` と `.github/workflows/tests.yml` がなく、ゲート・`/smoke-check`・`/test-evidence-review` から見えない。
**直し方**: `/test-setup` — `tests/unit/`・`tests/integration/` と CI を作り、audit をそこから呼ぶ（audit 自体は動かさない）。Vitest などの依存を足す場合は package.json が変わるので、持ち主の確認を取ってから。
**時間**: 30 分
- [ ] `tests/` と `.github/workflows/tests.yml` ができ、CI で `npm test` が通る

### 2-2. README の記述が今の実装とずれている（書き起こしの入力）
**問題**: README は GDD の元になるが、3 か所が古い。
- 「絵はすべてコード製の SVG（画像ファイルなし）」→ 実際は ChatGPT 製の WebP（`public/art/` 13 枚、`src/ui/art.ts` が <image> で並べる）。
- 検証の表（W1 の最短 12 12 13 13 14 など）は NN-7〜9 の作り直し前の値。2026-12-13 の audit 出力は W1 = 8 9 8 9 9 … W8 = 11 13 14 14 19。
- 「最短 10 手以上」→ audit の判定は 8 手以上（`scripts/audit.ts` 131 行）。NN-7〜9 の節の「最短手数 8〜22」も今の最大 19 と合わない。
**直し方**: 手で直す（README のみ。audit の出力を貼り替え、絵の説明を CLAUDE.md の記述に合わせる）。規則そのものは変えない。
**時間**: 30 分
- [ ] README の絵の説明・検証の表・最短手数の下限が audit の出力と一致している

### 2-3. ゲームコンセプトがない
**問題**: `design/gdd/game-concept.md` がなく、柱やねらう体験を読むスキル（`/design-review`・`/gate-check`・`/playtest-report`）の基準がない。柱は `design/gamestudio-polish.md` に 1 行あるだけ。
**直し方**: `/reverse-document concept src`（出力先は `design/gdd/game-concept.md` を指定。テンプレートは `.claude/docs/templates/game-concept.md`）。柱「猫の気配を読んで、そっと抜ける」と、8 ワールド = 家の 8 つの場所の設定を取り込む。
**時間**: 1 セッション
- [x] `design/gdd/game-concept.md` ができた（柱と「楽しさの仮説」つき） — 15:09 に並行セッションが作成。確認待ち

### 2-4. システム一覧がない
**問題**: `design/gdd/systems-index.md` がなく、GDD の順番・依存・状態を追えない。
**直し方**: `/map-systems`。コードから見える候補は次の 10 個。
1. ターンと失敗の規則（`src/engine.ts`）
2. 猫の動き 4 種（巡回・追跡・見張り・鈍足。`src/engine.ts`）
3. 仕掛け 3 種（ネズミあな・ちいさなチーズ・スイッチ）
4. ソルバーとヒント（`src/solver.ts`、2 段ヒント・「もどろう」）
5. ★と記録・保存（`src/ui/storage.ts`、接頭辞 `nezumi:`）
6. ワールド進行と紹介カード（`src/levels.ts`・`src/texts.ts`・`src/ui/theme.ts`）
7. タッチ操作（`src/ui/touch.ts`）
8. 画面とシート（`src/ui/screens/*`・`src/ui/sheets.ts`・shared-ui の写し）
9. 演出と効果音（`src/ui/art.ts`・`src/ui/sfx.ts`・`src/styles/game.css`）
10. 面づくりと検算（`scripts/plan.ts`・`gen-core.ts`・`build-levels.ts`・`bsolver.ts`・`audit.ts`）

Status の欄には括弧つきの値を書かない（`Designed` などの決まった語だけ）。
**時間**: 30 分
- [ ] `design/gdd/systems-index.md` ができた（列: System・Layer・Priority・Status）

### 2-5. 作られた仕組みに GDD がない（10 本）
**問題**: `/create-stories` は GDD の Acceptance Criteria からストーリーを作るため、GDD がないと何も作れない。
**直し方**: 一覧の順に `/reverse-document design src/<仕組み>`。各 GDD の Acceptance Criteria には audit がすでに確かめている条件（2 実装の一致・各ワールド 1 面目の要素の必須性・面ごとの上がり幅 ≤ 2.2 など）をそのまま入れる。数字は 2-2 で直した README と audit の出力から取る。
各 GDD は `> **Status**: Implemented` で始める。
**時間**: 1 本あたり 30 分〜1 セッション（計 5〜6 セッション）
- [x] ターンと失敗の規則（`core-rules.md`、確認待ち）
- [x] 猫の動き 4 種（`cats.md`、確認待ち）
- [x] 仕掛け 3 種（`gimmicks.md`、確認待ち）
- [ ] ソルバーとヒント
- [ ] ★と記録・保存
- [ ] ワールド進行と紹介カード
- [ ] タッチ操作
- [ ] 画面とシート
- [ ] 演出と効果音
- [ ] 面づくりと検算

### 2-6. ADR がない
**問題**: 決めごとが README・CLAUDE.md・コードの中にしかなく、`/architecture-review`・`/story-readiness`・`/create-control-manifest` が読めない。
**直し方**: `/reverse-document architecture src` で全体を起こし、個別は `/architecture-decision` で。候補:
- [ ] 盤は DOM + インライン SVG で描き、絵は WebP を <image> で置く（Canvas やゲーム用ライブラリを使わない）
- [ ] 規則の正しさは 2 つの独立実装（engine/solver と bsolver）の一致で担保する
- [ ] 面は決定的に生成し（種 = ワールド番号）、`src/levels.json` に固定する
- [ ] shared-ui を写しとして持つ（`src/styles/shared/`・`src/ui/shared/` は生成物で直接編集しない）
- [ ] タッチ判定は純粋関数にして、画面なしで測れるようにする
- [ ] 保存は localStorage、キーの接頭辞は `nezumi:`
- [ ] 公開は gh-pages（`npm run deploy`）
- [ ] 絵は ChatGPT 製の透明 PNG を `npm run art` で WebP に切り出す
**時間**: 1 セッション
- [ ] 各 ADR に `## Status`・`## ADR Dependencies`・`## Engine Compatibility`・`## GDD Requirements Addressed` がある

### 2-7. アーキテクチャ文書がない
**問題**: `docs/architecture/architecture.md` がなく、層の区切り（規則／ソルバー／UI／道具）が文書にない。
**直し方**: ADR の後に `/create-architecture`。
**時間**: 1 セッション
- [ ] `docs/architecture/architecture.md` ができた

（HIGH の残り 2 件 — TR レジストリが空・コントロールマニフェストなし — は Step 3a・3b で扱う）

---

## Step 3: Bootstrap Infrastructure

### 3a. Register existing requirements (creates tr-registry.yaml)
Run `/architecture-review` — even if ADRs already exist, this run bootstraps
the TR registry from your existing GDDs and ADRs.
（このリポジトリでは `tr-registry.yaml` は雛形があるが `requirements: []` で空。2-5・2-6 の後に流すと埋まる。`/architecture-review rtm` でトレーサビリティ表 `docs/architecture/requirements-traceability.md` も作る）
**Time**: 1 session (review can be long for large codebases)
- [ ] tr-registry.yaml created

### 3b. Create control manifest
Run `/create-control-manifest`
（CLAUDE.md の「このゲームの決まりごと」— engine/solver/levels.json は持ち主に聞かずに変えない、shared の生成物は直接編集しない、絵は ChatGPT 製のみ — を「never-do」に入れる）
**Time**: 30 min
- [ ] docs/architecture/control-manifest.md created

### 3c. Create sprint tracking file
Run `/sprint-plan update`
（スプリント計画がまだないので、先に `/create-epics all` → `/create-stories` → `/sprint-plan new` を回し、そのあと `update`）
**Time**: 5 min (if sprint plan already exists as markdown)
- [ ] production/sprint-status.yaml created

### 3d. Set authoritative project stage
Run `/gate-check polish`（Production → Polish のゲート。今の Polish は手で設定された値で、ゲートの記録がない）
`/gate-check` は自動モードの対象外で、判定は持ち主が確かめる。ゲートは Step 4 の M9（スモークチェック・プレイテスト 3 回・QA の承認）を求めるので、それを済ませてから。
**Time**: 5 min
- [ ] `project.stage` in `project.yaml` written (legacy `production/stage.txt` also updated)

---

## Step 4: Medium-Priority Gaps

GDD に関わるもの → ADR に関わるもの → ストーリーに関わるもの、の順。

### M1. アートバイブルがない
**問題**: CLAUDE.md は新しい絵の前に /art-bible と /asset-spec を求めているが、`design/art/art-bible.md` がない。
**直し方**: `/art-bible` — 今ある ChatGPT 製の絵（猫 4 種・ネズミ 4 態・チーズ・穴・スイッチ・かべ）とワールドごとの部屋の色（`src/ui/theme.ts`）から書き起こす。
**時間**: 1 セッション
- [ ] `design/art/art-bible.md`

### M2. 難しさの曲線の文書がない
**問題**: ゲートは `design/difficulty-curve.md` があればそれと比べるが、ない。材料（でたらめ成功率の平均 1.65 → 7.89、手数、罠の数）は audit の出力にそろっている。
**直し方**: テンプレート `.claude/docs/templates/difficulty-curve.md` に audit の表を写して書く。その後 `/balance-check scripts/plan.ts` で外れ値を見る（数字は変えない）。
**時間**: 30 分
- [ ] `design/difficulty-curve.md`

### M3. 画面ごとの UX 仕様がない
**問題**: ホーム・ステージ選択のポップアップ・ゲーム画面・シートに仕様がなく、ゲートの「コードで設計した画面がない」を満たせない。
**直し方**: `/ux-design home`・`/ux-design select`・`/ux-design game`・`/ux-design hud`（今の画面から書き起こす。shared-ui とニャンドクに合わせる決まりを明記）
**時間**: 1 セッション
- [ ] `design/ux/*.md`（`hud.md` は作成済み・In Review。home・select・game が残り）

### M4. 操作パターン集がない
**直し方**: `/ux-design patterns`（タップ・スワイプ・まつ・もどす長押し・はじめから・2 段ヒント）
**時間**: 30 分
- [ ] `design/ux/interaction-patterns.md`

### M5. アクセシビリティ要件がない
**直し方**: `/ux-design accessibility`（`prefers-reduced-motion` 対応・`?mute`・320px 幅で縦スクロールなし・拡大禁止の方針を記録）
**時間**: 30 分
- [x] `design/accessibility-requirements.md` — 並行セッションが作成（Status: Committed）。確認待ち

### M6. 性能の予算が未設定
**問題**: 60fps 以外（フレーム予算・メモリ上限）が未設定で、ゲートの性能チェックに基準がない。ヒント 1 面ぶんの計算は audit で最大約 4.1 秒。
**直し方**: `/project-settings performance.<key>=<value>` で設定（project.yaml の書き換えは schema_changes なので持ち主の確認が要る）。
**時間**: 5 分
- [ ] `performance.*` が設定された

### M7. エピック・ストーリーがない
**直し方**: Step 3c のとおり `/create-epics all` → `/create-stories`。今後の磨き込み（効果音・見た目など）をストーリーとして追えるようにする。
**時間**: 1 セッション
- [ ] `production/epics/*/EPIC.md` と `story-*.md`

### M8. トレーサビリティ表がない
**直し方**: Step 3a と同時に `/architecture-review rtm`。
**時間**: 3a に含む
- [ ] `docs/architecture/requirements-traceability.md`

### M9. Polish 段階の確認記録がない
**問題**: スモークチェック・QA 計画・QA の承認・プレイテスト 3 回・セキュリティ監査の記録がなく、Polish → Release のゲートも、3d のゲートも材料がない。見た目の見直し（`design/gamestudio-polish.md`）は `/team-polish` に当たるが記録の形式が違う。
**直し方**: `/smoke-check` → `/qa-plan` → `/playtest-report new`（初めての人・中盤・難しさの曲線の 3 回）→ `/team-qa` → `/security-audit save`（localStorage の改ざん）→ `/perf-profile`
**時間**: 2 セッション
- [ ] `production/qa/` にスモークチェック・QA 計画・承認
- [ ] `production/qa/playtests/` に 3 回分
- [ ] `production/security/security-audit-*.md`

### M10. 効果音が合成音で、CLAUDE.md の方針と衝突している
**問題**: `src/ui/sfx.ts` は WebAudio の合成音（音声ファイルなし）。CLAUDE.md には「合成音の素材は持ち主が好まない」と「絵と音は今あるものを使う」の両方がある。
**直し方**: 持ち主の判断を待つ。差し替えるなら `/asset-audit` で今の音を洗い出し、サウンドバイブル（`.claude/docs/templates/sound-bible.md`）と `/asset-spec` で仕様を書いてから作る。
**時間**: 判断 5 分／差し替えは 1 セッション
- [ ] 持ち主が方針を決めた

### M11. 書き起こした GDD の Status が有効な値でない
**問題**: `/reverse-document` のテンプレートは `**Status**: Reverse-Documented` を書くが、`/adopt` と GDD テンプレートが有効とする値の一覧にない。Status で絞るスキルからは「未設計」と同じに見える。
**直し方**: 各 GDD を `/design-review design/gdd/<file>.md` にかけ、通ったら Status を `Implemented`（実装済みの仕組み）に、直しが要るなら `Needs Revision` にする。systems-index の Status 列にも同じ語を使う。
**時間**: 1 本あたり 30 分
- [ ] `game-concept.md`・`core-rules.md`・`cats.md`・`gimmicks.md` の Status が有効な値

---

## Step 5: Optional Improvements

### L1. エンジンの版の記録がずれている
**問題**: `project.yaml` の `engine.version` は 7.0.0、lockfile は Vite 7.3.8・TypeScript 5.9.3。エンジン参照（`docs/engine-reference/web/VERSION.md`）は Vite 8.3.4・TypeScript 7.0.2 を固定版にしている（参照自体が「lockfile が決める」と注記）。
**直し方**: 版を上げない（version_bumps）。`engine.version` を 7.3.8 に合わせるかは持ち主の確認後（schema_changes ではなく値の更新だが project.yaml なので確認する）。
**時間**: 5 分
- [ ] 版の記録が lockfile と一致

### L2. 禁止パターン・使ってよいライブラリが空
**直し方**: technical-preferences.md の Forbidden Patterns に「コードで描いた絵・合成した素材を新しく足さない」「`src/styles/shared/`・`src/ui/shared/` を直接編集しない」を、Allowed Libraries に「ゲーム用ライブラリなし（Vite・TypeScript・sharp は道具のみ）」を書く。
**時間**: 5 分
- [ ] 両方の欄が埋まった

### L3. `src/CLAUDE.md` のコーディング規約と、このゲームの実際が合わない
**問題**: 「値はすべて外部データに」「コミットにストーリー ID」を求めるが、規則の定数は `src/engine.ts` に、面は `src/levels.json` にあり、コミットは日本語の一行（CLAUDE.md の決まり）。`/code-review` が毎回同じ指摘を出す。
**直し方**: コントロールマニフェスト（3b）か ADR に例外として書く。`src/CLAUDE.md` 自体は CCGS の部品なので書き換えない。
**時間**: 5 分
- [ ] 例外が記録された

### L4. `design/gamestudio-polish.md` は CCGS の形式ではない
**直し方**: そのまま残し、アートバイブル・UX 仕様・GDD から参照する（書き換えない）。
**時間**: 5 分
- [ ] 参照が張られた

### L5. セッションの記録がない
**直し方**: 次の作業から `production/session-state/active.md` を使う（テンプレート `.claude/docs/templates/session-state.md`）。
**時間**: 5 分
- [ ] `production/session-state/active.md`

### L6. technical-preferences.md の担当欄が未設定のまま
**問題**: `project.yaml` の `specialists` は lead-programmer で設定済みだが、旧来の写しは `[TO BE CONFIGURED]`。`project.yaml` が優先なので動作には影響しない。
**直し方**: 放置でよい。気になるなら `/project-settings` で写しを合わせる。
**時間**: 5 分
- [ ] （任意）

---

## What to Expect from Existing Stories

Existing stories continue to work with all template skills. New format checks
(TR-ID validation, manifest version staleness) auto-pass when the fields are
absent — so nothing breaks. They won't benefit from staleness tracking until
regenerated. Do not regenerate stories that are in progress or done.

（このプロジェクトには既存のストーリーがないので、M7 で作るものが最初になる）

---

## Review Mode

Review mode resolves to `full` — from `modes.rigor`（`full`）, unless something pins it.
深さを変えたいときは `modes.rigor` を変えるか、`/project-settings --local modes.review_mode=<full|lean|solo>` で個人用に固定する。この監査ではレビューモードを書き込んでいない。

---

## Decision Log (autonomous)

| # | 場面 | 選んだもの | 理由 |
|---|---|---|---|
| 1 | README.md と design/gamestudio-polish.md を GDD として移すか | 移さない。書き起こしの入力として扱う | 2 つとも GDD の見出しを持たず、別の役目（README = 仕様と検証、polish = 見直しの記録）がある。移動は file_deletions に当たる |
| 2 | README のずれを BLOCKING にするか | HIGH（2-2）にし、Step 1 で「書き起こしの前に必ず」と注記 | BLOCKING は形式の誤読の区分。README は内容の問題で、まだ誤動作は起きていない |
| 3 | Step 2 の並び | 基盤（2-1 テスト）→ README → コンセプト → 一覧 → GDD → ADR → アーキテクチャ | スキルの順序規則（基盤が先、GDD が ADR より先） |
| 4 | Phase 5「計画を書くか」 | 書く | 自動モード。書き込みは決定に含める |
| 5 | Phase 7 の最初の一手 | 今回は計画を渡して終える（2-1 には着手しない） | この実行の範囲は 2 つのスキルの文書だけ。2-1 は package.json と依存の追加を伴うので持ち主の確認が要る |

---

## Re-run

Run `/adopt` again after completing Step 3 to verify all blocking and high gaps
are resolved. The new run will reflect the current state of the project.
