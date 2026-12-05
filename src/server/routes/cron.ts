import { Hono } from 'hono';
import { updateBoard } from '../core/board';
import { ensureDailyPost } from '../core/post';
import { ensureSeededRiddles } from '../core/riddles';

export const cron = new Hono();

cron.post('/update-board', async (c) => {
  try {
    return c.json({ status: 'ok', ...(await updateBoard()) }, 200);
  } catch (error) {
    console.error(`Board update failed: ${error}`);
    return c.json({ status: 'error', message: 'Board update failed' }, 500);
  }
});

cron.post('/daily-post', async (c) => {
  try {
    await ensureSeededRiddles();
    const res = await ensureDailyPost();
    console.log(
      `[cron] daily-post day=${res.day} created=${res.created} post=${res.postId}`
    );
    return c.json({ status: 'ok', ...res }, 200);
  } catch (error) {
    console.error(`Daily cron failed: ${error}`);
    return c.json(
      { status: 'error', message: 'Daily post creation failed' },
      500
    );
  }
});
