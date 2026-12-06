import { useSyncExternalStore } from 'react';

// Sound effects synthesised with Web Audio: no audio files, so nothing to load or license. Off by default
// (the game lives in a scrolling feed); the player opts in with the speaker toggle.
type Note = [freq: number, start: number, dur: number, gain: number];

const m = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const CUES = {
  tap: [[m(79), 0, 0.09, 0.5]],
  correct: [
    [m(72), 0, 0.35, 0.5],
    [m(76), 0.09, 0.35, 0.5],
    [m(79), 0.18, 0.5, 0.55],
  ],
  wrong: [
    [m(60), 0, 0.22, 0.5],
    [m(55), 0.12, 0.4, 0.5],
  ],
  solved: [
    [m(67), 0, 0.3, 0.5],
    [m(72), 0.12, 0.3, 0.5],
    [m(76), 0.24, 0.3, 0.5],
    [m(79), 0.36, 0.3, 0.55],
    [m(84), 0.5, 0.9, 0.6],
    [m(79), 0.5, 0.9, 0.3],
  ],
  streak: [
    [m(69), 0, 0.3, 0.5],
    [m(76), 0.12, 0.6, 0.55],
  ],
  hint: [[m(64), 0, 0.35, 0.45]],
  nav: [[m(72), 0, 0.07, 0.35]],
  copied: [
    [m(76), 0, 0.08, 0.4],
    [m(83), 0.07, 0.14, 0.4],
  ],
  like: [
    [m(84), 0, 0.1, 0.4],
    [m(91), 0.06, 0.2, 0.3],
  ],
  locked: [
    [m(52), 0, 0.1, 0.5],
    [m(52), 0.11, 0.16, 0.45],
  ],
  tick: [[m(88), 0, 0.04, 0.4]],
  timeup: [
    [m(67), 0, 0.3, 0.5],
    [m(62), 0.22, 0.3, 0.5],
    [m(55), 0.44, 0.7, 0.5],
  ],
  publish: [
    [m(72), 0, 0.2, 0.5],
    [m(79), 0.1, 0.2, 0.5],
    [m(84), 0.2, 0.2, 0.5],
    [m(91), 0.3, 0.6, 0.5],
  ],
  levelup: [
    [m(72), 0, 0.3, 0.5],
    [m(76), 0.1, 0.3, 0.5],
    [m(79), 0.2, 0.3, 0.5],
    [m(84), 0.3, 0.7, 0.6],
    [m(88), 0.3, 0.7, 0.3],
  ],
} satisfies Record<string, Note[]>;

export type Cue = keyof typeof CUES;

const KEY = 'glyphcipher-sound';
const readPref = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage can be blocked inside the Reddit webview
  }
};

let on = readPref();
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let wave: PeriodicWave | null = null;

const audio = () => {
  if (typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  wave ??= ctx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0]),
    new Float32Array([0, 1, 0.25, 0.08]) // fundamental + quiet 2nd and 3rd harmonics
  );
  return { c: ctx, w: wave };
};

export const sfx = (cue: Cue) => {
  if (!on) return;
  try {
    const a = audio();
    if (!a) return;
    const t0 = a.c.currentTime + 0.01;
    for (const [freq, start, dur, gain] of CUES[cue]) {
      const osc = a.c.createOscillator();
      const g = a.c.createGain();
      osc.setPeriodicWave(a.w);
      osc.frequency.value = freq;
      const at = t0 + start;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(gain * 0.5, at + 0.008);
      g.gain.setTargetAtTime(0, at + 0.008, dur / 4.5);
      osc.connect(g).connect(a.c.destination);
      osc.start(at);
      osc.stop(at + dur + 0.3);
    }
  } catch {
    // sound is a nicety: never let it break play
  }
};

export const setSound = (value: boolean) => {
  on = value;
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // not persisted; still applies for this session
  }
  listeners.forEach((l) => l());
  if (value) sfx('tap'); // runs inside the tap that enabled it, which also unlocks audio
};

export const useSound = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => on
  );
