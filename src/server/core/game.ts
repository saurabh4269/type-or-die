import type { Integrity } from '../../shared/integrity';
import { redis } from '@devvit/web/server';
import { dayContent } from './prompts';
import type { DayStats, MyResult, Outcome, Piece, PlayerStats, Yesterday } from '../../shared/api';
import { addDays, dayFor, FUSE_SECONDS, RUN_SECONDS } from '../../shared/day';
import { findBanned, lastWords, scoreText, tokenAt } from '../../shared/words';
import { MAX_TEXT, maskProfanity } from '../../shared/text';
import { dictionary } from './dict';

// Redis layout (per installation = per subreddit), d = UTC day key:
//   p:{d}            hash   played, survived, letter, silence (first runs only)
//   lb:{d}           zset   userId -> score*10 + survived   (first runs)
//   r:{d}            hash   userId -> JSON StoredResult      (first runs)
//   f:{d}            zset   fatal word -> deaths
//   h:{d}            hash   bucket 0..11 (5 s each) | 12 = survived -> count
//   st:{d}:{userId}  string server ms when the run started (expires)
//   w:{d}            hash   userId -> JSON WallPiece (survivors who pinned)
//   wh:{d}           zset   userId -> hearts
//   wn:{d}           zset   userId -> pinned ms
//   wl:{d}:{viewer}  hash   pieceId -> 1 (hearts this viewer gave)
//   wr:{d}           zset   pieceId -> reports ; wrb:{d}:{pieceId} hash reporter -> 1
//   wx:{d}           hash   pieceId -> 'removed' | 'approved' (moderator decisions)
//   u:{userId}       hash   streak, best, last, played, survived
//   post:{d}, pin:{d}       daily post id, pinned prompt comment id

const REPORT_HIDE = 3;

type StoredResult = {
  score: number;
  outcome: Outcome;
  seconds: number;
  hardcore: boolean;
  text: string;
  fatalIndex: number | null;
  fatalWord: string | null;
  username: string;
  pinned: boolean;
  commented: boolean;
  /** failed the typed-by-hand check: kept for its writer, left off every board */
  flagged?: boolean;
  flagReason?: string;
};

type WallPiece = { username: string; text: string; score: number; hardcore: boolean; ts: number };

const num = (v: string | undefined | null): number => (v ? Number(v) || 0 : 0);

export const getDayStats = async (d: string): Promise<DayStats> => {
  const [h, top] = await Promise.all([
    redis.hGetAll(`p:${d}`),
    redis.zRange(`f:${d}`, 0, 0, { by: 'rank', reverse: true }),
  ]);
  const t = top[0];
  return {
    played: num(h?.played),
    survived: num(h?.survived),
    letterDeaths: num(h?.letter),
    silenceDeaths: num(h?.silence),
    deadliest: t ? { word: t.member, count: t.score } : null,
  };
};

const readStored = async (d: string, userId: string): Promise<StoredResult | null> => {
  const raw = await redis.hGet(`r:${d}`, userId);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredResult;
  } catch {
    return null;
  }
};

const composite = (score: number, outcome: Outcome) => score * 10 + (outcome === 'survived' ? 1 : 0);

const toMine = async (d: string, userId: string, s: StoredResult): Promise<MyResult> => {
  const [of, asc] = await Promise.all([redis.zCard(`lb:${d}`), redis.zRank(`lb:${d}`, userId)]);
  // zRank is ascending: it is the number of first runs ranked below this one.
  const below = asc ?? 0;
  return {
    score: s.score,
    outcome: s.outcome,
    seconds: s.seconds,
    hardcore: s.hardcore,
    text: s.text,
    fatalIndex: s.fatalIndex,
    fatalWord: s.fatalWord,
    lastWords: lastWords(s.text, s.fatalIndex ?? s.text.length),
    rank: Math.max(1, of - below),
    of,
    percentile: of > 1 ? Math.round((below / (of - 1)) * 100) : null,
    pinned: s.pinned,
    commented: s.commented,
    ...(s.flagged ? { flagged: true, rank: 0, of, percentile: null } : {}),
  };
};

export const getMine = async (d: string, userId: string): Promise<MyResult | null> => {
  const s = await readStored(d, userId);
  return s ? toMine(d, userId, s) : null;
};

