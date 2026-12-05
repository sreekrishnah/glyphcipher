import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { api } from './routes/api';
import { cron } from './routes/cron';
import { menu } from './routes/menu';
import { triggers } from './routes/triggers';

const app = new Hono();
const internal = new Hono();

internal.route('/menu', menu);
internal.route('/triggers', triggers);
internal.route('/cron', cron);

// Always answer JSON so the client never chokes on a plain-text 500.
app.onError((err, c) => {
  console.error(err);
  return c.json(
    { status: 'error', message: 'Something went wrong. Try again.' },
    500
  );
});
app.notFound((c) => c.json({ status: 'error', message: 'Not found.' }, 404));

app.route('/api', api);
app.route('/internal', internal);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
