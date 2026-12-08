import { useEffect, useState, type ReactNode } from 'react';
import { isMuted, onMuteChange, setMuted } from './senses';
import * as sfx from './sfx';

/** How far the char-away spreads from its origin, and how fast (ms per letter of distance). */
const REACH = 14;
const STEP = 58;
/** How long the char-away takes to finish, for timing the flood and the hand-off to the story. */
export const CHAR_MS = REACH * STEP + 520;

/**
 * The page at the moment of death: the letters around `origin` char away one by one, outward,
 * with embers rising from the nearest ones (CSS hides embers under reduced motion).
 * `origin` is the fatal letter, or the end of the page for death by silence.
 */
export const charred = (text: string, origin: number, fatal: number | null): ReactNode[] => {
  const from = Math.max(0, origin - REACH);
  const to = Math.min(text.length, origin + REACH + 1);
  const out: ReactNode[] = [
    <span key="a" className="dim-rest">
      {text.slice(0, from)}
    </span>,
  ];
  for (let i = from; i < to; i++) {
    const dist = Math.abs(i - origin);
    const ch = text[i]!;
    out.push(
      <span
        key={i}
        className={`ash ${i === fatal ? 'fatal-letter' : ''}`}
        style={{ ['--d' as string]: `${dist * STEP}ms`, ['--dx' as string]: `${((i * 37) % 13) - 6}px` }}
      >
        {ch}
        {dist <= 6 && ch.trim() && <i className="ember" aria-hidden="true" />}
      </span>
    );
  }
  out.push(
    <span key="z" className="dim-rest">
      {text.slice(to)}
    </span>
  );
  return out;
};

/** The sounds of the char-away: one crackle per step of distance, in time with the CSS. */
export const charSounds = (): (() => void) => {
  const timers = Array.from({ length: REACH + 1 }, (_, k) => window.setTimeout(sfx.charLetter, 40 + k * STEP));
  return () => timers.forEach((t) => window.clearTimeout(t));
};

/** The remembered mute switch (senses:muted), shared by the writer, the hub and the replay player. */
export const useMuted = (): [boolean, () => void] => {
  const [muted, set] = useState(isMuted());
  useEffect(() => onMuteChange(set), []);
  return [muted, () => setMuted(!isMuted())];
};
