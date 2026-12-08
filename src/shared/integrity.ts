import type { ReplayOp } from './replay';

/**
 * Was this page typed by hand? Read from the run's recorded keystroke ops ([dt, pos, del, ins], see replay.ts).
 *
 * Typing, swipe typing and predictive text insert at most one word per input event
 * ("p", "pigeon ", an autocorrected "the "). Paste, voice dictation, text-replacement shortcuts and
 * autofill insert phrases: several words, or a long run of characters, in one event.
 * A script posting to the API directly has either no ops, or ops with machine-regular timing.
 */
export type Integrity = { flagged: boolean; reason: string | null };

/** Pages shorter than this are never flagged: too little to judge, and too little to game anything. */
export const TINY_TEXT = 40;
/** One op inserting more than this many characters is a chunk, even as one "word". */
export const CHUNK_CHARS = 14;
/** Flag when more than this share of the inserted characters arrived in chunks. */
export const MAX_CHUNK_SHARE = 0.25;

const isChunk = (ins: string) => ins.length > CHUNK_CHARS || /\S\s+\S/.test(ins);

export const classifyRun = (ops: ReplayOp[] | null, text: string): Integrity => {
  if (text.trim().length < TINY_TEXT) return { flagged: false, reason: null };
  if (!ops || ops.length === 0) return { flagged: true, reason: 'no keystroke record' };

  let inserted = 0;
  let chunked = 0;
  for (const op of ops) {
    inserted += op[3].length;
    if (isChunk(op[3])) chunked += op[3].length;
  }
  if (inserted > 0 && chunked / inserted > MAX_CHUNK_SHARE) {
    return { flagged: true, reason: `${Math.round((chunked / inserted) * 100)}% arrived in multi-word chunks` };
  }

  // Timing between single-character keys. People are irregular: gaps vary a lot, and two
  // separate key events essentially never land in the same millisecond.
  const gaps = ops.slice(1).filter((op) => op[3].length === 1 && op[2] === 0).map((op) => op[0]);
  if (gaps.length >= 30) {
    const zero = gaps.filter((g) => g === 0).length;
    if (zero / gaps.length > 0.3) return { flagged: true, reason: 'keys arrived with no gap between them' };
    const typing = gaps.filter((g) => g > 0 && g < 1500);
    if (typing.length >= 30) {
      const mean = typing.reduce((a, b) => a + b, 0) / typing.length;
      const sd = Math.sqrt(typing.reduce((a, b) => a + (b - mean) ** 2, 0) / typing.length);
      if (sd / mean < 0.12) return { flagged: true, reason: 'machine-regular key timing' };
    }
  }
  return { flagged: false, reason: null };
};
