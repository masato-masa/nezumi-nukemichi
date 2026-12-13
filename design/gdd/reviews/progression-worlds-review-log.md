# Review Log: progression-worlds.md

## Review — 2026-12-13 — Verdict: NEEDS REVISION
Review mode: full · Workflow: full
Scope signal: L
Specialists: game-designer, level-designer, systems-designer, economy-designer, qa-lead, creative-director（Agent ツールなし。役割の観点で同一セッション内）
Blocking items: 2 | Recommended: 4
Summary: ワールドの構成（1 面目で要素を 1 つ教え、2〜5 面目で手筋）と難しさの単調な上昇は audit で守られている。しかし面の中身に重なりがある。3-2・3-3・3-4 は盤が 1〜3 マス違うだけで最短の手順がまったく同じ（ULUUUURRRR）、3-5 はその手順に 1 手足しただけ。4-3/4-4、5-2/5-4（盤は同一）、8-3/8-4 も同じ手順。しかも同じ手順の面に別々の手筋名が付いている。柱 2（近道は罠）と「発見」の体験を弱める。
Prior verdict resolved: First review
Findings:
- [BLOCKING] Detailed Design（面の中身）: 同じワールドで最短の手順が同一の面が 4 組以上ある。面の作り直し（`build-levels.ts` に重複を避ける条件）を持ち主に諮る。面・最短手数・★に関わるので承認が要る [level-designer]
- [BLOCKING] Detailed Design（手筋の表示）: 同じ手順の面（3-2「猫でふさぐ」・3-3「ひきかえす」・3-4「ゆうどう」）に違う手筋名が出る。どの手筋も必要条件は満たしているが、プレイヤーには「同じ問題に違う名前」に見える。面を作り直すまでの間、手筋名の出し方を決める [game-designer]
- [RECOMMENDED] Edge Cases: 40 面目のあとに締めくくり（全クリアの画面か、クリアカードの特別な一言）がない [creative-director]
- [RECOMMENDED] Tuning Knobs: W8 は面の中の上がりが急（8-1 の 6.32 → 8-5 の 8.75、+2.43。設計図の目安は +0.8）、平均は目安 8.2 に対して 7.89 [systems-designer]
- [RECOMMENDED] Edge Cases: W6〜W8 の後半にワールドのしかけが要らない面（6-3、7-3、7-5、8-5） [level-designer]
- [RECOMMENDED] Dependencies: README の世界表（最短 12〜23 手など）は 2026-12-05 の作り直し前の数字。現状に合わせる [qa-lead]

### 詳細

**Completeness**: 8/8。
**Dependency Graph**: ✓ core-rules.md、✓ cats.md、✓ gimmicks.md、✓ hint-system.md、✓ scoring-stars.md、✓ ui-screens.md。
**Registry Values**: レジストリは空。猫の数・盤の大きさ・最短手数を cats.md・balance 報告と照合し一致。
**Required Before Implementation**: 上の BLOCKING 2 件（どちらも持ち主の承認事項）。
**Specialist Disagreements**: systems-designer は「重なりは山登りの探索が同じ良い盤に収束した結果。audit の条件はすべて満たしているので、品質の問題ではなく多様性の条件が足りないだけ」。level-designer は「プレイヤーから見れば同じ面の繰り返しで、明確な欠陥」。どちらも作り直しの方向では一致。
**Senior Verdict [creative-director]**: 要修正。仕組みは良いが、40 面のうち実質的に重なっている面が 8 面ほどある。ルールではなく面の問題なので、持ち主の承認を得て `npm run levels` を重複除けの条件つきで回し直すのが筋。
Reviewed-Content-Hash: design/gdd/progression-worlds.md 9eb1f16076000c23c54b2aacb86fce11095c1fc7
Reviewed-Content-Hash: design/registry/entities.yaml dfeacb02917f751cb1dfd88cf490c7ec3d8d2d0f
Reviewed-Content-Hash: .claude/skills/design-review/SKILL.md 4dcc8b81162613c757144532f1b72708ab3ba27f
Reviewed-Content-Hash: design/gdd/game-concept.md 988d252ed123d92d1f216d7f3a0e95526c222ed6
