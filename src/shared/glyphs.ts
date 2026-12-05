// Grammar engine: 8 glyphs, 24 deterministic language specs, brute-force verifiable.

export type Noun = 'dog' | 'cat' | 'bird' | 'fish';
export type Verb = 'run' | 'sleep' | 'eat';
export type Modifier = 'not';
export type Glyph = Noun | Verb | Modifier;

export const NOUNS: readonly Noun[] = ['dog', 'cat', 'bird', 'fish'];
export const VERBS: readonly Verb[] = ['run', 'sleep', 'eat'];
export const ALL_GLYPHS: readonly Glyph[] = [...NOUNS, ...VERBS, 'not'];

export type Meaning = {
  noun: Noun;
  plural: boolean;
  verb: Verb;
  negated: boolean;
};

export type WordOrder = 'SV' | 'VS';
export type PluralRule =
  'repeat-noun' | 'repeat-verb' | 'repeat-both' | 'echo-core';
export type NegRule = 'prefix' | 'medial' | 'suffix';

export type GrammarConfig = {
  order: WordOrder;
  pluralRule: PluralRule;
  negRule: NegRule;
};

export type LanguageSpec = {
  id: string;
  name: string;
  tagline: string;
  grammar: GrammarConfig;
  rules: string[];
  examples: Glyph[][];
  target: Glyph[];
  parse: (g: Glyph[]) => Meaning | null;
  format: (m: Meaning) => Glyph[];
};

export const isNoun = (g: Glyph): g is Noun =>
  g === 'dog' || g === 'cat' || g === 'bird' || g === 'fish';

export const isVerb = (g: Glyph): g is Verb =>
  g === 'run' || g === 'sleep' || g === 'eat';

const PLURAL_NOUN_TEXT: Record<Noun, string> = {
  dog: 'dogs',
  cat: 'cats',
  bird: 'birds',
  fish: 'fish',
};

// Fixed flavour tail per verb, so every sentence is exactly five words:
// "The cat runs through snow" / "The cats do not run".
const VERB_TAIL: Record<Verb, string> = {
  run: 'through snow',
  sleep: 'all winter',
  eat: 'at dusk',
};

export const renderMeaning = (m: Meaning): string => {
  const subject = `The ${m.plural ? PLURAL_NOUN_TEXT[m.noun] : m.noun}`;
  const predicate = m.negated
    ? `${m.plural ? 'do' : 'does'} not ${m.verb}`
    : `${m.plural ? m.verb : `${m.verb}s`} ${VERB_TAIL[m.verb]}`;
  return `${subject} ${predicate}`;
};

export const sameMeaning = (a: Meaning, b: Meaning): boolean =>
  a.noun === b.noun &&
  a.plural === b.plural &&
  a.verb === b.verb &&
  a.negated === b.negated;

export const buildFormatter =
  (grammar: GrammarConfig) =>
  (m: Meaning): Glyph[] => {
    const nounChunk: Glyph[] =
      m.plural &&
      (grammar.pluralRule === 'repeat-noun' ||
        grammar.pluralRule === 'repeat-both')
        ? [m.noun, m.noun]
        : [m.noun];
    const verbChunk: Glyph[] =
      m.plural &&
      (grammar.pluralRule === 'repeat-verb' ||
        grammar.pluralRule === 'repeat-both')
        ? [m.verb, m.verb]
        : [m.verb];

    let firstBlock = grammar.order === 'SV' ? nounChunk : verbChunk;
    let secondBlock = grammar.order === 'SV' ? verbChunk : nounChunk;

    if (m.plural && grammar.pluralRule === 'echo-core') {
      const echoGlyph: Glyph = grammar.order === 'SV' ? m.noun : m.verb;
      firstBlock = grammar.order === 'SV' ? [m.noun] : [m.verb];
      secondBlock =
        grammar.order === 'SV' ? [m.verb, echoGlyph] : [m.noun, echoGlyph];
    }

    if (!m.negated) {
      return [...firstBlock, ...secondBlock];
    }
    if (grammar.negRule === 'prefix') {
      return ['not', ...firstBlock, ...secondBlock];
    }
    if (grammar.negRule === 'medial') {
      return [...firstBlock, 'not', ...secondBlock];
    }
    return [...firstBlock, ...secondBlock, 'not'];
  };

