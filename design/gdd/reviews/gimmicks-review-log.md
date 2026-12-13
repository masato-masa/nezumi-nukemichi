# Review Log: gimmicks.md

## Review — 2026-12-13 — Verdict: APPROVED
Review mode: full · Workflow: full
Scope signal: S
Specialists: game-designer, systems-designer, level-designer, qa-lead, creative-director（Agent ツールなし。役割の観点で同一セッション内）
Blocking items: 0 | Recommended: 4
Summary: 3 つのしかけの処理順と、猫・見張りへの影響が正確に書けている。気になるのは伝え方とレベル側の使い方: 「穴の上は追跡猫から安全」が説明されていない、眠りの残り表示が紹介カードの「3 ターン」と数字が合わない、後半の面でワールドのしかけが解に要らない面がある。
Prior verdict resolved: First review
Findings:
- [RECOMMENDED] Edge Cases: 「穴の上は追跡猫から安全」を意図した手筋として認めるなら、紹介カードか遊び方に一言足す [game-designer]
- [RECOMMENDED] Formulas: チーズを取った直後の札は「ねむりあと 2」。紹介カードは「3 ターン ねむる」。取った直後は「ねむりあと 3」と見せるか、文言を「あと 2 手は猫が動かない」にそろえる（表示だけ） [ux-designer 観点]
- [RECOMMENDED] Edge Cases: スイッチの切り替えが拒まれたときの合図がない。40 面では起きないので、今は記録だけ [systems-designer]
- [RECOMMENDED] Dependencies: 6-3・7-3・7-5・8-5 はそのワールドのしかけが解に要らない。最終面 8-5 がスイッチなしで解けるのは、ワールドの締めとして弱い（面の変更 = 承認が要る） [level-designer]

### 詳細

**Completeness**: 8/8。
**Dependency Graph**: ✓ core-rules.md、✓ cats.md、✓ hint-system.md、✓ ui-screens.md、✓ progression-worlds.md。
**Registry Values**: レジストリは空。SLEEP = 3 を core-rules.md・hint-system.md・ui-screens.md と照合し一致。
**Required Before Implementation**: なし。
**Specialist Disagreements**: level-designer は「8-5 はスイッチ必須にすべき」、game-designer は「最終面は総合問題なので、しかけを使わない解があっても良い」。持ち主の判断に回す。
**Senior Verdict [creative-director]**: 承認。表示と文言の小さな調整を推奨。
Reviewed-Content-Hash: design/gdd/gimmicks.md 7d7acb4d5518b3e5561dfa459183698f3983e7dc
Reviewed-Content-Hash: design/registry/entities.yaml dfeacb02917f751cb1dfd88cf490c7ec3d8d2d0f
Reviewed-Content-Hash: .claude/skills/design-review/SKILL.md 4dcc8b81162613c757144532f1b72708ab3ba27f
Reviewed-Content-Hash: design/gdd/game-concept.md 988d252ed123d92d1f216d7f3a0e95526c222ed6
