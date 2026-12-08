/**
 * Keystroke timing for ghost replays. Each input event is one op: [dt, pos, del, ins]
 *   dt  = ms since the previous op (the first op is at the first key, dt = 0)
 *   pos = where the edit starts, del = characters removed there, ins = text inserted there
 * Recorded in the browser (Writer.tsx), validated and stored on the server for counted runs only.
 */
export type ReplayOp = [number, number, number, string];

export const MAX_OPS = 3000;
export const MAX_REPLAY_BYTES = 40_000;

/** The op that turns `prev` into `next` (one contiguous splice). */
export const diffOp = (dt: number, prev: string, next: string): ReplayOp => {
  let p = 0;
  const max = Math.min(prev.length, next.length);
  while (p < max && prev[p] === next[p]) p++;
  let s = 0;
  while (s < max - p && prev[prev.length - 1 - s] === next[next.length - 1 - s]) s++;
  return [Math.max(0, Math.round(dt)), p, prev.length - p - s, next.slice(p, next.length - s)];
};

export const applyOp = (text: string, op: ReplayOp): string => text.slice(0, op[1]) + op[3] + text.slice(op[1] + op[2]);

/**
 * Checks a client-sent replay: well-formed, small, plays back to exactly `text`, and fits inside
 * the run's time. Returns the ops, or null (the run still counts; it just can't be replayed).
 */
export const validReplay = (raw: unknown, text: string, seconds: number): ReplayOp[] | null => {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_OPS) return null;
  if (JSON.stringify(raw).length > MAX_REPLAY_BYTES) return null;
  let t = 0;
  let cur = '';
  for (const op of raw) {
    if (!Array.isArray(op) || op.length !== 4) return null;
    const [dt, pos, del, ins] = op as unknown[];
    if (typeof dt !== 'number' || typeof pos !== 'number' || typeof del !== 'number' || typeof ins !== 'string') return null;
    if (!Number.isInteger(dt) || !Number.isInteger(pos) || !Number.isInteger(del)) return null;
    if (dt < 0 || dt > 61_000 || pos < 0 || del < 0 || pos + del > cur.length || ins.length > 64) return null;
    t += dt;
    cur = applyOp(cur, [dt, pos, del, ins]);
  }
  if (cur !== text) return null;
  if (t > seconds * 1000 + 1500) return null;
  return raw as ReplayOp[];
};
