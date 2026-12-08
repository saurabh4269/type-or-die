import { reddit, redis } from '@devvit/web/server';
import { dayFor, prettyDay, todayKey } from '../../shared/day';
import { dayContent } from './prompts';

const PIN_TEXT = (letter: string, by?: { username: string; fromNumber: number }) =>
  (by ? `Today's prompt was written by u/${by.username}, top writer of No. ${by.fromNumber}. Win today and you write the prompt for the day after tomorrow.\n\n` : '') +
  `**Famous last words & masterpieces go here.** 👇\n\n` +
  `Reply to this comment with your score from the game, or post your piece as its own comment. ` +
  `Today's twist: no letter **${letter.toUpperCase()}**. Be kind to the fallen.`;

/** Creates the post for a day (today by default), with one pinned prompt comment. */
export const createPost = async (dayKey: string = todayKey()) => {
  const day = await dayContent(dayKey);
  const by = day.promptBy;
  const post = await reddit.submitCustomPost({
    title: `Type or Die No. ${day.number} (${prettyDay(dayKey)}): keep typing for 60 seconds. ${dayKey === todayKey() ? "Today's twist" : 'Twist'}: no letter ${day.letter.toUpperCase()}. “${day.prompt}”${by ? ` (prompt by u/${by.username})` : ''}`,
    entry: 'default',
    postData: by ? { dayKey, prompt: day.prompt, promptBy: by.username, promptFrom: by.fromNumber } : { dayKey },
  });
  await redis.set(`post:${dayKey}`, post.id);
  await ensurePinnedComment(dayKey, post.id);
  if (dayKey === todayKey()) await pinToTop(post.id);
  return post;
};

/** Today's page takes sticky slot 1 (it replaces yesterday's there), so visitors land on it. */
export const pinToTop = async (postId: string) => {
  try {
    const post = await reddit.getPostById(postId as `t3_${string}`);
    if (!post.stickied) await post.sticky(1);
  } catch (error) {
    console.error('sticky failed', error);
  }
};

/** One app comment per post, distinguished + stickied. Score-only replies go under it. */
export const ensurePinnedComment = async (dayKey: string, postId: string): Promise<string | null> => {
  const key = `pin:${postId}`;
  const existing = await redis.get(key);
  if (existing) return existing;
  try {
    const comment = await reddit.submitComment({
      id: postId as `t3_${string}`,
      text: PIN_TEXT(dayFor(dayKey).letter, (await dayContent(dayKey)).promptBy),
      runAs: 'APP',
    });
    await comment.distinguish(true);
    await redis.set(key, comment.id);
    return comment.id;
  } catch (error) {
    console.error('pinned comment failed', error);
    return null;
  }
};

/** Used by the daily scheduler: only one post per day, even if the job fires twice. */
export const createDailyPostIfMissing = async () => {
  const day = todayKey();
  const existing = await redis.get(`post:${day}`);
  if (existing) return { id: existing, created: false };
  const post = await createPost(day);
  return { id: post.id, created: true };
};
