import { context, redis } from '@devvit/web/server';
import { SPECS } from '../../shared/glyphs';

// Testing helper: wipes the calling user's puzzle progress, streak and riddle answers so the
// whole flow can be replayed. In *_dev subreddits it also zeroes the shared daily counters.
export const resetUserProgress = async (userId: string): Promise<number> => {
  const isDev = context.subredditName?.endsWith('_dev') ?? false;
  let cleared = 0;
  for (let day = 1; day <= SPECS.length; day++) {
    await redis.del(`p:${day}:${userId}`);
    await redis.zRem(`lb:${day}`, [userId]);
    if (isDev) {
      await redis.del(`stats:${day}`);
      await redis.del(`lb:${day}`);
    }
    cleared++;
  }
  await redis.del(`u:${userId}`);

  const ids = await redis.zRange('riddles:index', 0, 199, { by: 'rank' });
  for (const { member } of ids) {
    await redis.hDel(`riddle:attempts:${member}`, [userId]);
  }
  return cleared;
};
