import type { Glyph, Meaning } from './glyphs';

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

export type SummaryResponse = {
  streak: number;
  solvedCount: number;
  total: number;
  totalSeconds: number;
  days: SummaryDay[];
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
