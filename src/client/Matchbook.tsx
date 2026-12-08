/// <reference types="vite/client" />
import type { CollectedBook, Outcome } from '../shared/api';
import { dayFor } from '../shared/day';
import tombstone from './assets/tombstone.webp';

// One FLUX.2-pro cover per scheduled prompt (explore/flux-round6/NOTES.md), cropped to the book, ~40 KB each.
// The art has no text: the banner, the BURNT stamp, the char and the day are drawn here, over the same image.
const COVERS = import.meta.glob<string>('./assets/covers/*.webp', { eager: true, query: '?url', import: 'default' });
const coverUrl = (n: number): string => COVERS[`./assets/covers/no-${n}.webp`] ?? COVERS['./assets/covers/generic.webp'] ?? '';

/**
 * The collectible matchbook of the day: survive and you keep the clean cover with a STILL ALIVE banner;
 * burn and the same cover comes back charred from the bottom, stamped BURNT, with embers.
 */
export const Matchbook = ({
  dayKey,
  outcome,
  width = 150,
  label = true,
  tilt = 0,
}: {
  dayKey: string;
  /** null: the clean, unplayed cover */
  outcome: Outcome | null;
  width?: number;
  label?: boolean;
  tilt?: number;
}) => {
  const day = dayFor(dayKey);
  const burnt = outcome !== null && outcome !== 'survived';
  const small = width < 90;
  return (
    <figure className="m-0 flex flex-col items-center" style={{ width }}>
      <div
        className={`mb ${burnt ? 'mb-burnt' : 'mb-alive'} ${small ? 'mb-small' : ''}`}
        style={{ width, transform: tilt ? `rotate(${tilt}deg)` : undefined }}
        role="img"
        aria-label={`Matchbook No. ${day.number}${outcome ? (burnt ? ', burnt' : ', still alive') : ''}: ${day.prompt}`}
      >
        <img src={coverUrl(day.number)} alt="" draggable={false} />
        {outcome === 'survived' && (
          <span className="mb-banner t-display" style={{ fontSize: width * 0.13 }}>
            Still alive
          </span>
        )}
        {burnt && (
          <>
            <span className="mb-char" aria-hidden="true" />
            <span className="mb-glow" aria-hidden="true" />
            {!small && [12, 34, 58, 77].map((x, i) => <i key={x} className="mb-ember" style={{ left: `${x}%`, animationDelay: `${i * 0.45}s` }} />)}
            <span className="mb-stamp t-display" style={{ fontSize: width * 0.2 }}>
              Burnt
            </span>
          </>
        )}
        <span className="mb-no t-type" style={{ fontSize: Math.max(9, width * 0.075) }}>
          No. {day.number}
        </span>
      </div>
      {label && !small && (
        <figcaption className="t-serif mt-2 text-center text-[13px] italic leading-snug muted" style={{ textWrap: 'balance' }}>
          {day.prompt}
        </figcaption>
      )}
    </figure>
  );
};

/** "Your matchbook collection": one cover per day played, newest last, scrolled to the end. */
export const MatchbookRow = ({ books }: { books: CollectedBook[] }) => (
  <div
    className="mb-row flex gap-3 overflow-x-auto pb-2 pt-1"
    ref={(el) => {
      if (el) el.scrollLeft = el.scrollWidth;
    }}
  >
    {books.map((b, i) => (
      <Matchbook key={b.dayKey} dayKey={b.dayKey} outcome={b.outcome} width={64} label={false} tilt={i % 2 ? 1.5 : -1.5} />
    ))}
  </div>
);

/** The Graveyard's death card: a tombstone with the word that killed them painted on the ribbon. */
export const Tombstone = ({ word, width = 180, caption }: { word: string; width?: number; caption?: string }) => (
  <figure className="m-0" style={{ width }}>
    <div className="tomb" style={{ width }} role="img" aria-label={`Tombstone: killed by “${word}”`}>
      <img src={tombstone} alt="" draggable={false} />
      <span className="tomb-word t-display" style={{ fontSize: Math.min(width * 0.12, (width * 0.5) / Math.max(3, word.length * 0.55)) }}>
        {word}
      </span>
    </div>
    {caption && <figcaption className="t-type mt-1 text-center text-[11px] muted">{caption}</figcaption>}
  </figure>
);
