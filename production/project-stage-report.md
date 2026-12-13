# Project Stage Analysis

**Date**: 2026-12-13
**Stage**: Polish（設定値。成果物から見た段階は下の「Stage Classification Rationale」を参照）
**Stage Confidence**: CONCERNS — 設定の段階（Polish）と、CCGS の成果物から読み取れる段階（Production の手前）が食い違っている
**Analysis Scope**: Full project（役割の絞り込みなし）

> 実行条件: `modes.rigor: full`（workflow = full）、`modes.automation: autonomous`。
> 質問の場面はすべて自分で決めて `production/session-logs/decision-log.md` に記録した。
> コードの置き場所（code root）は `engine.name: Web` から `src/` に決まる（未解決ではない）。

## Completeness Overview
- Design: 10%（CCGS 形式の設計書 0 本。`design/gdd/` は空。規則・検証の実質的な仕様は README.md にあり、見た目の見直しの記録が `design/gamestudio-polish.md` にある。どちらも GDD の 8 見出しを持たない）
- Code: 95%（`src/` に 28 ファイル・約 96KB。ゲームは完成して公開済み。ほかに面づくり・検算・計測の道具が `scripts/` に 13 ファイル）
- Architecture: 0%（ADR 0 本、`docs/architecture/architecture.md` なし、`control-manifest.md` なし。`tr-registry.yaml` と `docs/registry/architecture.yaml` は雛形のまま中身が空）
- Production: 0%（エピック・ストーリー・スプリント・マイルストーンなし。作業はコミットの番号 NN-1〜9・SU-1 で追っている）
- Tests: CCGS の見方では 0%（`tests/` なし、`.github/workflows/tests.yml` なし）。ただし独自の `npm test`（`scripts/audit.ts`）が 40 面を 2 つの独立実装で検算しており、2026-12-13 に実行して「すべて 一致・合格」（約 40 秒）。規則とレベルの網羅はかなり厚い。UI はブラウザ用の計測スクリプト（`scripts/touch-audit.mjs`・`touch-clear.mjs`）があるが、自動では回っていない

## Stage Classification Rationale
**Configured stage**: Polish（`project.yaml` の `project.stage`。`production/stage.txt` も Polish で一致）
**Observed stage**: Production（自動判定で出せる最上段。Polish と Release は `/gate-check` でしか付かない）

- 見つかった目印: `src/` に 10 ファイル以上（28）・エンジン設定済み（Web / Vite 7 / TypeScript）・公開済み（GitHub Pages）。ゲームそのものは事実上「出したあとの磨き込み」の段階にある。
- 食い違い: Polish は `/gate-check` の Production → Polish ゲートで付く段階だが、`production/gate-checks/` に記録がない。Polish は CCGS 導入時（コミット b1597be）に手で設定された値。ゲートが求める成果物（GDD・テストの置き場・スモークチェック・QA の承認・プレイテスト 3 回・UX 仕様・アクセシビリティ要件）も 1 つもない。
- 解釈: 設定値が古いわけではなく、**作業がこのリポジトリの CCGS の置き場の外（README・scripts/audit.ts・コミット履歴）で進んできた**ことによる食い違い。段階は Polish のまま扱ってよいが、Polish 段階のスキル（`/gate-check release` など）は前提の成果物がないため、そのままでは判定材料が足りない。

## Gaps Identified

`workflow: full` なので、欠けている種類の文書はすべて「抜け」として挙げる。
（autonomous のため、各問いには自分で答えを決めた。決めた内容を「→」の後に書く）

1. **ゲームコンセプトがない**（`design/gdd/game-concept.md`）。柱は `design/gamestudio-polish.md` に 1 行（「猫の気配を読んで、そっと抜ける」）あるだけ。
   問い: コンセプトは別の場所にあるか、それとも作ったゲームから書き起こすか。 → 書き起こす（`/reverse-document concept src`、出力は `design/gdd/game-concept.md`）。
