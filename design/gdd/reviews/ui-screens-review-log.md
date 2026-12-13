# Review Log: ui-screens.md

## Review — 2026-12-13 — Verdict: NEEDS REVISION
Review mode: full · Workflow: full
Scope signal: M
Specialists: ux-designer, game-designer, audio-director, accessibility-specialist, writer, qa-lead, creative-director（Agent ツールなし。役割の観点で同一セッション内）
Blocking items: 2 | Recommended: 5
Summary: 盤の見せ方（予告・危険マス・足あと・部屋）は柱 1 をよく支えている。一方で、プレイヤーに伝える文言が足りず、そろっていない。遊び方シートに失敗の 3 条件（特にすれちがい）・操作・★の付け方がない。猫の呼び名が 3 通り、紹介カードは分かち書き、ひらがなが多く CLAUDE.md の決まりに反する。効果音が合成音で、持ち主の好み（CLAUDE.md）に反する。
Prior verdict resolved: First review
Findings:
- [BLOCKING] Detailed Design（遊び方シート）: 失敗の 3 条件（同じマス・すれちがい・見張りの線）、隣り合うのは安全、追跡猫の矢印は「待った場合」、操作、★の付け方を書く。今はどれもない [game-designer]
- [BLOCKING] Edge Cases（文言）: 猫の呼び名を 1 つにそろえ、分かち書きをなくし、漢字まじりに直す（CLAUDE.md の決まり）。「四角をぬう」は「死角をぬう」と思われる [writer]
- [RECOMMENDED] Detailed Design: 効果音を合成音から録音・生成した素材に置き換える（CLAUDE.md: 合成音の素材は持ち主が好まない）。BGM の有無も決める [audio-director]
- [RECOMMENDED] Edge Cases: 40 面目のクリアに締めくくりを出す [creative-director]
- [RECOMMENDED] Edge Cases: 公開版のホームに「テスト用」（全ステージ開放・記録を全部消す）が出ている。にゃんどく・shared-ui と方針を合わせて隠すか決める [qa-lead]
- [RECOMMENDED] Accessibility: 盤の読み上げ名は固定の一文だけ。失敗・クリア・猫の位置は aria-live のメッセージで伝わるが、盤の状態（ネズミの位置・動ける向き）は伝わらない。少なくとも「ネズミの行・列、動ける向き」を読み上げ名に入れる [accessibility-specialist]
- [RECOMMENDED] Detailed Design: 記録した★・最短を見せる場所（scoring-stars.md の BLOCKING と同じ） [ux-designer]

### 詳細

**Completeness**: 8/8。
**Dependency Graph**: ✓ core-rules.md、✓ cats.md、✓ gimmicks.md、✓ hint-system.md、✓ scoring-stars.md、✓ progression-worlds.md、✓ input-touch.md。
**Registry Values**: レジストリは空。ヒントの自動消去 14,000ms、1 マス 22〜80px を hint-system.md・input-touch.md と照合し一致。
**Required Before Implementation**: 上の BLOCKING 2 件（どちらも文言のみ。ルールは変わらない）。
**Specialist Disagreements**: writer は「技の名前（ゆうどう・しっぽについていく）は子ども向けの柔らかさを残してひらがなのままでよい」、CLAUDE.md の決まり（漢字まじり）を優先する立場の qa-lead と分かれる。技の名前は固有の名前として残し、説明文だけ漢字まじりにする折衷を推奨。持ち主が判断。
**Senior Verdict [creative-director]**: 要修正。どれもルールに触れずに直せる。遊び方シートの不足は「負けは必ず読み違い」という柱を直接損なうので最優先。
Reviewed-Content-Hash: design/gdd/ui-screens.md f01a0596982a245111aa89b535f21e547b5b289a
Reviewed-Content-Hash: design/registry/entities.yaml dfeacb02917f751cb1dfd88cf490c7ec3d8d2d0f
Reviewed-Content-Hash: .claude/skills/design-review/SKILL.md 4dcc8b81162613c757144532f1b72708ab3ba27f
Reviewed-Content-Hash: design/gdd/game-concept.md 988d252ed123d92d1f216d7f3a0e95526c222ed6
