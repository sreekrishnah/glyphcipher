import { Hono } from 'hono';
import { ensureDailyPost } from '../core/post';
import { ensureSeededRiddles } from '../core/riddles';

export const cron = new Hono();

cron.post('/daily-post', async (c) => {
  try {
    await ensureSeededRiddles();
    const res = await ensureDailyPost();
    return c.json({ status: 'ok', ...res }, 200);
  } catch (error) {
    console.error(`Daily cron failed: ${error}`);
    return c.json(
      { status: 'error', message: 'Daily post creation failed' },
      500
    );
  }
});
