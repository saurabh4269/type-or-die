import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { DIFFICULTY, dayFor, fmtClock, isDayKey, prettyDay, todayKey, weekOf, WEEKDAY_NAMES } from '../shared/day';
import { api } from './lib';
import { BannedStamp } from './ui';

const postDay = (): string => {
  const data = context?.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : todayKey();
};

export const Splash = () => {
  const dayKey = postDay();
  const day = dayFor(dayKey);
  const L = day.letter.toUpperCase();
  const [info, setInfo] = useState<InitResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<InitResponse>('/api/init')
      .then(setInfo)
      .catch(() => setFailed(true));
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

  const week = weekOf(dayKey);

  return (
    <div className="desk flex h-screen items-center justify-center overflow-hidden px-3 py-3">
      <div
        className="paper flex h-full max-h-[488px] w-full max-w-[560px] flex-col px-5 py-4"
        style={{ transform: 'rotate(-0.6deg)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="smallcaps">
            No. {day.number} · {prettyDay(dayKey)}
          </p>
          <p className="smallcaps" style={{ color: day.weekday === 0 ? 'var(--stamp)' : undefined }}>
            {DIFFICULTY[day.weekday]} twist
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-center py-1">
          <h1 className="t-serif text-[clamp(34px,10vw,46px)] font-semibold italic leading-[0.95] tracking-tight">
            Type or Die
          </h1>
          <p className="mt-2 text-[15px] leading-snug">
            Keep typing for 60 seconds. <b>Stop for 5 and your page burns.</b>
          </p>
        </div>

        <div className="flex items-center gap-4 rounded px-3 py-2" style={{ background: 'rgba(233,223,202,.6)' }}>
          <BannedStamp letter={day.letter} size={84} slam rot={-9} style={{ flex: 'none' }} />
          <div className="min-w-0">
            <p className="smallcaps" style={{ color: 'var(--stamp)' }}>
              {dayKey === todayKey() ? 'Today’s twist' : 'This page’s twist'}
            </p>
            <p className="text-[15px] font-bold leading-tight">
              No letter {L}. Type one and you’re out.
            </p>
            <p className="t-type mt-1 text-[14px] leading-snug" style={{ textWrap: 'balance' }}>
              Prompt: “{day.prompt}”
            </p>
          </div>
        </div>

        <div className="mt-3 flex justify-between gap-1" aria-hidden="true">
          {week.map((d) => {
            const on = d.dayKey === dayKey;
            return (
              <span key={d.dayKey} className="flex flex-1 flex-col items-center">
                <span
                  className="t-stamp grid place-items-center rounded-full text-[13px]"
                  style={{
                    width: 24,
                    height: 24,
                    color: on ? 'var(--stamp)' : 'var(--pencil)',
                    border: on ? '2px solid var(--stamp)' : '1px dashed rgba(117,107,94,.45)',
                  }}
                >
                  {d.letter.toUpperCase()}
                </span>
                <span className="smallcaps" style={{ fontSize: 8 }}>
                  {WEEKDAY_NAMES[d.weekday]}
                </span>
              </span>
            );
          })}
        </div>

        <div className="rule mt-3" />
        <p className="mt-2 line-clamp-2 text-[13px] leading-snug" style={{ color: mineLine ? 'var(--ink)' : 'var(--pencil)' }}>
          {mineLine ?? statsLine}
        </p>
        {mineLine && <p className="truncate text-[12px] muted">{statsLine}</p>}

        <button type="button" onClick={slow ? playInline : open} className="btn btn-stamp mt-3 w-full">
          {slow ? 'Not opening? Play right here' : mine ? 'See your page & the Wall' : 'Start typing'}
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
