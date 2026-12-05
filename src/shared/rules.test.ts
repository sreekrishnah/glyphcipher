import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  openLanguage,
  scoreFor,
  streakAfterSolve,
  streakNow,
  levelFor,
  titleFor,
  runSeconds,
  nextMilestone,
  topLiked,
} from './rules.ts';

test('score adds 20s per wrong answer and 30s per hint', () => {
  assert.equal(scoreFor(47, 0, 0), 47);
  assert.equal(scoreFor(47, 2, 0), 87);
  assert.equal(scoreFor(10, 1, 2), 90);
});

test('streak grows on consecutive days, resets after a gap, ignores same-day repeats', () => {
  assert.equal(streakAfterSolve(0, 0, 100), 1);
  assert.equal(streakAfterSolve(99, 3, 100), 4);
  assert.equal(streakAfterSolve(98, 3, 100), 1);
  assert.equal(streakAfterSolve(100, 3, 100), null);
});

test('streak shown on Home stays alive through yesterday and drops after a missed day', () => {
  assert.equal(streakNow(100, 4, 100), 4);
  assert.equal(streakNow(99, 4, 100), 4);
  assert.equal(streakNow(98, 4, 100), 0);
  assert.equal(streakNow(0, 0, 100), 0);
});

test('language 1 is always open and the calendar drips one more each day', () => {
  const none = Array(24).fill(0);
  assert.equal(openLanguage(none, 10, 1, 24), 1);
  assert.equal(openLanguage(none, 10, 7, 24), 7);
  assert.equal(openLanguage(none, 10, 99, 24), 24);
});

test('community solves open the next language early and in order', () => {
  const s = [10, 10, 9, 50, ...Array(20).fill(0)];
  assert.equal(openLanguage(s, 10, 1, 24), 3);
  assert.equal(openLanguage(s, 10, 5, 24), 5);
  assert.equal(openLanguage([10, 10, 10, ...Array(21).fill(0)], 10, 1, 24), 4);
});

test("Players' Pick is the most-liked non-starter riddle, newest wins ties", () => {
  const c = (id: string, likes: number, isSeeded = false) => ({
    id,
    likes,
    isSeeded,
  });
  assert.equal(topLiked([c('a', 0), c('b', 0)]), null);
  assert.equal(topLiked([c('s', 9, true), c('a', 1)])?.id, 'a');
  assert.equal(topLiked([c('new', 2), c('old', 2), c('x', 1)])?.id, 'new');
});

test('levels, titles and milestones never run out', () => {
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(5), 2);
  assert.equal(titleFor(1), 'Novice');
  assert.equal(titleFor(7), 'Oracle');
  assert.equal(titleFor(8), 'Oracle 2');
  assert.equal(titleFor(1000), 'Oracle 994');
  assert.equal(runSeconds(1), 30);
  assert.equal(runSeconds(500), 12);
  assert.equal(nextMilestone(0), 10);
  assert.equal(nextMilestone(999), 1000);
  assert.equal(nextMilestone(1000), 2000);
  assert.equal(nextMilestone(123456), 124000);
});
