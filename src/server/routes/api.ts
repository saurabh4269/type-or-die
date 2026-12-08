import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  WeekMark,
  CommentRequest,
  CommentResponse,
  ErrorResponse,
  FinishRequest,
  FinishResponse,
  GraveyardResponse,
  SharedLine,
  InitResponse,
  StartRequest,
  StartResponse,
  WallResponse,
} from '../../shared/api';
import { dayFor, isDayKey, stripOf, todayKey } from '../../shared/day';
import { maskProfanity, pieceComment, scoreComment } from '../../shared/text';
import { validReplay } from '../../shared/replay';
import {
  getDayStats,
  getGraveyard,
  getMine,
  getPlayer,
  getWall,
  getYesterday,
  markStart,
  moderatePiece,
  pinToWall,
  recordFirstRun,
  reportPiece,
  serverElapsedFor,
  toggleHeart,
  updateStored,
  verifyRun,
} from '../core/game';
import { ensurePinnedComment } from '../core/post';

export const api = new Hono();

const fail = (message: string): ErrorResponse => ({ status: 'error', message });

/** The day for this post. Posts without postData fall back to today. */
const postDay = (): string => {
  const data = context.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : todayKey();
};

const me = async (): Promise<{ userId: string; username: string } | null> => {
  const userId = context.userId;
  if (!userId) return null;
  const username = await reddit.getCurrentUsername();
  return username ? { userId, username } : null;
};

const isModerator = async (username: string | null): Promise<boolean> => {
  if (!username || !context.subredditName) return false;
  try {
    const mods = await reddit.getModerators({ subredditName: context.subredditName, username }).all();
    return mods.some((m) => m.username.toLowerCase() === username.toLowerCase());
  } catch (error) {
    console.error('mod check failed', error);
    return false;
  }
};

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) return c.json(fail('postId missing from context'), 400);
  try {
    const d = postDay();
    const user = await me();
    const today = todayKey();
    const [stats, mine, player, yesterday, todayPostId, isMod] = await Promise.all([
      getDayStats(d),
      user ? getMine(d, user.userId) : Promise.resolve(null),
      user ? getPlayer(user.userId) : Promise.resolve(null),
      getYesterday(d),
      redis.get(`post:${today}`),
      isModerator(user?.username ?? null),
    ]);
    const week: WeekMark[] = await Promise.all(
      stripOf(d).map(async (w) => {
        const future = w.dayKey > today;
        const [m, post] = future
          ? [null, null]
          : await Promise.all([user ? getMine(w.dayKey, user.userId) : null, redis.get(`post:${w.dayKey}`)]);
        // noPage: no daily post existed that day (before the install), so there was nothing to miss
        return { dayKey: w.dayKey, letter: future || w.dayKey > d ? null : w.letter, outcome: m?.outcome ?? null, future, noPage: !future && !post };
      })
    );
    return c.json<InitResponse>({
      type: 'init',
      week,
      postId,
      dayKey: d,
      isToday: d === today,
      todayPostId: todayPostId ?? null,
      username: user?.username ?? null,
      isMod,
      stats,
      mine,
      player,
      yesterday,
    });
  } catch (error) {
    console.error('init failed', error);
    return c.json(fail('Could not load today’s page. Please try again.'), 500);
  }
});

api.post('/start', async (c) => {
  const user = await me();
  const body = await c.req.json<StartRequest>().catch(() => null);
  const d = postDay();
  if (!body || body.dayKey !== d) return c.json(fail('This post is for a different day.'), 400);
  if (!user) return c.json<StartResponse>({ type: 'start', practice: false });
  const practice = await markStart(d, user.userId);
  console.log(`start ${d} u/${user.username}${practice ? ' (practice)' : ''}${body.hardcore ? ' hardcore' : ''}`);
  return c.json<StartResponse>({ type: 'start', practice });
});

api.post('/finish', async (c) => {
  const user = await me();
  if (!user) return c.json(fail('Log in to Reddit to save your page.'), 401);
  const body = await c.req.json<FinishRequest>().catch(() => null);
  const d = postDay();
  if (!body || body.dayKey !== d) return c.json(fail('This post is for a different day.'), 400);

  const elapsed = await serverElapsedFor(d, user.userId);
  const v = verifyRun(d, body, elapsed);
  if (!v.ok) {
    console.warn(`finish rejected ${d} u/${user.username}: ${v.reason}`);
    return c.json(fail(v.reason), 400);
  }

  const counted = await recordFirstRun(d, user.userId, user.username, v, Boolean(body.hardcore), d === todayKey());
  // ghost replays: keep the keystroke timing of counted runs only, if it plays back to the exact text
  let replay = '';
  if (counted) {
    const ops = validReplay(body.keys, v.text, v.seconds);
    if (ops) {
      await redis.hSet(`rp:${d}`, { [user.userId]: JSON.stringify(ops) });
      replay = ` replay=${ops.length}ops`;
    } else replay = ' replay=none';
  }
  const [mine, stats, player] = await Promise.all([
    getMine(d, user.userId),
    getDayStats(d),
    getPlayer(user.userId),
  ]);
  console.log(`finish ${d} u/${user.username} ${v.outcome} ${v.score}w ${v.seconds}s${counted ? '' : ' (practice)'}${replay}`);
  return c.json<FinishResponse>({
    type: 'finish',
    practice: !counted,
    mine,
    run: { score: v.score, outcome: v.outcome, seconds: v.seconds },
    stats,
    player,
  });
});

