import { useEffect, useState, type ReactNode } from 'react';
import type { CollectedBook, DayStats, GraveyardResponse, MyResult, Outcome, PlayerStats, WallResponse } from '../shared/api';
import { api, openComment, tomorrowLine } from './lib';
import { fmtClock, todayKey, type Day } from '../shared/day';
import { pieceComment, practiceComment, scoreComment, type PracticeShare } from '../shared/text';
import { tokenAt } from '../shared/words';
import { ArrowIcon, FlameIcon, SkullIcon } from './ui';
import { Matchbook, MatchbookRow } from './Matchbook';

/** What the result screen needs to draw a run, counted or not. */
export type RunView = {
  outcome: Outcome;
  seconds: number;
  score: number;
  text: string;
  fatalIndex: number | null;
  fatalWord: string | null;
  lastWords: { text: string; offset: number };
  hardcore: boolean;
};


/** The last words, with the fatal letter underlined inside its word. */
export const LastWords = ({ run }: { run: RunView }) => {
  const { text, offset } = run.lastWords;
  if (run.outcome !== 'letter' || run.fatalIndex === null) {
    const t = text.trim();
    return <>{t ? `“${t}”` : <span className="muted">(not a word)</span>}</>;
  }
  const full = run.text;
  const tok = tokenAt(full, run.fatalIndex);
  const we = (tok ? tok.end : run.fatalIndex + 1) - offset;
  const fi = run.fatalIndex - offset;
  return (
    <>
      “{text.slice(0, fi).trimStart()}
      <span className="fatal">{text[fi]}</span>
      {text.slice(fi + 1, we)}”
    </>
  );
};

const quoteSize = (n: number) => (n < 34 ? 'text-[52px] sm:text-[60px]' : n < 70 ? 'text-[42px] sm:text-[50px]' : n < 120 ? 'text-[34px] sm:text-[40px]' : 'text-[28px] sm:text-[32px]');

/** The outcome block: typed the letter, went silent, or survived. */
export const VerdictCard = ({ day, run, username }: { day: Day; run: RunView; username: string | null }) => {
  const L = day.letter.toUpperCase();
  const words = `${run.score} unique ${run.score === 1 ? 'word' : 'words'}`;
  if (run.outcome === 'survived') {
    return (
      <article className="rise" aria-label="Survived">
        <p className="eyebrow">Sixty seconds · No. {day.number}</p>
        <h2 className="t-display mt-1 text-[64px] leading-[0.85]">Survived.</h2>
        <p className="mt-2 text-[22px] font-bold" style={{ color: 'var(--stamp)' }}>
          60 seconds without {L}.
        </p>
        <div className="card mt-4 px-4 py-3">
          <p className="typeset">{run.text.trim()}</p>
          <p className="t-type mt-3 text-right text-[13px] muted">
            {username ? `u/${username}` : 'you'} · {words}
            {run.hardcore && (
              <span className="ml-1 inline-flex translate-y-[3px]" style={{ color: 'var(--stamp)' }}>
                <SkullIcon size={15} />
              </span>
            )}
          </p>
        </div>
      </article>
    );
  }
  const died = run.outcome === 'letter';
  const len = run.lastWords.text.trim().length;
  return (
    <article className="rise" aria-label={died ? `Typed the ${L}` : 'Went quiet'}>
      <p className="eyebrow">Famous last words</p>
      <p className={`quote mt-2 ${quoteSize(len)}`}>
        <LastWords run={run} />
      </p>
      <div className="rule mt-5" />
      <p className="mt-4 text-[24px] font-bold leading-tight" style={{ color: 'var(--stamp)' }}>
        {died ? `Typed ${L} at ${fmtClock(run.seconds)}.` : `Went quiet at ${fmtClock(run.seconds)}.`}
      </p>
      <p className="mt-1 text-[16px]">
        {words}

      </p>
    </article>
  );
};

type ResultProps = {
  /** arrived from the story's "Pin it to the Wall": open the pin preview straight away */
  openPinPreview?: boolean;
  day: Day;
  run: RunView;
  username: string | null;
  practice: boolean;
  counted: MyResult | null;
  player: PlayerStats | null;
  stats: DayStats | null;
  saving: boolean;
  saveError: string | null;
  isToday: boolean;
  onRetrySave: () => void;
  onLogin: () => void;
  onPin: () => Promise<void>;
  onComment: (kind: 'score' | 'piece') => void;
  onPractice: () => void;
  onWall: () => void;
  onGraveyard: () => void;
  /** ghost replay of this run: the local tape right after a run, or the saved one for a returning player */
  onReplay: (() => void) | null;
  /** your matchbook collection, one cover per day played */
  collection: CollectedBook[];
  /** a practice run written after the official one: shown as a small row, never as the headline */
  practiceRun?: RunView | null;
  /** the run just finished failed the typed-by-hand check */
  flagged?: boolean;
  onWatchPractice?: (() => void) | null;
};

