import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import {
  ALL_GLYPHS,
  NOUNS,
  SPECS,
  VERBS,
  dayNumber,
  renderMeaning,
  sameMeaning,
  specForDay,
  type LanguageSpec,
  type Meaning,
} from '../../shared/glyphs';
import type {
  ApiError,
  AtlasEntry,
  DailyResponse,
  HintResponse,
  LeaderboardResponse,
  RiddleListResponse,
  SolvedInfo,
  SummaryResponse,
  TimesEntry,
  TimesResponse,
  ValidateResponse,
} from '../../shared/api';
import { getDayPostPermalink } from '../core/post';
import {
  attemptRiddle,
  createRiddle,
  deleteRiddle,
  getLeaderboard,
  listRiddles,
  parseGlyphArray,
  reportRiddle,
} from '../core/riddles';

export const api = new Hono();

// Community unlock: the crowd can open tomorrow's language early by decoding the current one this many times.
const goalTarget = (): number =>
  context.subredditName?.endsWith('_dev') ? 3 : 10;

const progressKey = (day: number, user: string) => `p:${day}:${user}`;
const statsKey = (day: number) => `stats:${day}`;
const userKey = (user: string) => `u:${user}`;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const parseBodyRecord = async (
  req: Request
): Promise<Record<string, unknown> | null> => {
  try {
    const raw: unknown = await req.json();
    return isRecord(raw) ? raw : null;
  } catch {
    return null;
  }
};

const asMeaning = (v: unknown): Meaning | null => {
  if (!isRecord(v)) return null;
  const noun = v.noun;
  const verb = v.verb;
  const plural = v.plural;
  const negated = v.negated;
  const validNoun = NOUNS.find((n) => n === noun);
  const validVerb = VERBS.find((vb) => vb === verb);
  if (!validNoun || !validVerb) return null;
  if (typeof plural !== 'boolean' || typeof negated !== 'boolean') return null;
  return { noun: validNoun, plural, verb: validVerb, negated };
};

const communitySolves = async (day: number): Promise<number> =>
  Number((await redis.hGet(statsKey(day), 'solves')) ?? 0);

// Language N is open once its calendar day has arrived (so the daily always drips), or earlier when the
// community has solved language N-1 enough times. Opened languages stay open.
const maxPlayableDay = async (): Promise<number> => {
  const target = goalTarget();
  let open = 1;
  while (open < SPECS.length && (await communitySolves(open)) >= target) open++;
  return Math.max(open, Math.min(dayNumber(), SPECS.length));
};

const resolveDay = async (rawDay: unknown): Promise<number> => {
  const today = dayNumber();
  const cap = await maxPlayableDay();
  if (typeof rawDay === 'number' && Number.isFinite(rawDay)) {
    return Math.min(Math.max(1, Math.floor(rawDay)), cap);
  }
  if (typeof rawDay === 'string' && rawDay.trim() !== '') {
    const parsed = Number(rawDay);
    if (Number.isFinite(parsed)) {
      return Math.min(Math.max(1, Math.floor(parsed)), cap);
    }
  }
  // shortcut: after the last language the daily cycles; progress is keyed by language, so replays show as solved
  return Math.min(((today - 1) % SPECS.length) + 1, cap);
};

const WRONG_PENALTY_SECONDS = 20;
const HINT_PENALTY_SECONDS = 30;
const MAX_SECONDS = 5999;
const timesKey = (day: number) => `lb:${day}`;

const solvedInfo = async (
  spec: LanguageSpec,
  user: string,
  day: number
): Promise<SolvedInfo> => {
  const prog = await redis.hGetAll(progressKey(day, user));
  const seconds = Number(prog.seconds ?? 0);
  const wrong = Number(prog.wrong ?? 0);
  const hints = Number(prog.hintsUsed ?? 0);
  const rank = await redis.zRank(timesKey(day), user);
  const truth = spec.parse(spec.target);
  const streak = currentStreak(await redis.hGetAll(userKey(user)));
  return {
    english: truth ? renderMeaning(truth) : '',
    rules: spec.rules,
    streak,
    seconds,
    wrong,
    hints,
    score: Number(prog.score ?? 0),
    rank: rank === undefined ? null : rank + 1,
  };
};

// Streak = consecutive UTC calendar days with at least one solve. Home, the result page and the
// summary all read it through currentStreak so they can never disagree.
const utcDay = (): number => Math.floor(Date.now() / 86_400_000);
const currentStreak = (u: Record<string, string>): number =>
  Number(u.lastDate ?? 0) >= utcDay() - 1 ? Number(u.streak ?? 0) : 0;

