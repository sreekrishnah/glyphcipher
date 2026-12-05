import { isT1, isT3 } from '@devvit/web/shared';
import { reddit, redis } from '@devvit/web/server';
import { SPECS, dayNumber, specForDay } from '../../shared/glyphs';
import { fmtClock, nextMilestone } from '../../shared/rules';
import {
  claim,
  communitySolves,
  goalTarget,
  maxPlayableDay,
  timesKey,
  userKey,
} from './game';
import { ensureDailyPost, postDayKey } from './post';
import { topRiddle } from './riddles';

const boardKey = (postId: string) => `board:${postId}`;

const bar = (done: number, total: number): string => {
  const filled = Math.min(total, Math.round((done / Math.max(1, total)) * 8));
  return `[${'#'.repeat(filled)}${'-'.repeat(8 - filled)}]`;
};

// Builds the markdown for the live board comment. No answers: only names, times and counts.
const boardText = async (day: number): Promise<string> => {
  const spec = specForDay(day);
  const [solves, top, unlocked, riddle] = await Promise.all([
    communitySolves(day),
    redis.zRange(timesKey(day), 0, 4, { by: 'rank' }),
    maxPlayableDay(),
    topRiddle(),
  ]);
  const names = await Promise.all(
    top.map((r) => redis.hGet(userKey(r.member), 'username'))
  );
  const target = goalTarget();
  const next = SPECS[unlocked];

  const lines = [
    `**LIVE BOARD · GLYPH CIPHER #${day} · The ${spec.name}**`,
    '',
    `**${solves}** ${solves === 1 ? 'player has' : 'players have'} decoded it today.`,
    '',
  ];
  if (top.length > 0) {
    lines.push('| # | Scribe | Score |', '|:-:|:--|--:|');
    top.forEach((r, i) => {
      lines.push(
        `| ${i + 1} | ${names[i] || 'a scribe'} | ${fmtClock(Math.round(r.score))} |`
      );
    });
    lines.push('', '_Score = time + 20s per wrong answer + 30s per hint._', '');
  } else {
    lines.push('Nobody has a time yet. **Be the first on the board!**', '');
  }
  if (next) {
    const prog = await communitySolves(unlocked);
    lines.push(
      `Community unlock: ${bar(prog, target)} **${prog}/${target}** solves open **The ${next.name}** early.`,
      ''
    );
  }
  if (!next) {
    lines.push(
      `Community goal: ${bar(solves, nextMilestone(solves))} **${solves}/${nextMilestone(solves)}** decodes today.`,
      ''
    );
  }
  if (riddle) {
    lines.push(
      `Riddle of the day: by ${riddle.authorName} · ${riddle.likes} ${riddle.likes === 1 ? 'like' : 'likes'} · ${riddle.solveRate ?? 0}% solved`,
      ''
    );
  }
  lines.push(`_Updated ${new Date().toISOString().slice(11, 16)} UTC_`);
  return lines.join('\n');
};

// Keeps one stickied app comment on today's post up to date (created on first run, edited after).
export const updateBoard = async (): Promise<{ updated: boolean }> => {
  const day = dayNumber();
  // heals a day whose 00:00 post failed or was deleted (idempotent: no-op when today's post exists)
  const { postId: ensured } = await ensureDailyPost();
  const postId = ensured || (await redis.get(postDayKey(day)));
  if (!isT3(postId)) return { updated: false };
  const text = await boardText(day);

  const stored = await redis.get(boardKey(postId));
  if (isT1(stored)) {
    try {
      const existing = await reddit.getCommentById(stored);
      await existing.edit({ text });
      console.log(`[board] edited ${stored} on ${postId}`);
      return { updated: true };
    } catch (err) {
      console.warn('Board comment missing, creating a new one:', err);
      // at most one replacement an hour, so a mod removing it (or a Reddit hiccup) cannot cause comment spam
      const fresh = await claim(`${boardKey(postId)}:renew`, 3600);
      if (!fresh) return { updated: false };
    }
  }
  const comment = await reddit.submitComment({
    id: postId,
    text,
    runAs: 'APP',
  });
  try {
    await comment.distinguish(true);
  } catch (err) {
    console.warn('Could not sticky the live board:', err);
  }
  await redis.set(boardKey(postId), comment.id);
  console.log(`[board] created ${comment.id} on ${postId}`);
  return { updated: true };
};
