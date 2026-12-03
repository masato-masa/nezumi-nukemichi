// 手筋・ワールドの ことば（画面と audit で 共有）。
// 手筋 = 「その 手を 1 回も 使わない 勝ち方が ない」。ev は engine.ts の EV の 名前、min は 勝ち方すべての 最少回数の しきい値。
import type { EV } from './engine.ts';

export interface Tech {
  name: string;
  ev: keyof typeof EV;
  min: number;
  and?: { ev: keyof typeof EV; min: number }; // もうひとつの 条件（両方）
  look: string; // ヒント 1 段目の ことば
  because: string; // 2 段目の わけ
}
export const TECH: Record<string, Tech> = {
  matsu: { name: 'まつ', ev: 'WAIT', min: 1, look: '猫の 動きを 見て、通りすぎるのを まとう', because: 'その場で まつと 猫が とおりすぎる' },
  matsu2: { name: 'なんども まつ', ev: 'WAIT', min: 2, look: 'まつ タイミングが 2 回ある', because: 'ここでも まつ' },
  matsuhiki: { name: 'まって ひきかえす', ev: 'WAIT', min: 1, and: { ev: 'BACK', min: 1 }, look: 'まつことと もどることの りょうほう', because: 'もどって まってから すすむ' },
  tailmatsu: { name: 'ついて まつ', ev: 'TAIL', min: 1, and: { ev: 'WAIT', min: 1 }, look: 'しっぽに ついていく のと まつ のと', because: 'うしろに ついてから まつ' },
  hiki: { name: 'ひきかえす', ev: 'BACK', min: 1, look: 'ゴールから はなれる 一歩が ひつよう', because: 'もどって よける' },
  tail: { name: 'しっぽに ついていく', ev: 'TAIL', min: 1, look: 'はなれていく 猫の すぐ うしろを 見よう', because: '猫が 出た マスへ すぐ はいる' },
  lead: { name: 'ゆうどう', ev: 'LEAD', min: 1, look: 'おいかける 猫を かべの まわりへ 遠回りさせる', because: '猫が かべを まわる あいだに すすむ' },
  block: { name: 'ねこで ふさぐ', ev: 'BLOCK', min: 1, look: '猫どうしで 道を ふさがせる', because: '前の 猫が じゃまで 追えない' },
  edge: { name: 'しかくを ぬう', ev: 'EDGE', min: 2, look: '見張りの 目の すぐ となりを とおる', because: '見張りの 線の となりが あんぜん' },
  slow: { name: 'のろまを ぬける', ev: 'PASS', min: 1, look: 'やすんでいる のろまの よこを とおる', because: 'のろまが うごかない ターンに すれちがう' },
  hole: { name: 'あなを くぐる', ev: 'HOLE', min: 1, look: 'ネズミあなで ワープする', because: 'あなの 向こうへ ぬける' },
  cheese: { name: 'チーズで ねむらせる', ev: 'CHEESE', min: 1, look: 'ちいさな チーズを とって 猫を ねむらせる', because: '3 ターン ねむる あいだに すすむ' },
  sw: { name: 'スイッチを ふむ', ev: 'SWITCH', min: 1, look: 'スイッチで かべを かえる', because: 'かべが 開く（猫の 道も かわる）' },
};

export const WORLD_TEXT: { name: string; teach: string; kinds: string }[] = [
  { name: 'まわる ねこ', teach: '猫は 1 ターンに 1 マス ずつ 決まった 道を まわる。待っても ターンは すすむ', kinds: 'p' },
  { name: 'ふたりの ねこ', teach: '2 ひきの 巡回猫の すきまを ねらう', kinds: 'p' },
  { name: 'おってくる ねこ', teach: '追跡猫は ネズミへ いちばん 近い 道で 追ってくる。かべを まわらせよう', kinds: 'pc' },
  { name: 'みはりの ねこ', teach: '見張り猫は 動かない。向いた 方向の まっすぐ（かべまで）が 危険', kinds: 'pcg' },
  { name: 'のろまな ねこ', teach: '鈍足猫は 2 ターンに 1 回だけ 動く。休む ターンに すれちがう', kinds: 'pcgs' },
  { name: 'ねずみあな', teach: '同じ 色の あなの あいだを ネズミだけが ワープできる（猫は 通れない）', kinds: 'pcgsh' },
  { name: 'ちいさな チーズ', teach: 'ちいさな チーズを とると 猫が 3 ターン ねむる（見張りも 目を とじる）', kinds: 'pcgshC' },
  { name: 'スイッチの かべ', teach: 'スイッチを ふむと、しかけの かべが 開いたり 閉じたり。猫の 道も かわる', kinds: 'pcgshCX' },
];