export const getPlayer = async (userId: string): Promise<PlayerStats | null> => {
  const h = await redis.hGetAll(`u:${userId}`);
  if (!h || !h.played) return null;
  return { streak: num(h.streak), best: num(h.best), played: num(h.played), survived: num(h.survived) };
};

export const markStart = async (d: string, userId: string): Promise<boolean> => {
  const has = await redis.hGet(`r:${d}`, userId);
  if (has) return true; // practice
  await redis.set(`st:${d}:${userId}`, String(Date.now()));
  await redis.expire(`st:${d}:${userId}`, 60 * 60 * 6);
  return false;
};

export type Verified =
  | { ok: true; score: number; outcome: Outcome; seconds: number; fatalIndex: number | null; fatalWord: string | null; text: string }
  | { ok: false; reason: string };

/** Never trust the client: re-check the rules and re-score with the shared code. */
export const verifyRun = (
  d: string,
  input: { text: unknown; outcome: unknown; seconds: unknown; fatalIndex: unknown },
  serverElapsed: number | null
): Verified => {
  const day = dayFor(d);
  if (typeof input.text !== 'string') return { ok: false, reason: 'No text.' };
  const text = input.text.slice(0, MAX_TEXT + 1);
  if (text.length > MAX_TEXT) return { ok: false, reason: 'That page is too long.' };
  const outcome = input.outcome;
  if (outcome !== 'survived' && outcome !== 'letter' && outcome !== 'silence') {
    return { ok: false, reason: 'Unknown outcome.' };
  }
  let seconds = typeof input.seconds === 'number' && Number.isFinite(input.seconds) ? input.seconds : 0;
  seconds = Math.max(0, Math.min(RUN_SECONDS, seconds));
  if (outcome === 'survived') seconds = RUN_SECONDS;

  const first = findBanned(text, day.letter);
  let fatalIndex: number | null = null;
  if (outcome === 'letter') {
    if (first < 0) return { ok: false, reason: 'No banned letter found.' };
    fatalIndex = first;
  } else if (first >= 0) {
    return { ok: false, reason: `The banned letter is on the page.` };
  }

  // Plausibility: a human types at most ~20 chars a second.
  if (text.length > 20 * Math.max(seconds, 1) + 30) return { ok: false, reason: 'Too fast to be typed.' };
  if (serverElapsed !== null) {
    if (seconds > serverElapsed / 1000 + 3) return { ok: false, reason: 'The clock does not match.' };
    if (outcome === 'survived' && serverElapsed < (RUN_SECONDS - 5) * 1000) {
      return { ok: false, reason: 'The clock does not match.' };
    }
  }
  void FUSE_SECONDS;

  const dict = dictionary();
  const score = scoreText(dict, text, fatalIndex ?? Infinity).score;
  const fatalWord = fatalIndex !== null ? (tokenAt(text, fatalIndex)?.norm ?? day.letter) : null;
  return { ok: true, score, outcome, seconds: Math.round(seconds * 10) / 10, fatalIndex, fatalWord, text };
};

export const serverElapsedFor = async (d: string, userId: string): Promise<number | null> => {
  const st = await redis.get(`st:${d}:${userId}`);
  return st ? Date.now() - Number(st) : null;
};

