import type { Glyph, Meaning } from './glyphs';

export type FlairRequest = { on: boolean };
export type FlairResponse = { on: boolean; applied: boolean };

export type ApiError = { status: 'error'; message: string };

// Revealed only once the player has solved the puzzle.
export type SolvedInfo = {
  english: string;
  rules: string[];
  streak: number;
  seconds: number; // time from opening the puzzle to the correct answer (0 for legacy solves)
  wrong: number; // wrong answers before the correct one
  hints: number; // hints revealed before solving (30s each)
  score: number; // seconds + 20s per wrong answer + 30s per hint: lower is better
  rank: number | null; // position on today's fastest board
};

export type TimesEntry = {
  rank: number;
  username: string;
  avatarUrl: string | null;
  seconds: number;
  wrong: number;
  hints: number;
  score: number;
  isMe: boolean;
};

export type TimesResponse = {
  day: number;
  penaltySeconds: number;
  hintPenaltySeconds: number;
  entries: TimesEntry[];
  me: TimesEntry | null;
};

export type SummaryDay = {
  day: number;
  name: string;
  open: boolean;
  solved: boolean;
  attempts: number;
  seconds: number; // 0 when the solve predates timing
  wrong: number;
  score: number;
  rank: number | null;
};

export type SummaryRiddle = {
  id: string;
  languageName: string;
  solves: number;
  attempts: number;
  solveRate: number | null;
};

// Cipher Run: an endless ladder. Level, title and combo keep climbing; nothing ever "completes".
export type RunState = {
  rounds: number;
  solved: number;
  combo: number;
  best: number;
  level: number;
  title: string;
  intoLevel: number; // correct rounds so far in this level
  levelSize: number;
};
// The server issues each round and judges the answer, so the client never reports "correct".
// The answer key (the write-it meaning, the broken option) stays on the server until the round is judged.
export type RunTask = {
  round: number;
  kind: 'write' | 'spot';
  text: string | null; // write: the English sentence to put into glyphs
  options: Glyph[][] | null; // spot: four sentences, one breaks the rules
  seconds: number; // time limit, started by the server when the task is first served
};
export type RunResponse = RunState & { task: RunTask };
export type RunAnswerRequest = {
  round: number;
  glyphs?: Glyph[]; // write
  pick?: number; // spot: option index, -1 when the clock ran out
};
export type RunAnswerResponse = RunState & {
  correct: boolean;
  leveledUp: boolean;
  reveal: { answer: Glyph[] | null; brokenIndex: number | null };
};

export type SummaryResponse = {
  streak: number;
  avatarUrl: string | null;
  flair: boolean; // the player opted in to wearing their streak as flair here
  solvedCount: number; // all-time decodes: the count has no ceiling
  totalSeconds: number;
  run: RunState;
  days: SummaryDay[]; // the latest 24 puzzles, moving forward every day
  riddles: {
    published: number;
    solvesOnMine: number;
    attemptsOnMine: number;
    attempted: number;
    solved: number;
    mine: SummaryRiddle[];
  };
};

export type AtlasEntry = {
  day: number;
  id: string;
  name: string;
  tagline: string;
  solved: boolean;
  attempts: number;
  solves: number; // community solves of this language
};

export type DailyResponse = {
  day: number;
  today: number;
  unlocked: number; // highest playable day (all days in dev subreddits)
  streak: number; // consecutive solved days, 0 if broken
  id: string;
  name: string;
  tagline: string;
  rulesCount: number;
  examples: { glyphs: Glyph[]; english: string }[];
  target: Glyph[]; // the answer is never sent
  attempts: number;
  decodedToday: number;
  goalTarget: number;
  // The newest open language and how close the community is to opening the next one.
  frontier: { day: number; solves: number; target: number };
  allOpen: boolean;
  nextLanguage: { name: string; teaserGlyph: Glyph };
  postPermalink: string | null;
  solved: SolvedInfo | null;
  revealedHints: string[];
  atlas: AtlasEntry[];
};

export type ValidateRequest = { answer: Meaning; day?: number };

export type ValidateResponse = {
  correct: boolean;
  attempts: number;
  decodedToday: number;
  solved: SolvedInfo | null;
  // per-slot feedback so a wrong answer is still informative
  hits: { noun: boolean; plural: boolean; verb: boolean; negated: boolean };
};

export type HintRequest = { day?: number; index: number };
export type HintResponse = {
  index: number;
  rule: string;
  totalRules: number;
};

export type RiddleCard = {
  id: string;
  day: number;
  languageName: string;
  authorName: string;
  isMine: boolean;
  isSeeded: boolean;
  glyphs: Glyph[];
  choices: string[];
  attempts: number;
  solves: number;
  solveRate: number | null;
  likes: number;
  likedByMe: boolean;
  userAttempted: boolean;
  userSolved: boolean | null;
  correctChoice: string | null; // only populated after user has attempted or if author
};

export type RiddleListResponse = {
  riddles: RiddleCard[];
  username: string | null;
};

export type ScribeCreateRequest = { glyphs: Glyph[]; day?: number };
export type ScribeCreateResponse = {
  riddle: RiddleCard;
};

export type ScribeAttemptRequest = { riddleId: string; choice: string };
export type ScribeAttemptResponse = {
  riddle: RiddleCard;
  correct: boolean;
};

export type ScribeLikeRequest = { riddleId: string };
export type ScribeLikeResponse = { likes: number; likedByMe: boolean };

export type ScribeReportRequest = { riddleId: string };
export type ScribeReportResponse = {
  reported: boolean;
  hidden: boolean;
};

export type ScribeLeaderboardEntry = {
  rank: number;
  username: string;
  published: number;
  solves: number;
  attempts: number;
  solveRate: number;
  score: number;
};

export type LeaderboardResponse = {
  entries: ScribeLeaderboardEntry[];
};