export const Result = (p: ResultProps) => {
  const { day, run, counted, stats, player } = p;
  const [pinning, setPinning] = useState(false);
  const [previewPin, setPreviewPin] = useState(Boolean(p.openPinPreview));
  const [topPiece, setTopPiece] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    api<WallResponse>('/api/wall?sort=hearts')
      .then((r) => {
        if (!live) return;
        const t = r.pieces[0]?.text.trim().split(/(?<=[.!?])\s/)[0] ?? null;
        setTopPiece(t && t.length > 60 ? `${t.slice(0, 58).trimEnd()}…` : t);
      })
      .catch(() => live && setTopPiece(null));
    return () => {
      live = false;
    };
  }, [counted?.pinned]);
  // the player's own shared comment, read back from the post, for "View my comment"
  const [myComment, setMyComment] = useState<string | null>(null);
  useEffect(() => {
    if (!counted?.commented || !p.username) return;
    let live = true;
    api<GraveyardResponse>('/api/graveyard')
      .then((r) => live && setMyComment(r.shared?.find((l) => l.username === p.username)?.permalink ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [counted?.commented, p.username]);
  const loggedOut = !p.username;

  // one short line: where this page stands
  let rankLine: ReactNode = null;
  if (p.flagged || (!p.practice && counted?.flagged))
    rankLine = (
      <span style={{ color: 'var(--stamp)' }}>
        {p.practice
          ? 'Flagged: this practice looked pasted or dictated. Only pages typed by hand count.'
          : 'Flagged: looked pasted or dictated, so this page doesn’t count today. Type it by hand tomorrow.'}
      </span>
    );
  else if (p.practice) rankLine = counted ? <>Practice · official run: <b>{counted.score} words</b></> : <>Practice · not on the board</>;
  else if (loggedOut) rankLine = <>Log in to put your page on the board.</>;
  else if (counted) rankLine = counted.of <= 1 ? <>First writer {p.isToday ? 'today' : 'on this page'}.</> : <><b>#{counted.rank}</b> of {counted.of} {p.isToday ? 'today' : 'on this page'}</>;
  else if (p.saving) rankLine = <>Saving your page…</>;

  const primary = (() => {
    if (loggedOut) return { label: 'Log in to save your page', act: p.onLogin, hint: null };
    if (p.practice || !counted || counted.flagged) return { label: 'Practice again', act: p.onPractice, hint: null };
    if (counted.outcome === 'survived') {
      if (counted.pinned) return { label: 'See it on the Wall', act: p.onWall, hint: null };
      return { label: 'Pin it to the Wall', act: () => setPreviewPin(true), hint: 'You’ll see it before it goes up.' };
    }
    // deaths lead with sharing; once shared, a returning player is one tap from writing again
    if (counted.commented) return { label: 'Practice again', act: p.onPractice, hint: null };
    return { label: 'Share your famous last words', act: () => p.onComment('piece'), hint: null };
  })();

  return (
    <div>
      <header className="px-4 pt-3 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <span className="t-display text-[28px] leading-none">Type or Die</span>
          <span className="t-type text-[13px] font-bold uppercase tracking-[0.04em]">
            {p.practice ? 'Practice' : 'Run'} · No. {day.number}
          </span>
        </div>
        <div className="rule mt-2" />
      </header>
      <div className="px-4 pt-4 sm:px-6">
        <p className="t-display text-[40px] leading-none">{p.practice ? 'Practice page.' : 'Your matchbook.'}</p>
        {/* the collectible matchbook of the day: clean cover for survivors, charred for the rest */}
        <div className="mt-3 flex items-start gap-4" data-slot="matchbook-cover">
          <Matchbook dayKey={day.dayKey} outcome={run.outcome} width={128} label={false} tilt={-2} />
          <div className="min-w-0 flex-1">
            <p className="smallcaps" style={{ color: run.outcome === 'survived' ? 'var(--ink)' : 'var(--stamp)' }}>
              No. {day.number} · {p.practice ? 'practice, not collected' : run.outcome === 'survived' ? 'still alive' : 'burnt'}
            </p>
            <p className="t-serif mt-1 text-[16px] italic leading-snug">{day.prompt}</p>
            {p.collection.length > 0 && (
              <>
                <p className="smallcaps mt-3">
                  Your collection · {p.collection.length} {p.collection.length === 1 ? 'book' : 'books'}
                </p>
                <MatchbookRow books={p.collection} />
              </>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pt-5 sm:px-6">
        <VerdictCard day={day} run={run} username={p.username} />

        <section className="fade-in mt-6" aria-label="Your result">
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={primary.act} disabled={pinning}>
            <span>{pinning ? 'Pinning…' : primary.label}</span>
            <ArrowIcon />
          </button>
          {primary.hint && <p className="muted mt-2 text-[15px]">{primary.hint}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {p.onReplay && (
              <button type="button" className="btn btn-ghost" onClick={p.onReplay}>
                ▶ Watch your run
              </button>
            )}
            {!loggedOut && counted && !counted.flagged && !p.practice && counted.outcome !== 'survived' && counted.commented && (
              <button type="button" className="btn btn-ghost" onClick={() => (myComment ? openComment(myComment) : p.onComment('piece'))}>
                {myComment ? 'View my comment' : 'Share another line'}
              </button>
            )}
            {!loggedOut && counted && !counted.flagged && !p.practice && counted.outcome === 'survived' && (
              <button type="button" className="btn btn-ghost" onClick={() => p.onComment('piece')}>
                Post my piece
              </button>
            )}
            {!loggedOut && counted && !p.practice && counted.outcome !== 'survived' && (
              <button type="button" className="btn btn-ghost" onClick={p.onGraveyard}>
                Visit the Graveyard
              </button>
            )}
            {!(p.practice || !counted) && !(counted.outcome !== 'survived' && counted.commented) && (
              <button type="button" className="btn btn-ghost" onClick={p.onPractice}>
                Practice run
              </button>
            )}
            {!loggedOut && counted && !counted.flagged && !p.practice && (
              <button type="button" className="btn btn-ghost" onClick={() => p.onComment('score')}>
                Comment my score
              </button>
            )}
            {loggedOut && (
              <button type="button" className="btn btn-ghost" onClick={p.onPractice}>
                Try again
              </button>
            )}
          </div>

          {p.practiceRun && (
            <p className="t-type mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-[13px]" style={{ borderColor: 'var(--hair)' }}>
              <span className="muted">
                Your practice: {p.practiceRun.score} {p.practiceRun.score === 1 ? 'word' : 'words'} ·{' '}
                {p.practiceRun.outcome === 'survived'
                  ? 'survived'
                  : p.practiceRun.outcome === 'letter'
                    ? `typed ${day.letter.toUpperCase()} at ${fmtClock(p.practiceRun.seconds)}`
                    : `went quiet at ${fmtClock(p.practiceRun.seconds)}`}
              </span>
              {p.onWatchPractice && (
                <button type="button" className="replay-btn" onClick={p.onWatchPractice}>
                  ▶ Watch it
                </button>
              )}
            </p>
          )}
          {day.dayKey === todayKey() && <p className="t-type mt-3 text-[12px] muted">{tomorrowLine()}</p>}

          {p.saveError && (
            <p className="mt-3 text-[15px]" style={{ color: 'var(--stamp)' }}>
              {p.saveError}{' '}
              {!p.saveError.startsWith('Not counted') && (
                <button type="button" className="link" onClick={p.onRetrySave}>
                  Retry save
                </button>
              )}
            </p>
          )}

          <section className="mt-6" aria-label="Today’s writers">
            <h3 className="t-display text-[30px] leading-none">{p.isToday ? 'Today’s writers' : 'This page’s writers'}</h3>
            <div className="rule mt-3" />
            <button type="button" className="writers-row" onClick={p.onWall}>
              <span className="t-display text-[20px]">Wall</span>
              <span className="min-w-0 flex-1 truncate">
                {topPiece === undefined ? '…' : topPiece ? `“${topPiece}”` : 'No pieces pinned yet.'}
              </span>
              <ArrowIcon size={20} />
            </button>
            <button type="button" className="writers-row" onClick={p.onGraveyard}>
              <span className="t-display text-[20px]">Graveyard</span>
              <span className="min-w-0 flex-1 truncate">
                {stats?.deadliest
                  ? `“${stats.deadliest.word}” ended ${stats.deadliest.count} ${stats.deadliest.count === 1 ? 'run' : 'runs'}`
                  : 'No fatal words yet.'}
              </span>
              <ArrowIcon size={20} />
            </button>
          </section>

          <div className="rule-soft mt-5" />
          {rankLine && <p className="mt-4 text-[16px] leading-snug">{rankLine}</p>}
          {player && player.streak > 0 && !p.practice && (
            <p className="t-type mt-2 flex items-center gap-1 text-[14px]" style={{ color: 'var(--stamp)' }}>
              <FlameIcon size={18} /> {player.streak}-day streak{player.best > player.streak ? ` · best ${player.best}` : ''}
            </p>
          )}
        </section>
      </div>

      {previewPin && counted && (
        <div className="sheet-backdrop" onClick={() => setPreviewPin(false)} role="presentation">
          <div
            className="sheet-panel paper px-5 pb-6 pt-5"
            role="dialog"
            aria-modal="true"
            aria-label="Preview your piece"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="smallcaps">Preview · public on today’s Wall</p>
            <h3 className="t-display mt-1 text-[34px]">Preview your piece</h3>
            <div className="card mt-3 max-h-[40vh] overflow-auto px-4 py-3">
              <p className="typeset">{counted.text.trim()}</p>
              <p className="t-type mt-2 text-right text-[13px] muted">
                u/{p.username} · {counted.score} words
              </p>
            </div>
            <p className="muted mt-2 text-[14px]">Anyone on this post can read and heart it. You can report or a mod can remove it.</p>
            <div className="mt-4 flex gap-3">
              <button type="button" className="btn btn-ghost flex-1 !px-2" onClick={() => setPreviewPin(false)} disabled={pinning}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-stamp flex-[1.4] !px-2"
                disabled={pinning}
                onClick={() => {
                  setPinning(true);
                  void p.onPin().finally(() => {
                    setPinning(false);
                    setPreviewPin(false);
                  });
                }}
              >
                {pinning ? 'Pinning…' : 'Pin it to the Wall'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** Preview-and-confirm sheet for posting a comment as the player. */
export const CommentSheet = ({
  day,
  kind,
  counted,
  practice,
  streak,
  onCancel,
  onPost,
}: {
  day: Day;
  kind: 'score' | 'piece' | 'practice';
  counted: MyResult;
  /** kind 'practice': the practice run being shared */
  practice?: PracticeShare | null;
  streak: number | null;
  onCancel: () => void;
  onPost: (message: string) => Promise<void>;
}) => {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base =
    kind === 'practice' && practice
      ? practiceComment(day, practice, counted)
      : kind === 'piece'
        ? pieceComment(day, counted)
        : scoreComment(day, counted, streak);
  const msg = message.trim();
  const text = msg ? `${base}\n\n${msg}` : base;
  const where =
    kind !== 'score' || msg
      ? 'as a comment on this post'
      : 'as a reply under the pinned “Famous last words” comment';

  return (
    <div className="sheet-backdrop" onClick={onCancel} role="presentation">
      <div
        className="sheet-panel paper px-5 pb-6 pt-5"
        role="dialog"
        aria-modal="true"
        aria-label="Post a comment"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="smallcaps">Preview · posts as you</p>
        <h3 className="t-display mt-1 text-[34px]">
          {kind === 'practice'
            ? 'Comment your practice'
            : kind === 'piece'
              ? counted.outcome === 'survived'
                ? 'Post your piece'
                : 'Share your famous last words'
              : 'Comment your score'}
        </h3>
        <div className="card t-type mt-3 max-h-[38vh] overflow-auto whitespace-pre-wrap px-4 py-3 text-[14px] leading-relaxed">
          {text.split('\n').map((line, i) => (
            <div key={i} style={line.startsWith('> ') ? { borderLeft: '3px solid var(--hair)', paddingLeft: 10, color: '#3d352d' } : undefined}>
              {line.startsWith('> ') ? line.slice(2) : line.replace(/\*/g, '') || ' '}
            </div>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="smallcaps">Add a line (optional)</span>
          <input
            className="t-type mt-1 w-full rounded border px-3 py-2 text-[16px]"
            style={{ background: 'var(--paper-3)', borderColor: 'var(--hair)' }}
            maxLength={300}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={`e.g. “${day.letter.toUpperCase()} day is cruel.”`}
          />
        </label>
        <p className="muted mt-2 text-[13px]">Posted {where}. Nothing is posted until you tap Post.</p>
        {error && (
          <p className="mt-2 text-[14px]" style={{ color: 'var(--stamp)' }}>
            {error}
          </p>
        )}
        <div className="mt-4 flex gap-3">
          <button type="button" className="btn btn-ghost flex-1 !px-2" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-stamp flex-[1.4] !px-2"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError(null);
              onPost(message).catch((e: unknown) => {
                setError(e instanceof Error ? e.message : 'Could not post.');
                setBusy(false);
              });
            }}
          >
            {busy ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </div>
    </div>
  );
};
