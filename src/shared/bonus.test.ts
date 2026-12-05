import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spotTask, writeTask } from './bonus.ts';
import { SPECS, sameMeaning } from './glyphs.ts';

test('bonus tasks are valid for every language and many days', () => {
  for (const spec of SPECS) {
    for (let day = 1; day <= 120; day++) {
      const w = writeTask(spec, day, day % 2 === 0);
      const parsed = spec.parse(w.answer);
      assert.ok(
        parsed && sameMeaning(parsed, w.meaning),
        `${spec.id} write ${day}`
      );

      const s = spotTask(spec, day, day % 2 === 1);
      assert.equal(s.options.length, 4);
      const bad = s.options.filter((o) => spec.parse(o) === null);
      assert.equal(bad.length, 1, `${spec.id} spot ${day}: exactly one broken`);
      assert.equal(spec.parse(s.options[s.brokenIndex] ?? []), null);
      const keys = s.options.map((o) => o.join());
      assert.equal(
        new Set(keys).size,
        s.options.length,
        `${spec.id} spot ${day}: distinct`
      );
    }
  }
});

test('the same day always gives the same round', () => {
  const spec = SPECS[0]!;
  assert.deepEqual(spotTask(spec, 9), spotTask(spec, 9));
  assert.deepEqual(writeTask(spec, 9), writeTask(spec, 9));
});
