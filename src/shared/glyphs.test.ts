import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_GLYPHS,
  NOUNS,
  VERBS,
  SPECS,
  buildChoices,
  buildParser,
  renderMeaning,
  sameMeaning,
  specForDay,
  totalValidSentences,
  type GrammarConfig,
  type NegRule,
  type PluralRule,
  type WordOrder,
} from './glyphs.ts';

const ORDERS: WordOrder[] = ['SV', 'VS'];
const PLURALS: PluralRule[] = [
  'repeat-noun',
  'repeat-verb',
  'repeat-both',
  'echo-core',
];
const NEGS: NegRule[] = ['prefix', 'medial', 'suffix'];

const ALL_CANDIDATE_GRAMMARS: GrammarConfig[] = ORDERS.flatMap((order) =>
  PLURALS.flatMap((pluralRule) =>
    NEGS.map((negRule) => ({ order, pluralRule, negRule }))
  )
);

test('vocabulary has exactly 8 glyphs and 48 valid sentences per spec', () => {
  assert.equal(ALL_GLYPHS.length, 8);
  assert.equal(totalValidSentences(), 48);
  assert.equal(SPECS.length, 24);
  assert.equal(new Set(SPECS.map((s) => s.id)).size, 24, 'unique ids');
  assert.equal(
    new Set(SPECS.map((s) => JSON.stringify(s.grammar))).size,
    24,
    'every language has its own grammar'
  );
});

test('every spec parses all its examples and its target', () => {
  for (const spec of SPECS) {
    for (const g of [...spec.examples, spec.target]) {
      assert.notEqual(spec.parse(g), null, `${spec.id}: ${g.join(' ')}`);
    }
    assert.equal(spec.rules.length, 3, `${spec.id} should have 3 rules`);
  }
});

test('winter target means "cats do not run"', () => {
  const spec = specForDay(1);
  const m = spec.parse(spec.target);
  assert.ok(m);
  assert.equal(renderMeaning(m), 'The cats do not run');
  assert.ok(
    sameMeaning(m, { noun: 'cat', plural: true, verb: 'run', negated: true })
  );
});

test('brute-force validator: each spec examples uniquely identify only its intended grammar', () => {
  for (const spec of SPECS) {
    const exampleMeanings = spec.examples.map((ex) => {
      const m = spec.parse(ex);
      assert.ok(m, `${spec.id} failed to parse own example`);
      return m;
    });

    const matchingGrammars = ALL_CANDIDATE_GRAMMARS.filter((candidate) => {
      const candidateParse = buildParser(candidate);
      return spec.examples.every((ex, idx) => {
        const parsed = candidateParse(ex);
        const expected = exampleMeanings[idx];
        return (
          parsed !== null &&
          expected !== undefined &&
          sameMeaning(parsed, expected)
        );
      });
    });

    assert.equal(
      matchingGrammars.length,
      1,
      `${spec.id} examples matched ${matchingGrammars.length} grammars: ${JSON.stringify(matchingGrammars)}`
    );
    assert.deepEqual(matchingGrammars[0], spec.grammar);
  }
});

test('invalid glyph sequences are rejected', () => {
  const spec = specForDay(1);
  assert.equal(spec.parse(['not', 'cat']), null);
  assert.equal(spec.parse(['cat', 'not']), null);
  assert.equal(spec.parse(['cat', 'run', 'run']), null);
  assert.equal(spec.parse(['bird', 'fish', 'eat']), null);
});

test('distractor generator always builds 4 unique choices including the truth', () => {
  const spec = specForDay(1);
  const m = spec.parse(spec.target);
  assert.ok(m);
  const choices = buildChoices(m, 42);
  assert.equal(choices.length, 4);
  assert.equal(new Set(choices).size, 4);
  assert.ok(choices.includes(renderMeaning(m)));
});

test('every English sentence is 4-7 words (5 by design)', () => {
  for (const noun of NOUNS)
    for (const verb of VERBS)
      for (const plural of [false, true])
        for (const negated of [false, true]) {
          const words = renderMeaning({ noun, verb, plural, negated }).split(
            ' '
          ).length;
          assert.ok(
            words >= 4 && words <= 7,
            `${noun} ${verb}: ${words} words`
          );
        }
});