2. **システム一覧がない**（`design/gdd/systems-index.md`）。コードには少なくとも 10 の仕組みがある（ターンと失敗の規則・猫 4 種・仕掛け 3 種・ヒント／ソルバー・★と保存・ワールド進行と紹介カード・タッチ操作・画面とシート・演出と効果音・面づくりと検算）。
   問い: システムへの分解は済んでいるか。 → 済んでいない。コンセプトの後に `/map-systems` で作る。
3. **作られた仕組みに GDD がない**（0 本）。`src/engine.ts` に規則があるのに `design/gdd/` が空。
   問い: 試作から作ったのか、書き起こすべきか。 → README が仕様の代わりだった。`/reverse-document design src/...` で仕組みごとに書き起こす。ただし README には実装とずれた箇所がある（下の 9）ので、先に直してから入力に使う。
4. **ADR がない**（0 本）。決めごとは README・CLAUDE.md・コードの中にある（DOM + SVG で描く、2 実装の一致で正しさを担保、決定的な面生成、shared-ui の写し、純粋関数のタッチ判定、`nezumi:` の保存、gh-pages 公開、ChatGPT 製の絵の取り込み）。
   問い: 決めごとは別の場所に記録されているか。 → README と CLAUDE.md にだけある。`/reverse-document architecture src` と `/architecture-decision` で ADR にする。
5. **アーキテクチャ文書・コントロールマニフェストがない**。`tr-registry.yaml` は空。 → ADR の後に `/create-architecture`・`/architecture-review`・`/create-control-manifest`。
6. **アートバイブル・UX 仕様・操作パターン集・アクセシビリティ要件がない**（`design/art/art-bible.md`・`design/ux/*.md`・`design/ux/interaction-patterns.md`・`design/accessibility-requirements.md`）。CLAUDE.md は新しい絵の前に /art-bible と /asset-spec を求めている。
   問い: 絵の決まりはどこにあるか。 → `design/gamestudio-polish.md` の art-director の節と CLAUDE.md の数行だけ。`/art-bible` で書き起こす。画面は shared-ui に合わせて作り済みなので、UX は今の画面から書き起こす。
7. **スプリント・エピック・ストーリーがない**。
   問い: 作業を別の道具で追っているか。 → コミットの番号（NN-x・SU-x）とチャットで追っている。設計書がそろってから `/create-epics` → `/create-stories` → `/sprint-plan` を回す。
8. **テストの置き場と CI がない**。`npm test`（audit）は強いが `tests/` の外にあり、ゲートや `/test-evidence-review` から見えない。
   問い: テストは別の場所にあるか。 → `scripts/audit.ts`。`/test-setup` で `tests/` と CI を用意し、audit をそこから呼ぶ形にする（依存の追加は持ち主の確認が要る）。
9. **README の記述が今の実装とずれている**（内容の問題。書き起こしの入力になるので重い）:
   - 「絵はすべてコード製の SVG（画像ファイルなし）」とあるが、実際は ChatGPT 製の WebP（`public/art/` 13 枚、`src/ui/art.ts`）。
   - 検証の表（最短手数 12〜23 など）は NN-7〜9 で面を作り直す前の値。2026-12-13 の audit の出力は最短 8〜19 手。
   - 「最短 10 手以上」とあるが、audit の判定は 8 手以上（`scripts/audit.ts` 131 行）。NN-7〜9 の節の「最短手数 8〜22」も今の最大 19 と合わない。
10. **効果音が WebAudio の合成**（`src/ui/sfx.ts`）。CLAUDE.md には「合成音の素材は持ち主が好まない」「絵と音は今あるものを使う」とあり、今あるものが合成音なので方針が衝突している。音を変えるかは持ち主の判断（ここでは変えない）。
11. **Polish 段階の成果物がない**: プレイテスト記録（`production/qa/playtests/`）・スモークチェック・QA 計画・セキュリティ監査（`production/security/`）。見た目の見直し（`design/gamestudio-polish.md`）が `/team-polish` に当たる作業として残っているだけ。
12. **性能の予算が未設定**（`project.yaml` に `performance.*` がなく、technical-preferences.md は 60fps 以外が `[TO BE CONFIGURED]`）。