/** Records the first run of the day. Returns false if one already exists (practice). */
export const recordFirstRun = async (
  d: string,
  userId: string,
  username: string,
  v: Extract<Verified, { ok: true }>,
  hardcore: boolean,
  countsForStreak: boolean,
  integrity: Integrity = { flagged: false, reason: null }
): Promise<boolean> => {
  const stored: StoredResult = {
    score: v.score,
    outcome: v.outcome,
    seconds: v.seconds,
    hardcore,
    text: v.text,
    fatalIndex: v.fatalIndex,
    fatalWord: v.fatalWord,
    username,
    pinned: false,
    commented: false,
    ...(integrity.flagged ? { flagged: true, flagReason: integrity.reason ?? 'flagged' } : {}),
  };
  const fresh = await redis.hSetNX(`r:${d}`, userId, JSON.stringify(stored));
  if (!fresh) return false;
  await redis.del(`st:${d}:${userId}`);
  // A flagged page is the day's one counted attempt, but it scores nowhere: no board, no Wall,
  // no Graveyard pile, no matchbook, no streak.
  if (integrity.flagged) return true;
  // the matchbook collection: one cover per day played, survived or burnt
  await redis.hSet(`mb:${userId}`, { [d]: v.outcome });

  const bucket = v.outcome === 'survived' ? 12 : Math.min(11, Math.floor(v.seconds / 5));
  await Promise.all([
    redis.zAdd(`lb:${d}`, { member: userId, score: composite(v.score, v.outcome) }),
    redis.hIncrBy(`p:${d}`, 'played', 1),
    redis.hIncrBy(`p:${d}`, v.outcome === 'survived' ? 'survived' : v.outcome, 1),
    redis.hIncrBy(`h:${d}`, String(bucket), 1),
    v.fatalWord ? redis.zIncrBy(`f:${d}`, v.fatalWord, 1) : Promise.resolve(0),
  ]);

  const key = `u:${userId}`;
  const h = await redis.hGetAll(key);
  let streak = num(h?.streak);
  let best = num(h?.best);
  const update: Record<string, string> = {
    played: String(num(h?.played) + 1),
    survived: String(num(h?.survived) + (v.outcome === 'survived' ? 1 : 0)),
  };
  if (countsForStreak && h?.last !== d) {
    streak = h?.last === addDays(d, -1) ? streak + 1 : 1;
    best = Math.max(best, streak);
    update.last = d;
    update.streak = String(streak);
    update.best = String(best);
  }
  await redis.hSet(key, update);
  return true;
};

export const updateStored = async (d: string, userId: string, patch: Partial<StoredResult>) => {
  const s = await readStored(d, userId);
  if (!s) return null;
  const next = { ...s, ...patch };
  await redis.hSet(`r:${d}`, { [userId]: JSON.stringify(next) });
  return next;
};

/** The stored run, for ghost replays (the route decides who may see it). */
export const readRun = readStored;

/** A pinned piece that the Wall currently shows to everyone (not removed, not hidden by reports). */
export const wallVisible = async (d: string, id: string): Promise<boolean> => {
  const [raw, decision, reps] = await Promise.all([redis.hGet(`w:${d}`, id), redis.hGet(`wx:${d}`, id), redis.zScore(`wr:${d}`, id)]);
  if (!raw || decision === 'removed') return false;
  return decision === 'approved' || (reps ?? 0) < REPORT_HIDE;
};

// ---------- The Wall ----------

export const pinToWall = async (d: string, userId: string): Promise<'ok' | 'not-survivor' | 'none'> => {
  const s = await readStored(d, userId);
  if (!s) return 'none';
  if (s.outcome !== 'survived' || s.flagged) return 'not-survivor';
  const piece: WallPiece = { username: s.username, text: s.text, score: s.score, hardcore: s.hardcore, ts: Date.now() };
  await redis.hSet(`w:${d}`, { [userId]: JSON.stringify(piece) });
  await Promise.all([
    redis.zAdd(`wn:${d}`, { member: userId, score: piece.ts }),
    redis.zIncrBy(`wh:${d}`, userId, 0),
    updateStored(d, userId, { pinned: true }),
  ]);
  return 'ok';
};

export const getWall = async (
  d: string,
  viewerId: string | null,
  sort: 'hearts' | 'new',
  isMod: boolean,
  limit = 60
): Promise<{ pieces: Piece[]; total: number }> => {
  const zkey = sort === 'hearts' ? `wh:${d}` : `wn:${d}`;
  const [rows, total, all, decisions, reports, liked] = await Promise.all([
    redis.zRange(zkey, 0, limit - 1, { by: 'rank', reverse: true }),
    redis.zCard(`wn:${d}`),
    redis.hGetAll(`w:${d}`),
    redis.hGetAll(`wx:${d}`),
    redis.zRange(`wr:${d}`, 0, -1, { by: 'rank' }),
    viewerId ? redis.hGetAll(`wl:${d}:${viewerId}`) : Promise.resolve({} as Record<string, string>),
  ]);
  const heartsRows = sort === 'hearts' ? rows : await redis.zRange(`wh:${d}`, 0, -1, { by: 'rank' });
  const hearts = new Map(heartsRows.map((r) => [r.member, r.score]));
  const reportCount = new Map(reports.map((r) => [r.member, r.score]));
  const pieces: Piece[] = [];
  for (const row of rows) {
    const raw = all?.[row.member];
    if (!raw) continue;
    const decision = decisions?.[row.member];
    const reps = reportCount.get(row.member) ?? 0;
    const hidden = decision === 'removed' || (decision !== 'approved' && reps >= REPORT_HIDE);
    if (hidden && !isMod) continue;
    const p = JSON.parse(raw) as WallPiece;
    const piece: Piece = {
      id: row.member,
      username: p.username,
      text: maskProfanity(p.text),
      score: p.score,
      hardcore: p.hardcore,
      hearts: hearts.get(row.member) ?? 0,
      ts: p.ts,
      hearted: Boolean(liked?.[row.member]),
      mine: row.member === viewerId,
    };
    if (isMod) {
      piece.reports = reps;
      piece.hidden = hidden;
    }
    pieces.push(piece);
  }
  return { pieces, total };
};

