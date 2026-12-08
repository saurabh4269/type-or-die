import { useMuted } from './burn';
import type { CSSProperties, ReactNode } from 'react';

/** The banned letter as a struck-red "NO V" block. `size` is the block's height in px. */
export const BannedStamp = ({
  letter,
  size,
  outline = false,
  style,
}: {
  letter: string;
  size: number;
  slam?: boolean;
  rot?: number;
  outline?: boolean;
  style?: CSSProperties;
}) => (
  <div
    className={`noletter ${outline ? 'outline' : ''}`}
    role="img"
    aria-label={`No letter ${letter.toUpperCase()}`}
    style={{ width: Math.round(size * 1.1), height: size, fontSize: size, ...style }}
  >
    <span className="no" aria-hidden="true">NO</span>
    <span className="l" aria-hidden="true">{letter.toUpperCase()}</span>
  </div>
);

/** Five match heads = five seconds of silence. `lit` heads are still unburnt. */
export const Matches = ({ lit, size = 1 }: { lit: number; size?: number }) => (
  <svg
    className="matches"
    width={95 * size}
    height={26 * size}
    viewBox="0 0 95 26"
    role="img"
    aria-label={`${lit} of 5 matches left`}
  >
    {[0, 1, 2, 3, 4].map((i) => {
      const x = 9 + i * 18;
      const on = i < lit;
      return (
        <g key={i}>
          <line x1={x} y1={8} x2={x - 4} y2={25} stroke="var(--ink)" strokeWidth={2.6} strokeLinecap="round" />
          <circle className="head" cx={x} cy={6} r={5} fill={on ? 'var(--stamp)' : 'var(--spent)'} />
        </g>
      );
    })}
  </svg>
);

export const ArrowIcon = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 13h19M15 6l7 7-7 7" />
  </svg>
);

export const WordStamp = ({
  children,
  tone = 'stamp',
  rot = -8,
  size = 30,
  slam = true,
  className = '',
  style,
}: {
  children: ReactNode;
  tone?: 'stamp' | 'ink' | 'good';
  rot?: number;
  size?: number;
  slam?: boolean;
  className?: string;
  style?: CSSProperties;
}) => (
  <span
    className={`stamp-word ${tone === 'stamp' ? '' : tone} ${slam ? 'slam' : ''} ${className}`}
    style={{ fontSize: size, '--rot': `${rot}deg`, transform: `rotate(${rot}deg)`, ...style } as CSSProperties}
  >
    {children}
  </span>
);

// Hand-drawn inline icons (stroke = currentColor).
const I = ({ children, size = 18, label }: { children: ReactNode; size?: number; label?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    {children}
  </svg>
);

export const HeartIcon = ({ filled, size }: { filled?: boolean; size?: number }) => (
  <I size={size ?? 18}>
    <path
      d="M12 20.2c-.3 0-7.8-4.6-8.6-9.6C2.8 6.9 5.2 4.3 7.9 4.4c1.8 0 3.1 1.1 4 2.6.9-1.5 2.3-2.6 4.1-2.6 2.8-.1 5 2.6 4.4 6.2-.8 5-8.1 9.6-8.4 9.6z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </I>
);

export const SkullIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 16} label="hardcore">
    <path d="M12 3.2c-4.4 0-7.6 3-7.6 7 0 2.4 1.1 4.1 2.8 5.1v2.6c0 .6.5 1 1 1h7.6c.6 0 1-.4 1-1v-2.6c1.7-1 2.8-2.7 2.8-5.1 0-4-3.2-7-7.6-7z" />
    <circle cx="9" cy="11" r="1.6" fill="currentColor" />
    <circle cx="15" cy="11" r="1.6" fill="currentColor" />
    <path d="M10.4 19v-2M13.6 19v-2" />
  </I>
);

export const FlameIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <path d="M12.2 21c-3.9 0-6.4-2.6-6.4-6 0-3.2 2.3-5 3.4-7.6.5 1.6 1.4 2.6 2.4 3 .1-3 1.4-5.8 3.6-7.4-.2 2.9 1.2 4.6 2.4 6.3 1 1.4 1.7 3 1.7 4.8 0 4-2.9 6.9-7.1 6.9z" />
    <path d="M12.3 18.4c-1.5 0-2.6-1-2.6-2.4 0-1.6 1.4-2.4 1.9-3.8.9 1.1 3.2 2 3.2 3.9 0 1.4-1.1 2.3-2.5 2.3z" />
  </I>
);

