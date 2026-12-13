# Systems Index: ねずみのぬけみち

> **Status**: Under Review
> **Created**: 2026-12-13
> **Last Updated**: 2026-12-13
> **Source Concept**: design/gdd/game-concept.md

> **Reverse-documented from implementation** — `/reverse-document design src`（commit `b1597be`）で、公開済みのコードから起こした一覧。
> ゲームはすでに完成・公開済み（stage: Polish）。各 GDD は「今のコードがどう動くか」の記録で、意図の確認は持ち主待ち。

---

## Overview

9×9（見せるのは 5×5〜7×7）の盤で、ネズミが 1 手動くたびに猫が全員 1 手動く決定的なパズル。土台はターン進行と勝ち負け（core-rules）で、その上に猫 4 種（cats）としかけ 3 種（gimmicks）が乗る。プレイヤーを支える仕組みとして 2 段のヒント（hint-system）、手数と★（scoring-stars）、8 ワールド 40 面の一本道（progression-worlds）、タップ・スワイプの判定（input-touch）があり、いちばん外側に画面・表示・音（ui-screens）がある。

---

## Systems Enumeration

| # | System Name | Category | Priority | Status | Design Doc | Depends On |
|---|---|---|---|---|---|---|
| 1 | ターン進行と勝ち負け | Core | MVP | Approved | design/gdd/core-rules.md | — |
| 2 | 猫 4 種の動き | Gameplay | MVP | Approved | design/gdd/cats.md | 1, 3 |
| 3 | しかけ 3 種 | Gameplay | Vertical Slice | Approved | design/gdd/gimmicks.md | 1, 2 |
| 4 | ヒント | Meta | MVP | Needs Revision | design/gdd/hint-system.md | 1, 2, 3, 6 |
| 5 | 手数・★・記録 | Progression | MVP | Needs Revision | design/gdd/scoring-stars.md | 1, 4, 6 |
| 6 | ワールドと面の進み方 | Progression | MVP | Needs Revision | design/gdd/progression-worlds.md | 1, 2, 3, 5 |
| 7 | 入力（タップ・スワイプ・キー） | Core | MVP | Approved | design/gdd/input-touch.md | 1, 8 |
| 8 | 画面・表示・音 | UI | MVP | Needs Revision | design/gdd/ui-screens.md | 1〜7 |

Status は 2026-12-13 の `/design-review`（full）の結果。レビューの記録は `design/gdd/reviews/`。

---

## Categories

| Category | このゲームでの中身 |
|---|---|
| **Core** | ターン進行、入力 |
| **Gameplay** | 猫、しかけ |
| **Progression** | ★と記録、ワールドと面 |
| **UI** | 画面、盤の描き方、音 |
| **Meta** | ヒント |

---

## Priority Tiers

すべて実装済み。MVP = ゲームとして成り立つのに要るもの、Vertical Slice = 後半ワールドで加わるもの。

---

## Dependency Map

### Foundation Layer (no dependencies)

1. ターン進行と勝ち負け — すべての仕組みが 1 ターンの定義に従う。

### Core Layer (depends on foundation)

1. 猫 4 種の動き — depends on: ターン進行
2. しかけ 3 種 — depends on: ターン進行、猫
3. 入力 — depends on: ターン進行

### Feature Layer (depends on core)

1. ヒント — depends on: ターン進行、猫、しかけ、ワールド（手筋）
2. 手数・★・記録 — depends on: ターン進行、ヒント
3. ワールドと面の進み方 — depends on: 猫、しかけ、★と記録

### Presentation Layer (depends on features)

1. 画面・表示・音 — depends on: すべて

---

## Related Reports

- バランス: `design/balance/balance-check-levels-2026-12-13.md`
- 以前の見直し: `design/gamestudio-polish.md`
