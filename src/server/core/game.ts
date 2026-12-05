import { context, redis } from '@devvit/web/server';
import { SPECS, dayNumber } from '../../shared/glyphs';
import { openLanguage } from '../../shared/rules';

// Redis keys and community helpers shared by the API routes and the live board.
export const progressKey = (day: number, user: string) => `p:${day}:${user}`;
export const statsKey = (day: number) => `stats:${day}`;
export const userKey = (user: string) => `u:${user}`;
export const timesKey = (day: number) => `lb:${day}`;

// Community unlock: the crowd can open tomorrow's language early by decoding the current one this many times.
export const goalTarget = (): number =>
  context.subredditName?.endsWith('_dev') ? 3 : 10;

export const communitySolves = async (day: number): Promise<number> =>
  Number((await redis.hGet(statsKey(day), 'solves')) ?? 0);

// Language N is open once its calendar day has arrived (so the daily always drips), or earlier when the
// community has solved language N-1 enough times. Opened languages stay open.
export const maxPlayableDay = async (): Promise<number> =>
  openLanguage(
    await Promise.all(SPECS.map((_, i) => communitySolves(i + 1))),
    goalTarget(),
    dayNumber(),
    SPECS.length
  );

// The language a given calendar day plays (the daily cycles after the last one).
export const languageForDay = (calendarDay: number): number =>
  ((calendarDay - 1) % SPECS.length) + 1;

// One-winner claim with a TTL, built on hSetNX (its numeric result is documented) rather than `set nx`,
// whose return value for "key already exists" is not. Locks, once-only flags and rate gates all use it.
export const claim = async (key: string, ttlSec: number): Promise<boolean> => {
  const stamp = String(Date.now());
  if ((await redis.hSetNX(key, 'c', stamp)) === 1) {
    await redis.expire(key, ttlSec);
    return true;
  }
  // A crash between hSetNX and expire would leave an immortal claim: take over one older than its TTL.
  const at = Number((await redis.hGet(key, 'c')) ?? 0);
  if (Date.now() - at <= ttlSec * 1000) return false;
  await redis.hSet(key, { c: stamp });
  await redis.expire(key, ttlSec);
  return true;
};
