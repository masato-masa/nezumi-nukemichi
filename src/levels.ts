import data from './levels.json';
import type { LevelDef } from './engine.ts';
import { WORLD_TEXT } from './texts.ts';

export interface LevelEntry extends LevelDef {
  best: number;
}
export interface WorldDef {
  id: string;
  name: string;
  teach: string;
  kinds: string;
  levels: LevelEntry[];
}
export const WORLDS: WorldDef[] = (data as unknown as { levels: LevelEntry[] }[]).map((w, i) => ({
  id: `W${i + 1}`,
  name: WORLD_TEXT[i]!.name,
  teach: WORLD_TEXT[i]!.teach,
  kinds: WORLD_TEXT[i]!.kinds,
  levels: w.levels,
}));
export const ALL_LEVELS: LevelEntry[] = WORLDS.flatMap((w) => w.levels);
export const getLevel = (id: string): LevelEntry | undefined => ALL_LEVELS.find((l) => l.id === id);
export const nextLevelId = (id: string): string | null => {
  const i = ALL_LEVELS.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < ALL_LEVELS.length ? ALL_LEVELS[i + 1]!.id : null;
};
export const worldIndexOf = (id: string): number => Number(id.split('-')[0]) - 1;
