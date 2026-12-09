import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useRef, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { coverFor, fmtClock, isDayKey, prettyDay, todayKey } from '../shared/day';
import { api } from './lib';
import { ArrowIcon, MatchStrip } from './ui';
import { Matchbook } from './Matchbook';
import { dayOfPost, PromptCredit } from './PromptCard';

const postDay = (): string => {
  const data = context?.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : todayKey();
};

export const Splash = () => {
  const dayKey = postDay();
  const day = dayOfPost(dayKey);
  const L = day.letter.toUpperCase();
  const [info, setInfo] = useState<InitResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<InitResponse>('/api/init')
      .then(setInfo)
      .catch(() => setFailed(true));
  }, []);

  // The cover band flexes with the post height (min-h-0 + overflow-hidden), so a fixed-size
  // matchbook got sliced top and bottom on short posts. Size the 2:3 cover to the band instead:
  // height = 1.5 × width, plus ~10% headroom for the -4° tilt.
  const bandRef = useRef<HTMLDivElement>(null);
  const [coverW, setCoverW] = useState(78);
  useEffect(() => {
    const el = bandRef.current;
    if (!el) return;
    const fit = () => setCoverW(Math.max(40, Math.min(78, Math.floor((el.clientHeight - 14) / 1.65))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Expanded mode is the normal path. If the host rejects it, play inline in this same frame, as
  // reddit/docs/docs/capabilities/server/launch_screen_and_entry_points/launch_screen_customization.md
  // suggests. If it is merely slow (seen on a loaded desktop Safari: the modal took 10+ s), offer
  // an inline link after 6 s instead of navigating, so a late modal never races an inline game.
  const [slow, setSlow] = useState(false);
  const playInline = () => window.location.assign('game.html');
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    let left = false;
    const onBlur = () => (left = true);
    window.addEventListener('blur', onBlur, { once: true });
    document.addEventListener('visibilitychange', onBlur, { once: true });
    try {
      requestExpandedMode(e.nativeEvent, 'game');
    } catch (err) {
      console.error('expanded mode failed, playing inline', err);
      playInline();
      return;
    }
    window.setTimeout(() => {
      if (!left && document.visibilityState === 'visible') setSlow(true);
    }, 6000);
  };

  const s = info?.stats;
  const mine = info?.mine;
  let statsLine: string;
  if (!info) statsLine = failed ? 'A new letter every day.' : ' ';
  else if (!s || s.played === 0) statsLine = info.isToday ? `Nobody has tried today’s letter yet. Go first.` : `Nobody has written this page yet. Be the first.`;
  else {
    const pct = Math.round((s.survived / s.played) * 100);
    statsLine = `${s.played} wrote · ${pct}% survived${s.deadliest ? ` · deadliest word: “${s.deadliest.word}”` : ''}`;
  }

  let mineLine: string | null = null;
  if (mine) {
    mineLine =
      mine.outcome === 'survived'
        ? `You: ${mine.score} words, survived${mine.of > 1 ? ` · #${mine.rank} of ${mine.of}` : ''}`
        : mine.outcome === 'letter'
          ? `You died on “${mine.fatalWord}” at ${fmtClock(mine.seconds)} · ${mine.score} words`
          : `You went quiet at ${fmtClock(mine.seconds)} · ${mine.score} words`;
  }

  const isToday = dayKey === todayKey();
  const cover = coverFor(dayKey);

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={{ background: 'var(--paper)', ['--cover' as string]: cover.bg, ['--cover-ink' as string]: cover.ink }}
    >
      <header className="masthead h-[52px] flex-none px-4 sm:px-5">
        <h1 className="title whitespace-nowrap text-[clamp(26px,9vw,38px)] sm:text-[42px]">Type or Die</h1>
        <p className="meta" style={{ fontSize: 'clamp(11px, 3.4vw, 13px)' }}>
          {prettyDay(dayKey).replace(',', '')} · No. {day.number}
        </p>
      </header>

      {/* this page's own matchbook (one cover per prompt): clean until you play, then yours */}
      <div ref={bandRef} className="cover-band flex min-h-0 flex-[1_1_96px] items-center justify-center gap-4 overflow-hidden px-4" style={{ maxHeight: 138 }}>
        <Matchbook dayKey={dayKey} outcome={mine?.outcome ?? null} width={coverW} label={false} tilt={-4} />
        <div className="min-w-0" style={{ color: 'var(--cover-ink)' }}>
          <p className="t-type text-[11px] font-bold uppercase tracking-[0.08em]">Matchbook No. {day.number}</p>
          <p className="t-display mt-1 text-[22px] leading-[1.05]">
            {!mine ? 'Survive to keep it.' : mine.outcome === 'survived' ? 'Yours. Still alive.' : 'Yours. Burnt.'}
          </p>
        </div>
      </div>

      <div className="flex flex-none flex-col px-4 pb-3 pt-3 sm:px-5">
        <div className="flex items-start gap-4 sm:gap-6">
          <div className="flex-none">
            <p className="eyebrow">Banned letter</p>
            <p
              className="t-display mt-1 text-[88px] leading-[0.8]"
              aria-label={`Banned letter ${L}`}
              style={{ minWidth: '0.62em' }}
            >
              {L}
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{isToday ? 'Today’s prompt' : 'This page’s prompt'}</p>
            <p
              className="t-display mt-1 line-clamp-3 py-[0.06em] text-[25px] leading-[1.14] sm:text-[28px]"
              style={{ textWrap: 'balance' }}
            >
              {day.prompt}
            </p>
            <PromptCredit day={day} />
          </div>
        </div>

        {info?.week ? (
          <div className="mt-2">
            <MatchStrip week={info.week} current={dayKey} compact />
            <p className="smallcaps mt-1 text-center" style={{ fontSize: 9.5 }}>
              lit = survived · burnt = died · outline = no run
            </p>
          </div>
        ) : null}
        <div className="rule mt-2" />
        <p className="mt-2 text-[15px] leading-snug sm:text-[16px]">
          Write for 60 seconds. Type {L} or pause for 5 seconds and your page burns.
        </p>
        <p
          className="t-type mt-1 truncate text-[12px] leading-snug"
          style={{ color: mineLine ? 'var(--ink)' : 'var(--pencil)' }}
          title={mineLine ? statsLine : undefined}
        >
          {mineLine ?? statsLine}
        </p>

        <button type="button" onClick={slow ? playInline : open} className="btn btn-stamp btn-cta mt-2 w-full">
          <span>{slow ? 'Not opening? Play right here' : mine ? 'See your page & the Wall' : 'Start typing'}</span>
          <ArrowIcon />
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
