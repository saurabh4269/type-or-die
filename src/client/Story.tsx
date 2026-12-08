import { useEffect, useState } from 'react';
import type { GraveyardResponse, MyResult, Piece, WallResponse, WeekMark } from '../shared/api';
import { fmtClock, type Day } from '../shared/day';
import { api, openComment, tomorrowLine } from './lib';
import { LastWords, type RunView } from './Result';
import { ArrowIcon, BurntPile, MatchStrip, PaperScrap } from './ui';

/**
 * The four tap-through cards right after a run: the moment, the numbers, the community, tomorrow.
 * One idea and one action per card. Tap anywhere (or →) for the next card; "Skip" goes to the hub.
 */
export const Story = (p: {
  day: Day;
  run: RunView;
  practice: boolean;
  counted: MyResult | null;
  username: string | null;
  isToday: boolean;
  week: WeekMark[] | null;
  onShare: () => void;
  onPin: () => void;
  onLogin: () => void;
  onPractice: () => void;
  onDone: () => void;
}) => {
  const { day, run } = p;
  const L = day.letter.toUpperCase();
  const died = run.outcome !== 'survived';
  const [i, setI] = useState(0);
  const next = () => (i < 3 ? setI(i + 1) : p.onDone());

  // the community card: other people's fatal words, or the Wall's top pieces
  const [fatal, setFatal] = useState<{ word: string; count: number }[] | null>(null);
  const [myComment, setMyComment] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  useEffect(() => {
    api<GraveyardResponse>('/api/graveyard')
      .then((r) => {
        setFatal(r.fatal);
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

  const official = !p.practice && p.counted;
  const len = run.lastWords.text.trim().length;
  const qs = len < 34 ? 'text-[56px]' : len < 70 ? 'text-[46px]' : len < 120 ? 'text-[36px]' : 'text-[30px]';

  // card 3's one action
  let cta: { label: string; act: () => void } | null = null;
  if (!p.username) cta = { label: 'Log in to save your page', act: p.onLogin };
  else if (official && died) cta = p.counted!.commented && myComment ? { label: 'View my comment', act: () => openComment(myComment) } : { label: 'Share your famous last words', act: p.onShare };
  else if (official && !died) cta = { label: p.counted!.pinned ? 'Pinned to the Wall' : 'Pin it to the Wall', act: p.onPin };

  // the third number: rank today, or a dash with the reason
  const rank: [string, string] = !p.username
    ? ['–', 'not saved']
    : p.practice
      ? ['–', 'practice']
      : p.counted
        ? p.counted.of <= 1
          ? ['#1', 'first today']
          : [`#${p.counted.rank}`, `of ${p.counted.of} today`]
        : ['…', 'today'];

  const cards = [
    // 1. the moment
    died ? (
      <div key="moment" className="rise">
        <p className="eyebrow">{p.practice ? 'Practice · ' : ''}Famous last words</p>
        <p className={`quote mt-3 ${qs}`}>
          <LastWords run={run} />
        </p>
        <p className="mt-5 text-[22px] font-bold" style={{ color: 'var(--stamp)' }}>
          {run.outcome === 'letter' ? `You typed ${L}.` : 'You went quiet.'}
        </p>
      </div>
    ) : (
      <div key="moment" className="rise">
        <p className="eyebrow">{p.practice ? 'Practice · ' : ''}Sixty seconds</p>
        <p className="t-display mt-2 text-[96px] leading-[0.85]">Survived.</p>
        <p className="mt-4 text-[22px] font-bold" style={{ color: 'var(--stamp)' }}>
          Not one {L}.
        </p>
      </div>
    ),
    // 2. the numbers, one bold row
    <div key="stats" className="rise">
      <p className="eyebrow">Your page · No. {day.number}</p>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          [died ? fmtClock(run.seconds) : '1:00', died ? 'on the clock' : 'all of it'],
          [String(run.score), run.score === 1 ? 'real word' : 'real words'],
          rank,
        ].map(([big, small]) => (
          <div key={small}>
            <p className="t-display text-[52px] leading-none">{big}</p>
            <p className="smallcaps mt-2">{small}</p>
          </div>
        ))}
      </div>
    </div>,
    // 3. the community
    died ? (
      <div key="community" className="rise">
        <p className="eyebrow">The Graveyard</p>
        <p className="t-display mt-2 text-[34px] leading-none">Words that killed us {p.isToday ? 'today' : 'here'}</p>
        <div className="mt-6">
          {fatal === null ? null : fatal.length ? (
            <BurntPile words={fatal.slice(0, 6).map((f) => ({ word: f.word, count: f.count }))} />
          ) : (
            <p className="t-type text-[14px] muted">Everyone who died went quiet. No fatal words yet.</p>
          )}
        </div>
      </div>
    ) : (
      <div key="community" className="rise">
        <p className="eyebrow">The Wall</p>
        <p className="t-display mt-2 text-[34px] leading-none">Survivors pin their pages here</p>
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
      <p className="t-display mt-2 text-[40px] leading-none">{p.isToday ? 'A new letter at midnight.' : 'Today’s letter is waiting.'}</p>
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
        className="story-body flex flex-1 flex-col justify-center py-6 text-left"
        onClick={next}
        aria-label={i < 3 ? 'Next card' : 'Go to summary'}
      >
        {cards[i]}
      </button>

      <div className="flex flex-col gap-2">
        {i === 2 && cta ? (
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={cta.act} disabled={cta.label === 'Pinned to the Wall'}>
            <span>{cta.label}</span>
            <ArrowIcon />
          </button>
        ) : i === 3 ? (
          <button type="button" className="btn btn-stamp btn-cta w-full" onClick={p.onPractice}>
            <span>Practice again</span>
            <ArrowIcon />
          </button>
        ) : null}
        <button type="button" className="t-type self-center py-2 text-[13px] muted" style={{ background: 'none', border: 0 }} onClick={next}>
          {i < 3 ? 'Tap for next →' : 'See summary →'}
        </button>
      </div>
    </div>
  );
};
