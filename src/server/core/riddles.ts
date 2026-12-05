import { redis } from '@devvit/web/server';
import type {
  LeaderboardResponse,
  RiddleCard,
  ScribeLeaderboardEntry,
} from '../../shared/api';
import { topLiked } from '../../shared/rules';
import {
  ALL_GLYPHS,
  buildChoices,
  renderMeaning,
  specForDay,
  type Glyph,
  type Meaning,
} from '../../shared/glyphs';

const RIDDLE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const REPORT_HIDE_THRESHOLD = 3;

const RIDDLES_INDEX_KEY = 'riddles:index';
const RIDDLES_SEEDED_KEY = 'riddles:seeded:v3';
const SCRIBES_LEADERBOARD_KEY = 'scribes:leaderboard';

const riddleKey = (id: string) => `riddle:${id}`;
const riddleAttemptsKey = (id: string) => `riddle:attempts:${id}`;
const riddleReportsKey = (id: string) => `riddle:reports:${id}`;
const riddleLikesKey = (id: string) => `riddle:likes:${id}`;
const scribeStatsKey = (authorId: string) => `scribes:stats:${authorId}`;

const isGlyph = (v: unknown): v is Glyph =>
  typeof v === 'string' && ALL_GLYPHS.some((g) => g === v);

export const parseGlyphArray = (raw: unknown): Glyph[] | null => {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 6) return null;
  const out: Glyph[] = [];
  for (const item of raw) {
    if (!isGlyph(item)) return null;
    out.push(item);
  }
  return out;
};

const parseStringArray = (raw: string | undefined): string[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return [];
  }
};

const parseStoredGlyphs = (raw: string | undefined): Glyph[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return parseGlyphArray(parsed) ?? [];
  } catch {
    return [];
  }
};

const hashSeed = (id: string): number => {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
};

const computeScribeScore = (
  published: number,
  solves: number,
  attempts: number,
  likes: number
): number => {
  const rate = attempts > 0 ? solves / attempts : 0;
  const clarityBonus = Math.round(rate * Math.min(attempts, 10) * 2);
  // publishing points are capped so spamming riddles cannot climb the board; solves do the work
  // likes are capped too: alt accounts cannot buy the board
  const likePoints = Math.min(likes, 10) * 3;
  return Math.max(
    0,
    Math.min(published, 5) * 5 + solves * 10 + clarityBonus + likePoints
  );
};

const updateScribeStats = async (
  authorId: string,
  authorName: string,
  deltaPublished: number,
  deltaSolves: number,
  deltaAttempts: number,
  deltaLikes = 0
) => {
  const key = scribeStatsKey(authorId);
  const existing = await redis.hGetAll(key);
  const published = Math.max(
    0,
    Number(existing.published ?? 0) + deltaPublished
  );
  const solves = Math.max(0, Number(existing.solves ?? 0) + deltaSolves);
  const attempts = Math.max(0, Number(existing.attempts ?? 0) + deltaAttempts);
  const likes = Math.max(0, Number(existing.likes ?? 0) + deltaLikes);
  const score = computeScribeScore(published, solves, attempts, likes);

  await redis.hSet(key, {
    username: authorName,
    published: String(published),
    solves: String(solves),
    attempts: String(attempts),
    likes: String(likes),
    score: String(score),
  });
  await redis.zAdd(SCRIBES_LEADERBOARD_KEY, { member: authorId, score });
};

// Starter riddles are published by the app itself with zero stats: no invented players or counts.
const HOUSE_AUTHOR = 'Glyph Cipher';

type SeedSpec = {
  id: string;
  day: number;
  meaning: Meaning;
};

