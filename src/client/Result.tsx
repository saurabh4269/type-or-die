import { useState, type ReactNode } from 'react';
import type { DayStats, MyResult, Outcome, PlayerStats } from '../shared/api';
import { fmtClock, type Day } from '../shared/day';
import { pieceComment, scoreComment } from '../shared/text';
import { tokenAt } from '../shared/words';
import { FlameIcon, SkullIcon, WordStamp } from './ui';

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

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** The last sentence with the fatal word underlined and the fatal letter circled. */
const LastWords = ({ run }: { run: RunView }) => {
  const { text, offset } = run.lastWords;
  if (run.outcome !== 'letter' || run.fatalIndex === null) {
    return <>…{text.trim() || <span className="muted">(nothing at all)</span>}</>;
  }
  const full = run.text;
  const tok = tokenAt(full, run.fatalIndex);
  const ws = (tok ? tok.start : run.fatalIndex) - offset;
  const we = (tok ? tok.end : run.fatalIndex + 1) - offset;
  const fi = run.fatalIndex - offset;
  const word = text.slice(ws, we);
  const parts: ReactNode[] = [];
  for (let i = 0; i < word.length; i++) {
    parts.push(
      i === fi - ws ? (
        <span
          key={i}
          style={{
            color: 'var(--stamp)',
            border: '2px solid var(--stamp)',
            borderRadius: '999px',
            padding: '0 0.12em',
            margin: '0 0.02em',
          }}
        >
          {word[i]}
        </span>
      ) : (
        <span key={i}>{word[i]}</span>
      )
    );
  }
  return (
    <>
      …{text.slice(0, ws)}
      <span style={{ textDecoration: 'underline wavy var(--stamp)', textUnderlineOffset: '6px', fontWeight: 700 }}>{parts}</span>
    </>
  );
};

export const VerdictCard = ({ day, run, username }: { day: Day; run: RunView; username: string | null }) => {
  const L = day.letter.toUpperCase();
  if (run.outcome === 'survived') {
    return (
      <article className="card rise relative px-5 pb-5 pt-6 sm:px-7">
        <div className="absolute right-3 top-3">
          <WordStamp tone="good" size={17} rot={8}>
            Survived
          </WordStamp>
        </div>
        <p className="smallcaps pr-36">No. {day.number} · {day.prompt}</p>
        <h2 className="t-serif mt-1 text-[22px] italic leading-tight">60 seconds, never stopped, not a single {L}</h2>
        <div className="rule my-3" />
        <p className="typeset dropcap">{run.text.trim()}</p>
        <p className="t-serif mt-3 text-right text-[15px] italic muted">
          — {username ? `u/${username}` : 'you'} · {run.score} words
          {run.hardcore && (
            <span className="ml-1 inline-flex translate-y-[3px]" style={{ color: 'var(--stamp)' }}>
              <SkullIcon size={16} />
            </span>
          )}
        </p>
      </article>
    );
  }
  const died = run.outcome === 'letter';
  return (
    <article
      className="card rise relative overflow-hidden px-5 pb-5 pt-6 sm:px-7"
      style={
        died
          ? undefined
          : { boxShadow: 'inset 0 0 40px 6px rgba(59,36,22,.55), 0 8px 18px -10px rgba(0,0,0,.5)' }
      }
    >
      <div className="absolute right-3 top-3">
        <WordStamp tone={died ? 'stamp' : 'ink'} size={17} rot={7}>
          {died ? `Typed a ${L}` : 'You stopped'}
        </WordStamp>
      </div>
      <p className="smallcaps">Famous last words</p>
      <p className="t-type mt-3 text-[19px] leading-relaxed">
        <LastWords run={run} />
      </p>
      <div className="rule my-3" />
      <p className="t-serif text-[17px] italic">
        {died ? (
          <>
            Typed the {L} in “{run.fatalWord}” at {fmtClock(run.seconds)}, {run.score} {run.score === 1 ? 'word' : 'words'} in.
          </>
        ) : (
          <>
            Stopped typing at {fmtClock(run.seconds)}, {run.score} {run.score === 1 ? 'word' : 'words'} in. The page burned.
          </>
        )}
      </p>
    </article>
  );
};

type ResultProps = {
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
};

