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
  matsu: { name: 'まつ', ev: 'WAIT', min: 1, look: '猫の動きを見て、通りすぎるのを待とう', because: 'その場で待つと、猫が先に通りすぎる' },
  matsu2: { name: '何度も待つ', ev: 'WAIT', min: 2, look: '待つタイミングが 2 回ある', because: 'ここでも待つ' },
  matsuhiki: { name: '待って引き返す', ev: 'WAIT', min: 1, and: { ev: 'BACK', min: 1 }, look: '待つことと戻ることの両方が要る', because: '戻って待ってから進む' },
  tailmatsu: { name: 'ついて待つ', ev: 'TAIL', min: 1, and: { ev: 'WAIT', min: 1 }, look: '猫の後ろについていくのと、待つのと', because: '後ろについてから待つ' },
  hiki: { name: '引き返す', ev: 'BACK', min: 1, look: 'ゴールから離れる一歩が要る', because: '戻ってよける' },
  tail: { name: 'しっぽについていく', ev: 'TAIL', min: 1, look: '離れていく猫のすぐ後ろを見よう', because: '猫が出たマスへすぐ入る' },
  lead: { name: '誘導', ev: 'LEAD', min: 1, look: '追いかけ猫を壁の周りへ遠回りさせる', because: '猫が壁を回るあいだに進む' },
  block: { name: '猫でふさぐ', ev: 'BLOCK', min: 1, look: '猫どうしで道をふさがせる', because: '前の猫が邪魔で追ってこられない' },
  edge: { name: '死角をぬう', ev: 'EDGE', min: 2, look: '見張りの線のすぐ隣を通る', because: '見張りの線の隣は安全' },
  slow: { name: 'のろまを抜ける', ev: 'PASS', min: 1, look: '休んでいるのろま猫の横を通る', because: 'のろま猫が動かないターンにすれちがう' },
  hole: { name: '穴をくぐる', ev: 'HOLE', min: 1, look: 'ネズミ穴でワープする', because: '穴の向こうへ抜ける' },
  cheese: { name: 'チーズで眠らせる', ev: 'CHEESE', min: 1, look: '小さなチーズを取って猫を眠らせる', because: '3 ターン眠るあいだに進む' },
  sw: { name: 'スイッチを踏む', ev: 'SWITCH', min: 1, look: 'スイッチで壁を変える', because: '壁が開く（猫の道も変わる）' },
};

export const WORLD_TEXT: { name: string; teach: string; kinds: string }[] = [
  { name: '回る猫', teach: 'スワイプかタップでネズミを 1 マス動かそう。猫も 1 ターンに 1 マス、点線の道を回る', kinds: 'p' },
  { name: '2 匹の猫', teach: '2 匹の巡回猫のすきまをねらう', kinds: 'p' },
  { name: '追いかけてくる猫', teach: '追いかけ猫はネズミへいちばん近い道で追ってくる。壁を回らせよう', kinds: 'pc' },
  { name: '見張りの猫', teach: '見張り猫は動かない。向いた方向のまっすぐ（壁まで）が危険', kinds: 'pcg' },
  { name: 'のろまな猫', teach: 'のろま猫は 2 ターンに 1 回だけ動く。休むターンにすれちがおう', kinds: 'pcgs' },
  { name: 'ネズミ穴', teach: '同じ色の穴のあいだをネズミだけがワープできる（猫は通れない）', kinds: 'pcgsh' },
  { name: '小さなチーズ', teach: '小さなチーズを取ると猫が 3 ターン眠る（見張り猫も目を閉じる）', kinds: 'pcgshC' },
  { name: 'スイッチの壁', teach: 'スイッチを踏むと、しかけの壁が開いたり閉じたりする。猫の道も変わる', kinds: 'pcgshCX' },
];