const SEEDED_RIDDLES: SeedSpec[] = [
  {
    id: 'seed_01',
    day: 1,
    meaning: { noun: 'dog', plural: true, verb: 'run', negated: true },
  },
  {
    id: 'seed_02',
    day: 1,
    meaning: { noun: 'bird', plural: false, verb: 'eat', negated: false },
  },
  {
    id: 'seed_03',
    day: 1,
    meaning: { noun: 'fish', plural: true, verb: 'sleep', negated: false },
  },
  {
    id: 'seed_04',
    day: 1,
    meaning: { noun: 'cat', plural: false, verb: 'eat', negated: true },
  },
  {
    id: 'seed_05',
    day: 1,
    meaning: { noun: 'bird', plural: true, verb: 'run', negated: false },
  },
  {
    id: 'seed_06',
    day: 1,
    meaning: { noun: 'fish', plural: false, verb: 'run', negated: true },
  },
  {
    id: 'seed_07',
    day: 2,
    meaning: { noun: 'cat', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'seed_08',
    day: 2,
    meaning: { noun: 'dog', plural: false, verb: 'eat', negated: false },
  },
  {
    id: 'seed_09',
    day: 3,
    meaning: { noun: 'fish', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'seed_10',
    day: 3,
    meaning: { noun: 'bird', plural: false, verb: 'sleep', negated: false },
  },
  {
    id: 'seed_11',
    day: 4,
    meaning: { noun: 'dog', plural: true, verb: 'sleep', negated: true },
  },
  {
    id: 'seed_12',
    day: 5,
    meaning: { noun: 'cat', plural: true, verb: 'eat', negated: false },
  },
  {
    id: 'seed_13',
    day: 6,
    meaning: { noun: 'bird', plural: true, verb: 'eat', negated: true },
  },
  {
    id: 'seed_14',
    day: 7,
    meaning: { noun: 'fish', plural: true, verb: 'run', negated: true },
  },
];

export const ensureSeededRiddles = async () => {
  const already = await redis.get(RIDDLES_SEEDED_KEY);
  if (already === '1') return;

  const baseTs = Date.UTC(2026, 11, 1);
  for (let i = 0; i < SEEDED_RIDDLES.length; i++) {
    const item = SEEDED_RIDDLES[i];
    if (!item) continue;
    const spec = specForDay(item.day);
    const glyphs = spec.format(item.meaning);
    const meaning = renderMeaning(item.meaning);
    const choices = buildChoices(item.meaning, hashSeed(item.id));
    const createdAt = baseTs + (SEEDED_RIDDLES.length - i) * 60_000;

    await redis.hSet(riddleKey(item.id), {
      id: item.id,
      day: String(item.day),
      authorId: 'seed:house',
      authorName: HOUSE_AUTHOR,
      glyphs: JSON.stringify(glyphs),
      meaning,
      choices: JSON.stringify(choices),
      attempts: '0',
      solves: '0',
      reports: '0',
      hidden: '0',
      isSeeded: '1',
      createdAt: String(createdAt),
    });
    await redis.zAdd(RIDDLES_INDEX_KEY, { member: item.id, score: createdAt });
  }

  await redis.set(RIDDLES_SEEDED_KEY, '1');
};

const hydrateRiddle = async (
  id: string,
  viewerId: string
): Promise<RiddleCard | null> => {
  const [data, priorAttempt, myLike] = await Promise.all([
    redis.hGetAll(riddleKey(id)),
    redis.hGet(riddleAttemptsKey(id), viewerId),
    redis.hGet(riddleLikesKey(id), viewerId),
  ]);
  if (!data.id || data.hidden === '1') return null;

  const day = Number(data.day ?? 1);
  const spec = specForDay(day);
  const attempts = Number(data.attempts ?? 0);
  const solves = Number(data.solves ?? 0);
  const isMine = data.authorId === viewerId;

  const userAttempted = priorAttempt !== undefined;
  const userSolved =
    priorAttempt === '1' ? true : priorAttempt === '0' ? false : null;

  return {
    id: data.id,
    day,
    languageName: spec.name,
    authorName: data.authorName ?? 'scribe',
    isMine,
    isSeeded: data.isSeeded === '1',
    glyphs: parseStoredGlyphs(data.glyphs),
    choices: parseStringArray(data.choices),
    attempts,
    solves,
    solveRate: attempts > 0 ? Math.round((solves / attempts) * 100) : null,
    likes: Number(data.likes ?? 0),
    likedByMe: myLike === '1',
    userAttempted,
    userSolved,
    correctChoice: userAttempted || isMine ? (data.meaning ?? null) : null,
  };
};

export const listRiddles = async (
  viewerId: string,
  limit = 25
): Promise<RiddleCard[]> => {
  await ensureSeededRiddles();
  const entries = await redis.zRange(RIDDLES_INDEX_KEY, 0, limit - 1, {
    by: 'rank',
    reverse: true,
  });

  // fetched in parallel: one round trip instead of one per riddle
  const hydrated = await Promise.all(
    entries.map((entry) => hydrateRiddle(entry.member, viewerId))
  );
  return hydrated.filter(
    (card): card is RiddleCard =>
      card !== null && card.glyphs.length > 0 && card.choices.length === 4
  );
};

export const createRiddle = async (
  authorId: string,
  authorName: string,
  day: number,
  glyphs: Glyph[]
): Promise<
  | { ok: true; riddle: RiddleCard }
  | { ok: false; code: 400 | 409 | 429; message: string }
> => {
  await ensureSeededRiddles();
  const spec = specForDay(day);
  const parsed = spec.parse(glyphs);
  if (!parsed) {
    return {
      ok: false,
      code: 400,
      message: `Invalid glyph sequence for ${spec.name}.`,
    };
  }

  // Prevent exact duplicate publish by the same author on the same day.
  const recent = await redis.zRange(RIDDLES_INDEX_KEY, 0, 19, {
    by: 'rank',
    reverse: true,
  });
  const glyphStr = JSON.stringify(glyphs);
  for (const item of recent) {
    const existing = await redis.hGetAll(riddleKey(item.member));
    if (
      existing.hidden !== '1' &&
      existing.authorId === authorId &&
      Number(existing.day ?? 0) === day &&
      existing.glyphs === glyphStr
    ) {
      return {
        ok: false,
        code: 409,
        message: 'You already published this exact riddle today.',
      };
    }
  }

  // At most 5 riddles per player per UTC day.
  const rateKey = `rl:riddle:${authorId}:${Math.floor(Date.now() / 86_400_000)}`;
  if ((await redis.incrBy(rateKey, 1)) > 5) {
    return {
      ok: false,
      code: 429,
      message: 'Daily limit reached: 5 riddles a day. Come back tomorrow!',
    };
  }
  await redis.expire(rateKey, 172_800);

  const now = Date.now();
  const id = `r_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const meaning = renderMeaning(parsed);
  const choices = buildChoices(parsed, hashSeed(id));

  await redis.hSet(riddleKey(id), {
    id,
    day: String(day),
    authorId,
    authorName,
    glyphs: glyphStr,
    meaning,
    choices: JSON.stringify(choices),
    attempts: '0',
    solves: '0',
    likes: '0',
    reports: '0',
    hidden: '0',
    isSeeded: '0',
    createdAt: String(now),
  });
  await redis.expire(riddleKey(id), RIDDLE_TTL_SECONDS);
  await redis.zAdd(RIDDLES_INDEX_KEY, { member: id, score: now });
  await updateScribeStats(authorId, authorName, 1, 0, 0);

  const card = await hydrateRiddle(id, authorId);
  if (!card) {
    return { ok: false, code: 400, message: 'Failed to create riddle.' };
  }
  return { ok: true, riddle: card };
};

export const attemptRiddle = async (
  riddleId: string,
  userId: string,
  choice: string
): Promise<
  | { ok: true; riddle: RiddleCard; correct: boolean }
  | { ok: false; code: 400 | 404; message: string }
> => {
  const attemptsKey = riddleAttemptsKey(riddleId);
  const [data, prior] = await Promise.all([
    redis.hGetAll(riddleKey(riddleId)),
    redis.hGet(attemptsKey, userId),
  ]);
  if (!data.id || data.hidden === '1') {
    return { ok: false, code: 404, message: 'Riddle not found.' };
  }
  if (data.authorId === userId) {
    return {
      ok: false,
      code: 400,
      message: 'You cannot attempt your own riddle.',
    };
  }

  if (prior !== undefined) {
    const hydrated = await hydrateRiddle(riddleId, userId);
    if (!hydrated)
      return { ok: false, code: 404, message: 'Riddle not found.' };
    return { ok: true, riddle: hydrated, correct: prior === '1' };
  }

  const correct = choice === data.meaning;
  // claim the attempt atomically: a double tap (or two tabs) must not count twice or pay the author twice
  if (!(await redis.hSetNX(attemptsKey, userId, correct ? '1' : '0'))) {
    const again = await hydrateRiddle(riddleId, userId);
    if (!again) return { ok: false, code: 404, message: 'Riddle not found.' };
    return {
      ok: true,
      riddle: again,
      correct: (await redis.hGet(attemptsKey, userId)) === '1',
    };
  }
  // independent writes run together; the starter riddles are not tied to a ranked scribe
  await Promise.all([
    redis.expire(attemptsKey, RIDDLE_TTL_SECONDS),
    redis.hIncrBy(riddleKey(riddleId), 'attempts', 1),
    correct ? redis.hIncrBy(riddleKey(riddleId), 'solves', 1) : null,
    data.authorId && data.isSeeded !== '1'
      ? updateScribeStats(
          data.authorId,
          data.authorName ?? 'scribe',
          0,
          correct ? 1 : 0,
          1
        )
      : null,
  ]);

  const hydrated = await hydrateRiddle(riddleId, userId);
  if (!hydrated) return { ok: false, code: 404, message: 'Riddle not found.' };
  return { ok: true, riddle: hydrated, correct };
};

// Toggle a like. Authors cannot like their own riddle; starter riddles take likes but score nobody.
export const likeRiddle = async (
  riddleId: string,
  userId: string
): Promise<
  | { ok: true; likes: number; likedByMe: boolean }
  | { ok: false; code: 400 | 404; message: string }
> => {
  const data = await redis.hGetAll(riddleKey(riddleId));
  if (!data.id || data.hidden === '1') {
    return { ok: false, code: 404, message: 'Riddle not found.' };
  }
  if (data.authorId === userId) {
    return {
      ok: false,
      code: 400,
      message: 'You cannot like your own riddle.',
    };
  }
  const key = riddleLikesKey(riddleId);
  const liked = (await redis.hGet(key, userId)) === '1';
  // only the request that really flips the like moves the counter, so double taps cannot drift it
  let delta: number;
  if (liked) {
    delta = (await redis.hDel(key, [userId])) > 0 ? -1 : 0;
  } else {
    delta = (await redis.hSetNX(key, userId, '1')) ? 1 : 0;
    if (delta) await redis.expire(key, RIDDLE_TTL_SECONDS);
  }
  const likes = Math.max(
    0,
    delta === 0
      ? Number(data.likes ?? 0)
      : await redis.hIncrBy(riddleKey(riddleId), 'likes', delta)
  );
  if (delta !== 0 && data.authorId && data.isSeeded !== '1') {
    await updateScribeStats(
      data.authorId,
      data.authorName ?? 'scribe',
      0,
      0,
      0,
      delta
    );
  }
  return { ok: true, likes, likedByMe: delta === 0 ? liked : delta === 1 };
};

// Riddle of the day: the most-liked community riddle among the latest 25 (null until someone has a like).
export const topRiddle = async (): Promise<RiddleCard | null> =>
  topLiked(await listRiddles('', 25));

export const reportRiddle = async (
  riddleId: string,
  userId: string
): Promise<{ reported: boolean; hidden: boolean } | null> => {
  const data = await redis.hGetAll(riddleKey(riddleId));
  if (!data.id) return null;

  const repKey = riddleReportsKey(riddleId);
  // one report per account, claimed atomically so parallel calls cannot reach the hide threshold alone
  if (!(await redis.hSetNX(repKey, userId, '1'))) {
    return { reported: true, hidden: data.hidden === '1' };
  }
  await redis.expire(repKey, RIDDLE_TTL_SECONDS);
  const totalReports = await redis.hIncrBy(riddleKey(riddleId), 'reports', 1);
  const shouldHide =
    data.isSeeded !== '1' && totalReports >= REPORT_HIDE_THRESHOLD;
  if (shouldHide) {
    await redis.hSet(riddleKey(riddleId), { hidden: '1' });
    await redis.zRem(RIDDLES_INDEX_KEY, [riddleId]);
  }
  return { reported: true, hidden: shouldHide || data.hidden === '1' };
};

export const deleteRiddle = async (
  riddleId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; code: 403 | 404; message: string }> => {
  const data = await redis.hGetAll(riddleKey(riddleId));
  if (!data.id) {
    return { ok: false, code: 404, message: 'Riddle not found.' };
  }
  if (data.authorId !== userId) {
    return {
      ok: false,
      code: 403,
      message: 'Only the author can delete this riddle.',
    };
  }

  await redis.zRem(RIDDLES_INDEX_KEY, [riddleId]);
  await redis.del(riddleKey(riddleId));
  await redis.del(riddleAttemptsKey(riddleId));
  await redis.del(riddleReportsKey(riddleId));
  await redis.del(riddleLikesKey(riddleId));
  await updateScribeStats(
    userId,
    data.authorName ?? 'scribe',
    -1,
    0,
    0,
    -Number(data.likes ?? 0)
  );

  return { ok: true };
};

export const getLeaderboard = async (
  limit = 10
): Promise<LeaderboardResponse> => {
  await ensureSeededRiddles();
  const top = await redis.zRange(SCRIBES_LEADERBOARD_KEY, 0, limit - 1, {
    by: 'rank',
    reverse: true,
  });

  const entries: ScribeLeaderboardEntry[] = [];
  for (const row of top) {
    if (row.member.startsWith('seed:')) continue; // the house account is not a ranked player
    const stats = await redis.hGetAll(scribeStatsKey(row.member));
    const published = Number(stats.published ?? 0);
    if (published <= 0) continue;
    const solves = Number(stats.solves ?? 0);
    const attempts = Number(stats.attempts ?? 0);
    const solveRate =
      attempts > 0 ? Math.round((solves / attempts) * 100) : 100;
    entries.push({
      rank: entries.length + 1,
      username: stats.username ?? 'scribe',
      published,
      solves,
      attempts,
      solveRate,
      score: Math.round(row.score),
    });
  }
  return { entries };
};