export const SpeakerIcon = ({ on }: { on: boolean }) => (
  <I size={20} label={on ? 'Sound on' : 'Sound off'}>
    <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" />
    {on ? (
      <>
        <path d="M15.2 9.2c.9.8 1.3 1.7 1.3 2.8s-.4 2-1.3 2.8" />
        <path d="M17.6 6.8c1.6 1.4 2.4 3.1 2.4 5.2s-.8 3.8-2.4 5.2" />
      </>
    ) : (
      <path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" />
    )}
  </I>
);

export const DotsIcon = () => (
  <I size={18}>
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
  </I>
);

export const TombIcon = () => (
  <I size={22}>
    <path d="M6 20.5V10a6 6 0 0 1 12 0v10.5" />
    <path d="M4 20.5h16M12 8.5v6M9.5 11h5" />
  </I>
);

export const Spinner = () => (
  <span className="inline-block blink" aria-hidden="true">
    ▍
  </span>
);

/** One matchstick for the strip. */
type MatchState = 'lit' | 'burnt' | 'empty' | 'next';
const VB = '0 -9 16 51';
const Stick = ({ state, h = 42 }: { state: MatchState; h?: number }) => {
  const sz = { width: (16 * h) / 51, height: h };
  if (state === 'empty' || state === 'next') {
    return (
      <svg {...sz} viewBox={VB} aria-hidden="true">
        <rect x={5.5} y={12} width={5} height={28} rx={2} fill="none" stroke="var(--spent)" strokeWidth={1.2} strokeDasharray="2.5 2.5" />
        <circle cx={8} cy={8} r={5.5} fill="none" stroke="var(--spent)" strokeWidth={1.2} strokeDasharray="2.5 2.5" />
      </svg>
    );
  }
  if (state === 'burnt') {
    // burnt down: a charred, bent top and a blackened head; the bottom of the stick survives
    return (
      <svg {...sz} viewBox={VB} aria-hidden="true">
        <rect x={5.5} y={22} width={5} height={18} rx={1.5} fill="#c9a979" />
        <path d="M6 23 C5 19 7 16 9 13" stroke="var(--ink)" strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <circle cx={9.5} cy={11.5} r={3.6} fill="var(--ink)" />
      </svg>
    );
  }
  // survived: a whole match, head lit
  return (
    <svg {...sz} viewBox={VB} aria-hidden="true">
      <rect x={5.5} y={12} width={5} height={28} rx={1.5} fill="#c9a979" />
      <path d="M8 -8 C12.5 -3 12.5 1.5 8 3.5 C3.5 1.5 3.5 -3 8 -8 Z" fill="#E2A93B" />
      <path d="M8 -3 C9.8 -1 9.8 1 8 2.2 C6.2 1 6.2 -1 8 -3 Z" fill="var(--stamp)" />
      <ellipse cx={8} cy={9} rx={5.5} ry={7} fill="var(--stamp)" />
    </svg>
  );
};

export type StripMark = { dayKey: string; letter: string | null; outcome: string | null; future: boolean; noPage?: boolean };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * The player's recent days as a row of matches, ending at this post's day plus one "?" for the
 * day after. Lit = survived, burnt = died, dashed outline = no run. Days before the first daily
 * page are dropped, and no letter after this post's day is ever shown.
 */
/**
 * The player's real calendar: days up to today (lit, burnt or outline) and "?" for tomorrow.
 * `current` is the post's own day, underlined (an archive page underlines its day, not today).
 */
