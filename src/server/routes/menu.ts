import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { addDays, todayKey } from '../../shared/day';
import { createPost } from '../core/post';

export const menu = new Hono();

const postFor = async (dayKey: string) => {
  const existing = await redis.get(`post:${dayKey}`);
  const id = existing ?? (await createPost(dayKey)).id;
  return `https://reddit.com/r/${context.subredditName}/comments/${id}`;
};

// Moderator menu item: post today's page now (the scheduler also does this daily).
menu.post('/post-create', async (c) => {
  try {
    return c.json<UiResponse>({ navigateTo: await postFor(todayKey()) }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

// Moderator menu item: post yesterday's page (if the subreddit missed it).
menu.post('/post-yesterday', async (c) => {
  try {
    return c.json<UiResponse>({ navigateTo: await postFor(addDays(todayKey(), -1)) }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
