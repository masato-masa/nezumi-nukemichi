# Review Log: hint-system.md

## Review — 2026-12-13 — Verdict: NEEDS REVISION
Review mode: full · Workflow: full
Scope signal: M
Specialists: game-designer, systems-designer, ux-designer, lead-programmer（Web のエンジン担当）, qa-lead, creative-director（Agent ツールなし。役割の観点で同一セッション内）
Blocking items: 2 | Recommended: 4
Summary: 答えが必ず最短の解に乗る点は堅い。一方で「1 段目は考え方だけ渡す」という推定の意図に、実装が届いていない。1 段目の枠はいつもネズミのまわり 5×5 で、小さい盤ではほぼ盤全体を囲み、何も絞れない。さらに 14 秒で消えたあと同じ局面で押し直すと、もう 1 回数えられて★が減る。どちらもルール（★の付け方）を変えずに直せる。
Prior verdict resolved: First review
Findings:
- [BLOCKING] Detailed Design: 14 秒の自動消去のあと、同じ局面で押し直すと再び数える。ゆっくり考える人ほど★が減り、★の意味（自力で解けたか）とずれる。表示を次に動くまで残す（または同じ局面なら数えずに再表示する）ことを決める [game-designer]
- [BLOCKING] Detailed Design: 1 段目の「見る範囲」が手筋と無関係な固定の 5×5。W1・W2 の 5×5 盤ではほぼ全体。「どこを見ればいいか」を伝えるなら、答えの手に関わる猫（LEAD・BLOCK・TAIL・PASS の相手、EDGE の見張り）とマスだけを囲む [ux-designer]
- [RECOMMENDED] Edge Cases: 「詰んでいる」の案内も 1 回に数える。もどすを促すだけの案内で★が減るのは厳しい（数え方の変更 = ルール側、持ち主の承認） [game-designer]
- [RECOMMENDED] Formulas: 1 段目の手筋名が「答えの手のしるし」から選ばれ、ふだんのメッセージの面の手筋名と食い違うことがある [creative-director]
- [RECOMMENDED] Tuning Knobs: 探索を主スレッドで毎回やり直す。Web Worker に移すか、面ごとに一度だけ全状態を探索して以後は表を引く（8-5 で 73,703 状態） [lead-programmer]
- [RECOMMENDED] Acceptance Criteria: 「1 秒以内」の基準は実機で未計測。計測手順（端末・面・回数）を書く [qa-lead]

### 詳細

**Completeness**: 8/8。
**Dependency Graph**: ✓ core-rules.md、✓ cats.md、✓ gimmicks.md、✓ progression-worlds.md、✓ scoring-stars.md、✓ ui-screens.md。
**Registry Values**: レジストリは空。★の式（0 → 3、1〜2 → 2、3 以上 → 1）を scoring-stars.md と照合し一致。状態数 73,703 を core-rules.md と照合し一致。
**Required Before Implementation**: 上の BLOCKING 2 件（どちらも表示側の変更で、★の付け方は変わらない）。
**Specialist Disagreements**: systems-designer は「2 段目が無料なので、1 段目を絞っても実際は 2 段目まで見る人が多く、効果は小さい」。ux-designer は「1 段目で気づける人を増やすのが★3 への近道で、効果は大きい」。持ち主が判断。
**Senior Verdict [creative-director]**: 要修正。ヒントは「自分で気づけた」気持ちを守る装置のはずなのに、今は答えの手前の情報が薄く、時間で数えなおす。ルールに触れずに直せるので優先度は高い。
Reviewed-Content-Hash: design/gdd/hint-system.md 6fef0543b1e484de0e997170ec9b86c456af2475
Reviewed-Content-Hash: design/registry/entities.yaml dfeacb02917f751cb1dfd88cf490c7ec3d8d2d0f
Reviewed-Content-Hash: .claude/skills/design-review/SKILL.md 4dcc8b81162613c757144532f1b72708ab3ba27f
Reviewed-Content-Hash: design/gdd/game-concept.md 988d252ed123d92d1f216d7f3a0e95526c222ed6
