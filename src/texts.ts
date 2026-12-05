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
  matsu: { name: 'まつ', ev: 'WAIT', min: 1, look: '猫の動きを見て、通りすぎるのをまとう', because: 'その場でまつと猫がとおりすぎる' },
  matsu2: { name: 'なんどもまつ', ev: 'WAIT', min: 2, look: 'まつタイミングが 2 回ある', because: 'ここでもまつ' },
  matsuhiki: { name: 'まってひきかえす', ev: 'WAIT', min: 1, and: { ev: 'BACK', min: 1 }, look: 'まつことともどることのりょうほう', because: 'もどってまってから進む' },
  tailmatsu: { name: 'ついてまつ', ev: 'TAIL', min: 1, and: { ev: 'WAIT', min: 1 }, look: 'しっぽについていくのとまつのと', because: '後ろについてからまつ' },
  hiki: { name: 'ひきかえす', ev: 'BACK', min: 1, look: 'ゴールからはなれる一歩がひつよう', because: 'もどってよける' },
  tail: { name: 'しっぽについていく', ev: 'TAIL', min: 1, look: 'はなれていく猫のすぐうしろを見よう', because: '猫が出たマスへすぐはいる' },
  lead: { name: 'ゆうどう', ev: 'LEAD', min: 1, look: 'おいかける猫を壁の周りへ遠回りさせる', because: '猫が壁を回るあいだに進む' },
  block: { name: '猫でふさぐ', ev: 'BLOCK', min: 1, look: '猫どうしで道をふさがせる', because: '前の猫が邪魔で追えない' },
  edge: { name: '四角をぬう', ev: 'EDGE', min: 2, look: '見張りの目のすぐ隣をとおる', because: '見張りの線の隣があんぜん' },
  slow: { name: 'のろまを抜ける', ev: 'PASS', min: 1, look: 'やすんでいるのろまの横をとおる', because: 'のろまが動かないターンにすれ違う' },
  hole: { name: '穴をくぐる', ev: 'HOLE', min: 1, look: 'ネズミあなでワープする', because: '穴の向こうへ抜ける' },
  cheese: { name: 'チーズで眠らせる', ev: 'CHEESE', min: 1, look: '小さなチーズをとって猫を眠らせる', because: '3 ターン眠るあいだに進む' },
  sw: { name: 'スイッチをふむ', ev: 'SWITCH', min: 1, look: 'スイッチで壁を変える', because: '壁が開く（猫の道もかわる）' },
};

export const WORLD_TEXT: { name: string; teach: string; kinds: string }[] = [
  { name: '回る猫', teach: '猫は 1 ターンに 1 マスずつ決まった道を回る。待ってもターンは進む', kinds: 'p' },
  { name: 'ふたりの猫', teach: '2 ひきの巡回猫のすきまをねらう', kinds: 'p' },
  { name: 'おってくる猫', teach: '追跡猫はネズミへ一番近い道で追ってくる。壁をまわらせよう', kinds: 'pc' },
  { name: 'みはりの猫', teach: '見張り猫は動かない。向いた方向のまっすぐ（壁まで）が危険', kinds: 'pcg' },
  { name: 'のろまな猫', teach: '鈍足猫は 2 ターンに 1 回だけ動く。休むターンにすれ違う', kinds: 'pcgs' },
  { name: 'ねずみあな', teach: '同じ色の穴のあいだをネズミだけがワープできる（猫は通れない）', kinds: 'pcgsh' },
  { name: '小さなチーズ', teach: '小さなチーズをとると猫が 3 ターン眠る（見張りも目を閉じる）', kinds: 'pcgshC' },
  { name: 'スイッチの壁', teach: 'スイッチをふむと、しかけの壁が開いたり閉じたり。猫の道もかわる', kinds: 'pcgshCX' },
];