api.get('/wall', async (c) => {
  const d = postDay();
  const sort = c.req.query('sort') === 'new' ? 'new' : 'hearts';
  const user = await me();
  const isMod = await isModerator(user?.username ?? null);
  const wall = await getWall(d, user?.userId ?? null, sort, isMod);
  return c.json<WallResponse>({ type: 'wall', ...wall });
});

api.post('/wall/pin', async (c) => {
  const user = await me();
  if (!user) return c.json(fail('Log in to pin your piece.'), 401);
  const r = await pinToWall(postDay(), user.userId);
  if (r === 'none') return c.json(fail('Write today’s page first.'), 400);
  if (r === 'not-survivor') return c.json(fail('Only survivors make the Wall.'), 400);
  return c.json({ type: 'pin', ok: true });
});

api.post('/wall/heart', async (c) => {
  const user = await me();
  if (!user) return c.json(fail('Log in to give hearts.'), 401);
  const { id } = await c.req.json<{ id: string }>();
  if (id === user.userId) return c.json(fail('No hearting your own piece.'), 400);
  const r = await toggleHeart(postDay(), user.userId, id);
  if (!r) return c.json(fail('That piece is gone.'), 404);
  return c.json({ type: 'heart', ...r });
});

api.post('/wall/report', async (c) => {
  const user = await me();
  if (!user) return c.json(fail('Log in to report.'), 401);
  const { id } = await c.req.json<{ id: string }>();
  const ok = await reportPiece(postDay(), user.userId, id);
  if (!ok) return c.json(fail('That piece is gone.'), 404);
  return c.json({ type: 'report', ok: true });
});

api.post('/wall/moderate', async (c) => {
  const user = await me();
  if (!user || !(await isModerator(user.username))) return c.json(fail('Moderators only.'), 403);
  const { id, action } = await c.req.json<{ id: string; action: 'remove' | 'approve' }>();
  if (action !== 'remove' && action !== 'approve') return c.json(fail('Unknown action.'), 400);
  await moderatePiece(postDay(), id, action);
  return c.json({ type: 'moderate', ok: true });
});

// "My famous last words on …" comments (the pieceComment template in src/shared/text.ts), read back
// from the post so the Graveyard can show the whole line its author chose to publish. Cached 60 s.
const LAST_WORDS = /^My famous last words on [\s\S]*?(?:typed the \S+ in “([^”]*)” at ([\d:]+)|stopped typing at ([\d:]+)):\s*\n\s*\n> ?(.+)/;
const sharedLines = async (d: string): Promise<SharedLine[]> => {
  const key = `lwc:${d}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as SharedLine[];
  const postId = await redis.get(`post:${d}`);
  if (!postId) return [];
  const out: SharedLine[] = [];
  try {
    const comments = await reddit.getComments({ postId: postId as `t3_${string}`, limit: 300, pageSize: 100 }).all();
    for (const cm of comments) {
      if (cm.removed || cm.spam) continue;
      const m = LAST_WORDS.exec(cm.body ?? '');
      if (!m) continue;
      out.push({
        username: cm.authorName,
        line: maskProfanity(m[4]!.trim()),
        word: m[1] ? maskProfanity(m[1]) : null,
        at: (m[2] ?? m[3])!,
        permalink: cm.permalink,
      });
    }
  } catch (error) {
    console.error('reading comments failed', error);
  }
  await redis.set(key, JSON.stringify(out));
  await redis.expire(key, 60);
  return out;
};

api.get('/graveyard', async (c) => {
  const d = postDay();
  const [g, shared] = await Promise.all([getGraveyard(d), sharedLines(d)]);
  return c.json<GraveyardResponse>({ type: 'graveyard', ...g, shared });
});

// Posts a comment as the player. Called only after they tap "Post comment" on a preview.
// Score-only -> reply to the pinned app comment. Their own words (piece / message) -> top level.
api.post('/comment', async (c) => {
  const { postId } = context;
  const user = await me();
  if (!postId || !user) return c.json(fail('Log in to Reddit to comment.'), 401);
  const body = await c.req.json<CommentRequest>().catch(() => null);
  const d = postDay();
  if (!body || body.dayKey !== d) return c.json(fail('This post is for a different day.'), 400);
  const mine = await getMine(d, user.userId);
  if (!mine) return c.json(fail('Write today’s page first.'), 400);

  const day = dayFor(d);
  const player = await getPlayer(user.userId);
  const message = (body.message ?? '').trim().slice(0, 500);
  let text: string;
  let topLevel: boolean;
  if (body.kind === 'piece') {
    text = pieceComment(day, mine) + (message ? `\n\n${message}` : '');
    topLevel = true;
  } else {
    const line = scoreComment(day, mine, player?.streak ?? null);
    text = message ? `${line}\n\n${message}` : line;
    topLevel = Boolean(message);
  }

  try {
    let parent: string = postId;
    if (!topLevel) {
      const pin = await ensurePinnedComment(d, postId);
      if (pin) parent = pin;
    }
    const comment = await reddit.submitComment({
      id: parent as `t1_${string}` | `t3_${string}`,
      text,
      runAs: 'USER',
    });
    await updateStored(d, user.userId, { commented: true });
    await redis.del(`lwc:${d}`);
    console.log(`comment ${d} u/${user.username} ${body.kind} ${topLevel ? 'top-level' : 'reply-to-pin'}`);
    return c.json<CommentResponse>({ type: 'comment', commentId: comment.id, topLevel: parent === postId });
  } catch (error) {
    console.error('comment failed', error);
    return c.json(fail('Reddit did not accept the comment. Try again in a moment.'), 500);
  }
});
