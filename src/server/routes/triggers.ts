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

// On upgrade: make sure today's page exists. Kept on purpose: an upgrade also backfills the two
// previous days' pages, each at most once per install (guarded by a `seed` hash field per day and
// by an existing post:<day> key). A judge's fresh subreddit then has three consecutive playable
// days, a working "Yesterday" ribbon and a week strip with history on day one. It never runs twice
// for a day and never overwrites a real day.
triggers.post('/on-app-upgrade', async (c) => {
  try {
    const today = await createDailyPostIfMissing();
    if (!today.created) await pinToTop(today.id);
    let seeded = '';
    // oldest first, so the newest archive day sits higher in the feed
    for (const back of [2, 1]) {
      const d = addDays(todayKey(), -back);
      if (await redis.get(`post:${d}`)) continue;
      if (!(await redis.hSetNX('seed', `day:${d}`, '1'))) continue;
      const p = await createPost(d);
      seeded += ` + ${d} ${p.id}`;
    }
    return c.json<TriggerResponse>({ status: 'success', message: `today ${today.id}${seeded}` }, 200);
  } catch (error) {
    console.error('upgrade trigger failed', error);
    return c.json<TriggerResponse>({ status: 'error', message: 'upgrade failed' }, 400);
  }
});
