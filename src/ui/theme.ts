// ワールドごとの部屋（見た目だけ。ゲームの仕組みには関係しない）。design/gamestudio-polish.md
// a / b = 床の市松の 2 色、line = マスの線、frame = 盤の木わく、bg = 画面の地の色
export interface Room {
  name: string;
  a: string;
  b: string;
  line: string;
  frame: string;
  bg: string;
}

export const ROOMS: Room[] = [
  { name: 'だいどころ', a: '#fbf5ea', b: '#f1e6d2', line: '#e3d3b8', frame: '#c99a6b', bg: '#f7f1e6' },
  { name: 'いま', a: '#f8ecd8', b: '#efdcbf', line: '#e0c8a3', frame: '#b98557', bg: '#f6eee2' },
  { name: 'ろうか', a: '#f3e5cf', b: '#e8d5b6', line: '#d8c09b', frame: '#a8774c', bg: '#f3ece1' },
  { name: 'しょさい', a: '#eef1e3', b: '#e1e8d0', line: '#cfd8b9', frame: '#8f7a5a', bg: '#f0f1e8' },
  { name: 'にわ', a: '#eaf3dc', b: '#dbeac6', line: '#c6daa9', frame: '#8a9a5b', bg: '#eef4e6' },
  { name: 'ゆかした', a: '#f2e6d6', b: '#e6d5bf', line: '#d4bea0', frame: '#8c6b4f', bg: '#f1ebe3' },
  { name: 'しょくりょうこ', a: '#fbf0d9', b: '#f2e0bb', line: '#e3cb9c', frame: '#b8864a', bg: '#f8f0e1' },
  { name: 'やねうら', a: '#efebf6', b: '#e3ddf0', line: '#d0c8e4', frame: '#7d6a9c', bg: '#f0edf5' },
];

/** 各ワールドの 1 面目で 新しく出てくるもの（紹介カード用）。kind は art.ts の pieceSvg の種類 */
export const INTRO: { kind: string; title: string; text: string }[] = [
  { kind: 'p', title: 'じゅんかい猫', text: '点線の道を 1 ターンに 1 マスずつ回る。ネズミが動いても「まつ」でも、猫は動く。' },
  { kind: 'p', title: '猫がふたり', text: '2 ひきの じゅんかい猫。両方の動きを見て、すきまを ぬけよう。' },
  { kind: 'c', title: 'おいかけ猫', text: 'ネズミへ いちばん近い道で 追ってくる。壁の向こうへ 回らせると時間がかせげる。' },
  { kind: 'g', title: 'みはり猫', text: '動かないが、向いた方向のまっすぐ（壁まで）が 赤い危険マス。入ると見つかる。' },
  { kind: 's', title: 'のろま猫', text: '2 ターンに 1 回だけ 追ってくる。「…」の休んでいるターンに すれちがおう。' },
  { kind: 'h', title: 'ネズミあな', text: '同じ色の あなへ ワープできる。猫は通れない。' },
  { kind: 'C', title: 'ちいさなチーズ', text: '取ると 猫が 3 ターン ねむる。ねむっている間は みはり猫も 目を閉じる。' },
  { kind: 'X', title: 'スイッチ', text: '踏むたびに しかけの壁が 開いたり閉じたりする。猫の道も かわる。' },
];
