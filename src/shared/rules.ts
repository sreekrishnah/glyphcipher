// Pure game rules (scoring, streak, unlock) kept free of Redis so they can be unit-tested.

export const WRONG_PENALTY_SECONDS = 20;
export const HINT_PENALTY_SECONDS = 30;

// Lower is better: time plus a penalty per wrong answer and per hint.
export const scoreFor = (
  seconds: number,
  wrong: number,
  hints: number
): number =>
  seconds + wrong * WRONG_PENALTY_SECONDS + hints * HINT_PENALTY_SECONDS;

// Streak = consecutive UTC calendar days (as day numbers) with at least one solve.
// It is still alive if the last solve was today or yesterday.
export const streakNow = (
  lastDay: number,
  streak: number,
  today: number
): number => (lastDay >= today - 1 ? streak : 0);

// New streak after a solve today, or null when today is already counted.
export const streakAfterSolve = (
  lastDay: number,
  streak: number,
  today: number
): number | null =>
  lastDay === today ? null : lastDay === today - 1 ? streak + 1 : 1;

// Highest playable language (1-based): its calendar day has arrived, or the community solved the
// previous language `target` times, so the crowd can open tomorrow early.
export const openLanguage = (
  communitySolves: number[],
  target: number,
  calendarDay: number,
  total: number
): number => {
  let open = 1;
  while (open < total && (communitySolves[open - 1] ?? 0) >= target) open++;
  return Math.max(open, Math.min(calendarDay, total));
};

export const fmtClock = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// Players' Pick: the most-liked community riddle (starter riddles never qualify). Ties keep list order (newest first).
export const topLiked = <T extends { isSeeded: boolean; likes: number }>(
  cards: T[]
): T | null =>
  cards
    .filter((c) => !c.isSeeded && c.likes > 0)
    .reduce<T | null>(
      (best, c) => (!best || c.likes > best.likes ? c : best),
      null
    );

// Endless progression: levels, titles and milestones never run out. Titles loop into "Oracle 2", "Oracle 3", ...
export const RUN_LEVEL_SIZE = 5; // correct rounds per level
export const levelFor = (solved: number): number =>
  Math.floor(Math.max(0, solved) / RUN_LEVEL_SIZE) + 1;

const TITLES = [
  'Novice',
  'Apprentice',
  'Scribe',
  'Linguist',
  'Adept',
  'Sage',
  'Oracle',
];
export const titleFor = (level: number): string => {
  const i = Math.max(1, Math.floor(level)) - 1;
  return TITLES[i] ?? `Oracle ${i - TITLES.length + 2}`;
};

// Seconds per round: shrinks every level down to a 12s floor (the pressure keeps rising via level, which has no cap).
export const runSeconds = (level: number): number =>
  Math.max(12, 32 - level * 2);

// Community goals that keep moving: 10, 25, 50, 100, 250, 500, 1000, then every 1000 forever.
export const nextMilestone = (n: number): number =>
  [10, 25, 50, 100, 250, 500, 1000].find((m) => m > n) ??
  (Math.floor(n / 1000) + 1) * 1000;
