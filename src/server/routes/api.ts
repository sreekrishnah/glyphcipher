import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import { runTask } from '../../shared/bonus';
import { puzzleFor } from '../../shared/puzzle';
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
import {
  HINT_PENALTY_SECONDS,
  WRONG_PENALTY_SECONDS,
  fmtClock,
  RUN_LEVEL_SIZE,
  levelFor,
  nextMilestone,
  scoreFor,
  streakAfterSolve,
  streakNow,
  titleFor,
} from '../../shared/rules';
import type {
  ApiError,
  FlairResponse,
  AtlasEntry,
  DailyResponse,
  HintResponse,
  LeaderboardResponse,
  RiddleListResponse,
  RunAnswerResponse,
  RunResponse,
  RunState,
  SolvedInfo,
  SummaryResponse,
  TimesEntry,
  TimesResponse,
  ValidateResponse,
} from '../../shared/api';
import {
  communitySolves,
  goalTarget,
  maxPlayableDay,
  progressKey,
  statsKey,
  timesKey,
  userKey,
  claim,
} from '../core/game';
import { getDayPostPermalink } from '../core/post';
import {
  attemptRiddle,
  createRiddle,
  deleteRiddle,
  getLeaderboard,
  likeRiddle,
  listRiddles,
  parseGlyphArray,
  reportRiddle,
} from '../core/riddles';
import { applyFlair, avatarFor, clearFlair } from '../core/flair';

export const api = new Hono();

// Anything that writes (and Cipher Run, which keeps server state) needs a real account: logged-out viewers
// must not share one "anon" profile, streak and riddle quota.
api.use('*', async (c, next) => {
  if (
    !context.userId &&
    (c.req.method === 'POST' || c.req.path.endsWith('/run'))
  ) {
    return c.json<ApiError>(
      { status: 'error', message: 'Log in to Reddit to play.' },
      401
    );
  }
  await next();
});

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

// A puzzle id is the language number for the 24 authored languages (atlas) and the calendar day for every
// later daily, so each new day is its own puzzle with its own times and streak credit.
const resolveDay = async (rawDay: unknown): Promise<number> => {
  const today = dayNumber();
  const cap = await maxPlayableDay();
  const asNum =
    typeof rawDay === 'number'
      ? rawDay
      : typeof rawDay === 'string' && rawDay.trim() !== ''
        ? Number(rawDay)
        : NaN;
  if (Number.isFinite(asNum)) {
    const d = Math.max(1, Math.floor(asNum));
    return d > SPECS.length ? Math.min(d, today) : Math.min(d, cap);
  }
  return today > SPECS.length ? today : Math.min(today, cap);
};

const MAX_SECONDS = 5999;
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
  const truth = spec.parse(puzzleFor(spec, day).target);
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
  streakNow(Number(u.lastDate ?? 0), Number(u.streak ?? 0), utcDay());

const bumpStreak = async (user: string) => {
  const u = await redis.hGetAll(userKey(user));
  const today = utcDay();
  const streak = streakAfterSolve(
    Number(u.lastDate ?? 0),
    Number(u.streak ?? 0),
    today
  );
  if (streak === null) return;
  await redis.hSet(userKey(user), {
    lastDate: String(today),
    streak: String(streak),
  });
};

