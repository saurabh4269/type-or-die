import { useEffect, useMemo, useRef, useState } from 'react';
import type { Outcome, ReplayResponse } from '../shared/api';
import { FUSE_SECONDS, RUN_SECONDS } from '../shared/day';
import { applyOp, type ReplayOp } from '../shared/replay';
import { maskProfanity } from '../shared/text';
import { findBanned } from '../shared/words';
import { charred, charSounds } from './burn';
import { api, reducedMotion } from './lib';
import * as sfx from './sfx';
import { Matches, MuteButton, Spinner } from './ui';

/** What the player needs: either fetched from /api/replay, or your own run straight from the writer. */
export type ReplaySource =
  | { kind: 'fetch'; id: string; username: string }
  | { kind: 'local'; username: string; outcome: Outcome; seconds: number; ops: ReplayOp[] };

type Tape = { username: string; outcome: Outcome; seconds: number; ops: ReplayOp[] };
type Phase = 'loading' | 'playing' | 'end' | 'error';

/**
 * Ghost replay: the run re-typed live with the writer's real rhythm. Their hesitations bring the
 * dread back exactly where it was (vignette, burning matches, heartbeat); it ends in their death or survival.
 */
export const Replay = ({ src, letter, onClose }: { src: ReplaySource; letter: string; onClose: () => void }) => {
  const L = letter.toUpperCase();
  const [tape, setTape] = useState<Tape | null>(src.kind === 'local' ? src : null);
  const [phase, setPhase] = useState<Phase>(src.kind === 'local' ? 'playing' : 'loading');
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [lit, setLit] = useState(5);
  const [speed, setSpeed] = useState(1);
  const [run, setRun] = useState(0);
  const sheet = useRef<HTMLDivElement | null>(null);
  const secs = useRef<HTMLSpanElement | null>(null);
  const speedRef = useRef(1);
  const skip = useRef(false);
  const stopChar = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (src.kind !== 'fetch') return;
    api<ReplayResponse>(`/api/replay?id=${encodeURIComponent(src.id)}`)
      .then((r) => {
        setTape(r);
        setPhase('playing');
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Could not load this replay.');
        setPhase('error');
      });
  }, [src]);

  // absolute time of each op (ms from the first key), and when the run ends
  const plan = useMemo(() => {
    if (!tape) return null;
    const at: number[] = [];
    for (const op of tape.ops) at.push((at[at.length - 1] ?? 0) + op[0]);
    const last = at[at.length - 1] ?? 0;
    const end =
      tape.outcome === 'letter' ? last : tape.outcome === 'silence' ? last + FUSE_SECONDS * 1000 : RUN_SECONDS * 1000;
    return { at, end };
  }, [tape]);

  useEffect(() => {
    if (!tape || !plan || phase !== 'playing') return;
    let raf = 0;
    let vt = 0;
    let i = 0;
    let cur = '';
    let lastKey = 0;
    let heads = 5;
    let prev = performance.now();
    skip.current = false;

    const frame = () => {
      const t = performance.now();
      // a hidden tab pauses the tape instead of jumping it forward
      vt += Math.min(100, t - prev) * speedRef.current;
      prev = t;
      if (skip.current) vt = plan.end;
      let typed = '';
      while (i < tape.ops.length && plan.at[i]! <= vt) {
        const op = tape.ops[i]!;
        cur = applyOp(cur, op);
        typed = op[3] ? op[3].slice(-1) : 'Backspace';
        lastKey = plan.at[i]!;
        i++;
      }
      if (typed) {
        setText(cur);
        // the watcher hears the keys, but their phone doesn't buzz on every one
        if (!skip.current) sfx.keyClack(typed, { haptic: false });
      }
      const idle = (Math.min(vt, plan.end) - lastKey) / 1000;
      if (!skip.current && idle > 0.3 && vt < plan.end) {
        sfx.pressure.start();
        sfx.pressure.update(idle);
      }
      const dread = Math.min(1, Math.max(0, (idle - 2) / (FUSE_SECONDS - 2)));
      sheet.current?.style.setProperty('--dread', vt >= plan.end ? '0' : dread.toFixed(3));
      sheet.current?.classList.toggle('idle', idle >= 2 && vt < plan.end);
      const h = Math.max(0, Math.min(5, FUSE_SECONDS - Math.floor(idle)));
      if (h !== heads) {
        if (h < heads && !skip.current) sfx.matchStrike();
        heads = h;
        setLit(h);
      }
      if (secs.current) secs.current.textContent = String(Math.max(0, Math.ceil(RUN_SECONDS - Math.min(vt, plan.end) / 1000)));

      if (vt >= plan.end && i >= tape.ops.length) {
        setText(cur);
        sfx.pressure.stop();
        if (tape.outcome === 'survived') sfx.survive();
        else {
          sfx.burnDeath();
          if (!reducedMotion()) stopChar.current = charSounds();
        }
        setPhase('end');
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      sfx.pressure.stop();
    };
  }, [tape, plan, phase, run]);

  useEffect(
    () => () => {
      sfx.pressure.stop();
      stopChar.current();
    },
    []
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shown = maskProfanity(text);
  const who = src.kind === 'local' || (src.kind === 'fetch' && src.id === 'me') ? 'You' : `u/${tape?.username ?? src.username}`;
  const over = phase === 'end' && tape;
  const fatal = over && tape.outcome === 'letter' ? findBanned(text, letter) : -1;
  const page =
    over && tape.outcome === 'letter' && fatal >= 0
      ? charred(shown, fatal, fatal)
      : over && tape.outcome === 'silence' && shown.length
        ? charred(shown, shown.length - 1, null)
        : shown;

  const toggleSpeed = () => {
    const s = speed === 1 ? 2 : 1;
    speedRef.current = s;
    setSpeed(s);
  };
  const again = () => {
    stopChar.current();
    setText('');
    setLit(5);
    setPhase('playing');
    setRun((n) => n + 1);
  };

  return (
    <div className="replay fixed inset-0 z-50 flex flex-col" role="dialog" aria-label={`Ghost replay of u/${src.username}'s run`}>
      <div ref={sheet} className={`paper sheet running flex min-h-0 flex-1 flex-col ${over && tape.outcome === 'silence' ? 'burnt' : ''}`}>
        <div className="vignette" aria-hidden="true" />
        <div className="playhead">
          <div className="flex items-center justify-between gap-3 px-5 pt-3 sm:px-8">
            <p className="secs-left t-display text-[38px] leading-none" aria-label="time remaining">
              <span ref={secs} className="tnum">{RUN_SECONDS}</span>s left.
            </p>
            <div className="flex items-center gap-1">
              <MuteButton />
              <button type="button" className="grid h-9 w-9 place-items-center rounded text-[22px]" style={{ background: 'transparent', border: 0 }} onClick={onClose} aria-label="Close replay">
                ×
              </button>
            </div>
          </div>
          <p className="t-type px-5 pt-1 text-[12px] tracking-[0.04em] sm:px-8">
            <b style={{ color: 'var(--stamp)' }}>▶ GHOST REPLAY</b>
            <span className="muted"> · u/{src.username} · no {L}</span>
          </p>
          <div className="fuse-row px-5 sm:px-8">
            <div className="flex items-center gap-3 overflow-hidden">
              <Matches lit={lit} size={0.8} />
              <span className="fuse-text hot">{Math.max(1, lit)}s until the page burns</span>
            </div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-6 sm:px-8">
          {phase === 'loading' && <Spinner />}
          {phase === 'error' && <p className="t-type text-[14px] muted">{error}</p>}
          <div className="writer">
            <p className="mirror" style={{ color: 'var(--ink)' }}>
              {page}
              {phase === 'playing' && <span className="ghost-caret" aria-hidden="true" />}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-5 pt-2 sm:px-8">
          {phase === 'playing' ? (
            <>
              <button type="button" className="btn" onClick={toggleSpeed} aria-label="Playback speed">
                {speed}×
              </button>
              <button type="button" className="link t-type text-[13px]" onClick={() => (skip.current = true)}>
                Skip to the end →
              </button>
            </>
          ) : phase === 'end' ? null : (
            <button type="button" className="btn" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
      {over && tape.outcome !== 'survived' && (
        <div className="flood flood-slow" role="status" >
          <div>
            <p className="t-display text-[clamp(48px,14vw,104px)] leading-[0.9]">
              {tape.outcome === 'letter' ? `${who} typed a ${L}.` : `${who} went quiet.`}
            </p>
            <div className="mt-6 flex justify-center gap-3" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn" onClick={again}>
                ▶ Replay again
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {over && tape.outcome === 'survived' && (
        <div className="flood flood-ink" role="status" style={{ animationDelay: '150ms' }} >
          <div>
            <p className="t-display text-[clamp(48px,14vw,104px)] leading-[0.9]">{who} survived.</p>
            <div className="mt-6 flex justify-center gap-3" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn" onClick={again}>
                ▶ Replay again
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
