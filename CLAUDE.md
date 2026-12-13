# ねずみのぬけみち（nezumi-nukemichi）

猫の動きを読んでチーズへ抜ける、9×9 のターン制すれちがいパズル（巡回・追跡・見張り・鈍足の猫 4 種、ネズミ穴・チーズ・スイッチの仕掛け 3 種。全 40 面・8 ワールド）。仕様・検証は README.md。全アプリ共通の進め方は C:\claude\CLAUDE.md。

- ヘッダー・シート・ホームは shared-ui（`src/styles/shared/`・`src/ui/shared/` は生成物。直接編集しない）。
- ルールは `src/engine.ts`（実装 A）、探索は `src/solver.ts`。独立の検算は `scripts/bsolver.ts`（実装 B。engine/solver を読まずに README のルールから書いた）。
- 面は `npm run levels`（README の固定コマンド。8 ワールド並列 → combine）。設計図は `scripts/plan.ts`、候補は `scripts/gen-core.ts`（山登り）、選び方は `scripts/build-levels.ts`（動的計画法の重み）。パラメータを変えたら `npm test`（audit）を必ず流す。
- タッチ判定は純粋関数 `src/ui/touch.ts`。測定は `scripts/touch-sim.ts`（純粋）と `scripts/touch-audit.mjs`（ブラウザ）。
- 保存キーの接頭辞は `nezumi:`。公開は `npm run deploy`（gh-pages）。dev ポートは 5447。
- 2026-12-13 の見た目の見直しは `design/gamestudio-polish.md`（元の版はブランチ original-main / original-gh-pages）。
- 絵は ChatGPT 製の透明 PNG（`assets-src/`）を `npm run art`（`scripts/slice-art.mjs`）で `public/art/*.webp` に切り出したもの。`src/ui/art.ts` は <image> を並べるだけ（SVG で絵を描き直さない）。アイコンは `npm run icons`。
