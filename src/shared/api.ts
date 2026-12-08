import type { ReplayOp } from './replay';
export type Outcome = 'survived' | 'letter' | 'silence';

export type ErrorResponse = { status: 'error'; message: string };

export type DayStats = {
  played: number;
  survived: number;
  letterDeaths: number;
  silenceDeaths: number;
  deadliest: { word: string; count: number } | null;
};

export type MyResult = {
  score: number;
  outcome: Outcome;
  seconds: number;
  hardcore: boolean;
  /** full text (kept so survivors can pin it; shown only to the author) */
  text: string;
  fatalIndex: number | null;
  fatalWord: string | null;
  lastWords: { text: string; offset: number };
  /** 1-based rank among today's first runs, and how many there are */
  rank: number;
  of: number;
  /** share of other writers you beat, 0..100; null when you're alone */
  percentile: number | null;
  pinned: boolean;
  commented: boolean;
  /** a ghost replay of this run exists (counted runs recorded after capture shipped) */
  replay?: boolean;
  /** looked pasted or dictated (src/shared/integrity.ts): shown to its writer, counted nowhere */
  flagged?: boolean;
};

export type PlayerStats = {
  streak: number;
  best: number;
  played: number;
  survived: number;
};

export type Yesterday = {
  dayKey: string;
  number: number;
  letter: string;
  prompt: string;
  stats: DayStats;
  wordsmith: { username: string; excerpt: string; hearts: number; score: number; hardcore: boolean } | null;
  postId: string | null;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  dayKey: string;
  isToday: boolean;
  todayPostId: string | null;
  username: string | null;
  isMod: boolean;
  stats: DayStats;
  mine: MyResult | null;
  player: PlayerStats | null;
  yesterday: Yesterday | null;
  /** Your matchbook collection: one cover per day you played, oldest first. */
  collection: CollectedBook[];
  /** This post's week, Monday first: your outcome per day; letters after today stay hidden. */
  week: WeekMark[];
  /** You were yesterday's top writer: write tomorrow's prompt (src/server/core/prompts.ts). */
  promptInvite?: PromptInvite | null;
  /** Tomorrow's prompt was written by a player (text only for moderators). */
  tomorrowPrompt?: { forNumber: number; fromNumber: number; username: string; text: string | null } | null;
};

export type CommunityPrompt = { text: string; username: string; fromNumber: number; ts: number };
export type PromptInvite = {
  forDay: string;
  forNumber: number;
  forLetter: string;
  fromNumber: number;
  /** epoch ms when the window closes (the target day's page is posted) */
  closesAt: number;
  /** the prompt already written, if any */
  set: string | null;
  removed: boolean;
};
export type PromptRequest = { text: string };
export type PromptResponse = { type: 'prompt'; text: string };

export type WeekMark = { dayKey: string; letter: string | null; outcome: Outcome | null; future: boolean; noPage?: boolean };

export type StartRequest = { dayKey: string; hardcore: boolean };
export type StartResponse = { type: 'start'; practice: boolean };

export type FinishRequest = {
  dayKey: string;
  text: string;
  outcome: Outcome;
  seconds: number;
  fatalIndex: number | null;
  hardcore: boolean;
  /** keystroke timing for ghost replays: ReplayOp[] (src/shared/replay.ts), validated server-side */
  keys?: unknown;
  /** paste/dictation-like events the client refused during the run (logged only) */
  suspect?: number;
};

export type FinishResponse = {
  type: 'finish';
  practice: boolean;
  /** your counted result for the day (the first run), even after a practice run */
  mine: MyResult | null;
  /** this run as the server scored it */
  run: { score: number; outcome: Outcome; seconds: number; flagged: boolean };
  stats: DayStats;
  player: PlayerStats | null;
};

export type Piece = {
  id: string;
  username: string;
  text: string;
  score: number;
  hardcore: boolean;
  hearts: number;
  ts: number;
  hearted: boolean;
  mine: boolean;
  /** only sent to moderators */
  reports?: number;
  hidden?: boolean;
  /** the run behind this piece can be replayed */
  replay?: boolean;
};

export type WallResponse = { type: 'wall'; pieces: Piece[]; total: number };

export type GraveyardResponse = {
  type: 'graveyard';
  fatal: { word: string; count: number }[];
  /** 12 five-second buckets of death time, then survivors */
  hist: number[];
  stats: DayStats;
  /** last words players chose to post as comments on this day's post (read from the real comments) */
  shared: SharedLine[];
};

export type SharedLine = {
  username: string;
  line: string;
  word: string | null;
  at: string;
  permalink: string;
  /** id to fetch this writer's ghost replay with, when one exists */
  replay?: string;
};

/** A ghost replay: the run re-typed from its recorded keystroke timing (src/shared/replay.ts). */
export type ReplayResponse = {
  type: 'replay';
  username: string;
  outcome: Outcome;
  seconds: number;
  hardcore: boolean;
  ops: ReplayOp[];
};

export type CommentKind = 'score' | 'piece' | 'practice';
export type CommentRequest = {
  dayKey: string;
  kind: CommentKind;
  message: string;
  /** kind 'practice' only: the practice run being shared (the player's own words, shown in the preview first) */
  practice?: { outcome: Outcome; seconds: number; score: number; fatalWord: string | null; lastWords: string };
};
export type CommentResponse = { type: 'comment'; commentId: string; topLevel: boolean };

export type CollectedBook = { dayKey: string; outcome: Outcome };