export const Result = (p: ResultProps) => {
  const { day, run, counted, stats, player } = p;
  const [pinning, setPinning] = useState(false);
  const L = day.letter.toUpperCase();
  const loggedOut = !p.username;

  let rankLine: ReactNode = null;
  if (p.practice) {
    rankLine = counted ? (
      <>
        Practice doesn’t count. Your page today: <b>{counted.score} words</b>,{' '}
        {counted.outcome === 'survived' ? 'survived' : counted.outcome === 'letter' ? `typed the ${L} in “${counted.fatalWord}”` : 'stopped typing'}.
      </>
    ) : (
      <>Practice run. It doesn’t touch the board.</>
    );
  } else if (loggedOut) {
    rankLine = <>Log in and this page goes on the board. Only your first run counts.</>;
  } else if (counted) {
    rankLine =
      counted.of <= 1 ? (
        p.isToday ? (
          <>You’re the first writer today. Come back tonight to see where you land.</>
        ) : (
          <>You’re the first writer on this page. Check back later to see where you land.</>
        )
      ) : counted.of < 5 ? (
        <>
          You’re writer #{counted.of} {p.isToday ? 'today' : 'on this page'}, ranked <b>#{counted.rank}</b>. More pages come in all day.
        </>
      ) : (
        <>
          Better than <b>{counted.percentile ?? 0}%</b> of {counted.of} writers {p.isToday ? 'today' : 'on this page'} (#{counted.rank}).
        </>
      );
  } else if (p.saving) {
    rankLine = <>Filing your page…</>;
  }

  const primary = (() => {
    if (loggedOut) return { label: 'Log in to save your page', act: p.onLogin };
    if (p.practice || !counted) return { label: 'Practice again', act: p.onPractice };
    if (counted.outcome === 'survived') {
      if (counted.pinned) return { label: 'See it on the Wall', act: p.onWall };
      return {
        label: 'Pin it to the Wall',
        act: () => {
          setPinning(true);
          void p.onPin().finally(() => setPinning(false));
        },
      };
    }
    if (!counted.commented) return { label: 'Share famous last words', act: () => p.onComment('piece') };
    return { label: 'Visit the Graveyard', act: p.onGraveyard };
  })();

  return (
    <div className="flex flex-col gap-4">
      <VerdictCard day={day} run={run} username={p.username} />

      <section className="card fade-in px-5 py-5 sm:px-7" aria-label="Your result">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="t-type text-[52px] font-bold leading-none">{run.score}</span>
              <span className="t-serif text-xl italic">{run.score === 1 ? 'word' : 'words'}</span>
            </div>
            <p className="smallcaps mt-1">
              {p.practice ? 'practice · ' : ''}real words{run.hardcore ? ' · hardcore' : ''}
            </p>
          </div>
          {player && player.streak > 0 && !p.practice && (
            <div className="text-right" style={{ color: 'var(--ember-text)' }}>
              <div className="flex items-center justify-end gap-1">
                <FlameIcon size={22} />
                <span className="t-type text-[28px] font-bold leading-none">{player.streak}</span>
              </div>
              <p className="smallcaps mt-1">{player.best > player.streak ? `streak · best ${player.best}` : 'day streak'}</p>
            </div>
          )}
        </div>

        {rankLine && <p className="mt-3 text-[15px] leading-snug">{rankLine}</p>}
        {p.saveError && (
          <p className="mt-2 text-[14px]" style={{ color: 'var(--stamp)' }}>
            {p.saveError}{' '}
            {!p.saveError.startsWith('Not counted') && (
              <button type="button" className="link" onClick={p.onRetrySave}>
                Try again
              </button>
            )}
          </p>
        )}

        {stats && stats.played > 1 && (
          <p className="mt-3 text-[15px] leading-snug">
            Today <b>{pct(stats.survived, stats.played)}%</b> of {stats.played} survived without {L}.
            {stats.deadliest && (
              <>
                {' '}
                The deadliest word is <i className="t-serif">“{stats.deadliest.word}”</i> (killed {stats.deadliest.count}).
              </>
            )}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3">
          <button type="button" className="btn btn-stamp w-full" onClick={primary.act} disabled={pinning}>
            {pinning ? 'Pinning…' : primary.label}
          </button>
          <div className="flex flex-wrap justify-center gap-2">
            {!loggedOut && counted && !p.practice && (
              <button type="button" className="btn btn-ghost" onClick={() => p.onComment('score')}>
                Comment my score
              </button>
            )}
            {!loggedOut && counted && !p.practice && counted.outcome === 'survived' && (
              <button type="button" className="btn btn-ghost" onClick={() => p.onComment('piece')}>
                Post my piece
              </button>
            )}
            {!(p.practice || !counted) && (
              <button type="button" className="btn btn-ghost" onClick={p.onPractice}>
                Practice run
              </button>
            )}
            {loggedOut && (
              <button type="button" className="btn btn-ghost" onClick={p.onPractice}>
                Try again
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

/** Preview-and-confirm sheet for posting a comment as the player. */
export const CommentSheet = ({
  day,
  kind,
  counted,
  streak,
  onCancel,
  onPost,
}: {
  day: Day;
  kind: 'score' | 'piece';
  counted: MyResult;
  streak: number | null;
  onCancel: () => void;
  onPost: (message: string) => Promise<void>;
}) => {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = kind === 'piece' ? pieceComment(day, counted) : scoreComment(day, counted, streak);
  const msg = message.trim();
  const text = msg ? `${base}\n\n${msg}` : base;
  const where =
    kind === 'piece' || msg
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
        <h3 className="t-serif mt-1 text-xl italic">
          {kind === 'piece' ? (counted.outcome === 'survived' ? 'Post your piece' : 'Share your famous last words') : 'Comment your score'}
        </h3>
        <div className="card t-type mt-3 max-h-[38vh] overflow-auto whitespace-pre-wrap px-4 py-3 text-[14px] leading-relaxed">
          {text.split('\n').map((line, i) => (
            <div key={i} style={line.startsWith('> ') ? { borderLeft: '3px solid var(--paper-3)', paddingLeft: 10, color: '#3d352d' } : undefined}>
              {line.startsWith('> ') ? line.slice(2) : line.replace(/\*/g, '') || ' '}
            </div>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="smallcaps">Add a line (optional)</span>
          <input
            className="t-type mt-1 w-full rounded border px-3 py-2 text-[16px]"
            style={{ background: '#fbf6ec', borderColor: 'rgba(31,26,22,.3)' }}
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
