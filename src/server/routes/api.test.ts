import assert from 'node:assert/strict';
import { before, beforeEach, mock, test } from 'node:test';

// Route-level tests: the real Hono app and core modules run against an in-memory Redis and a fake Reddit.
// What this does NOT prove: real Redis latency/atomicity, real Reddit permissions, or the Devvit runtime.

type Hash = Map<string, string>;
const strings = new Map<string, string>();
const hashes = new Map<string, Hash>();
const ttls = new Map<string, number>();
const zsets = new Map<string, Map<string, number>>();
const hash = (k: string): Hash =>
  hashes.get(k) ?? hashes.set(k, new Map()).get(k)!;
const zset = (k: string) => zsets.get(k) ?? zsets.set(k, new Map()).get(k)!;
const sortedZ = (k: string) =>
  [...zset(k)]
    .map(([member, score]) => ({ member, score }))
    .sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));

const redis = {
  get: async (k: string) => strings.get(k),
  set: async (k: string, v: string, o?: { nx?: boolean }) => {
    // the real "already exists" reply is undocumented, so the fake returns a truthy oddity: nothing may rely on it
    if (o?.nx && strings.has(k)) return 'nil';
    strings.set(k, v);
    return 'OK';
  },
  del: async (...ks: (string | string[])[]) =>
    void ks.flat().forEach((k) => {
      strings.delete(k);
      hashes.delete(k);
      zsets.delete(k);
    }),
  expire: async (k: string, s: number) => void ttls.set(k, s),
  incrBy: async (k: string, n: number) => {
    const v = Number(strings.get(k) ?? 0) + n;
    strings.set(k, String(v));
    return v;
  },
  hGet: async (k: string, f: string) => hashes.get(k)?.get(f),
  hGetAll: async (k: string) => Object.fromEntries(hashes.get(k) ?? []),
  hSet: async (k: string, o: Record<string, string>) =>
    void Object.entries(o).forEach(([f, v]) => hash(k).set(f, v)),
  hDel: async (k: string, fs: string[]) =>
    fs.filter((f) => hashes.get(k)?.delete(f)).length,
  hSetNX: async (k: string, f: string, v: string) => {
    if (hash(k).has(f)) return 0;
    hash(k).set(f, v);
    return 1;
  },
  hIncrBy: async (k: string, f: string, n: number) => {
    const v = Number(hash(k).get(f) ?? 0) + n;
    hash(k).set(f, String(v));
    return v;
  },
  zAdd: async (k: string, ...ms: { member: string; score: number }[]) =>
    void ms.forEach((m) => zset(k).set(m.member, m.score)),
  zRem: async (k: string, ms: string[]) =>
    void ms.forEach((m) => zset(k).delete(m)),
  zScore: async (k: string, m: string) => zsets.get(k)?.get(m),
  zRank: async (k: string, m: string) => {
    const i = sortedZ(k).findIndex((x) => x.member === m);
    return i < 0 ? undefined : i;
  },
  zRange: async (
    k: string,
    start: number,
    stop: number,
    o?: { reverse?: boolean }
  ) => {
    const rows = sortedZ(k);
    return (o?.reverse ? rows.reverse() : rows).slice(start, stop + 1);
  },
};

const context: { userId?: string; postId?: string; subredditName: string } = {
  userId: 't2_alice',
  postId: 't3_post',
  subredditName: 'glyphcipher_dev',
};
const flairs = new Map<string, string>();
let flairFails = false;
const comments: string[] = [];
const commentTexts = new Map<string, string>();
const posts = { count: 0 };
let failEdit = false;
const reddit = {
  submitCustomPost: async () => ({
    id: `t3_post${++posts.count}`,
    permalink: '/r/x/comments/p',
  }),
  getCommentById: async (id: string) => {
    if (failEdit || !commentTexts.has(id)) throw new Error('gone');
    return {
      edit: async (o: { text: string }) => void commentTexts.set(id, o.text),
    };
  },
  getSnoovatarUrl: async (u: string) =>
    'https://i.redd.it/snoovatar/' + u + '.png',
  setUserFlair: async (o: { username: string; text?: string }) => {
    if (flairFails) throw new Error('not a mod');
    flairs.set(o.username, o.text ?? '');
  },
  removeUserFlair: async (_s: string, u: string) => void flairs.delete(u),
  createPostFlairTemplate: async () => ({ id: 'tpl1' }),
  setPostFlair: async () => undefined,
  getCurrentUsername: async () => context.userId?.replace('t2_', '') ?? 'anon',
  submitComment: async (o: { text: string }) => {
    comments.push(o.text);
    const id = `t1_c${comments.length}`;
    commentTexts.set(id, o.text);
    return { id, distinguish: async () => undefined };
  },
};

