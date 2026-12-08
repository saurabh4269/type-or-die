import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Outcome } from '../shared/api';
import { FUSE_SECONDS, RUN_SECONDS } from '../shared/day';
import {
  canonical,
  findBanned,
  isWord,
  tokenize,
  tokenAt,
  type Dictionary,
} from '../shared/words';
import { MAX_TEXT } from '../shared/text';
import { now, reducedMotion } from './lib';
import * as sfx from './sfx';
import { haptic } from './senses';
import { CHAR_MS, charred, charSounds } from './burn';
import { Matches } from './ui';
import { diffOp, MAX_OPS, type ReplayOp } from '../shared/replay';

export type RunEnd = {
  outcome: Outcome;
  seconds: number;
  text: string;
  fatalIndex: number | null;
  /** keystroke timing for ghost replays (null if the run overflowed the cap) */
  keys: ReplayOp[] | null;
  /** paste/dictation-like events refused during the run */
  suspect: number;
};

type Phase = 'ready' | 'running' | 'letter' | 'silence' | 'survived';

const WARN_AT = 2; // seconds of silence before the countdown text appears
const DREAD_FROM = WARN_AT; // calm until you hesitate: dread runs from 2 s to 5 s of silence
const MAX_INSERT = 24; // more than this in one input event = paste-like, rejected
/** two or more words in one input event: a phrase, not a keystroke or a swiped word */
const MULTI_WORD = /\S\s+\S/;
const BLOCKED_INPUT = new Set(['insertFromPaste', 'insertFromPasteAsQuotation', 'insertFromDrop', 'insertFromYank', 'insertFromDictation']);

type Props = {
  letter: string;
  dict: Dictionary | null;
  hardcore: boolean;
  practice: boolean;
  prompt: string;
  /** right side of the title row (edition, sound toggle) */
  meta: ReactNode;
  /** notices under the prompt before the run */
  top: ReactNode;
  /** chrome below the page before the run (hint, hardcore switch) */
  below: ReactNode;
  onStart: () => void;
  onEnd: (end: RunEnd) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
};

/** Renders text as coloured word spans for the mirror layer. */
const inked = (
  text: string,
  dict: Dictionary | null,
  fogBefore: number,
  liveEnd: boolean
): ReactNode[] => {
  const out: ReactNode[] = [];
  const seen = new Set<string>();
  let pos = 0;
  const toks = tokenize(text);
  toks.forEach((t, i) => {
    if (t.start > pos)
      out.push(<span key={`g${pos}`}>{text.slice(pos, t.start)}</span>);
    const word = text.slice(t.start, t.end);
    const live = liveEnd && i === toks.length - 1 && t.end === text.length;
    let cls: string;
    if (live) cls = 'w-live';
    else if (dict && isWord(dict, t.norm)) {
      const c = canonical(t.norm);
      cls = seen.has(c) ? 'w-dup' : 'w-ink';
      seen.add(c);
    } else cls = dict ? 'w-pencil' : 'w-live';
    if (t.end <= fogBefore) cls += ' w-fog';
    out.push(
      <span key={`t${t.start}:${word}`} className={cls}>
        {word}
      </span>
    );
    pos = t.end;
  });
  if (pos < text.length)
    out.push(<span key={`g${pos}`}>{text.slice(pos)}</span>);
  out.push(<span key="zw">{'​'}</span>);
  return out;
};

const liveScore = (text: string, dict: Dictionary | null): number => {
  if (!dict) return 0;
  const seen = new Set<string>();
  const toks = tokenize(text);
  toks.forEach((t, i) => {
    if (i === toks.length - 1 && t.end === text.length) return; // still typing it
    if (isWord(dict, t.norm)) seen.add(canonical(t.norm));
  });
  return seen.size;
};

