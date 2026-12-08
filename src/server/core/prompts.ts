import { redis } from '@devvit/web/server';
import type { Day } from '../../shared/day';
import { addDays, dayFor, todayKey } from '../../shared/day';
import { cleanPrompt } from '../../shared/prompt';
import { maskProfanity } from '../../shared/text';
import type { CommunityPrompt, PromptInvite } from '../../shared/api';

/**
 * Community prompts: the top writer of day D writes the prompt for day D+2, during day D+1
 * (a 24-hour window that closes when D+2's page is posted at 00:01 UTC). No prompt by then, or a
 * prompt a moderator removed, and D+2 falls back to the game's own list.
 *
 * Redis: hash `cprompt`, field = target day key, value = CommunityPrompt JSON or 'removed'.
 */
const KEY = 'cprompt';

export const getCommunityPrompt = async (
  d: string
): Promise<CommunityPrompt | null> => {
  const raw = await redis.hGet(KEY, d);
  if (!raw || raw === 'removed') return null;
  try {
    return JSON.parse(raw) as CommunityPrompt;
  } catch {
    return null;
  }
};

/** The day's content with its community prompt, if one was written. Use this on the server, not dayFor. */
export const dayContent = async (
  d: string
): Promise<Day & { promptBy?: CommunityPrompt }> => {
  const day = dayFor(d);
  const cp = await getCommunityPrompt(d);
  return cp ? { ...day, prompt: cp.text, promptBy: cp } : day;
};

/** The day's top counted run (flagged and practice runs are never on the board). */
export const winnerOf = async (d: string): Promise<string | null> => {
  const top = await redis.zRange(`lb:${d}`, 0, 0, {
    by: 'rank',
    reverse: true,
  });
  return top[0]?.member ?? null;
};

/** Today's open window: yesterday's winner writes tomorrow's prompt. */
const window = () => {
  const today = todayKey();
  return { from: addDays(today, -1), target: addDays(today, 1) };
};

export const promptInvite = async (
  userId: string
): Promise<PromptInvite | null> => {
  const { from, target } = window();
  if (dayFor(from).number < 1) return null;
  if ((await winnerOf(from)) !== userId) return null;
  const raw = await redis.hGet(KEY, target);
  const set =
    raw && raw !== 'removed' ? (JSON.parse(raw) as CommunityPrompt).text : null;
  return {
    forDay: target,
    forNumber: dayFor(target).number,
    forLetter: dayFor(target).letter,
    fromNumber: dayFor(from).number,
    closesAt: Date.parse(`${target}T00:00:00Z`),
    set,
    removed: raw === 'removed',
  };
};

/** What everyone sees about tomorrow's prompt (mods also get the text, to remove it if needed). */
export const tomorrowPrompt = async (isMod: boolean) => {
  const { from, target } = window();
  const raw = await redis.hGet(KEY, target);
  if (!raw || raw === 'removed') return null;
  const cp = JSON.parse(raw) as CommunityPrompt;
  return {
    forNumber: dayFor(target).number,
    fromNumber: dayFor(from).number,
    username: cp.username,
    text: isMod ? cp.text : null,
  };
};

export const submitPrompt = async (
  user: { userId: string; username: string },
  raw: unknown
): Promise<{ ok: true; text: string } | { ok: false; reason: string }> => {
  const inv = await promptInvite(user.userId);
  if (!inv)
    return {
      ok: false,
      reason: 'Only yesterday’s top writer can write tomorrow’s prompt.',
    };
  if (inv.removed)
    return {
      ok: false,
      reason:
        'A moderator removed this prompt. Tomorrow uses the game’s own prompt.',
    };
  if (inv.set)
    return { ok: false, reason: 'You already wrote tomorrow’s prompt.' };
  const c = cleanPrompt(raw, maskProfanity);
  if (!c.ok) return c;
  const cp: CommunityPrompt = {
    text: c.text,
    username: user.username,
    fromNumber: inv.fromNumber,
    ts: Date.now(),
  };
  const fresh = await redis.hSetNX(KEY, inv.forDay, JSON.stringify(cp));
  if (!fresh)
    return { ok: false, reason: 'You already wrote tomorrow’s prompt.' };
  console.log(`prompt for ${inv.forDay} by u/${user.username}: ${c.text}`);
  return { ok: true, text: c.text };
};

/** Moderators only (checked by the route): tomorrow falls back to the game's own prompt. */
export const removeTomorrowPrompt = async (): Promise<void> => {
  const { target } = window();
  await redis.hSet(KEY, { [target]: 'removed' });
};