export const toggleHeart = async (d: string, viewerId: string, pieceId: string): Promise<{ hearted: boolean; hearts: number } | null> => {
  const exists = await redis.hGet(`w:${d}`, pieceId);
  if (!exists) return null;
  const likedKey = `wl:${d}:${viewerId}`;
  const had = await redis.hGet(likedKey, pieceId);
  if (had) {
    await redis.hDel(likedKey, [pieceId]);
    const hearts = await redis.zIncrBy(`wh:${d}`, pieceId, -1);
    return { hearted: false, hearts };
  }
  await redis.hSet(likedKey, { [pieceId]: '1' });
  const hearts = await redis.zIncrBy(`wh:${d}`, pieceId, 1);
  return { hearted: true, hearts };
};

export const reportPiece = async (d: string, reporterId: string, pieceId: string): Promise<boolean> => {
  const exists = await redis.hGet(`w:${d}`, pieceId);
  if (!exists) return false;
  const fresh = await redis.hSetNX(`wrb:${d}:${pieceId}`, reporterId, '1');
  if (fresh) await redis.zIncrBy(`wr:${d}`, pieceId, 1);
  return true;
};

export const moderatePiece = async (d: string, pieceId: string, action: 'remove' | 'approve') => {
  await redis.hSet(`wx:${d}`, { [pieceId]: action === 'remove' ? 'removed' : 'approved' });
  if (action === 'remove') await updateStored(d, pieceId, { pinned: false });
};

// ---------- Graveyard ----------

export const getGraveyard = async (d: string) => {
  const [fatal, h, stats] = await Promise.all([
    redis.zRange(`f:${d}`, 0, 11, { by: 'rank', reverse: true }),
    redis.hGetAll(`h:${d}`),
    getDayStats(d),
  ]);
  const hist = Array.from({ length: 13 }, (_, i) => num(h?.[String(i)]));
  return { fatal: fatal.map((r) => ({ word: maskProfanity(r.member), count: r.score })), hist, stats };
};

// ---------- Yesterday ----------

export const getYesterday = async (d: string): Promise<Yesterday | null> => {
  const y = addDays(d, -1);
  const day = await dayContent(y);
  if (day.number < 1) return null;
  const [stats, top, postId] = await Promise.all([
    getDayStats(y),
    redis.zRange(`wh:${y}`, 0, 4, { by: 'rank', reverse: true }),
    redis.get(`post:${y}`),
  ]);
  let wordsmith: Yesterday['wordsmith'] = null;
  if (top.length) {
    const decisions = (await redis.hGetAll(`wx:${y}`)) ?? {};
    for (const row of top) {
      if (decisions[row.member] === 'removed') continue;
      const raw = await redis.hGet(`w:${y}`, row.member);
      if (!raw) continue;
      const p = JSON.parse(raw) as WallPiece;
      const text = maskProfanity(p.text.trim());
      wordsmith = {
        username: p.username,
        excerpt: text.length > 220 ? `${text.slice(0, 220).replace(/\s+\S*$/, '')}…` : text,
        hearts: row.score,
        score: p.score,
        hardcore: p.hardcore,
      };
      break;
    }
  }
  if (!stats.played && !wordsmith) return { dayKey: y, number: day.number, letter: day.letter, prompt: day.prompt, stats, wordsmith, postId: postId ?? null };
  return { dayKey: y, number: day.number, letter: day.letter, prompt: day.prompt, stats, wordsmith, postId: postId ?? null };
};
