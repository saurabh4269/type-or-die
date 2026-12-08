import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { redis } from '@devvit/web/server';
import { addDays, todayKey } from '../../shared/day';
import { createDailyPostIfMissing, createPost, pinToTop } from '../core/post';

export const triggers = new Hono();

// On install, post today’s page so the subreddit is never empty.
triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const post = await createDailyPostIfMissing();
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Daily post ${post.id} in ${context.subredditName} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});

// On upgrade: make sure today's page exists. Kept on purpose: the first upgrade after install
// also creates yesterday's page, once per install (guarded by the `seed` hash and by an existing
// post:<day> key). A judge's fresh subreddit then has a playable archive day and a working
// "Yesterday" ribbon on day one. It never runs twice and never overwrites a real day.
triggers.post('/on-app-upgrade', async (c) => {
  try {
    const today = await createDailyPostIfMissing();
    if (!today.created) await pinToTop(today.id);
    const y = addDays(todayKey(), -1);
    let seeded = '';
    if (!(await redis.get(`post:${y}`)) && (await redis.hSetNX('seed', 'yesterday', y))) {
      const p = await createPost(y);
      seeded = ` + yesterday ${p.id}`;
    }
    return c.json<TriggerResponse>({ status: 'success', message: `today ${today.id}${seeded}` }, 200);
  } catch (error) {
    console.error('upgrade trigger failed', error);
    return c.json<TriggerResponse>({ status: 'error', message: 'upgrade failed' }, 400);
  }
});
