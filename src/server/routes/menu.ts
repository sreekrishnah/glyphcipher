import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { SPECS } from '../../shared/glyphs';
import { createPost } from '../core/post';
import { resetUserProgress } from '../core/reset';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();
    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

menu.post('/reset-progress', async (c) => {
  if (!context.subredditName?.endsWith('_dev')) {
    return c.json<UiResponse>(
      { showToast: 'Only available in _dev subreddits' },
      400
    );
  }
  try {
    await resetUserProgress(context.userId ?? 'anon');
    return c.json<UiResponse>(
      {
        showToast:
          'Glyph Cipher progress reset. Reload the post to play fresh.',
      },
      200
    );
  } catch (error) {
    console.error(`Reset failed: ${error}`);
    return c.json<UiResponse>({ showToast: 'Reset failed' }, 400);
  }
});

// Testing helper (*_dev subreddits only): fills the community goal of the newest open language.
menu.post('/unlock-next', async (c) => {
  if (!context.subredditName?.endsWith('_dev')) {
    return c.json<UiResponse>(
      { showToast: 'Only available in _dev subreddits' },
      400
    );
  }
  for (let day = 1; day < SPECS.length; day++) {
    const solves = Number((await redis.hGet(`stats:${day}`, 'solves')) ?? 0);
    if (solves < 3) {
      await redis.hSet(`stats:${day}`, { solves: '3' });
      return c.json<UiResponse>(
        { showToast: `Language ${day + 1} unlocked. Reload the post.` },
        200
      );
    }
  }
  return c.json<UiResponse>(
    { showToast: 'All languages are already open' },
    200
  );
});