export const ALL_MEANINGS: Meaning[] = NOUNS.flatMap((noun) =>
  VERBS.flatMap((verb) =>
    [false, true].flatMap((plural) =>
      [false, true].map((negated) => ({ noun, plural, verb, negated }))
    )
  )
);

const sameGlyphs = (a: Glyph[], b: Glyph[]): boolean =>
  a.length === b.length && a.every((g, i) => g === b[i]);

export const buildParser = (grammar: GrammarConfig) => {
  const format = buildFormatter(grammar);
  return (glyphs: Glyph[]): Meaning | null => {
    for (const m of ALL_MEANINGS) {
      if (sameGlyphs(format(m), glyphs)) return m;
    }
    return null;
  };
};

const describeRules = (g: GrammarConfig): string[] => {
  const orderRule =
    g.order === 'SV'
      ? 'The subject comes before the verb.'
      : 'The verb comes before the subject.';

  const pluralRule =
    g.pluralRule === 'repeat-noun'
      ? 'A repeated noun means more than one.'
      : g.pluralRule === 'repeat-verb'
        ? 'A repeated verb marks a plural subject.'
        : g.pluralRule === 'repeat-both'
          ? 'Both the noun and verb repeat for plural.'
          : g.order === 'SV'
            ? 'Echoing the noun at the end marks plural.'
            : 'Echoing the verb at the end marks plural.';

  const negRule =
    g.negRule === 'prefix'
      ? 'Not comes at the very start.'
      : g.negRule === 'medial'
        ? 'Not sits between subject and verb.'
        : g.order === 'SV'
          ? 'Not comes after the verb.'
          : 'Not comes at the very end.';

  return [pluralRule, orderRule, negRule];
};

type SpecSeed = {
  id: string;
  name: string;
  tagline: string;
  grammar: GrammarConfig;
  examples: [Meaning, Meaning, Meaning];
  target: Meaning;
};

