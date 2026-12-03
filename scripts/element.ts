// 1 面目の「その 要素なしでは 解けない」の 確かめ（置きかえ・取りのぞき）。
import type { LevelDef } from '../src/engine.ts';
import { evaluate, type Metrics } from './gen-core.ts';

const without = (d: LevelDef, i: number): LevelDef => ({ ...d, cats: d.cats.filter((_, j) => j !== i) });
export function elementOk(wi: number, def: LevelDef, m: Metrics): boolean {
  const W = wi + 1;
  if (W === 2) {
    // 2 ひきの 巡回猫が どちらも 必要（取りのぞくと 手数か まつ回数が へる）
    const ps = def.cats.map((c, i) => (c.k === 'p' ? i : -1)).filter((i) => i >= 0);
    if (ps.length < 2) return false;
    return ps.every((i) => {
      const m2 = evaluate(without(def, i), 250_000, true);
      return !!m2 && (m2.D < m.D || m2.ev.WAIT! < m.ev.WAIT!);
    });
  }
  if (W === 4) {
    // 見張りを 取りのぞくと 近道が ひらく（手数が へる）
    const gs = def.cats.map((c, i) => (c.k === 'g' ? i : -1)).filter((i) => i >= 0);
    if (!gs.length) return false;
    const d2 = { ...def, cats: def.cats.filter((c) => c.k !== 'g') };
    const m2 = evaluate(d2, 250_000, true);
    return !!m2 && m2.D < m.D;
  }
  if (W === 5) {
    // 鈍足を ふつうの 追跡猫に すると 解けない か 手数が ふえる
    const d2 = { ...def, cats: def.cats.map((c) => (c.k === 's' ? ({ k: 'c', at: c.at } as const) : c)) };
    const m2 = evaluate(d2, 250_000, true);
    return !m2 || m2.D > m.D;
  }
  return true;
}