## Recommended Next Steps
1. README のずれ（9）を直す — 書き起こしの入力を正しくする（持ち主の README なので、直す内容を見せてから）。
2. `/reverse-document concept src` → `/map-systems` — コンセプトとシステム一覧を作る。
3. `/reverse-document design src/<仕組み>` を一覧の順に — 各 GDD に audit の条件を Acceptance Criteria として入れる。
4. `/reverse-document architecture src` と `/architecture-decision`（既存の決めごと 8 件ほど）→ `/create-architecture` → `/architecture-review` → `/create-control-manifest`。
5. `/test-setup` — audit を `tests/` と CI から回す（依存追加は持ち主の確認後）。
6. `/art-bible`・`/ux-design`（画面ごと・`patterns`・`accessibility`）— 今ある絵と画面から書き起こす。
7. Polish の実作業: `/smoke-check`・`/playtest-report new`（3 回分）・`/security-audit save`・`/perf-profile`、そのうえで `/gate-check polish` で段階を正式に記録する（gate-check は自動モードでも持ち主の確認が要る）。

## Role-Specific Recommendations

（役割の指定なし）

## Follow-Up Skills to Run

- `/adopt full` — 形式の適合を確かめて、番号付きの移行計画を作る（このあと実行。`docs/adoption-plan-2026-12-13.md`）
- `/reverse-document concept src`・`/map-systems`
- `/reverse-document design src/<system>`
- `/reverse-document architecture src`・`/architecture-decision`
- `/create-architecture`・`/architecture-review`・`/create-control-manifest`
- `/test-setup`
- `/art-bible`・`/ux-design`
- `/create-epics`・`/create-stories`・`/sprint-plan`
- `/smoke-check`・`/playtest-report`・`/security-audit`・`/perf-profile`・`/gate-check polish`

## Appendix: File Counts by Directory

```
design/
  gdd/           0 files
  narrative/     0 files
  levels/        0 files
  (other)        gamestudio-polish.md, registry/entities.yaml（空）, CLAUDE.md

src/             28 files（code root。Web）
  core/          0 files（規則は src/engine.ts・src/solver.ts・src/levels.ts 直下）
  gameplay/      0 files
  ai/            0 files（猫の動きは src/engine.ts の中）
  networking/    0 files
  ui/            14 files（screens/ 3、shared/ 2 は shared-ui の生成物）
  styles/        5 files（shared/ 2 は生成物）

scripts/         13 files（面づくり・2 本目の実装・audit・タッチ計測・公開・絵の切り出し）

docs/
  architecture/  0 ADRs（tr-registry.yaml は空）

production/
  sprints/       0 plans
  milestones/    0 definitions

tests/           0 test files（独自の検算は scripts/audit.ts。2026-12-13 実行で合格）
prototypes/      0 directories
```

*Generated by `/project-stage-detect`*

## Addendum: 分析中に増えた成果物（15:09〜15:13 UTC）

この分析の直後から、別のセッションが同じリポジトリに CCGS の文書を書き込み始めた。上の集計は分析時点（15:05 ごろ）のもの。15:13 時点で次が増えている: `design/gdd/game-concept.md`・`core-rules.md`・`cats.md`・`gimmicks.md`（4 本とも Status: Reverse-Documented。GDD 3 本は 8 見出しすべてあり）、`design/ux/hud.md`、`design/accessibility-requirements.md`、`production/qa/code-review-2026-12-13.md`。これで抜け 1（コンセプト）と 3（GDD）の一部、6（UX・アクセシビリティ）の一部が埋まりつつある。段階の判定（設定 Polish／成果物から見た Production、CONCERNS）は変わらない。最新の状態は `/adopt` の計画（`docs/adoption-plan-2026-12-13.md`）の追記を参照。
