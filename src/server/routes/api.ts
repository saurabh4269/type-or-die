import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  PromptRequest,
  PromptResponse,
  Outcome,
  WeekMark,
  CommentRequest,
  CommentResponse,
  ErrorResponse,
  FinishRequest,
  FinishResponse,
  GraveyardResponse,
  SharedLine,
  InitResponse,
  ReplayResponse,
  StartRequest,
  StartResponse,
  WallResponse,
} from '../../shared/api';
import { isDayKey, stripOf, todayKey } from '../../shared/day';
import { maskProfanity, pieceComment, practiceComment, scoreComment } from '../../shared/text';
import { classifyRun } from '../../shared/integrity';
import { validReplay } from '../../shared/replay';
import {
  getDayStats,
  getGraveyard,
  getMine,
  getPlayer,
  getWall,
  getYesterday,
  readRun,
  wallVisible,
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
import { dayContent, promptInvite, removeTomorrowPrompt, submitPrompt, tomorrowPrompt } from '../core/prompts';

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
    const [stats, mine, player, yesterday, todayPostId, isMod, replays] = await Promise.all([
      getDayStats(d),
      user ? getMine(d, user.userId) : Promise.resolve(null),
      user ? getPlayer(user.userId) : Promise.resolve(null),
      getYesterday(d),
      redis.get(`post:${today}`),
      isModerator(user?.username ?? null),
      replayIds(d),
    ]);
    if (mine && user) mine.replay = replays.has(user.userId);
    const [invite, tomorrow] = await Promise.all([user ? promptInvite(user.userId) : null, tomorrowPrompt(isMod)]);
    const week: WeekMark[] = await Promise.all(
      // the strip is the player's real calendar up to today, on every page (archive pages included)
      stripOf(today).map(async (w) => {
        const future = w.dayKey > today;
        const [m, post] = future
          ? [null, null]
          : await Promise.all([user ? getMine(w.dayKey, user.userId) : null, redis.get(`post:${w.dayKey}`)]);
        // noPage: no daily post existed that day (before the install), so there was nothing to miss
        return { dayKey: w.dayKey, letter: future ? null : w.letter, outcome: m?.outcome ?? null, future, noPage: !future && !post };
      })
    );
    // stored per user since the collection shipped; days played before that come from the week's results
    const books: Record<string, Outcome> = {};
    for (const w of week) if (w.outcome) books[w.dayKey] = w.outcome;
    if (user) Object.assign(books, ((await redis.hGetAll(`mb:${user.userId}`)) ?? {}) as Record<string, Outcome>);
    const collection = Object.entries(books)
      .filter(([k]) => k <= today)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-60)
      .map(([dayKey, outcome]) => ({ dayKey, outcome }));
    return c.json<InitResponse>({
      type: 'init',
      collection,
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
      promptInvite: invite,
      tomorrowPrompt: tomorrow,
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

  // ghost replays and the typed-by-hand check both read the keystroke ops; they must play back to the exact text
  const ops = validReplay(body.keys, v.text, v.seconds);
  const integrity = classifyRun(ops, v.text);
  const counted = await recordFirstRun(d, user.userId, user.username, v, Boolean(body.hardcore), d === todayKey(), integrity);
  let replay = '';
  if (counted && !integrity.flagged) {
    if (ops) {
      await redis.hSet(`rp:${d}`, { [user.userId]: JSON.stringify(ops) });
      // shared last words are read back from comments by username; this finds the replay from there
      await redis.hSet(`rpn:${d}`, { [user.username]: user.userId });
      replay = ` replay=${ops.length}ops`;
    } else replay = ' replay=none';
  }
  const [mine, stats, player] = await Promise.all([
    getMine(d, user.userId),
    getDayStats(d),
    getPlayer(user.userId),
  ]);
  if (mine) mine.replay = (await replayIds(d)).has(user.userId);
  const flag = integrity.flagged ? ` FLAGGED(${integrity.reason})` : '';
  const sus = typeof body.suspect === 'number' && body.suspect > 0 ? ` refused=${body.suspect}` : '';
  console.log(`finish ${d} u/${user.username} ${v.outcome} ${v.score}w ${v.seconds}s${counted ? '' : ' (practice)'}${replay}${flag}${sus}`);
  return c.json<FinishResponse>({
    type: 'finish',
    practice: !counted,
    mine,
    run: { score: v.score, outcome: v.outcome, seconds: v.seconds, flagged: integrity.flagged },
    stats,
    player,
  });
});

api.get('/wall', async (c) => {
  const d = postDay();
  const sort = c.req.query('sort') === 'new' ? 'new' : 'hearts';
  const user = await me();
  const isMod = await isModerator(user?.username ?? null);
  const [wall, replays] = await Promise.all([getWall(d, user?.userId ?? null, sort, isMod), replayIds(d)]);
  for (const p of wall.pieces) p.replay = replays.has(p.id);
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
  const [g, shared, replays, names] = await Promise.all([getGraveyard(d), sharedLines(d), replayIds(d), redis.hGetAll(`rpn:${d}`)]);
  const lines = shared.map((l) => {
    const id = names?.[l.username];
    return id && replays.has(id) ? { ...l, replay: id } : l;
  });
  return c.json<GraveyardResponse>({ type: 'graveyard', ...g, shared: lines });
});

