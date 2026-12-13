# Review Log: scoring-stars.md

## Review — 2026-12-13 — Verdict: NEEDS REVISION
Review mode: full · Workflow: full
Scope signal: S
Specialists: game-designer, economy-designer, ux-designer, qa-lead, creative-director（Agent ツールなし。役割の観点で同一セッション内）
Blocking items: 1 | Recommended: 3
Summary: 式は単純で一貫している。問題は「記録したのに見せない」こと。★と最短手数はクリアカードに一瞬出るだけで、ステージ選択（肉球のみ）にもホームにも出ない。Player Fantasy に書いた「誇らしさ」「きれいに解けた気持ち」が積み上がらず、★3・最短を取り直す動機がない。
Prior verdict resolved: First review
Findings:
- [BLOCKING] Player Fantasy / Detailed Design: 記録した★・最短手数を見る場所を決める（候補: クリアカードに「これまでの最高」、ゲーム画面の札に自己ベスト、ホームに合計★）。ステージ選択の行は shared-ui の部品なので、にゃんどくと合わせられる範囲で [ux-designer]
- [RECOMMENDED] Formulas: 2 段目（答え）が無料なので、1 回聞いて答えまで見ても★2。★2 と★3 の差は「1 回でも聞いたか」だけ。意図どおりか確認（変えるならルール側） [economy-designer]
- [RECOMMENDED] Tuning Knobs: ★の段の切れ目（1〜2 回で★2）の根拠を残す [game-designer]
- [RECOMMENDED] Edge Cases: テスト用の「全ステージ開放」が★1 の記録を作る。本番の記録と混ざる（テスト用を隠すなら解消） [qa-lead]

### 詳細

**Completeness**: 8/8。
**Dependency Graph**: ✓ hint-system.md、✓ core-rules.md、✓ progression-worlds.md、✓ ui-screens.md。
**Registry Values**: レジストリは空。best の範囲 8〜19 を progression-worlds.md・balance 報告と照合し一致。
**Required Before Implementation**: 上の BLOCKING 1 件（表示のみ。★の付け方は変えない）。
**Specialist Disagreements**: economy-designer は「手数も★に入れる（最短で★を足す）」を提案。game-designer は「CLAUDE.md で★の付け方は持ち主の承認事項。まず見せ方で様子を見る」。後者を推奨し、前者は [RULES] の選択肢として持ち主に出す。
**Senior Verdict [creative-director]**: 要修正（見せ方）。ルールの変更は不要。
Reviewed-Content-Hash: design/gdd/scoring-stars.md 3b50bdf9927c2761f73929f7745086844ae61c4c
Reviewed-Content-Hash: design/registry/entities.yaml dfeacb02917f751cb1dfd88cf490c7ec3d8d2d0f
Reviewed-Content-Hash: .claude/skills/design-review/SKILL.md 4dcc8b81162613c757144532f1b72708ab3ba27f
Reviewed-Content-Hash: design/gdd/game-concept.md 988d252ed123d92d1f216d7f3a0e95526c222ed6
