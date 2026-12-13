# ねずみのぬけみち（nezumi-nukemichi）

猫の動きを読んでチーズへ抜ける、9×9 のターン制すれちがいパズル（巡回・追跡・見張り・鈍足の猫 4 種、ネズミ穴・チーズ・スイッチの仕掛け 3 種。全 40 面・8 ワールド）。仕様・検証は README.md。全アプリ共通の進め方は C:\claude\CLAUDE.md。

- ヘッダー・シート・ホームは shared-ui（`src/styles/shared/`・`src/ui/shared/` は生成物。直接編集しない）。
- ルールは `src/engine.ts`（実装 A）、探索は `src/solver.ts`。独立の検算は `scripts/bsolver.ts`（実装 B。engine/solver を読まずに README のルールから書いた）。
- 面は `npm run levels`（README の固定コマンド。8 ワールド並列 → combine）。設計図は `scripts/plan.ts`、候補は `scripts/gen-core.ts`（山登り）、選び方は `scripts/build-levels.ts`（動的計画法の重み）。パラメータを変えたら `npm test`（audit）を必ず流す。
- タッチ判定は純粋関数 `src/ui/touch.ts`。測定は `scripts/touch-sim.ts`（純粋）と `scripts/touch-audit.mjs`（ブラウザ）。
- 保存キーの接頭辞は `nezumi:`。公開は `npm run deploy`（gh-pages）。dev ポートは 5447。
- 2026-12-13 の見た目の見直しは `design/gamestudio-polish.md`（元の版はブランチ original-main / original-gh-pages）。
- 絵は ChatGPT 製の透明 PNG（`assets-src/`）を `npm run art`（`scripts/slice-art.mjs`）で `public/art/*.webp` に切り出したもの。`src/ui/art.ts` は <image> を並べるだけ（SVG で絵を描き直さない）。アイコンは `npm run icons`。

## このゲームの決まりごと（Game Studios より優先）

- 公開: https://masato-masa.github.io/nezumi-nukemichi/ （`npm run deploy` で gh-pages へ）。直したら確認を待たずに公開まで行う。持ち主は公開ページで遊んで確かめる。
- ゲーム棚（masato-masa/all-game）に載っている。タイトル・説明・絵が変わったら棚の項目も合わせる。
- パズルなので、画面の作り（ホーム・ステージ選択のポップアップ・ボタン・素材）は ニャンドク（masato-masa/nyandoku）と masato-masa/shared-ui に合わせる。`src/styles/shared/` と `src/ui/shared/` はその写し。
- 規則（ネズミ 1 手 → 猫が番号順に 1 手・失敗の条件・猫 4 種と仕掛け 3 種の動き）を変えるときは、必ず持ち主に聞く。40 面・最短手数・★ の付け方も同じ。
- 絵と音は今あるものを使う（絵は ChatGPT 製、`public/art/`）。コードで描いた絵や合成音の素材は持ち主が好まない。新しい絵が要るときは /art-bible と /asset-spec で仕様を書き、絵は ChatGPT で作る。
- 画面の文言は漢字まじりの普通の日本語。分かち書きにしない。
- 直したら `npm test`（audit: 2 実装の一致）と `npm run build` を通す。スマホ幅（390×844 と 320×568）で見て確かめる。
- コミットは日本語で、何を変えたかが分かる一行。

---

# Claude Code Game Studios -- Game Studio Agent Architecture

Indie game development managed through 49 coordinated Claude Code subagents.
Each agent owns a specific domain, enforcing separation of concerns and quality.

## Technology Stack

- **Engine**: Web (Vite ^7.0.0)
- **Language**: TypeScript
- **Version Control**: Git with trunk-based development
- **Build System**: Vite — `npm run build` (the project's own scripts; no single-file build)
- **Asset Pipeline**: the project's own, as it is（ChatGPT 製の透明 PNG を `npm run art` で `public/art/*.webp` に切り出す。`assets-src/` は gitignore）

> **Note**: Engine-specialist agents exist for Godot, Unity, and Unreal with
> dedicated sub-specialists. Use the set matching your engine.

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) write
     @docs/engine-reference/<engine>/VERSION.md here for the chosen engine. Skills
     that need the pinned version read that file on demand either way. -->
@docs/engine-reference/web/VERSION.md


## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

`.claude/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using Write/Edit tools
  (exempt: `active.md` appends, agent memory, a subagent's new file at the path
  its orchestrating skill named; see `.claude/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- Started outside this file's folder? Warn first: hooks, deny rules and the
  ask-first mode load only when Claude Code starts here

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Say "make me a game" (`/prototype`), or run `/start` to begin
> the guided onboarding flow.

## Coding Standards

@.claude/docs/coding-standards.md

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