const bumpStreak = async (user: string) => {
  const u = await redis.hGetAll(userKey(user));
  const last = Number(u.lastDate ?? 0);
  const today = utcDay();
  if (last === today) return;
  const streak = last === today - 1 ? Number(u.streak ?? 0) + 1 : 1;
  await redis.hSet(userKey(user), {
    lastDate: String(today),
    streak: String(streak),
  });
};

const resolveUsername = async (userId: string): Promise<string> => {
  try {
    const uname = await reddit.getCurrentUsername();
    if (uname) {
      await redis.hSet(userKey(userId), { username: uname });
      return uname;
    }
  } catch {
    // ignore in offline/anon renders
  }
  const cached = await redis.hGet(userKey(userId), 'username');
  return cached || 'GuestScribe';
};

api.get('/daily', async (c) => {
  const today = dayNumber();
  const day = await resolveDay(c.req.query('day'));
  const spec = specForDay(day);
  const user = context.userId ?? 'anon';
  const todayLang = ((today - 1) % SPECS.length) + 1;

  const [p, stats, permalink] = await Promise.all([
    redis.hGetAll(progressKey(day, user)),
    redis.hGetAll(statsKey(day)),
    getDayPostPermalink(day === todayLang ? today : day),
  ]);

  if (p.solved !== '1' && !p.seenAt)
    await redis.hSet(progressKey(day, user), { seenAt: String(Date.now()) });

  const hintCount = Math.min(
    spec.rules.length,
    Math.max(0, Number(p.hints ?? 0))
  );
  const revealedHints = spec.rules.slice(0, hintCount);

  const unlocked = await maxPlayableDay();
  const target = goalTarget();
  const atlas: AtlasEntry[] = await Promise.all(
    SPECS.map(async (s, idx) => {
      const d = idx + 1;
      const prog = d === day ? p : await redis.hGetAll(progressKey(d, user));
      return {
        solves: await communitySolves(d),
        day: d,
        id: s.id,
        name: s.name,
        tagline: s.tagline,
        solved: prog.solved === '1',
        attempts: Number(prog.attempts ?? 0),
      };
    })
  );

  const nextSpec = specForDay(unlocked + 1);
  const teaserGlyph = nextSpec.target[0] ?? ALL_GLYPHS[0] ?? 'bird';

  const streak = currentStreak(await redis.hGetAll(userKey(user)));

  return c.json<DailyResponse>({
    day,
    today,
    unlocked,
    streak,
    id: spec.id,
    name: spec.name,
    tagline: spec.tagline,
    rulesCount: spec.rules.length,
    examples: spec.examples.map((glyphs) => {
      const m = spec.parse(glyphs);
      return { glyphs, english: m ? renderMeaning(m) : '' };
    }),
    target: spec.target,
    attempts: Number(p.attempts ?? 0),
    decodedToday: Number(stats.solves ?? 0),
    goalTarget: target,
    frontier: {
      day: unlocked,
      solves: atlas[unlocked - 1]?.solves ?? 0,
      target,
    },
    allOpen: unlocked >= SPECS.length,
    nextLanguage: { name: nextSpec.name, teaserGlyph },
    postPermalink: permalink,
    solved: p.solved === '1' ? await solvedInfo(spec, user, day) : null,
    revealedHints,
    atlas,
  });
});

