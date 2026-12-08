import { useEffect, useState } from 'react';
import type { GraveyardResponse, MyResult, Piece, WallResponse, WeekMark } from '../shared/api';
import { fmtClock, type Day } from '../shared/day';
import { api, openComment, tomorrowLine } from './lib';
import { LastWords, type RunView } from './Result';
import { ArrowIcon, BurntPile, MatchStrip, PaperScrap } from './ui';
import { Matchbook, Tombstone } from './Matchbook';

/**
 * The four tap-through cards right after a run: the moment, the numbers, the community, tomorrow.
 * One idea and one action per card. Tap anywhere (or →) for the next card; "Skip" goes to the hub.
 */
export const Story = (p: {
  day: Day;
  run: RunView;
  practice: boolean;
  /** this run failed the typed-by-hand check */
  flagged?: boolean;
  counted: MyResult | null;
  username: string | null;
  isToday: boolean;
  week: WeekMark[] | null;
  onShare: () => void;
  /** practice deaths: post this practice page as a comment (null once posted) */
  onSharePractice?: (() => void) | null;
  onPin: () => void;
  onLogin: () => void;
  onPractice: () => void;
  /** archive pages: go to today's post instead of practising an old page */
  onToday?: (() => void) | null;
  onDone: () => void;
}) => {
  const { day, run } = p;
  const L = day.letter.toUpperCase();
  const died = run.outcome !== 'survived';
  const [i, setI] = useState(0);
  const next = () => (i < 3 ? setI(i + 1) : p.onDone());

  // the community card: other people's fatal words, or the Wall's top pieces
  const [fatal, setFatal] = useState<{ word: string; count: number }[] | null>(null);
  const [hist, setHist] = useState<number[] | null>(null);
  const [myComment, setMyComment] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  useEffect(() => {
    api<GraveyardResponse>('/api/graveyard')
      .then((r) => {
        setFatal(r.fatal);
        setHist(r.hist);
        setMyComment(r.shared?.find((l) => l.username === p.username)?.permalink ?? null);
      })
      .catch(() => setFatal([]));
    api<WallResponse>('/api/wall?sort=hearts')
      .then((r) => setPieces(r.pieces.slice(0, 3)))
      .catch(() => setPieces([]));
  }, [p.username, p.counted?.commented, p.counted?.pinned]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((n) => Math.min(3, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const official = !p.practice && p.counted && !p.counted.flagged;
  const len = run.lastWords.text.trim().length;

  // card 3's one action
  let cta: { label: string; act: () => void } | null = null;
  if (!p.username) cta = { label: 'Log in to save your page', act: p.onLogin };
  else if (official && died) cta = p.counted!.commented && myComment ? { label: 'View my comment', act: () => openComment(myComment) } : { label: 'Share your famous last words', act: p.onShare };
  else if (official && !died) cta = { label: p.counted!.pinned ? 'Pinned to the Wall' : 'Pin it to the Wall', act: p.onPin };

  // the third number: rank today, or a dash with the reason
  const rank: [string, string] = !p.username
    ? ['–', 'not saved']
    : p.practice
      ? p.counted
        ? [`${run.score >= p.counted.score ? '+' : '−'}${Math.abs(run.score - p.counted.score)}`, `vs official ${p.counted.score}`]
        : ['–', 'practice']
      : p.counted
        ? p.counted.of <= 1
          ? ['#1', 'first today']
          : [`#${p.counted.rank}`, `of ${p.counted.of} today`]
        : ['…', 'today'];

  const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  const ordinal = (n: number) =>
    ORD[n] ?? `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
  const headline2 = !p.username
    ? 'Not saved.'
    : p.practice
      ? 'A practice page.'
      : !p.counted
        ? 'Saving…'
        : p.counted.of <= 1
          ? 'First at the desk.'
          : `${ordinal(p.counted.rank)} on the page.`;
  const crowd = official && p.counted ? Math.min(p.counted.of, 24) : 0;

  // card 2's chart: today's official runs by when they ended (5-second buckets, then survivors), you marked.
  // Honest about small samples: it says how many official runs there are and compares only against them.
  const fell = (() => {
    if (!hist || hist.length < 13 || !p.username) return null;
    const bars = hist.slice(0, 13);
    const n = bars.reduce((a, b) => a + b, 0);
    if (n === 0) return null;
    const mine = died ? Math.min(11, Math.floor(run.seconds / 5)) : 12;
    // runs that ended strictly before you (for a survivor: every death)
    const before = died ? bars.slice(0, mine).reduce((a, b) => a + b, 0) : n - bars[12]!;
    const others = p.practice ? n : n - 1;
    // runs in your own 5-second bucket can't be ordered from the chart, so they're named separately
    const same = Math.max(0, bars[mine]! - (p.practice ? 0 : 1));
    const pages = (k: number) => `${k} ${p.practice ? 'official' : 'other'} ${k === 1 ? 'page' : 'pages'}`;
    const line =
      others <= 0
        ? 'Yours is the only official page so far today.'
        : p.practice && p.counted && others === 1
          ? // a sample of one: compare against your own official run exactly
            p.counted.outcome === 'survived'
            ? `Your official page survived the full minute.`
            : !died || run.seconds > p.counted.seconds
              ? `This practice outlasted your official page (${fmtClock(p.counted.seconds)}).`
              : run.seconds === p.counted.seconds
                ? `Same time as your official page (${fmtClock(p.counted.seconds)}).`
                : `Your official page lasted longer (${fmtClock(p.counted.seconds)}).`
          : same > 0 && died
            ? `${before} of ${pages(others)} ended before yours; ${same} more went down in the same 5 seconds.`
            : `You lasted longer than ${before} of ${pages(others)} today${others >= 5 ? ` (${Math.round((100 * before) / others)}%)` : ''}.`;
    return { bars, n, mine, max: Math.max(1, ...bars), line };
  })();
  const lastLine = run.lastWords.text.trim();

  const cards = [
    // 1. the moment: one headline and the last words on a charred strip
    <div key="moment" className="rise">
      <p className="eyebrow">
        {p.practice ? 'Practice · ' : ''}
        {died ? `Page burned · ${fmtClock(run.seconds)}` : 'Page saved · 1:00'}
      </p>
      <p className="t-display mt-2 text-[54px] leading-[0.92]">
        {run.outcome === 'letter' ? `${L} caught you.` : run.outcome === 'silence' ? 'You went quiet.' : 'Still standing.'}
      </p>
      {lastLine && (
        <div className="charred mt-6">
          <p className={`quote ${len < 40 ? 'text-[34px]' : len < 90 ? 'text-[27px]' : 'text-[21px]'}`}>
            <LastWords run={run} />
          </p>
        </div>
      )}
      <p className="smallcaps mt-3">{died ? 'Your famous last words' : 'Your closing line'}</p>
      {p.flagged && (
        <p className="t-type mt-3 text-[14px] leading-snug" style={{ color: 'var(--stamp)' }}>
          {p.practice
            ? 'Flagged: this practice looked pasted or dictated. Only pages typed by hand count.'
            : 'Flagged: looked pasted or dictated, so this page doesn’t count today. Type it by hand tomorrow.'}
        </p>
      )}
      {p.practice && p.counted && (
        <div className="mt-4 flex items-center gap-4">
          <Matchbook dayKey={day.dayKey} outcome={p.counted.outcome} width={88} label={false} tilt={-3} />
          <p className="t-type text-[14px] leading-snug">
            Your official run: <b>{p.counted.score} words</b>
            <br />
            This practice: <b>{run.score} words</b>
            <br />
            <span className="muted">Practice never changes your matchbook.</span>
          </p>
        </div>
      )}
      {official && (
        <div className="mt-6 flex items-center gap-4">
          <Matchbook dayKey={day.dayKey} outcome={run.outcome} width={150} label={false} tilt={-3} />
          <p className="t-display text-[30px] leading-tight">
            Matchbook No. {day.number}
            <br />
            <span style={{ color: died ? 'var(--stamp)' : 'var(--ink)' }}>{died ? 'burnt.' : 'still alive.'}</span>
          </p>
        </div>
      )}
    </div>,
    // 2. where you stand: one match per writer today, yours lit
    <div key="stats" className="rise">
      <p className="eyebrow">Today’s writers · No. {day.number}</p>
      <p className="t-display mt-2 text-[48px] leading-[0.92]">{headline2}</p>
      {crowd > 1 && p.counted && (
        <div className="match-crowd mt-6" aria-label={`${p.counted.of} writers; you are number ${p.counted.rank}`}>
          {Array.from({ length: crowd }, (_, k) => (
            <span key={k} className="flex flex-col items-center gap-1">
              <svg width="12" height="40" viewBox="0 0 12 40" aria-hidden="true">
                <rect x="4" y="10" width="4" height="29" rx="1.5" fill="#c9a979" />
                <ellipse cx="6" cy="7" rx="4.5" ry="6" fill={k + 1 === p.counted!.rank ? 'var(--stamp)' : 'var(--ink)'} />
              </svg>
              <span className="t-type text-[10px]" style={{ color: 'var(--stamp)', visibility: k + 1 === p.counted!.rank ? 'visible' : 'hidden' }}>
                You
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          [died ? fmtClock(run.seconds) : '1:00', died ? (run.outcome === 'letter' ? `typed ${L}` : 'went quiet') : 'survived'],
          [String(run.score), run.score === 1 ? 'real word' : 'real words'],
          rank,
        ].map(([big, small]) => (
          <div key={small}>
            <p className="t-display text-[56px] leading-none">{big}</p>
            <p className="smallcaps mt-2">{small}</p>
          </div>
        ))}
      </div>
      {fell && (
        <div className="mt-7">
          <p className="smallcaps">Where today’s official pages fell · N = {fell.n}</p>
          <div className="mt-3 flex h-[92px] items-end gap-[3px]" aria-label={fell.line}>
            {fell.bars.map((v, k) => (
              <div key={k} className="flex flex-1 flex-col items-center justify-end" style={{ height: '100%' }}>
                {k === fell.mine && <span className="t-type mb-1 text-[10px]" style={{ color: 'var(--stamp)' }}>You</span>}
                <div
                  className="w-full rounded-t-[2px]"
                  style={{
                    height: `${Math.max(v ? 14 : 3, (v / fell.max) * 64)}px`,
                    background: k === fell.mine ? 'var(--stamp)' : v ? 'var(--ink)' : 'var(--hair)',
                    outline: k === fell.mine && !v ? '2px dashed var(--stamp)' : undefined,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="t-type mt-1 flex justify-between text-[10px] muted">
            <span>0:00</span>
            <span>0:30</span>
            <span>survived</span>
          </div>
          <p className="t-type mt-3 text-[14px] leading-snug">{fell.line}</p>
        </div>
      )}
    </div>,
    // 3. the community
    died ? (
      <div key="community" className="rise">
        <p className="eyebrow">The Graveyard</p>
        <p className="t-display mt-2 text-[48px] leading-[0.92]">{fatal && fatal.length === 0 ? 'An empty shelf.' : 'Last words live here.'}</p>
        <div className="mt-6 flex items-center gap-4">
          <Tombstone word={run.outcome === 'letter' ? (run.fatalWord ?? L) : 'silence'} width={128} />
          <p className="t-type text-[14px] leading-snug">
            {p.practice ? 'Your practice page.' : 'Here lies your page.'}
            <br />
            <b>{run.outcome === 'letter' ? `Killed by “${run.fatalWord ?? L}”` : 'Went quiet'} at {fmtClock(run.seconds)}.</b>
            {p.practice && (
              <>
                <br />
                <span className="muted">It stays off the pile.</span>
              </>
            )}
          </p>
        </div>
        <div className="mt-6">
          {fatal === null ? null : fatal.length ? (
            <BurntPile words={fatal.slice(0, 6).map((f) => ({ word: f.word, count: f.count }))} />
          ) : (
            <p className="t-type text-[14px] muted">Nobody has typed the {L} yet.</p>
          )}
        </div>
        {fatal && fatal.length > 0 && (
          <p className="t-type mt-4 text-[13px] muted">
            The words that ended today’s official runs.{p.practice ? ' Practice deaths stay off the pile.' : ''}
          </p>
        )}
      </div>
    ) : (
      <div key="community" className="rise">
        <p className="eyebrow">The Wall</p>
        <p className="t-display mt-2 text-[48px] leading-[0.92]">A place for your page.</p>
        <div className="mt-6 flex flex-col gap-3">
          {(pieces ?? []).slice(0, 2).map((pc, k) => (
            <PaperScrap key={pc.id} tilt={k % 2 ? 1.2 : -1.4}>
              <p className="typeset line-clamp-3 text-[16px]">{pc.text.trim()}</p>
              <p className="t-type mt-1 text-right text-[12px] muted">u/{pc.username} · {pc.score} words</p>
            </PaperScrap>
          ))}
          {pieces && pieces.length === 0 && <p className="t-type text-[14px] muted">Nobody has pinned a page yet.</p>}
        </div>
      </div>
    ),
    // 4. tomorrow
    <div key="tomorrow" className="rise">
      <p className="eyebrow">{p.isToday ? 'Tomorrow' : 'Keep going'}</p>
      <p className="t-display mt-2 text-[48px] leading-[0.92]">{p.isToday ? 'A new letter tomorrow.' : 'Today’s letter is waiting.'}</p>
      {p.week && (
        <div className="mt-6">
          <MatchStrip week={p.week} current={day.dayKey} />
        </div>
      )}
      {p.isToday && <p className="t-type mt-4 text-[13px] muted">{tomorrowLine()}</p>}
    </div>,
  ];

  return (
    <div className="story flex min-h-full flex-col px-5 pb-5 pt-3 sm:px-8">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className="h-[3px] flex-1 rounded" style={{ background: n <= i ? 'var(--ink)' : 'var(--hair)' }} />
          ))}
        </div>
        <button type="button" className="link t-type text-[12px]" onClick={p.onDone}>
          Skip to summary
        </button>
      </div>

      <button
        type="button"
        className="story-body flex flex-1 flex-col justify-center pb-[3vh] pt-4 text-left"
        onClick={next}
        aria-label={i < 3 ? 'Next card' : 'Go to summary'}
      >
        {cards[i]}
      </button>

      <div className="flex flex-col gap-2">
        {(i === 2 || (i === 0 && died)) && cta ? (
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={cta.act} disabled={cta.label === 'Pinned to the Wall'}>
            <span>{cta.label}</span>
            <ArrowIcon />
          </button>
        ) : i === 0 && died && p.practice ? (
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={p.onToday ?? p.onPractice}>
            <span>{p.onToday ? 'Play today’s page' : 'Practice again'}</span>
            <ArrowIcon />
          </button>
        ) : i === 3 ? (
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={p.onToday ?? p.onPractice}>
            <span>{p.onToday ? 'Play today’s page' : 'Practice again'}</span>
            <ArrowIcon />
          </button>
        ) : null}
        {i === 0 && died && p.practice && p.counted && !p.counted.flagged && p.counted.outcome !== 'survived' && !p.counted.commented ? (
          <button type="button" className="btn btn-ghost w-full" onClick={p.onShare}>
            Share your official last words
          </button>
        ) : i === 0 && died && p.practice && !p.flagged && p.onSharePractice ? (
          <button type="button" className="btn btn-ghost w-full" onClick={p.onSharePractice}>
            Comment these last words
          </button>
        ) : null}
        <button type="button" className="t-type self-center py-2 text-[13px] muted" style={{ background: 'none', border: 0 }} onClick={next}>
          {i < 3 ? 'Tap for next →' : 'See summary →'}
        </button>
      </div>
    </div>
  );
};
