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
const base = { walls: [14, 24] as [number, number], dmin: 9, dmax: 17, holes: 0, cheese: 0, gate: false };
export const PLAN: WorldPlan[] = [
  { params: { ...base, walls: [30, 40], cats: [['p']] }, slots: ['matsu', 'hiki', 'tail', 'matsuhiki', 'tailmatsu'], Dlo: 11, Dhi: 17, diff: 1.5, slope: 0.8 },
  { params: { ...base, walls: [30, 40], cats: [['p', 'p']] }, slots: ['matsu', 'matsu2', 'tail', 'hiki', 'matsu2'], Dlo: 12, Dhi: 19, diff: 3.0, slope: 0.8 },
  { params: { ...base, cats: [['c'], ['c', 'p'], ['c', 'c']] }, slots: ['lead', 'block', 'hiki', 'lead', 'block'], Dlo: 12, Dhi: 20, diff: 4.2, slope: 0.8 },
  { params: { ...base, cats: [['g', 'c'], ['g', 'g', 'c'], ['g', 'p', 'c']] }, slots: ['edge', 'matsu', 'hiki', 'edge', 'lead'], Dlo: 12, Dhi: 21, diff: 5.1, slope: 0.8 },
  { params: { ...base, cats: [['s', 'c'], ['s', 'g', 'c'], ['s', 'p', 'c']] }, slots: ['slow', 'matsu', 'lead', 'slow', 'hiki'], Dlo: 13, Dhi: 22, diff: 5.9, slope: 0.8 },
  { params: { ...base, holes: 1, cats: [['c', 'p'], ['c', 's'], ['g', 'c']] }, slots: ['hole', 'hiki', 'matsu', 'hole', 'lead'], Dlo: 13, Dhi: 22, diff: 6.6, slope: 0.8 },
  { params: { ...base, cheese: 1, cats: [['c', 'p'], ['c', 'g'], ['c', 's'], ['c', 'c']] }, slots: ['cheese', 'matsu', 'hiki', 'cheese', 'lead'], Dlo: 13, Dhi: 23, diff: 7.4, slope: 0.8 },
  { params: { ...base, gate: true, cats: [['c', 'p'], ['c', 'g'], ['c', 's'], ['c', 'c', 'p']] }, slots: ['sw', 'hiki', 'matsu', 'sw', 'lead'], Dlo: 14, Dhi: 24, diff: 8.2, slope: 0.8 },
];