export const Writer = ({
  letter,
  dict,
  hardcore,
  practice,
  prompt,
  meta,
  top,
  below,
  onStart,
  onEnd,
  scrollRef,
}: Props) => {
  const [phase, setPhase] = useState<Phase>('ready');
  const [text, setText] = useState('');
  const [fatal, setFatal] = useState<number | null>(null);
  const [fogBefore, setFogBefore] = useState(0);
  const [, setFocused] = useState(false);
  const [score, setScore] = useState(0);
  const [bump, setBump] = useState(0);

  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLElement | null>(null);
  const secsRef = useRef<HTMLSpanElement | null>(null);
  const fuseRef = useRef<HTMLSpanElement | null>(null);
  const dreadRef = useRef(0);
  const [lit, setLit] = useState(5);
  // the big 3 · 2 · 1 over the page during the last seconds of silence (0 = hidden)
  const [count, setCount] = useState(0);
  const countRef = useRef(0);
  const litRef = useRef(5);

  const valueRef = useRef('');
  const phaseRef = useRef<Phase>('ready');
  const startAt = useRef(0);
  const lastInput = useRef(0);
  // ghost-replay capture: one op per accepted input event (src/shared/replay.ts)
  const keysRef = useRef<ReplayOp[]>([]);
  /** refused paste-like or dictation-like events this run (logged by the server, not scored) */
  const suspectRef = useRef(0);
  const keysOverflow = useRef(false);
  const lastOpAt = useRef(0);
  const history = useRef<{ len: number; t: number }[]>([]);
  const rafRef = useRef(0);
  const scoreRef = useRef(0);
  const tickRef = useRef<() => void>(() => undefined);
  const stopChar = useRef<() => void>(() => undefined);

  const finish = useCallback(
    (outcome: Outcome, seconds: number, fatalIndex: number | null) => {
      if (phaseRef.current !== 'running') return;
      phaseRef.current = outcome;
      cancelAnimationFrame(rafRef.current);
      setPhase(outcome);
      taRef.current?.blur();
      const sheet = sheetRef.current;
      if (sheet) {
        sheet.classList.remove('idle');
        if (outcome === 'survived') sheet.style.setProperty('--dread', '0');
      }
      if (outcome === 'silence') setLit(0);
      countRef.current = 0;
      setCount(0);
      // the senses: a match flare and a warm chord, or the whoosh while the text chars away
      if (outcome === 'survived') sfx.survive();
      else {
        sfx.burnDeath();
        if (!reducedMotion()) stopChar.current = charSounds();
      }
      const end: RunEnd = {
        outcome,
        seconds: Math.min(RUN_SECONDS, seconds),
        text: valueRef.current,
        fatalIndex,
        keys: keysOverflow.current ? null : keysRef.current,
        suspect: suspectRef.current,
      };
      const wait = reducedMotion() ? 600 : outcome === 'survived' ? 1100 : CHAR_MS + 700;
      window.setTimeout(() => onEnd(end), wait);
    },
    [onEnd]
  );

  // The run loop: clock ring, fuse, death by silence, survival.
  const tick = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    const t = now();
    const elapsed = (t - startAt.current) / 1000;
    const idle = (t - lastInput.current) / 1000;
    const left = Math.max(0, RUN_SECONDS - elapsed);

    if (barRef.current)
      barRef.current.style.transform = `scaleX(${(left / RUN_SECONDS).toFixed(4)})`;
    if (secsRef.current) secsRef.current.textContent = String(Math.ceil(left));
    barRef.current?.parentElement?.classList.toggle('late', left <= 10);
    sheetRef.current?.classList.toggle('late', left <= 10);

    // Idle dread: the page blurs, fades and reddens as silence grows; one match burns per second.
    const dread = Math.min(
      1,
      Math.max(0, (idle - DREAD_FROM) / (FUSE_SECONDS - DREAD_FROM))
    );
    if (
      Math.abs(dread - dreadRef.current) > 0.008 ||
      (dread === 0 && dreadRef.current !== 0)
    ) {
      dreadRef.current = dread;
      sheetRef.current?.style.setProperty('--dread', dread.toFixed(3));
    }
    const heads = Math.max(0, Math.min(5, FUSE_SECONDS - Math.floor(idle)));
    if (heads !== litRef.current) {
      if (heads < litRef.current) sfx.matchStrike();
      litRef.current = heads;
      setLit(heads);
    }
    const fuse = fuseRef.current;
    if (fuse) {
      const hot = idle >= WARN_AT;
      const msg = `${Math.max(1, Math.ceil(FUSE_SECONDS - idle))}s until the page burns`;
      if (hot && fuse.textContent !== msg) fuse.textContent = msg;
      sheetRef.current?.classList.toggle('idle', hot);
    }
    const c = idle >= WARN_AT && idle < FUSE_SECONDS ? Math.max(1, Math.ceil(FUSE_SECONDS - idle)) : 0;
    if (c !== countRef.current) {
      countRef.current = c;
      setCount(c);
    }
    // the pressure layer: heartbeat 60 -> 140 bpm, a 55 Hz drone opening up, a clock tick speeding up.
    // Calling start() every frame also brings it back after an unmute or a return to the tab.
    if (idle > 0.3) {
      sfx.pressure.start();
      sfx.pressure.update(idle);
    }

    if (left <= 0) return finish('survived', RUN_SECONDS, null);
    if (idle >= FUSE_SECONDS) return finish('silence', elapsed, null);

    if (hardcore) {
      // blur words typed more than 2 s ago
      const cutoff = t - 2000;
      const h = history.current;
      let len = 0;
      for (const e of h) if (e.t <= cutoff) len = e.len;
      setFogBefore((prev) => (prev === len ? prev : len));
    }
    rafRef.current = requestAnimationFrame(() => tickRef.current());
  }, [finish, hardcore]);

  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);
  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      sfx.pressure.stop();
      stopChar.current();
    },
    []
  );

  // Typed by hand only: refuse paste, drop, dictation and multi-word replacements before they land.
  // Swipe typing and predictive text insert one word (plus a space) per event and stay allowed.
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    const onBefore = (e: InputEvent) => {
      const t = e.inputType;
      const multi = typeof e.data === 'string' && MULTI_WORD.test(e.data);
      if (BLOCKED_INPUT.has(t) || ((t === 'insertReplacementText' || t === 'insertText') && multi)) {
        e.preventDefault();
        suspectRef.current++;
      }
    };
    ta.addEventListener('beforeinput', onBefore);
    return () => ta.removeEventListener('beforeinput', onBefore);
  }, []);

  // Hardcore: block deletions at the source where the browser lets us.
  useEffect(() => {
    const ta = taRef.current;
    if (!ta || !hardcore) return;
    const onBefore = (e: InputEvent) => {
      if (phaseRef.current === 'running' && e.inputType.startsWith('delete'))
        e.preventDefault();
    };
    ta.addEventListener('beforeinput', onBefore);
    return () => ta.removeEventListener('beforeinput', onBefore);
  }, [hardcore]);

  // Desktop: put the caret on the page straight away. Phones: wait for a tap (keyboard covers the prompt).
  useEffect(() => {
    if (!dict) return;
    try {
      if (window.matchMedia('(pointer: fine)').matches)
        taRef.current?.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  }, [dict]);

  const revert = (ta: HTMLTextAreaElement) => {
    const v = valueRef.current;
    ta.value = v;
    ta.setSelectionRange(v.length, v.length);
  };

  const onInput = (e: FormEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const prev = valueRef.current;
    const p = phaseRef.current;
    if (p !== 'ready' && p !== 'running') return revert(ta);
    let v = ta.value;
    if (v.length > MAX_TEXT) v = v.slice(0, MAX_TEXT);

    // Paste-like bulk insertions are refused (swipe typing inserts one word at a time).
    if (v.length - prev.length > MAX_INSERT) {
      suspectRef.current++;
      return revert(ta);
    }
    // ...and so are phrases (dictation and text shortcuts on browsers without beforeinput types).
    const ins = diffOp(0, prev, v)[3];
    if (MULTI_WORD.test(ins)) {
      suspectRef.current++;
      return revert(ta);
    }
    // Hardcore: the page only ever grows at the end.
    if (hardcore && p === 'running' && !v.startsWith(prev)) return revert(ta);

    const t = now();
    if (p === 'ready') {
      if (!v.length) return;
      phaseRef.current = 'running';
      startAt.current = t;
      setPhase('running');
      onStart();
      rafRef.current = requestAnimationFrame(() => tickRef.current());
    }
    if (keysRef.current.length < MAX_OPS) {
      keysRef.current.push(diffOp(p === 'ready' ? 0 : t - lastOpAt.current, prev, v));
    } else keysOverflow.current = true;
    lastOpAt.current = t;
    lastInput.current = t;
    if (litRef.current !== 5) {
      litRef.current = 5;
      setLit(5);
    }
    sheetRef.current?.classList.remove('idle');
    if (countRef.current !== 0) {
      countRef.current = 0;
      setCount(0);
    }
    if (dreadRef.current !== 0) {
      dreadRef.current = 0;
      sheetRef.current?.style.setProperty('--dread', '0');
    }
    if (hardcore) history.current.push({ len: v.length, t });

    valueRef.current = v;
    setText(v);
    // the typewriter: row-pitched clack, space thunk, return + bell; also cuts the pressure layer
    const op = keysRef.current[keysRef.current.length - 1];
    // haptic: Android vibrate only. The engine's iOS/Safari fallback clicks a hidden <label><input switch>,
    // which steals focus from this textarea after the first key (seen on Reddit in Safari, v0.0.22).
    sfx.keyClack(op && op[3] ? op[3].slice(-1) : 'Backspace', { haptic: false });
    if (typeof navigator.vibrate === 'function') haptic(6);

    // The rule: the banned letter anywhere on the page (typed, autocorrected, dictated) = death.
    const hit = findBanned(v, letter);
    if (hit >= 0) {
      setFatal(hit);
      finish('letter', (t - startAt.current) / 1000, hit);
      return;
    }

    const s = liveScore(v, dict);
    if (s > scoreRef.current) setBump((b) => b + 1);
    scoreRef.current = s;
    setScore(s);

    // keep the caret in view when writing at the end of the page
    if (ta.selectionEnd === v.length) {
      const sc = scrollRef.current;
      if (sc) {
        const r = ta.getBoundingClientRect();
        const sr = sc.getBoundingClientRect();
        if (r.bottom > sr.bottom - 24)
          sc.scrollTop += r.bottom - sr.bottom + 48;
      }
    }
  };

  const block = (e: { preventDefault: () => void }) => e.preventDefault();

  const running = phase === 'running';
  const over =
    phase === 'letter' || phase === 'silence' || phase === 'survived';

  // Death by banned letter: the page freezes at the fatal word, the fatal letter underlined.
  // Death: the page freezes and chars away letter by letter, outward from the fatal letter
  // (or back from the last letter when the writer went quiet).
  const frozen = useMemo(() => {
    if (phase === 'letter' && fatal !== null) return charred(text, fatal, fatal);
    if (phase === 'silence' && text.length) return charred(text, text.length - 1, null);
    return null;
  }, [phase, fatal, text]);

  const mirror = frozen ?? inked(text, dict, hardcore ? fogBefore : 0, running);
  const L = letter.toUpperCase();

  return (
    <div
      ref={sheetRef}
      className={`paper sheet mx-auto flex min-h-full w-full max-w-[720px] flex-col ${phase === 'silence' ? 'burnt' : ''} ${phase === 'survived' ? 'survived' : ''} ${running || over ? 'running' : ''}`}
      onClick={() => {
        if (!over) taRef.current?.focus();
      }}
    >
      {/* a red vignette creeps in from every edge as silence grows */}
      <div className="vignette" aria-hidden="true" />
      {count > 0 && phase === 'running' && (
        <div className="countdown" aria-hidden="true">
          <span key={count}>{count}</span>
        </div>
      )}

      <div className="playhead sticky top-0">
        <div className="sliver" aria-hidden="true">
          <i ref={barRef} />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pt-3 sm:px-8">
          {/* the clock is the headline: "39s left." (red in the last 10 s) */}
          <p className="secs-left t-display text-[38px] leading-none" aria-label="time remaining">
            <span ref={secsRef} className="tnum">{RUN_SECONDS}</span>s left.
          </p>
          <div className="flex items-center gap-2">{meta}</div>
        </div>
        {phase !== 'ready' && (
          <p className="t-type px-5 pt-1 text-[12px] tracking-[0.04em] sm:px-8">
            <b style={{ color: 'var(--stamp)' }}>NO {L}</b>
            {practice && <span className="muted"> · practice</span>}
            {hardcore && <span className="muted"> · hardcore</span>}
          </p>
        )}
        {/* before the first key the prompt is the hero below; once running it rides up here */}
        {phase !== 'ready' && (
          <p
            className="t-serif px-5 pt-1 text-[17px] italic leading-snug muted sm:px-8"
            style={{ textWrap: 'balance' }}
          >
            {prompt}
          </p>
        )}
        {/* the fuse: collapsed while you type, opens after 2 s of silence */}
        <div className="fuse-row px-5 sm:px-8" aria-live="polite">
          <div className="flex items-center gap-3 overflow-hidden">
            <Matches lit={lit} size={0.8} />
            <span ref={fuseRef} className="fuse-text hot">
              3s until the page burns
            </span>
          </div>
        </div>
      </div>

      <div className="chrome px-5 sm:px-8">{top}</div>

      <div className="relative flex-1 px-5 pb-4 pt-6 sm:px-8">
        <div
          className="writer"
          style={{ minHeight: running ? '30vh' : undefined }}
        >
          <div className="mirror" aria-hidden="true">
            {mirror}
          </div>
          {!over && (
            <textarea
              ref={taRef}
              aria-label={`Keep typing here, without the letter ${L}`}
              placeholder={
                dict
                  ? 'First key starts the clock.'
                  : 'Loading the dictionary…'
              }
              readOnly={!dict}
              inputMode="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-gramm="false"
              data-gramm_editor="false"
              data-enable-grammarly="false"
              enterKeyHint="enter"
              maxLength={MAX_TEXT}
              onInput={onInput}
              // Some soft keyboards (iOS predictive text, Android IMEs) commit a whole word at
              // composition end; re-check then so a suggested word with the banned letter kills
              // exactly like a typed one.
              onCompositionEnd={(e) => {
                if (e.currentTarget.value !== valueRef.current) onInput(e as unknown as FormEvent<HTMLTextAreaElement>);
              }}
              onPaste={block}
              onDrop={block}
              onCut={hardcore ? block : undefined}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                // a run never loses the page: if anything steals focus mid-run, take it back
                if (phaseRef.current === 'running') requestAnimationFrame(() => {
                  if (phaseRef.current === 'running') taRef.current?.focus({ preventScroll: true });
                });
              }}
            />
          )}
        </div>
      </div>

      <div className="chrome px-5 pb-6 sm:px-8">{below}</div>

      {phase !== 'ready' && (
        <div className="wordcount sticky bottom-0 z-10 px-5 py-2 sm:px-8">
          <span
            key={bump}
            className={`t-type text-[13px] ${bump ? 'bump' : ''}`}
            style={{ display: 'inline-block' }}
          >
            {score} unique {score === 1 ? 'word' : 'words'}
          </span>
        </div>
      )}

      {(phase === 'letter' || phase === 'silence') && (
        <div className="flood flood-slow" role="alert">
          <div>
            <p className="t-display text-[clamp(56px,17vw,120px)] leading-[0.88]">
              {phase === 'letter' ? `You typed a ${L}.` : 'You went quiet.'}
            </p>
            {phase === 'letter' && fatal !== null && (
              <p className="t-type mt-5 text-[22px]">
                …
                {(() => {
                  const tok = tokenAt(text, fatal);
                  const ws = tok ? tok.start : fatal;
                  return text.slice(ws, fatal);
                })()}
                <span
                  style={{
                    textDecoration: 'underline 3px',
                    textUnderlineOffset: 6,
                  }}
                >
                  {text[fatal]}
                </span>
              </p>
            )}
          </div>
        </div>
      )}
      {phase === 'survived' && (
        <div className="flood flood-ink" role="status">
          <p className="t-display text-[clamp(56px,17vw,120px)] leading-[0.88]">
            Survived.
          </p>
        </div>
      )}
    </div>
  );
};