// ---------- Ghost replays ----------
// Who has a replay today (field names only; the ops stay in the hash until someone asks).
const replayIds = async (d: string): Promise<Set<string>> => new Set(await redis.hKeys(`rp:${d}`).catch(() => [] as string[]));

// A run's keystrokes reveal its whole page, so a replay is public only where its writer already made the
// words public: a survivor's piece pinned to the Wall, or famous last words shared as a comment.
// The writer can always watch their own.
api.get('/replay', async (c) => {
  const d = postDay();
  const user = await me();
  const q = c.req.query('id') ?? '';
  const id = q === 'me' ? (user?.userId ?? '') : q;
  if (!id) return c.json(fail('No such replay.'), 404);
  const [raw, run] = await Promise.all([redis.hGet(`rp:${d}`, id), readRun(d, id)]);
  if (!raw || !run) return c.json(fail('This run has no replay.'), 404);
  let open = id === user?.userId || (run.outcome === 'survived' && (await wallVisible(d, id)));
  if (!open && run.outcome !== 'survived') open = (await sharedLines(d)).some((l) => l.username === run.username);
  if (!open) return c.json(fail('This run is private.'), 403);
  return c.json<ReplayResponse>({
    type: 'replay',
    username: run.username,
    outcome: run.outcome,
    seconds: run.seconds,
    hardcore: run.hardcore,
    ops: JSON.parse(raw) as ReplayResponse['ops'],
  });
});

// Posts a comment as the player. Called only after they tap "Post comment" on a preview.
// Score-only -> reply to the pinned app comment. Their own words (piece / message) -> top level.
// Yesterday's top writer writes tomorrow's prompt. Shown in a preview first; one submission.
api.post('/prompt', async (c) => {
  const user = await me();
  if (!user) return c.json(fail('Log in to Reddit first.'), 401);
  const body = await c.req.json<PromptRequest>().catch(() => null);
  const r = await submitPrompt(user, body?.text);
  if (!r.ok) return c.json(fail(r.reason), 400);
  return c.json<PromptResponse>({ type: 'prompt', text: r.text });
});

api.post('/prompt/remove', async (c) => {
  const user = await me();
  if (!user || !(await isModerator(user.username))) return c.json(fail('Moderators only.'), 403);
  await removeTomorrowPrompt();
  console.log(`tomorrow's community prompt removed by u/${user.username}`);
  return c.json<PromptResponse>({ type: 'prompt', text: '' });
});

api.post('/comment', async (c) => {
  const { postId } = context;
  const user = await me();
  if (!postId || !user) return c.json(fail('Log in to Reddit to comment.'), 401);
  const body = await c.req.json<CommentRequest>().catch(() => null);
  const d = postDay();
  if (!body || body.dayKey !== d) return c.json(fail('This post is for a different day.'), 400);
  const mine = await getMine(d, user.userId);
  if (!mine) return c.json(fail('Write today’s page first.'), 400);
  if (mine.flagged && body.kind !== 'practice') return c.json(fail('This page was flagged as pasted or dictated, so it can’t be shared.'), 400);

  const day = await dayContent(d);
  const player = await getPlayer(user.userId);
  const message = (body.message ?? '').trim().slice(0, 500);
  let text: string;
  let topLevel: boolean;
  const pr = body.practice;
  if (body.kind === 'practice') {
    if (
      !pr ||
      !['letter', 'silence', 'survived'].includes(pr.outcome) ||
      typeof pr.lastWords !== 'string' ||
      !Number.isFinite(pr.seconds) ||
      !Number.isFinite(pr.score)
    )
      return c.json(fail('Nothing to share from that practice.'), 400);
    text =
      practiceComment(
        day,
        {
          outcome: pr.outcome,
          seconds: Math.max(0, Math.min(60, Math.round(pr.seconds))),
          score: Math.max(0, Math.min(500, Math.round(pr.score))),
          fatalWord: typeof pr.fatalWord === 'string' ? pr.fatalWord.slice(0, 40) : null,
          lastWords: pr.lastWords.slice(-200),
        },
        mine
      ) + (message ? `\n\n${message}` : '');
    topLevel = true;
  } else if (body.kind === 'piece') {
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
    // a practice comment never marks the official run as shared
    if (body.kind !== 'practice') await updateStored(d, user.userId, { commented: true });
    await redis.del(`lwc:${d}`);
    console.log(`comment ${d} u/${user.username} ${body.kind} ${topLevel ? 'top-level' : 'reply-to-pin'}`);
    return c.json<CommentResponse>({ type: 'comment', commentId: comment.id, topLevel: parent === postId });
  } catch (error) {
    console.error('comment failed', error);
    return c.json(fail('Reddit did not accept the comment. Try again in a moment.'), 500);
  }
});
