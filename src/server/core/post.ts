import { context, reddit, redis } from '@devvit/web/server';
import { dayNumber, specForDay } from '../../shared/glyphs';
import { claim } from './game';
import { flairDailyPost } from './flair';

export const postDayKey = (day: number) => `post:day:${day}`;
const postMetaKey = (postId: string) => `post:meta:${postId}`;

const HOW_IT_WORKS_COMMENT = [
  '**Welcome to Glyph Cipher!**',
  '',
  '1. **Decode**: Compare the three carved examples on the parchment tablet to deduce how this language expresses plural, word order, and negation (`not`).',
  '2. **Check**: Tap the toggles to build the English meaning of the target rune sequence, or use **Hint** to reveal one rule (+30s each). Your score is time + 20s per wrong answer + 30s per hint; lower is better.',
  '3. **Scribe & Riddles**: Switch to **Scribe** to write your own valid glyph sentence for the community, and solve other players’ creations in **Riddles**.',
  '',
  '*Share your spoiler-free score in the replies below!*',
].join('\n');

export const getDayPostPermalink = async (
  day: number
): Promise<string | null> => {
  const postId = await redis.get(postDayKey(day));
  if (!postId) return null;
  const meta = await redis.hGetAll(postMetaKey(postId));
  return meta.permalink ?? null;
};

export const createPost = async () => {
  const day = dayNumber();
  const spec = specForDay(day);
  const post = await reddit.submitCustomPost({
    title: `GLYPH CIPHER #${day} · The ${spec.name} — can you read it?`,
  });

  const permalink = post.permalink
    ? `https://www.reddit.com${post.permalink}`
    : context.subredditName
      ? `https://www.reddit.com/r/${context.subredditName}/comments/${post.id}`
      : '';

  await redis.set(postDayKey(day), post.id);
  await redis.hSet(postMetaKey(post.id), {
    day: String(day),
    permalink,
    createdAt: String(Date.now()),
  });

  // Stickied "How it works" comment from the app account; resilient if permissions vary.
  try {
    const comment = await reddit.submitComment({
      id: post.id,
      text: HOW_IT_WORKS_COMMENT,
      runAs: 'APP',
    });
    await comment.distinguish(true);
  } catch (err) {
    console.warn('Could not post/sticky intro comment:', err);
  }

  await flairDailyPost(post.id);

  return post;
};

export const ensureDailyPost = async () => {
  const day = dayNumber();
  const existing = await redis.get(postDayKey(day));
  if (existing) return { created: false, postId: existing, day };
  // nx lock: the install trigger, the cron and the board job can race; only one of them posts
  const lock = await claim(`post:lock:${day}`, 60);
  if (!lock) return { created: false, postId: '', day };
  try {
    const post = await createPost();
    return { created: true, postId: post.id, day };
  } catch (err) {
    await redis.del(`post:lock:${day}`);
    throw err;
  }
};

export const cleanupPost = async (postId: string) => {
  const meta = await redis.hGetAll(postMetaKey(postId));
  const day = Number(meta.day ?? 0);
  if (day > 0) {
    const current = await redis.get(postDayKey(day));
    if (current === postId) {
      await redis.del(postDayKey(day));
    }
  }
  await redis.del(postMetaKey(postId));
};
