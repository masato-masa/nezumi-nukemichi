import { ALL_LEVELS } from '../levels.ts';

// 他のゲームと被らない接頭辞（nezumi:）。クリア・★・最短の手数は 面の番号（1-1〜8-5）に付く。
// 途中のようす = これまでの 手（0 上 1 下 2 左 3 右 4 待機 の 文字列）と 使ったヒントの数。面を作り直したら v を上げて捨てる。
// v2（2026-12-14）: 面を 作り直し、★ に 手数を 入れた。v1 の クリア済み（先へ 進めること）と ★ は 引きつぎ、手数と 途中の 手は 捨てる。
const KEY = 'nezumi:v2';
const KEY_OLD = 'nezumi:v1';
const KEY_SAVE = 'nezumi:save:v2';
const KEY_SAVE_OLD = 'nezumi:save:v1';
/** ★: ヒントなし・最短の 手数で ★3。最短より 多いと −1、ヒントを 使うと −1（3 回以上で −2）。いちばん 少なくて ★1 */
export const starsOf = (hints: number, moves: number, best: number): 1 | 2 | 3 =>
  Math.max(1, 3 - (moves > best ? 1 : 0) - (hints === 0 ? 0 : hints <= 2 ? 1 : 2)) as 1 | 2 | 3;
type Rec = { stars: 1 | 2 | 3; moves: number };
export interface Saved {
  a: string;
  h: number;
}

const mem = new Map<string, string>();
const kv = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return mem.get(k) ?? null;
    }
  },
  set(k: string, v: string): void {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      mem.set(k, v);
    }
  },
  del(k: string): void {
    try {
      window.localStorage.removeItem(k);
    } catch {
      mem.delete(k);
    }
  },
};
const readObj = <T>(key: string): Record<string, T> => {
  try {
    const raw = kv.get(key);
    const p = raw ? (JSON.parse(raw) as Record<string, T>) : {};
    return p && typeof p === 'object' ? p : {};
  } catch {
    return {};
  }
};

const migrate = (): Record<string, Rec> => {
  if (kv.get(KEY) !== null) return readObj<Rec>(KEY);
  const old = readObj<Rec>(KEY_OLD);
  const out: Record<string, Rec> = {};
  for (const [id, r] of Object.entries(old)) if (r && (r.stars === 1 || r.stars === 2 || r.stars === 3)) out[id] = { stars: r.stars, moves: 0 };
  kv.set(KEY, JSON.stringify(out));
  kv.del(KEY_OLD);
  kv.del(KEY_SAVE_OLD);
  return out;
};

export class Progress {
  private data: Record<string, Rec> = migrate();
  private saves: Record<string, Saved> = readObj<Saved>(KEY_SAVE);
  private save(): void {
    kv.set(KEY, JSON.stringify(this.data));
  }
  isCleared(id: string): boolean {
    return !!this.data[id];
  }
  stars(id: string): number {
    return this.data[id]?.stars ?? 0;
  }
  bestMoves(id: string): number {
    return this.data[id]?.moves ?? 0;
  }
  isUnlocked(id: string): boolean {
    const i = ALL_LEVELS.findIndex((l) => l.id === id);
    if (i < 0) return false;
    return i === 0 || this.isCleared(ALL_LEVELS[i - 1]!.id);
  }
  /** クリアを記録する。★ は多いほう、手数は 少ないほうを 残す。 */
  record(id: string, hints: number, moves: number, best: number): number {
    const s = starsOf(hints, moves, best);
    const old = this.data[id];
    this.data[id] = { stars: Math.max(s, old?.stars ?? 0) as 1 | 2 | 3, moves: old?.moves ? Math.min(old.moves, moves) : moves };
    this.save();
    this.dropSave(id);
    return s;
  }
  total(): number {
    return ALL_LEVELS.reduce((n, l) => n + (this.isCleared(l.id) ? 1 : 0), 0);
  }
  firstUncleared(): string {
    return (ALL_LEVELS.find((l) => !this.isCleared(l.id)) ?? ALL_LEVELS[ALL_LEVELS.length - 1]!).id;
  }
  unlockAll(): void {
    for (const l of ALL_LEVELS) if (!this.isCleared(l.id)) this.data[l.id] = { stars: 1, moves: 0 };
    this.save();
  }
  clear(): void {
    this.data = {};
    this.saves = {};
    kv.del(KEY);
    kv.del(KEY_SAVE);
  }
  progress(id: string): Saved | null {
    const s = this.saves[id];
    return s && typeof s.a === 'string' && /^[0-4]*$/.test(s.a) && Number.isInteger(s.h) ? s : null;
  }
  setProgress(id: string, s: Saved): void {
    this.saves[id] = s;
    kv.set(KEY_SAVE, JSON.stringify(this.saves));
  }
  dropSave(id: string): void {
    if (!(id in this.saves)) return;
    delete this.saves[id];
    kv.set(KEY_SAVE, JSON.stringify(this.saves));
  }
}

export const settings = {
  sfx(): boolean {
    return kv.get('nezumi:sfx') !== '0';
  },
  setSfx(v: boolean): void {
    kv.set('nezumi:sfx', v ? '1' : '0');
  },
};
