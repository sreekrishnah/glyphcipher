import {
  ALL_MEANINGS,
  SPECS,
  specForDay,
  renderMeaning,
  type Glyph,
  type LanguageSpec,
  type Meaning,
} from './glyphs.ts';
import { rng, sameGlyphs } from './puzzle.ts';
import { runSeconds } from './rules.ts';

// Cipher Run tasks: write a sentence, or spot the broken one. Pure and seeded by round number, so every
// player climbs the same ladder and it can be unit-tested without a server.

export type WriteTask = { text: string; meaning: Meaning; answer: Glyph[] };
export type SpotTask = { options: Glyph[][]; brokenIndex: number };

// English in, glyphs out: the reverse of Decode.
export const writeTask = (
  spec: LanguageSpec,
  seed: number,
  hard = false
): WriteTask => {
  const rand = rng(seed * 7 + 1);
  // hard rounds need every rule at once: plural and negated, the longest sentences
  const pool = ALL_MEANINGS.filter((m) =>
    hard ? m.plural && m.negated : m.plural || m.negated
  );
  const meaning = pool[Math.floor(rand() * pool.length)] ?? ALL_MEANINGS[0];
  if (!meaning) throw new Error('no meanings');
  return {
    text: renderMeaning(meaning),
    meaning,
    answer: spec.format(meaning),
  };
};

// Ways to break a valid sentence; the first that no longer parses (and differs from the original) wins.
const BREAKS: ((g: Glyph[]) => Glyph[])[] = [
  (g) => [...g.slice(1), ...g.slice(0, 1)],
  (g) => [...g].reverse(),
  (g) => g.slice(0, -1),
  (g) => [...g, ...g.slice(-1)],
  (g) => [...g.slice(0, 1), ...g],
  (g) => [...g.slice(1, 2), ...g.slice(0, 1), ...g.slice(2)],
];

// Three valid sentences and one that breaks the language's rules: find the intruder.
export const spotTask = (
  spec: LanguageSpec,
  seed: number,
  hard = false
): SpotTask => {
  const validCount = 3;
  const rand = rng(seed * 13 + 5);
  const shuffled = [...ALL_MEANINGS].sort(() => rand() - 0.5);
  const valid = shuffled.slice(0, validCount).map((m) => spec.format(m));
  const base = spec.format(shuffled[validCount] ?? ALL_MEANINGS[0]!);
  const start = Math.floor(rand() * BREAKS.length);
  let broken: Glyph[] | null = null;
  if (hard) {
    // hard: the intruder is a perfectly good sentence in a *different* language
    const others = SPECS.filter((o) => o.id !== spec.id);
    for (let i = 0; i < others.length && !broken; i++) {
      const o =
        others[(Math.floor(rand() * others.length) + i) % others.length];
      const cand = o?.format(shuffled[validCount] ?? ALL_MEANINGS[0]!);
      if (cand && spec.parse(cand) === null && !sameGlyphs(cand, base))
        broken = cand;
    }
  }
  for (let i = 0; i < BREAKS.length && !broken; i++) {
    const cand = BREAKS[(start + i) % BREAKS.length]!(base);
    if (
      cand.length >= 2 &&
      !sameGlyphs(cand, base) &&
      spec.parse(cand) === null
    )
      broken = cand;
  }
  if (!broken) throw new Error(`no broken sentence for ${spec.id}`);
  const brokenIndex = Math.floor(rand() * (validCount + 1));
  const options = [...valid];
  options.splice(brokenIndex, 0, broken);
  return { options, brokenIndex };
};

// One Cipher Run round, fixed by round number and level: language, kind, difficulty and answer key.
// The server builds this to judge answers; `publicTask` is the part safe to send to the player.
export const runTask = (round: number, level: number) => {
  const spec = specForDay(round + 1);
  const hard = level >= 3;
  const kind = round % 2 === 0 ? ('write' as const) : ('spot' as const);
  return {
    kind,
    spec,
    write: kind === 'write' ? writeTask(spec, round + 1, hard) : null,
    spot: kind === 'spot' ? spotTask(spec, round + 1, hard) : null,
    seconds: runSeconds(level),
  };
};