// Refreshes the opted-in player's flair after a solve; never throws, never blocks the solve.
const refreshFlair = async (user: string) => {
  const u = await redis.hGetAll(userKey(user));
  if (u.flair !== '1') return;
  await applyFlair(user, await resolveUsername(user), currentStreak(u));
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
  const puzzle = puzzleFor(spec, day);
  const user = context.userId ?? 'anon';

  const [p, stats, permalink] = await Promise.all([
    redis.hGetAll(progressKey(day, user)),
    redis.hGetAll(statsKey(day)),
    getDayPostPermalink(day),
  ]);

  const started = p.solved === '1' || Boolean(p.startedAt);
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
    // The puzzle itself is only sent once the clock has started (POST /start), so the time on the
    // board always begins at the moment the player could first see it, and Home time is never charged.
    examples: (started ? puzzle.examples : []).map((glyphs) => {
      const m = spec.parse(glyphs);
      return { glyphs, english: m ? renderMeaning(m) : '' };
    }),
    target: started ? puzzle.target : [],
    attempts: Number(p.attempts ?? 0),
    decodedToday: Number(stats.solves ?? 0),
    goalTarget: target,
    // all languages open: the goal becomes today's community decodes, with milestones that never run out
    frontier:
      unlocked >= SPECS.length
        ? {
            day: unlocked,
            solves: Number(stats.solves ?? 0),
            target: nextMilestone(Number(stats.solves ?? 0)),
          }
        : {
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
  const truth = spec.parse(puzzleFor(spec, day).target);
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

  // The clock only ever starts at POST /start (the puzzle is withheld until then); no start, no answer.
  const startedAtRaw = await redis.hGet(key, 'startedAt');
  if (!startedAtRaw) {
    return c.json<ApiError>(
      { status: 'error', message: 'Open the puzzle first.' },
      409
    );
  }
  const correct = sameMeaning(answer, truth);
  const attempts = await redis.hIncrBy(key, 'attempts', 1);
  if (attempts === 1) await redis.hIncrBy(statsKey(day), 'participants', 1);
  await redis.hIncrBy(statsKey(day), 'attempts', 1);

  let decodedToday = Number((await redis.hGet(statsKey(day), 'solves')) ?? 0);
  // hIncrBy is atomic: only the first correct submit counts, so concurrent replays cannot double-count
  if (correct && (await redis.hIncrBy(key, 'solveLock', 1)) === 1) {
    try {
      const now = Date.now();
      const seconds = Math.min(
        MAX_SECONDS,
        Math.max(1, Math.round((now - Number(startedAtRaw)) / 1000))
      );
      const wrong = attempts - 1;
      const hints = Number((await redis.hGet(key, 'hints')) ?? 0);
      const score = scoreFor(seconds, wrong, hints);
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
      await redis.hIncrBy(userKey(user), 'decoded', 1);
      await redis.hIncrBy(userKey(user), 'totalSeconds', seconds);
      await bumpStreak(user); // any first solve keeps the streak: it counts days played, not which language
      await refreshFlair(user);
    } catch (err) {
      await redis.hDel(key, ['solveLock']); // a failed write must not strand the player: let the next submit retry
      throw err;
    }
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
  // Writing riddles shows the language's rules and meanings, so it opens once the day is decoded (no free answer oracle).
  if ((await redis.hGet(progressKey(day, user), 'solved')) !== '1') {
    return c.json<ApiError>(
      {
        status: 'error',
        message: 'Decode this puzzle first to write riddles.',
      },
      403
    );
  }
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

api.post('/scribe/like', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const riddleId = typeof body?.riddleId === 'string' ? body.riddleId : '';
  if (!riddleId) {
    return c.json<ApiError>(
      { status: 'error', message: 'Missing riddleId.' },
      400
    );
  }
  const outcome = await likeRiddle(riddleId, context.userId ?? 'anon');
  if (!outcome.ok) {
    return c.json<ApiError>(
      { status: 'error', message: outcome.message },
      outcome.code
    );
  }
  return c.json({ likes: outcome.likes, likedByMe: outcome.likedByMe });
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
    const username = name || 'GuestScribe';
    const avatarUrl = await avatarFor(member, username);
    return {
      rank,
      username,
      avatarUrl,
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
// Wire format for a user's endless Cipher Run progress.
const runKey = (user: string) => `run:${user}`;
const runState = (h: Record<string, string>): RunState => {
  const solved = Number(h.solved ?? 0);
  const level = levelFor(solved);
  return {
    rounds: Number(h.rounds ?? 0),
    solved,
    combo: Number(h.combo ?? 0),
    best: Number(h.best ?? 0),
    level,
    title: titleFor(level),
    intoLevel: solved % RUN_LEVEL_SIZE,
    levelSize: RUN_LEVEL_SIZE,
  };
};

// Cipher Run is server-authoritative: the server issues round N (and starts its clock), keeps the answer key,
// and judges the submitted answer and the time. The client cannot report "correct" or skip ahead.
const GRACE_MS = 3000; // network slack on top of the round clock
const RUN_STARTED = 'startedAt';

api.get('/run', async (c) => {
  const key = runKey(context.userId ?? 'anon');
  let h = await redis.hGetAll(key);
  // a round left open past its clock is forfeited (combo resets), so the timer shown always matches the server's
  const open = runTask(runState(h).rounds, runState(h).level);
  if (
    h[RUN_STARTED] &&
    Date.now() - Number(h[RUN_STARTED]) > open.seconds * 1000 + GRACE_MS
  ) {
    await redis.hDel(key, [RUN_STARTED]);
    await redis.hIncrBy(key, 'rounds', 1);
    await redis.hSet(key, { combo: '0' });
    h = await redis.hGetAll(key);
  }
  const state = runState(h);
  // the clock starts once per round: a refresh keeps the original start, so reloading cannot buy time
  if (!h[RUN_STARTED])
    await redis.hSet(key, { [RUN_STARTED]: String(Date.now()) });
  const t = runTask(state.rounds, state.level);
  return c.json<RunResponse>({
    ...state,
    task: {
      round: state.rounds,
      kind: t.kind,
      text: t.write?.text ?? null,
      options: t.spot?.options ?? null,
      seconds: t.seconds,
    },
  });
});

api.post('/run/answer', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const round = typeof body?.round === 'number' ? body.round : -1;
  const key = runKey(context.userId ?? 'anon');
  const h = await redis.hGetAll(key);
  const state = runState(h);
  if (round !== state.rounds) {
    return c.json<ApiError>(
      { status: 'error', message: 'That round is over. Reload Cipher Run.' },
      409
    );
  }
  const t = runTask(state.rounds, state.level);
  const started = Number(h[RUN_STARTED] ?? 0);
  const inTime =
    started > 0 && Date.now() - started <= t.seconds * 1000 + GRACE_MS;

  let right = false;
  if (t.write) {
    const glyphs = parseGlyphArray(body?.glyphs);
    const meaning = glyphs ? t.spec.parse(glyphs) : null;
    right = meaning !== null && sameMeaning(meaning, t.write.meaning);
  } else if (t.spot) {
    right = body?.pick === t.spot.brokenIndex;
  }
  const correct = right && inTime;

  // hIncrBy is atomic: only the request that moves rounds from N to N+1 scores, so parallel replays cannot stack
  if ((await redis.hIncrBy(key, 'rounds', 1)) !== round + 1) {
    await redis.hIncrBy(key, 'rounds', -1);
    return c.json<ApiError>(
      { status: 'error', message: 'That round is over. Reload Cipher Run.' },
      409
    );
  }
  await redis.hDel(key, [RUN_STARTED]);
  let leveledUp = false;
  if (correct) {
    const solved = await redis.hIncrBy(key, 'solved', 1);
    const combo = await redis.hIncrBy(key, 'combo', 1);
    leveledUp = solved % RUN_LEVEL_SIZE === 0;
    if (combo > Number(h.best ?? 0))
      await redis.hSet(key, { best: String(combo) });
  } else {
    await redis.hSet(key, { combo: '0' });
  }
  return c.json<RunAnswerResponse>({
    ...runState(await redis.hGetAll(key)),
    correct,
    leveledUp,
    reveal: {
      answer: t.write?.answer ?? null,
      brokenIndex: t.spot?.brokenIndex ?? null,
    },
  });
});

// Opt in or out of wearing the streak as this sub's user flair (the app sets it, so it is never silent).
api.post('/flair', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  if (typeof body?.on !== 'boolean') {
    return c.json<ApiError>(
      { status: 'error', message: 'Invalid flair request.' },
      400
    );
  }
  const user = context.userId ?? 'anon';
  const username = await resolveUsername(user);
  if (!body.on) {
    await clearFlair(user, username);
    await redis.hDel(userKey(user), ['flair']);
    return c.json<FlairResponse>({ on: false, applied: true });
  }
  const applied = await applyFlair(
    user,
    username,
    currentStreak(await redis.hGetAll(userKey(user)))
  );
  if (applied) await redis.hSet(userKey(user), { flair: '1' });
  return c.json<FlairResponse>({ on: applied, applied });
});

api.get('/summary', async (c) => {
  const user = context.userId ?? 'anon';
  const unlocked = await maxPlayableDay();
  // A rolling window of the latest 24 puzzle ids. Ids 1..24 are the authored languages, later ids are
  // calendar days, so the list keeps moving forward every day and never "finishes".
  const hi = Math.max(SPECS.length, dayNumber());
  const ids = Array.from(
    { length: SPECS.length },
    (_, i) => hi - SPECS.length + 1 + i
  );
  const days = await Promise.all(
    ids.map(async (day) => {
      const [p, rank] = await Promise.all([
        redis.hGetAll(progressKey(day, user)),
        redis.zRank(timesKey(day), user),
      ]);
      return {
        day,
        name: specForDay(day).name,
        open: day > SPECS.length || day <= unlocked,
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
  const avatarUrl = await avatarFor(user, await resolveUsername(user));
  return c.json<SummaryResponse>({
    streak: currentStreak(u),
    avatarUrl,
    flair: u.flair === '1',
    // all-time counters, with the window as a floor for players who solved before the counters existed
    solvedCount: Math.max(
      Number(u.decoded ?? 0),
      days.filter((d) => d.solved).length
    ),
    totalSeconds: Math.max(
      Number(u.totalSeconds ?? 0),
      days.reduce((n, d) => n + d.seconds, 0)
    ),
    run: runState(await redis.hGetAll(runKey(user))),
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

// Posts the player's spoiler-free result as a real comment on the post they are playing in, written
// as the player (needs permissions.reddit.asUser SUBMIT_COMMENT). Once per puzzle per player.
api.post('/share-comment', async (c) => {
  const body = await parseBodyRecord(c.req.raw);
  const day = await resolveDay(body?.day);
  const spec = specForDay(day);
  const user = context.userId ?? 'anon';
  const postId = context.postId;
  if (!postId) {
    return c.json<ApiError>(
      { status: 'error', message: 'Open the game from a post to share.' },
      400
    );
  }
  if ((await redis.hGet(progressKey(day, user), 'solved')) !== '1') {
    return c.json<ApiError>(
      { status: 'error', message: 'Decode the puzzle first.' },
      400
    );
  }
  const flag = `shared:${day}:${user}`;
  // claim first (nx) so a double tap cannot post twice; released below if Reddit refuses
  const claimed = await claim(flag, 3 * 86_400);
  if (!claimed) {
    return c.json<ApiError>(
      { status: 'error', message: 'You already posted your result.' },
      409
    );
  }
  const name = await resolveUsername(user);
  const info = await solvedInfo(spec, user, day);
  const lines = [
    `**${name} decoded GLYPH CIPHER #${day} · The ${spec.name}**${info.seconds > 0 ? ` in **${fmtClock(info.seconds)}**` : ''}`,
    `${info.wrong} wrong · ${info.hints} ${info.hints === 1 ? 'hint' : 'hints'} · ${info.streak}-day streak${info.rank ? ` · #${info.rank} on the board` : ''}`,
    '',
    'Can you read it? Beat that time!',
  ];
  try {
    await reddit.submitComment({
      id: postId,
      text: lines.join('\n\n'),
      runAs: 'USER',
    });
  } catch (err) {
    console.warn('share-comment failed:', err);
    await redis.del(flag);
    return c.json<ApiError>(
      { status: 'error', message: 'Reddit did not allow posting here.' },
      502
    );
  }
  return c.json({ posted: true });
});
