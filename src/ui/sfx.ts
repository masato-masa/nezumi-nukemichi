// 効果音。歩く・つかまる・クリア・戻す・まつ・ヒントは録音（にゃんどくの ElevenLabs 生成音。src/assets/sfx/*.wav）を鳴らす。
// 録音がまだ読めていない音と、穴・チーズ・スイッチ・猫の足音は WebAudio の合成音（2026-12-13 Game Studios ブラッシュアップ）。
// URL に ?mute を付けると鳴らさない。
import { settings } from './storage.ts';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const forceMute = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
let on = !forceMute && settings.sfx();

export const isOn = (): boolean => on;
export function setOn(v: boolean): void {
  on = v && !forceMute;
  settings.setSfx(v);
}

function audio(): AudioContext | null {
  if (!on) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 20;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(comp).connect(ctx.destination);
      loadSamples(ctx);
    }
    // iOS は電話などで止まると 'interrupted' になる。次の操作で戻す
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// ---- 録音 ----
type SampleName = 'cat' | 'cross' | 'conflict' | 'win';
const sampleUrls = import.meta.glob('../assets/sfx/*.wav', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const buffers = new Map<SampleName, AudioBuffer>();
/** 録音はピーク 0.9 にそろえてあるので、役割に合わせて下げる */
const SAMPLE_GAIN: Record<SampleName, number> = { cat: 0.34, cross: 0.26, conflict: 0.26, win: 0.6 };
function loadSamples(c: AudioContext): void {
  for (const [path, url] of Object.entries(sampleUrls)) {
    const m = /\/(\w+)\.wav$/.exec(path);
    if (!m) continue;
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((d) => c.decodeAudioData(d))
      .then((buf) => buffers.set(m[1] as SampleName, buf))
      .catch(() => {
        /* 読めなければ合成音のまま */
      });
  }
}
const semis = (n: number): number => Math.pow(2, n / 12);
/** 録音を鳴らす。鳴らせたら true（読めていなければ false で合成音へ） */
function sample(name: SampleName, rate = 1, gainScale = 1, at = 0): boolean {
  const c = audio();
  if (!c || !master) return true;
  const buf = buffers.get(name);
  if (!buf) return false;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = c.createGain();
  g.gain.value = SAMPLE_GAIN[name] * gainScale;
  src.connect(g).connect(master);
  src.start(c.currentTime + at);
  return true;
}

const last: Record<string, number> = {};
const gate = (k: string, ms: number): boolean => {
  const n = performance.now();
  if (n - (last[k] ?? -1e9) < ms) return false;
  last[k] = n;
  return true;
};

function tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number, lp = 0): void {
  const c = audio();
  if (!c || !master) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f).connect(g);
  } else o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

const buzz = (ms: number | number[]): void => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* 無視 */
  }
};

export const sfx = {
  /** ネズミが 1 マス */
  step(): void {
    if (!gate('step', 40)) return;
    if (!sample('cross', semis(4))) tone(520, 0.07, 'triangle', 0.07, 0, 640, 2600);
    buzz(6);
  },
  /** まつ */
  wait(): void {
    if (!gate('wait', 60)) return;
    if (!sample('cross', semis(-5), 0.8)) tone(330, 0.09, 'sine', 0.05, 0, 0, 1800);
  },
  /** 猫が 動く（ひくい ぽとっ） */
  cat(): void {
    if (!gate('cat', 80)) return;
    tone(180, 0.1, 'triangle', 0.05, 0.12, 140, 900);
  },
  /** つかまった / 見つかった */
  caught(): void {
    if (!gate('caught', 200)) return;
    if (!sample('conflict', 1, 1, 0.08)) {
      tone(220, 0.16, 'square', 0.035, 0.1, 110, 800);
      tone(150, 0.22, 'square', 0.03, 0.22, 80, 700);
    }
    buzz([30, 30, 40]);
  },
  /** あなで ワープ */
  warp(): void {
    tone(300, 0.2, 'sine', 0.07, 0, 900, 3000);
    buzz(10);
  },
  /** チーズ（猫が ねむる） */
  cheese(): void {
    tone(784, 0.1, 'triangle', 0.07, 0, 0, 3200);
    tone(988, 0.1, 'triangle', 0.07, 0.08, 0, 3200);
    tone(1319, 0.2, 'triangle', 0.07, 0.16, 0, 3200);
    buzz([8, 30, 12]);
  },
  /** スイッチ */
  sw(): void {
    tone(260, 0.06, 'square', 0.04, 0, 0, 1200);
    tone(390, 0.1, 'square', 0.04, 0.06, 0, 1200);
    buzz(12);
  },
  back(): void {
    if (!gate('back', 30)) return;
    if (!sample('cross', semis(-2), 0.8)) tone(330, 0.07, 'sine', 0.045, 0, 220, 2400);
  },
  hint(): void {
    if (!sample('cat', semis(5), 0.8)) {
      tone(880, 0.12, 'sine', 0.08, 0, 0, 3000);
      tone(1318.5, 0.2, 'sine', 0.07, 0.1, 0, 3000);
    }
    buzz(10);
  },
  /** ゴール */
  clear(): void {
    if (!sample('win')) {
      [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => {
        const f = 523.25 * Math.pow(2, s / 12);
        tone(f, 0.5, 'triangle', 0.075, 0.05 + i * 0.09, 0, 3400);
        tone(f * 2, 0.3, 'sine', 0.025, 0.07 + i * 0.09);
      });
    }
    buzz([30, 40, 60]);
  },
};