api.post('/validate', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const answer = asMeaning(body?.answer);
  if (!answer) {
    return c.json<ApiError>(
      { status: 'error', message: 'Invalid answer payload.' },
      400
    );
  }
  const day = await resolveDay(body?.day);
  const spec = specForDay(day);
  const truth = spec.parse(spec.target);
  if (!truth) {
    return c.json<ApiError>(
      { status: 'error', message: 'Invalid language spec.' },
      500
    );
  }

  const user = context.userId ?? 'anon';
  const key = progressKey(day, user);
  const allRight = { noun: true, plural: true, verb: true, negated: true };

  // Already solved: do not let replays inflate stats.
  if ((await redis.hGet(key, 'solved')) === '1') {
    const [attemptsRaw, solvesRaw] = await Promise.all([
      redis.hGet(key, 'attempts'),
      redis.hGet(statsKey(day), 'solves'),
    ]);
    return c.json<ValidateResponse>({
      correct: true,
      attempts: Number(attemptsRaw ?? 0),
      decodedToday: Number(solvesRaw ?? 0),
      solved: await solvedInfo(spec, user, day),
      hits: allRight,
    });
  }

  const correct = sameMeaning(answer, truth);
  const attempts = await redis.hIncrBy(key, 'attempts', 1);
  if (attempts === 1) await redis.hIncrBy(statsKey(day), 'participants', 1);
  // Fall back to the first time the puzzle was seen, so skipping /start cannot score a 1-second solve.
  if (!(await redis.hGet(key, 'startedAt')))
    await redis.hSet(key, {
      startedAt: (await redis.hGet(key, 'seenAt')) ?? String(Date.now()),
    });
  await redis.hIncrBy(statsKey(day), 'attempts', 1);

  let decodedToday = Number((await redis.hGet(statsKey(day), 'solves')) ?? 0);
  // hIncrBy is atomic: only the first correct submit counts, so concurrent replays cannot double-count
  if (correct && (await redis.hIncrBy(key, 'solveLock', 1)) === 1) {
    const now = Date.now();
    const startedAt = Number((await redis.hGet(key, 'startedAt')) ?? now);
    const seconds = Math.min(
      MAX_SECONDS,
      Math.max(1, Math.round((now - startedAt) / 1000))
    );
    const wrong = attempts - 1;
    const hints = Number((await redis.hGet(key, 'hints')) ?? 0);
    const score =
      seconds + wrong * WRONG_PENALTY_SECONDS + hints * HINT_PENALTY_SECONDS;
    await redis.hSet(key, {
      solved: '1',
      solvedAt: String(now),
      seconds: String(seconds),
      wrong: String(wrong),
      hintsUsed: String(hints),
      score: String(score),
    });
    await resolveUsername(user); // cache the name for the fastest board
    await redis.zAdd(timesKey(day), { member: user, score });
    decodedToday = await redis.hIncrBy(statsKey(day), 'solves', 1);
    await bumpStreak(user); // any first solve keeps the streak: it counts days played, not which language
  }

  return c.json<ValidateResponse>({
    correct,
    attempts,
    decodedToday,
    solved: correct ? await solvedInfo(spec, user, day) : null,
    hits: {
      noun: answer.noun === truth.noun,
      plural: answer.plural === truth.plural,
      verb: answer.verb === truth.verb,
      negated: answer.negated === truth.negated,
    },
  });
});

api.post('/hint', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const day = await resolveDay(body?.day);
  const spec = specForDay(day);
  const rawIdx = typeof body?.index === 'number' ? Math.floor(body.index) : 0;
  const index = Math.min(Math.max(0, rawIdx), spec.rules.length - 1);
  const rule = spec.rules[index] ?? '';

  const user = context.userId ?? 'anon';
  const key = progressKey(day, user);
  const prevHints = Number((await redis.hGet(key, 'hints')) ?? 0);
  const solved = (await redis.hGet(key, 'solved')) === '1';
  if (!solved && index + 1 > prevHints) {
    await redis.hSet(key, { hints: String(index + 1) });
  }

  return c.json<HintResponse>({
    index,
    rule,
    totalRules: spec.rules.length,
  });
});

api.get('/scribe/list', async (c) => {
  const user = context.userId ?? 'anon';
  const [riddles, username] = await Promise.all([
    listRiddles(user),
    resolveUsername(user),
  ]);
  return c.json<RiddleListResponse>({ riddles, username });
});

api.post('/scribe/create', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const glyphs = parseGlyphArray(body?.glyphs);
  if (!glyphs) {
    return c.json<ApiError>(
      { status: 'error', message: 'Pick 2 to 6 valid glyphs.' },
      400
    );
  }
  const day = await resolveDay(body?.day);
  const user = context.userId ?? 'anon';
  const authorName = await resolveUsername(user);

  const created = await createRiddle(user, authorName, day, glyphs);
  if (!created.ok) {
    return c.json<ApiError>(
      { status: 'error', message: created.message },
      created.code
    );
  }
  return c.json({ riddle: created.riddle });
});

api.post('/scribe/attempt', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const riddleId = typeof body?.riddleId === 'string' ? body.riddleId : '';
  const choice = typeof body?.choice === 'string' ? body.choice : '';
  if (!riddleId || !choice) {
    return c.json<ApiError>(
      { status: 'error', message: 'Missing riddleId or choice.' },
      400
    );
  }
  const user = context.userId ?? 'anon';
  const outcome = await attemptRiddle(riddleId, user, choice);
  if (!outcome.ok) {
    return c.json<ApiError>(
      { status: 'error', message: outcome.message },
      outcome.code
    );
  }
  return c.json({ riddle: outcome.riddle, correct: outcome.correct });
});