export const MatchStrip = ({ week, current, compact = false }: { week: StripMark[]; current: string; compact?: boolean }) => {
  const upto = week.filter((w) => !w.future);
  const first = upto.findIndex((w) => !w.noPage || w.dayKey === current);
  const shown = first < 0 ? upto.slice(-1) : upto.slice(first);
  const after = week.find((w) => w.future);
  return (
    <ol className="flex items-end justify-center" style={{ gap: compact ? 10 : 6 }} aria-label="Your recent days">
      {[...shown.map((w) => ({ w, next: false })), ...(after ? [{ w: after, next: true }] : [])].map(({ w, next }) => {
        const state: MatchState = next ? 'next' : w.outcome === 'survived' ? 'lit' : w.outcome ? 'burnt' : 'empty';
        const on = w.dayKey === current;
        const dow = DOW[new Date(`${w.dayKey}T00:00:00Z`).getUTCDay()]!;
        const what = next ? 'next letter not shown' : state === 'lit' ? 'survived' : state === 'burnt' ? 'burned' : on ? 'not played yet' : 'no run';
        return (
          <li
            key={w.dayKey}
            className="flex flex-col items-center"
            style={{ gap: compact ? 2 : 4, width: compact ? 40 : 44 }}
            aria-label={`${dow}: ${next ? 'letter hidden' : `no ${w.letter?.toUpperCase()}`}, ${what}`}
          >
            <Stick state={state} h={compact ? 34 : 46} />
            <span
              className="t-display leading-none"
              style={{ fontSize: compact ? 17 : 20, color: on ? 'var(--stamp)' : state === 'lit' || state === 'burnt' ? 'var(--ink)' : 'var(--pencil)' }}
            >
              {next || !w.letter ? '?' : w.letter.toUpperCase()}
            </span>
            <span
              className="smallcaps"
              style={{ fontSize: 9.5, color: on ? 'var(--ink)' : undefined, borderBottom: on ? '2px solid var(--stamp)' : '2px solid transparent' }}
            >
              {dow}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/**
 * The matchbook illustration, recoloured and recropped per edition: a `color` blend layer in the
 * day's cover colour turns the art into that day's duotone, and the crop shifts by weekday, so two
 * consecutive feed cards never show the same picture.
 */
const CROPS = ['50% 40%', '22% 55%', '78% 30%', '38% 70%', '64% 48%', '12% 36%', '88% 62%'];
export const CoverArt = ({
  src,
  bg,
  weekday,
  className = '',
  style,
  position,
}: {
  src: string;
  bg: string;
  weekday: number;
  className?: string;
  style?: CSSProperties;
  /** override the per-day crop (e.g. a frame that must show the matches) */
  position?: string;
}) => (
  <div className={`relative overflow-hidden ${className}`} style={style} aria-hidden="true">
    <img src={src} alt="" className="art absolute inset-0 h-full" style={{ objectPosition: position ?? CROPS[weekday % 7] }} />
    <div className="absolute inset-0" style={{ background: bg, mixBlendMode: 'color', opacity: 0.85 }} />
  </div>
);

/** A scrap of paper pinned to the Wall: slight tilt, a red pin, a soft shadow. */
export const PaperScrap = ({ children, tilt = 0, className = '' }: { children: ReactNode; tilt?: number; className?: string }) => (
  <div className={`scrap ${className}`} style={{ transform: `rotate(${tilt}deg)` }}>
    <span className="scrap-pin" aria-hidden="true" />
    {children}
  </div>
);

/** One spent match lying on its side, its fatal word written along the stick. */
const BurntMatch = ({ word, count, tilt }: { word: string; count: number; tilt: number }) => (
  <li className="burnt-match" style={{ transform: `rotate(${tilt}deg)` }} aria-label={`${word}, killed ${count}`}>
    <svg className="burnt-head" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M26 15 C22 9 14 8 9 11 C4 14 4 18 9 20 C14 22 22 21 26 15 Z" fill="var(--ink)" />
      <path d="M12 12 C10 14 10 16 12 18" stroke="#5a5348" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </svg>
    <span className="burnt-stick">
      <span className="t-display text-[26px] leading-none">{word}</span>
      {count > 1 && <span className="t-type ml-2 text-[12px]">×{count}</span>}
    </span>
  </li>
);

/** The Graveyard's pile: every fatal word as a burnt match, tossed at a slight angle. */
export const BurntPile = ({ words }: { words: { word: string; count: number }[] }) => (
  <ol className="burnt-pile">
    {words.map((w, k) => (
      <BurntMatch key={w.word} word={w.word} count={w.count} tilt={[-3, 2.5, -1.5, 3.5, -2.5, 1.5][k % 6]!} />
    ))}
  </ol>
);

/** The remembered sound switch (senses:muted), shared by the writer and the replay player. */
export const MuteButton = ({ className = '' }: { className?: string }) => {
  const [muted, toggle] = useMuted();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
      className={`grid h-9 w-9 place-items-center rounded ${className}`}
      style={{ background: 'transparent', border: 0, color: muted ? 'var(--pencil)' : 'var(--ink)' }}
      aria-pressed={!muted}
      aria-label={muted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
    >
      <SpeakerIcon on={!muted} />
    </button>
  );
};
