import assert from 'node:assert/strict';
import { test } from 'node:test';
import { difficultyOf, puzzleFor, rivalsOf, sameGlyphs } from './puzzle.ts';
import { SPECS, specForDay } from './glyphs.ts';

test('generated dailies are solvable, unambiguous and never fall back', () => {
  let differsFromAuthored = 0;
  for (let id = 25; id <= 1100; id++) {
    const spec = specForDay(id);
    const p = puzzleFor(spec, id);
    assert.equal(p.examples.length, 3);

    const authoredSame =
      sameGlyphs(p.target, spec.target) &&
      p.examples.every((e, i) => sameGlyphs(e, spec.examples[i] ?? []));
    if (!authoredSame) differsFromAuthored++;

    // the target needs every rule, and is not one of the examples
    const t = spec.parse(p.target);
    assert.ok(t && t.plural && t.negated, `target ${id}`);
    assert.ok(!p.examples.some((e) => sameGlyphs(e, p.target)), `dup ${id}`);

    // no other grammar of the 24 explains all three examples
    const rivals = SPECS.filter(
      (o) =>
        o.id !== spec.id &&
        p.examples.every((e) => {
          const m = spec.parse(e);
          return m !== null && sameGlyphs(o.format(m), e);
        })
    );
    assert.equal(rivals.length, 0, `ambiguous ${id}`);
  }
  assert.ok(differsFromAuthored > 1000, 'generator, not fallback');
});

test('hand-authored ids 1..24 are untouched and the same day is stable', () => {
  const spec = SPECS[0]!;
  assert.deepEqual(puzzleFor(spec, 1).examples, spec.examples);
  assert.deepEqual(puzzleFor(spec, 30), puzzleFor(spec, 30));
});

test('difficulty loops weekly: hard days have more near-miss languages than easy days', () => {
  const avg = (dow: number) => {
    let sum = 0;
    let n = 0;
    for (let id = 25 + ((dow + 4) % 7); id < 400; id += 7) {
      const spec = specForDay(id);
      sum += rivalsOf(spec, puzzleFor(spec, id).examples);
      n++;
    }
    return sum / n;
  };
  assert.equal(difficultyOf(29), 0);
  assert.equal(difficultyOf(35), 6);
  assert.equal(difficultyOf(36), 0);
  assert.ok(avg(6) > avg(0), `hard ${avg(6)} vs easy ${avg(0)}`);
});