api.post('/scribe/report', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const riddleId = typeof body?.riddleId === 'string' ? body.riddleId : '';
  if (!riddleId) {
    return c.json<ApiError>(
      { status: 'error', message: 'Missing riddleId.' },
      400
    );
  }
  const user = context.userId ?? 'anon';
  const res = await reportRiddle(riddleId, user);
  if (!res) {
    return c.json<ApiError>(
      { status: 'error', message: 'Riddle not found.' },
      404
    );
  }
  return c.json(res);
});

api.delete('/scribe/:id', async (c) => {
  const riddleId = c.req.param('id');
  const user = context.userId ?? 'anon';
  const outcome = await deleteRiddle(riddleId, user);
  if (!outcome.ok) {
    return c.json<ApiError>(
      { status: 'error', message: outcome.message },
      outcome.code
    );
  }
  return c.json({ deleted: true });
});

api.get('/leaderboard', async (c) => {
  const data: LeaderboardResponse = await getLeaderboard(10);
  return c.json<LeaderboardResponse>(data);
});

// The clock starts when a player opens an unsolved puzzle (first call wins).
api.post('/start', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const day = await resolveDay(body?.day);
  const key = progressKey(day, context.userId ?? 'anon');
  if (
    (await redis.hGet(key, 'solved')) !== '1' &&
    !(await redis.hGet(key, 'startedAt'))
  ) {
    await redis.hSet(key, { startedAt: String(Date.now()) });
  }
  return c.json({ ok: true });
});

// Fastest solvers: seconds + 20s per wrong answer + 30s per hint, lowest first.
api.get('/times', async (c) => {
  const day = await resolveDay(c.req.query('day'));
  const user = context.userId ?? 'anon';
  const rows = await redis.zRange(timesKey(day), 0, 19, { by: 'rank' });
  const toEntry = async (
    member: string,
    score: number,
    rank: number
  ): Promise<TimesEntry> => {
    const [prog, name] = await Promise.all([
      redis.hGetAll(progressKey(day, member)),
      redis.hGet(userKey(member), 'username'),
    ]);
    return {
      rank,
      username: name || 'GuestScribe',
      seconds: Number(prog.seconds ?? 0),
      wrong: Number(prog.wrong ?? 0),
      hints: Number(prog.hintsUsed ?? 0),
      score,
      isMe: member === user,
    };
  };
  const entries = await Promise.all(
    rows.map((r, i) => toEntry(r.member, r.score, i + 1))
  );
  let me = entries.find((e) => e.isMe) ?? null;
  if (!me) {
    const [rank, score] = await Promise.all([
      redis.zRank(timesKey(day), user),
      redis.zScore(timesKey(day), user),
    ]);
    if (rank !== undefined && score !== undefined)
      me = await toEntry(user, score, rank + 1);
  }
  return c.json<TimesResponse>({
    day,
    penaltySeconds: WRONG_PENALTY_SECONDS,
    hintPenaltySeconds: HINT_PENALTY_SECONDS,
    entries,
    me,
  });
});

// Everything the player has done so far: per-language results (with time) and riddle activity.
api.get('/summary', async (c) => {
  const user = context.userId ?? 'anon';
  const unlocked = await maxPlayableDay();
  const days = await Promise.all(
    SPECS.map(async (s, idx) => {
      const day = idx + 1;
      const [p, rank] = await Promise.all([
        redis.hGetAll(progressKey(day, user)),
        redis.zRank(timesKey(day), user),
      ]);
      return {
        day,
        name: s.name,
        open: day <= unlocked,
        solved: p.solved === '1',
        attempts: Number(p.attempts ?? 0),
        seconds: Number(p.seconds ?? 0),
        wrong: Number(p.wrong ?? 0),
        score: Number(p.score ?? 0),
        rank: rank === undefined ? null : rank + 1,
      };
    })
  );
  const cards = await listRiddles(user, 100);
  const mine = cards.filter((r) => r.isMine);
  const others = cards.filter((r) => !r.isMine && r.userAttempted);
  const u = await redis.hGetAll(userKey(user));
  return c.json<SummaryResponse>({
    streak: currentStreak(u),
    solvedCount: days.filter((d) => d.solved).length,
    total: SPECS.length,
    totalSeconds: days.reduce((n, d) => n + d.seconds, 0),
    days,
    riddles: {
      published: mine.length,
      solvesOnMine: mine.reduce((n, r) => n + r.solves, 0),
      attemptsOnMine: mine.reduce((n, r) => n + r.attempts, 0),
      attempted: others.length,
      solved: others.filter((r) => r.userSolved === true).length,
      mine: mine.map((r) => ({
        id: r.id,
        languageName: r.languageName,
        solves: r.solves,
        attempts: r.attempts,
        solveRate: r.solveRate,
      })),
    },
  });
});
