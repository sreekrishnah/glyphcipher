import { context, reddit, redis } from '@devvit/web/server';
import { userKey } from './game';

const DAY_MS = 86_400_000;

// context.subredditName should always be set; the lookup is a fallback for scheduler or trigger contexts that omit it.
const subredditOf = async (): Promise<string | undefined> => {
  if (context.subredditName) return context.subredditName;
  try {
    return (await reddit.getCurrentSubreddit()).name;
  } catch {
    return undefined;
  }
};

// Snoovatar URL, cached a day in the user hash ('' = none). A failed lookup is cached too, so a board of
// avatar-less players never costs 20 Reddit calls per view.
export const avatarFor = async (
  user: string,
  username: string
): Promise<string | null> => {
  if (!username || username === 'GuestScribe') return null;
  const h = await redis.hGetAll(userKey(user));
  if (h.avatarAt && Date.now() - Number(h.avatarAt) < DAY_MS)
    return h.avatar || null;
  let url = '';
  try {
    url = (await reddit.getSnoovatarUrl(username)) ?? '';
  } catch {
    // no avatar, or the lookup is unavailable: fall back to the medal
  }
  await redis.hSet(userKey(user), {
    avatar: url,
    avatarAt: String(Date.now()),
  });
  return url || null;
};

const flairText = (streak: number) =>
  streak > 0 ? `${streak}-day streak` : 'Decoder';

// Sets the player's flair in this sub. Needs the app to be a mod with flair rights, so a false return is
// normal in other subs: callers show a note and never block play on it.
export const applyFlair = async (
  user: string,
  username: string,
  streak: number
): Promise<boolean> => {
  const subredditName = await subredditOf();
  if (!subredditName || !username) return false;
  const text = flairText(streak);
  if ((await redis.hGet(userKey(user), 'flairText')) === text) return true;
  try {
    await reddit.setUserFlair({
      subredditName,
      username,
      text,
      backgroundColor: '#f6c25a',
      textColor: 'dark',
    });
    await redis.hSet(userKey(user), { flairText: text });
    return true;
  } catch (err) {
    console.warn('Could not set user flair:', err);
    return false;
  }
};

// Only removes a flair this app set, never one the player picked themselves.
export const clearFlair = async (user: string, username: string) => {
  const subredditName = await subredditOf();
  if (!subredditName || !(await redis.hGet(userKey(user), 'flairText'))) return;
  try {
    await reddit.removeUserFlair(subredditName, username);
    await redis.hDel(userKey(user), ['flairText']);
  } catch (err) {
    console.warn('Could not clear user flair:', err);
  }
};

const POST_FLAIR_KEY = 'flair:post:template';

export const flairDailyPost = async (postId: `t3_${string}`) => {
  const subredditName = await subredditOf();
  if (!subredditName) return;
  try {
    let id = await redis.get(POST_FLAIR_KEY);
    if (!id) {
      const tpl = await reddit.createPostFlairTemplate({
        subredditName,
        text: 'Daily Cipher',
        backgroundColor: '#f6c25a',
        textColor: 'dark',
        modOnly: true,
      });
      id = tpl.id;
      await redis.set(POST_FLAIR_KEY, id);
    }
    await reddit.setPostFlair({
      subredditName,
      postId,
      flairTemplateId: id,
    });
  } catch (err) {
    console.warn('Could not flair the daily post:', err);
  }
};