mock.module('@devvit/web/server', {
  namedExports: { context, reddit, redis, createServer: () => undefined },
});

type Api = {
  request: (p: string, i?: RequestInit) => Response | Promise<Response>;
};
let api: Api;
let shared: typeof import('../../shared/glyphs');
let puzzle: typeof import('../../shared/puzzle');
let bonus: typeof import('../../shared/bonus');

before(async () => {
  api = (await import('./api')).api;
  shared = await import('../../shared/glyphs');
  puzzle = await import('../../shared/puzzle');
  bonus = await import('../../shared/bonus');
});

beforeEach(() => {
  strings.clear();
  hashes.clear();
  zsets.clear();
  ttls.clear();
  commentTexts.clear();
  posts.count = 0;
  failEdit = false;
  comments.length = 0;
  flairs.clear();
  flairFails = false;
  context.userId = 't2_alice';
});

const post = (path: string, body: unknown) =>
  api.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
const getJson = async (path: string) => (await api.request(path)).json();

const solveToday = async () => {
  const d = await getJson('/daily');
  await post('/start', { day: d.day });
  const spec = shared.specForDay(d.day);
  const truth = spec.parse(puzzle.puzzleFor(spec, d.day).target);
  assert.ok(truth);
  const r = await post('/validate', { answer: truth, day: d.day });
  return { day: d.day as number, res: await r.json() };
};

test('the puzzle is withheld until /start, then revealed', async () => {
  const before = await getJson('/daily');
  assert.deepEqual(before.examples, []);
  assert.deepEqual(before.target, []);
  await post('/start', { day: before.day });
  const after = await getJson('/daily');
  assert.equal(after.examples.length, 3);
  assert.ok(after.target.length >= 2);
});

test('a wrong answer counts a try, the right one solves once and scores', async () => {
  const d = await getJson('/daily');
  await post('/start', { day: d.day });
  const wrong = await (
    await post('/validate', {
      answer: { noun: 'dog', plural: false, verb: 'sleep', negated: false },
      day: d.day,
    })
  ).json();
  assert.equal(wrong.correct, false);
  const { res } = await solveToday();
  assert.equal(res.correct, true);
  assert.equal(res.solved.wrong, 1);
  assert.equal(res.solved.score, res.solved.seconds + 20);
  assert.equal(res.solved.streak, 1);

  const again = await solveToday(); // replaying must not inflate anything
  assert.equal(again.res.decodedToday, 1);
  const times = await getJson(`/times?day=${again.day}`);
  assert.equal(times.entries.length, 1);
});

