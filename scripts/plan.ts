// 設計図: 8 ワールド × 5 面。各ワールドの 1 面目は 新しい 要素を 1 つだけ（その要素なしでは 解けない）、2〜5 面目は 手筋。
import { TECH, WORLD_TEXT } from '../src/texts.ts';
import type { Params } from './gen-core.ts';
export { TECH, WORLD_TEXT };

export interface WorldPlan {
  params: Params;
  slots: string[]; // 1〜5 面目の 手筋（TECH の キー）。1 面目は その ワールドの 要素
  Dlo: number; // 最短手数の 範囲
  Dhi: number;
  diff: number; // 5 面の でたらめ難度（-log10 成功率）の めやす（平均）
  slope: number; // 1 面目 → 5 面目の 上がり
}
// 盤は「遊べる はんい（box = たて×よこ）」だけを 見せる（NN-7）。外側は ぜんぶ かべ。後半ほど 広く、猫も ふえる（NN-8）。
const base = { walls: [4, 8] as [number, number], dmin: 7, dmax: 10, holes: 0, cheese: 0, gate: false, box: [6, 6] as [number, number] };
export const PLAN: WorldPlan[] = [
  { params: { ...base, box: [5, 5], walls: [3, 6], dmin: 6, dmax: 8, cats: [['p']] }, slots: ['matsu', 'hiki', 'tail', 'matsuhiki', 'tailmatsu'], Dlo: 7, Dhi: 12, diff: 1.5, slope: 0.8 },
  { params: { ...base, box: [5, 6], walls: [3, 7], dmin: 7, dmax: 9, cats: [['p', 'p']] }, slots: ['matsu', 'matsu2', 'tail', 'hiki', 'matsu2'], Dlo: 8, Dhi: 13, diff: 3.0, slope: 0.8 },
  { params: { ...base, box: [6, 6], cats: [['c'], ['c', 'p'], ['c', 'c']] }, slots: ['lead', 'block', 'hiki', 'lead', 'block'], Dlo: 8, Dhi: 14, diff: 4.2, slope: 0.8 },
  { params: { ...base, box: [6, 6], cats: [['g', 'c'], ['g', 'g', 'c'], ['g', 'p', 'c']] }, slots: ['edge', 'matsu', 'hiki', 'edge', 'lead'], Dlo: 9, Dhi: 15, diff: 5.1, slope: 0.8 },
  { params: { ...base, box: [6, 7], walls: [5, 9], dmin: 8, dmax: 11, cats: [['s', 'c', 'p'], ['s', 'g', 'c'], ['s', 'p', 'c']] }, slots: ['slow', 'matsu', 'lead', 'slow', 'hiki'], Dlo: 10, Dhi: 16, diff: 5.9, slope: 0.8 },
  { params: { ...base, box: [7, 7], walls: [6, 11], dmin: 8, dmax: 12, holes: 1, cats: [['c', 'p', 'g'], ['c', 's', 'p'], ['g', 'c', 's']] }, slots: ['hole', 'hiki', 'matsu', 'hole', 'lead'], Dlo: 10, Dhi: 17, diff: 6.6, slope: 0.8 },
  { params: { ...base, box: [7, 7], walls: [6, 11], dmin: 8, dmax: 12, cheese: 1, cats: [['c', 'p', 'g'], ['c', 'g', 's'], ['c', 's', 'p'], ['c', 'c', 'p']] }, slots: ['cheese', 'matsu', 'hiki', 'cheese', 'lead'], Dlo: 10, Dhi: 18, diff: 7.4, slope: 0.8 },
  { params: { ...base, box: [7, 7], walls: [6, 11], dmin: 8, dmax: 12, gate: true, cats: [['c', 'p', 'g'], ['c', 'g', 's'], ['c', 'c', 'p', 's'], ['c', 'c', 'p']] }, slots: ['sw', 'hiki', 'matsu', 'sw', 'lead'], Dlo: 11, Dhi: 19, diff: 8.2, slope: 0.8 },
];
