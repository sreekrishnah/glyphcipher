import { Hono } from 'hono';
import type {
  OnAppInstallRequest,
  OnPostDeleteRequest,
  TriggerResponse,
} from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { cleanupPost, ensureDailyPost } from '../core/post';
import { ensureSeededRiddles } from '../core/riddles';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    await ensureSeededRiddles();
    const res = await ensureDailyPost();

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Glyph Cipher ready in r/${context.subredditName} (post ${res.postId}, created=${res.created}, trigger=${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error in on-app-install: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to initialize Glyph Cipher post',
      },
      400
    );
  }
});

triggers.post('/on-post-delete', async (c) => {
  try {
    const input = await c.req.json<OnPostDeleteRequest>();
    if (input.postId) {
      await cleanupPost(input.postId);
    }
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  } catch (error) {
    console.error(`Error in on-post-delete: ${error}`);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Cleanup failed' },
      400
    );
  }
});