test('share-comment needs a solve and posts once', async () => {
  const d = await getJson('/daily');
  assert.equal((await post('/share-comment', { day: d.day })).status, 400);
  await solveToday();
  assert.equal((await post('/share-comment', { day: d.day })).status, 200);
  assert.equal((await post('/share-comment', { day: d.day })).status, 409);
  assert.equal(comments.length, 1);
  assert.match(comments[0] ?? '', /decoded GLYPH CIPHER #[0-9]+/);
});

test('Cipher Run: the server issues rounds, hides the key and judges answers', async () => {
  const first = await getJson('/run');
  assert.equal(first.task.round, 0);
  assert.equal(first.task.kind, 'write');
  assert.equal(JSON.stringify(first).includes('brokenIndex'), false);
  assert.equal(JSON.stringify(first).includes('"answer"'), false);

  // a client cannot claim "correct" or jump rounds
  assert.equal(
    (await post('/run/answer', { round: 5, correct: true })).status,
    409
  );
  const cheat = await (
    await post('/run/answer', { round: 0, correct: true })
  ).json();
  assert.equal(cheat.correct, false);

  const next = await getJson('/run');
  assert.equal(next.task.round, 1);
  assert.equal(next.task.kind, 'spot');
  assert.equal(next.combo, 0);
});

test('Cipher Run: right answers climb forever, 5 correct is a level-up', async () => {
  let leveled = false;
  for (let i = 0; i < 5; i++) {
    const s = await getJson('/run');
    const t = bonus.runTask(s.rounds, s.level);
    const body = t.write
      ? { round: s.rounds, glyphs: t.write.answer }
      : { round: s.rounds, pick: t.spot?.brokenIndex };
    const r = await (await post('/run/answer', body)).json();
    assert.equal(r.correct, true, `round ${i}`);
    leveled = r.leveledUp;
  }
  assert.equal(leveled, true);
  const s = await getJson('/run');
  assert.equal(s.level, 2);
  assert.equal(s.solved, 5);
  assert.equal(s.best, 5);
});

test('Cipher Run: a correct answer after the clock is a miss', async () => {
  const s = await getJson('/run');
  const t = bonus.runTask(s.rounds, s.level);
  hash('run:t2_alice').set('startedAt', String(Date.now() - 120_000));
  const r = await (
    await post('/run/answer', { round: s.rounds, glyphs: t.write?.answer })
  ).json();
  assert.equal(r.correct, false);
  assert.equal(r.combo, 0);
});

test('likes toggle, and authors cannot like their own riddle', async () => {
  const list = await getJson('/scribe/list');
  const seed = list.riddles[0];
  const on = await (await post('/scribe/like', { riddleId: seed.id })).json();
  assert.deepEqual([on.likes, on.likedByMe], [1, true]);
  const off = await (await post('/scribe/like', { riddleId: seed.id })).json();
  assert.deepEqual([off.likes, off.likedByMe], [0, false]);

  const { day } = await solveToday(); // writing riddles opens once the day is decoded
  const spec = shared.specForDay(day);
  const glyphs = spec.format({
    noun: 'cat',
    plural: false,
    verb: 'run',
    negated: false,
  });
  const mine = await (await post('/scribe/create', { glyphs, day })).json();
  assert.equal(
    (await post('/scribe/like', { riddleId: mine.riddle.id })).status,
    400
  );
  context.userId = 't2_bob';
  const bob = await (
    await post('/scribe/like', { riddleId: mine.riddle.id })
  ).json();
  assert.equal(bob.likes, 1);
});

test('summary keeps all-time counts and a rolling window', async () => {
  await solveToday();
  const s = await getJson('/summary');
  assert.equal(s.solvedCount, 1);
  assert.equal(s.days.length, 24);
  assert.equal('total' in s, false);
  assert.equal(s.run.level, 1);
});

test('an answer without /start is refused, so nobody scores a 1-second solve', async () => {
  const d = await getJson('/daily');
  const spec = shared.specForDay(d.day);
  const truth = spec.parse(puzzle.puzzleFor(spec, d.day).target);
  const r = await post('/validate', { answer: truth, day: d.day });
  assert.equal(r.status, 409);
});

test('writing a riddle needs the day decoded first (no free answer oracle)', async () => {
  const d = await getJson('/daily');
  const glyphs = shared.specForDay(d.day).format({
    noun: 'cat',
    plural: false,
    verb: 'run',
    negated: false,
  });
  assert.equal(
    (await post('/scribe/create', { glyphs, day: d.day })).status,
    403
  );
});

test('logged-out viewers can read but not write or run', async () => {
  context.userId = undefined;
  assert.equal((await api.request('/daily')).status, 200);
  assert.equal((await post('/start', { day: 1 })).status, 401);
  assert.equal((await api.request('/run')).status, 401);
});

test('a Cipher Run round left open past its clock is forfeited on reload', async () => {
  const first = await getJson('/run');
  hash('run:t2_alice').set('startedAt', String(Date.now() - 600_000));
  const back = await getJson('/run');
  assert.equal(back.task.round, first.task.round + 1);
  assert.equal(back.combo, 0);
});

test('double taps do not double count (like, share, run answer)', async () => {
  const list = await getJson('/scribe/list');
  const seed = list.riddles[0];
  await Promise.all([
    post('/scribe/like', { riddleId: seed.id }),
    post('/scribe/like', { riddleId: seed.id }),
  ]);
  const after = (await getJson('/scribe/list')).riddles.find(
    (r: { id: string }) => r.id === seed.id
  );
  assert.equal(after.likes, 1);

  const { day } = await solveToday();
  await Promise.all([
    post('/share-comment', { day }),
    post('/share-comment', { day }),
  ]);
  assert.equal(comments.length, 1);

  const s = await getJson('/run');
  const t = bonus.runTask(s.rounds, s.level);
  const body = t.write
    ? { round: s.rounds, glyphs: t.write.answer }
    : { round: s.rounds, pick: t.spot?.brokenIndex };
  await Promise.all([post('/run/answer', body), post('/run/answer', body)]);
  assert.equal((await getJson('/run')).solved, 1);
});

test('the fastest board carries each player snoovatar', async () => {
  await solveToday();
  const t = await getJson('/times');
  assert.equal(t.entries[0].avatarUrl, 'https://i.redd.it/snoovatar/alice.png');
});

test('streak flair is opt-in, follows a solve, and clears on opt-out', async () => {
  const s0 = await getJson('/summary');
  assert.equal(s0.flair, false);
  await solveToday();
  assert.equal(flairs.size, 0, 'no flair without opting in');
  const on = await (await post('/flair', { on: true })).json();
  assert.deepEqual(on, { on: true, applied: true });
  assert.equal(flairs.get('alice'), '1-day streak');
  assert.equal((await getJson('/summary')).flair, true);
  const off = await (await post('/flair', { on: false })).json();
  assert.equal(off.on, false);
  assert.equal(flairs.has('alice'), false);
});

test('flair that Reddit refuses is reported, not stored as on', async () => {
  flairFails = true;
  const r = await (await post('/flair', { on: true })).json();
  assert.deepEqual(r, { on: false, applied: false });
  assert.equal((await getJson('/summary')).flair, false);
});

test('claim: one winner, a TTL, and a stale claim is taken over', async () => {
  const { claim } = await import('../core/game');
  assert.equal(await claim('k1', 60), true);
  assert.equal(ttls.get('k1'), 60);
  assert.equal(await claim('k1', 60), false, 'second claimer loses');
  hash('k1').set('c', String(Date.now() - 61_000)); // the first owner crashed before expire
  assert.equal(await claim('k1', 60), true, 'stale claim is reclaimed');
});

test('two racing triggers create exactly one daily post', async () => {
  const { ensureDailyPost } = await import('../core/post');
  await Promise.all([ensureDailyPost(), ensureDailyPost(), ensureDailyPost()]);
  assert.equal(posts.count, 1);
  assert.equal((await ensureDailyPost()).created, false);
});

test('the live board is created once, edited after, and renewed at most hourly', async () => {
  const { updateBoard } = await import('../core/board');
  await updateBoard();
  assert.equal(commentTexts.size, 2, 'intro comment + board comment');
  const before = commentTexts.size;
  await updateBoard();
  assert.equal(commentTexts.size, before, 'edit in place, no new comment');
  failEdit = true; // a mod removed it, or Reddit hiccuped
  await updateBoard();
  assert.equal(commentTexts.size, before + 1, 'first failure renews');
  await updateBoard();
  assert.equal(
    commentTexts.size,
    before + 1,
    'second failure within the hour does not spam'
  );
});
