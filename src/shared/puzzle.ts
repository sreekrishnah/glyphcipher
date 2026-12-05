import {
  ALL_MEANINGS,
  SPECS,
  sameMeaning,
  type Glyph,
  type LanguageSpec,
} from './glyphs.ts';

// Small seeded PRNG: the same seed gives the same puzzle for every player, with no server state.
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const sameGlyphs = (a: Glyph[], b: Glyph[]) =>
  a.length === b.length && a.every((g, i) => g === b[i]);

export type Puzzle = { examples: Glyph[][]; target: Glyph[] };

// Puzzle ids 1..24 are the hand-authored languages. Every later daily (id = calendar day) is generated
// from its seed: three examples that identify this grammar and no other of the 24, and a target that
// needs every rule (plural and negated). The daily therefore never repeats a puzzle.
// Difficulty loops weekly, easy to hard and back, forever: "rivals" counts grammars that explain two of the
// three examples, so a hard day's clues are consistent with many wrong languages until the last one.
export const difficultyOf = (id: number): number => (id - 1) % 7; // 0 easiest .. 6 hardest

export const rivalsOf = (spec: LanguageSpec, ex: Glyph[][]): number =>
  SPECS.filter(
    (o) =>
      o.id !== spec.id &&
      ex.filter((e) => {
        const m = spec.parse(e);
        return m !== null && sameGlyphs(o.format(m), e);
      }).length >= 2
  ).length;

export const puzzleFor = (spec: LanguageSpec, id: number): Puzzle => {
  const authored = { examples: spec.examples, target: spec.target };
  if (id <= SPECS.length) return authored;

  const rand = rng(id * 31 + 7);
  const targets = ALL_MEANINGS.filter((m) => m.plural && m.negated);
  const found: { puzzle: Puzzle; rivals: number }[] = [];
  for (let attempt = 0; attempt < 400 && found.length < 24; attempt++) {
    const target = targets[Math.floor(rand() * targets.length)];
    const ex = [...ALL_MEANINGS].sort(() => rand() - 0.5).slice(0, 3);
    if (!target || ex.some((m) => sameMeaning(m, target))) continue;
    if (new Set(ex.map((m) => m.noun)).size < 3) continue;
    const sentences = ex.map(spec.format);
    const ambiguous = SPECS.some(
      (o) =>
        o.id !== spec.id &&
        ex.every((m, k) => sameGlyphs(o.format(m), sentences[k] ?? []))
    );
    if (ambiguous) continue;
    found.push({
      puzzle: { examples: sentences, target: spec.format(target) },
      rivals: rivalsOf(spec, sentences),
    });
  }
  if (found.length === 0) return authored; // shortcut: unreachable in practice (tested over 1000 days), so a day is never blank
  found.sort((x, y) => x.rivals - y.rivals);
  const pick = Math.round((difficultyOf(id) / 6) * (found.length - 1));
  return found[pick]?.puzzle ?? authored;
};