const SPEC_SEEDS: SpecSeed[] = [
  {
    id: 'winter',
    name: 'Winter Language',
    tagline: 'Repeat means plural, subject first',
    grammar: { order: 'SV', pluralRule: 'repeat-noun', negRule: 'suffix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'run', negated: false },
      { noun: 'dog', plural: true, verb: 'sleep', negated: false },
      { noun: 'dog', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'silent',
    name: 'Silent Language',
    tagline: 'Position determines negation',
    grammar: { order: 'SV', pluralRule: 'repeat-noun', negRule: 'prefix' },
    examples: [
      { noun: 'bird', plural: false, verb: 'eat', negated: false },
      { noun: 'fish', plural: true, verb: 'run', negated: false },
      { noun: 'bird', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'fish', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'dream',
    name: 'Dream Language',
    tagline: 'Actions lead the sentence',
    grammar: { order: 'VS', pluralRule: 'repeat-noun', negRule: 'suffix' },
    examples: [
      { noun: 'bird', plural: false, verb: 'run', negated: false },
      { noun: 'cat', plural: true, verb: 'sleep', negated: false },
      { noun: 'dog', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'bird', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'mirror',
    name: 'Mirror Language',
    tagline: 'Modifiers split subject and verb',
    grammar: { order: 'SV', pluralRule: 'repeat-verb', negRule: 'medial' },
    examples: [
      { noun: 'fish', plural: false, verb: 'run', negated: false },
      { noun: 'cat', plural: true, verb: 'eat', negated: false },
      { noun: 'bird', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'moon',
    name: 'Moon Language',
    tagline: 'Verb echoes mark the plural',
    grammar: { order: 'VS', pluralRule: 'repeat-verb', negRule: 'prefix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'eat', negated: false },
      { noun: 'bird', plural: true, verb: 'sleep', negated: false },
      { noun: 'fish', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'bird', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'forest',
    name: 'Forest Language',
    tagline: 'Two rules echo together',
    grammar: { order: 'SV', pluralRule: 'repeat-both', negRule: 'medial' },
    examples: [
      { noun: 'dog', plural: false, verb: 'eat', negated: false },
      { noun: 'bird', plural: true, verb: 'run', negated: false },
      { noun: 'fish', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'community',
    name: 'Community Language',
    tagline: 'Combined challenge',
    grammar: { order: 'VS', pluralRule: 'repeat-both', negRule: 'medial' },
    examples: [
      { noun: 'fish', plural: false, verb: 'sleep', negated: false },
      { noun: 'dog', plural: true, verb: 'run', negated: false },
      { noun: 'cat', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'bird', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'frost',
    name: 'Frost Language',
    tagline: 'Negation stands between words',
    grammar: { order: 'VS', pluralRule: 'repeat-noun', negRule: 'medial' },
    examples: [
      { noun: 'cat', plural: false, verb: 'sleep', negated: false },
      { noun: 'bird', plural: true, verb: 'eat', negated: false },
      { noun: 'fish', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'echo',
    name: 'Echo Language',
    tagline: 'The subject echoes at the end',
    grammar: { order: 'SV', pluralRule: 'echo-core', negRule: 'suffix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'run', negated: false },
      { noun: 'dog', plural: true, verb: 'sleep', negated: false },
      { noun: 'fish', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'bird', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'starlight',
    name: 'Starlight Language',
    tagline: 'Verbs double under starlight',
    grammar: { order: 'VS', pluralRule: 'repeat-verb', negRule: 'suffix' },
    examples: [
      { noun: 'dog', plural: false, verb: 'eat', negated: false },
      { noun: 'fish', plural: true, verb: 'run', negated: false },
      { noun: 'cat', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'fish', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'river',
    name: 'River Language',
    tagline: 'Prefix negation, flowing verbs',
    grammar: { order: 'SV', pluralRule: 'repeat-verb', negRule: 'prefix' },
    examples: [
      { noun: 'bird', plural: false, verb: 'sleep', negated: false },
      { noun: 'dog', plural: true, verb: 'eat', negated: false },
      { noun: 'cat', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'bird', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'shadow',
    name: 'Shadow Language',
    tagline: 'Echoed verbs, leading shadow',
    grammar: { order: 'VS', pluralRule: 'echo-core', negRule: 'prefix' },
    examples: [
      { noun: 'fish', plural: false, verb: 'eat', negated: false },
      { noun: 'cat', plural: true, verb: 'run', negated: false },
      { noun: 'dog', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'ember',
    name: 'Ember Language',
    tagline: 'Doubled runes, leading negation',
    grammar: { order: 'SV', pluralRule: 'repeat-both', negRule: 'prefix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'sleep', negated: false },
      { noun: 'fish', plural: true, verb: 'eat', negated: false },
      { noun: 'bird', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'aurora',
    name: 'Aurora Language',
    tagline: 'Reversed echoes under the aurora',
    grammar: { order: 'VS', pluralRule: 'repeat-both', negRule: 'suffix' },
    examples: [
      { noun: 'bird', plural: false, verb: 'run', negated: false },
      { noun: 'cat', plural: true, verb: 'eat', negated: false },
      { noun: 'dog', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'fish', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'amber',
    name: 'Amber Language',
    tagline: 'Ink the color of fireflies',
    grammar: { order: 'SV', pluralRule: 'repeat-noun', negRule: 'medial' },
    examples: [
      { noun: 'dog', plural: false, verb: 'run', negated: false },
      { noun: 'dog', plural: true, verb: 'sleep', negated: false },
      { noun: 'cat', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'glacier',
    name: 'Glacier Language',
    tagline: 'Slow ice, careful words',
    grammar: { order: 'SV', pluralRule: 'repeat-verb', negRule: 'suffix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'sleep', negated: false },
      { noun: 'cat', plural: true, verb: 'eat', negated: false },
      { noun: 'bird', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'harbor',
    name: 'Harbor Language',
    tagline: 'Messages from the frozen docks',
    grammar: { order: 'SV', pluralRule: 'repeat-both', negRule: 'suffix' },
    examples: [
      { noun: 'bird', plural: false, verb: 'eat', negated: false },
      { noun: 'bird', plural: true, verb: 'run', negated: false },
      { noun: 'fish', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'lantern',
    name: 'Lantern Language',
    tagline: 'Read it by lamplight',
    grammar: { order: 'SV', pluralRule: 'echo-core', negRule: 'prefix' },
    examples: [
      { noun: 'fish', plural: false, verb: 'run', negated: false },
      { noun: 'fish', plural: true, verb: 'sleep', negated: false },
      { noun: 'dog', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'meadow',
    name: 'Meadow Language',
    tagline: 'Whispers under the snow',
    grammar: { order: 'SV', pluralRule: 'echo-core', negRule: 'medial' },
    examples: [
      { noun: 'dog', plural: false, verb: 'sleep', negated: false },
      { noun: 'dog', plural: true, verb: 'eat', negated: false },
      { noun: 'cat', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'tundra',
    name: 'Tundra Language',
    tagline: 'Wide white silence',
    grammar: { order: 'VS', pluralRule: 'repeat-noun', negRule: 'prefix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'eat', negated: false },
      { noun: 'cat', plural: true, verb: 'run', negated: false },
      { noun: 'bird', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'zephyr',
    name: 'Zephyr Language',
    tagline: 'Words carried on the wind',
    grammar: { order: 'VS', pluralRule: 'repeat-verb', negRule: 'medial' },
    examples: [
      { noun: 'bird', plural: false, verb: 'run', negated: false },
      { noun: 'bird', plural: true, verb: 'sleep', negated: false },
      { noun: 'fish', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'comet',
    name: 'Comet Language',
    tagline: 'A tail of strange symbols',
    grammar: { order: 'VS', pluralRule: 'repeat-both', negRule: 'prefix' },
    examples: [
      { noun: 'fish', plural: false, verb: 'sleep', negated: false },
      { noun: 'fish', plural: true, verb: 'eat', negated: false },
      { noun: 'dog', plural: false, verb: 'run', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'coral',
    name: 'Coral Language',
    tagline: 'Winter reef, warm runes',
    grammar: { order: 'VS', pluralRule: 'echo-core', negRule: 'medial' },
    examples: [
      { noun: 'dog', plural: false, verb: 'eat', negated: false },
      { noun: 'dog', plural: true, verb: 'run', negated: false },
      { noun: 'cat', plural: false, verb: 'sleep', negated: true },
    ],
    target: { noun: 'cat', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'solstice',
    name: 'Solstice Language',
    tagline: 'The longest night, decoded',
    grammar: { order: 'VS', pluralRule: 'echo-core', negRule: 'suffix' },
    examples: [
      { noun: 'cat', plural: false, verb: 'run', negated: false },
      { noun: 'cat', plural: true, verb: 'sleep', negated: false },
      { noun: 'bird', plural: false, verb: 'eat', negated: true },
    ],
    target: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
];

export const SPECS: LanguageSpec[] = SPEC_SEEDS.map((seed) => {
  const format = buildFormatter(seed.grammar);
  const parse = buildParser(seed.grammar);
  return {
    id: seed.id,
    name: seed.name,
    tagline: seed.tagline,
    grammar: seed.grammar,
    rules: describeRules(seed.grammar),
    examples: seed.examples.map(format),
    target: format(seed.target),
    parse,
    format,
  };
});

// Deterministic plausible distractors for multiple-choice Community Riddles.
export const buildChoices = (truth: Meaning, seedNum: number): string[] => {
  const candidates: Meaning[] = [
    { ...truth, negated: !truth.negated },
    { ...truth, plural: !truth.plural },
    {
      ...truth,
      verb:
        VERBS[(VERBS.indexOf(truth.verb) + 1 + (seedNum % 2)) % VERBS.length] ??
        'run',
    },
    {
      ...truth,
      noun:
        NOUNS[(NOUNS.indexOf(truth.noun) + 1 + (seedNum % 3)) % NOUNS.length] ??
        'dog',
    },
    { ...truth, plural: !truth.plural, negated: !truth.negated },
  ];

  const correctText = renderMeaning(truth);
  const distractors: string[] = [];
  for (const c of candidates) {
    const text = renderMeaning(c);
    if (text !== correctText && !distractors.includes(text)) {
      distractors.push(text);
    }
    if (distractors.length === 3) break;
  }

  const all = [correctText, ...distractors];
  // Deterministic shuffle based on seedNum so options stay stable across loads.
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.abs((seedNum * 31 + i * 17) % (i + 1));
    const tmp = order[i];
    const swap = order[j];
    if (tmp !== undefined && swap !== undefined) {
      order[i] = swap;
      order[j] = tmp;
    }
  }
  return order.map((idx) => all[idx] ?? correctText);
};

// Day numbers start at #1 on launch day (UTC); content cycles through SPECS.
const LAUNCH_UTC = Date.UTC(2026, 11, 3);
export const dayNumber = (now: number = Date.now()): number =>
  Math.max(1, Math.floor((now - LAUNCH_UTC) / 86_400_000) + 1);

export const specForDay = (day: number): LanguageSpec => {
  const safeDay = Math.max(1, Math.floor(day));
  const spec = SPECS[(safeDay - 1) % SPECS.length];
  if (!spec) throw new Error('no language specs loaded');
  return spec;
};

export const totalValidSentences = (): number => ALL_MEANINGS.length;
