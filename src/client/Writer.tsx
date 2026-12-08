import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Outcome } from '../shared/api';
import { FUSE_SECONDS, RUN_SECONDS } from '../shared/day';
import { canonical, findBanned, isWord, tokenize, tokenAt, type Dictionary } from '../shared/words';
import { MAX_TEXT } from '../shared/text';
import { now, rand, reducedMotion, vibrate } from './lib';
import { clack, crackle, thock, thump, bell } from './sound';
import { BannedStamp, WordStamp } from './ui';

export type RunEnd = {
  outcome: Outcome;
  seconds: number;
  text: string;
  fatalIndex: number | null;
};

type Phase = 'ready' | 'running' | 'letter' | 'silence' | 'survived';

const FUSE_START = 2; // seconds of silence before the edges start to char
const MAX_INSERT = 24; // more than this in one input event = paste-like, rejected
const RING = 2 * Math.PI * 19;

type Props = {
  letter: string;
  dict: Dictionary | null;
  hardcore: boolean;
  practice: boolean;
  /** chrome shown above the bar before the run (masthead, prompt) */
  top: ReactNode;
  /** chrome below the page before the run (hint, hardcore switch) */
  below: ReactNode;
  onStart: () => void;
  onEnd: (end: RunEnd) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
};

/** Renders text as coloured word spans for the mirror layer. */
const inked = (text: string, dict: Dictionary | null, fogBefore: number, liveEnd: boolean): ReactNode[] => {
  const out: ReactNode[] = [];
  const seen = new Set<string>();
  let pos = 0;
  const toks = tokenize(text);
  toks.forEach((t, i) => {
    if (t.start > pos) out.push(<span key={`g${pos}`}>{text.slice(pos, t.start)}</span>);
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
  if (pos < text.length) out.push(<span key={`g${pos}`}>{text.slice(pos)}</span>);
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

export const Writer = ({ letter, dict, hardcore, practice, top, below, onStart, onEnd, scrollRef }: Props) => {
  const [phase, setPhase] = useState<Phase>('ready');
  const [text, setText] = useState('');
  const [fatal, setFatal] = useState<number | null>(null);
  const [fogBefore, setFogBefore] = useState(0);
  const [focused, setFocused] = useState(false);
  const [score, setScore] = useState(0);
  const [bump, setBump] = useState(0);

  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const secsRef = useRef<HTMLSpanElement | null>(null);
  const clockRef = useRef<HTMLDivElement | null>(null);
  const whisperRef = useRef<HTMLDivElement | null>(null);

  const valueRef = useRef('');
  const phaseRef = useRef<Phase>('ready');
  const startAt = useRef(0);
  const lastInput = useRef(0);
  const beats = useRef(0);
  const history = useRef<{ len: number; t: number }[]>([]);
  const rafRef = useRef(0);
  const scoreRef = useRef(0);
  const tickRef = useRef<() => void>(() => undefined);

  const finish = useCallback(
    (outcome: Outcome, seconds: number, fatalIndex: number | null) => {
      if (phaseRef.current !== 'running') return;
      phaseRef.current = outcome;
      cancelAnimationFrame(rafRef.current);
      setPhase(outcome);
      taRef.current?.blur();
      const sheet = sheetRef.current;
      if (sheet) {
        sheet.classList.remove('pulse');
        if (outcome === 'survived') sheet.style.setProperty('--burn', '0');
      }
      if (outcome === 'survived') {
        bell();
        vibrate([20, 60, 20]);
      } else {
        thump();
        vibrate(outcome === 'letter' ? 260 : [120, 80, 220]);
      }
      const end: RunEnd = { outcome, seconds: Math.min(RUN_SECONDS, seconds), text: valueRef.current, fatalIndex };
      const wait = reducedMotion() ? 500 : outcome === 'survived' ? 1100 : 1900;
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

    if (ringRef.current) ringRef.current.style.strokeDashoffset = String(RING * (1 - left / RUN_SECONDS));
    if (secsRef.current) secsRef.current.textContent = String(Math.ceil(left));
    clockRef.current?.classList.toggle('late', left <= 10);

    const burn = Math.min(1, Math.max(0, (idle - FUSE_START) / (FUSE_SECONDS - FUSE_START)));
    const sheet = sheetRef.current;
    if (sheet) {
      sheet.style.setProperty('--burn', burn.toFixed(3));
      sheet.classList.toggle('pulse', idle > FUSE_SECONDS - 1.5 && !reducedMotion());
    }
    if (whisperRef.current) whisperRef.current.style.opacity = idle > 2.4 ? '1' : '0';
    if (burn > 0 && rand() < 0.08) crackle();
    // heartbeat haptics in the last 1.5 s of the fuse
    const beat = idle > FUSE_SECONDS - 1.5 ? Math.floor((idle - (FUSE_SECONDS - 1.5)) / 0.6) + 1 : 0;
    if (beat > beats.current) {
      beats.current = beat;
      vibrate([30, 90, 30]);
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
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // Hardcore: block deletions at the source where the browser lets us.
  useEffect(() => {
    const ta = taRef.current;
    if (!ta || !hardcore) return;
    const onBefore = (e: InputEvent) => {
      if (phaseRef.current === 'running' && e.inputType.startsWith('delete')) e.preventDefault();
    };
    ta.addEventListener('beforeinput', onBefore);
    return () => ta.removeEventListener('beforeinput', onBefore);
  }, [hardcore]);

  // Desktop: put the caret on the page straight away. Phones: wait for a tap (keyboard covers the prompt).
  useEffect(() => {
    if (!dict) return;
    try {
      if (window.matchMedia('(pointer: fine)').matches) taRef.current?.focus({ preventScroll: true });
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
    if (v.length - prev.length > MAX_INSERT) return revert(ta);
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
    lastInput.current = t;
    beats.current = 0;
    if (hardcore) history.current.push({ len: v.length, t });

    valueRef.current = v;
    setText(v);
    clack();

    // The rule: the banned letter anywhere on the page (typed, autocorrected, dictated) = death.
    const hit = findBanned(v, letter);
    if (hit >= 0) {
      setFatal(hit);
      finish('letter', (t - startAt.current) / 1000, hit);
      return;
    }

    const s = liveScore(v, dict);
    if (s > scoreRef.current) {
      thock();
      setBump((b) => b + 1);
    }
    scoreRef.current = s;
    setScore(s);

    // keep the caret in view when writing at the end of the page
    if (ta.selectionEnd === v.length) {
      const sc = scrollRef.current;
      if (sc) {
        const r = ta.getBoundingClientRect();
        const sr = sc.getBoundingClientRect();
        if (r.bottom > sr.bottom - 24) sc.scrollTop += r.bottom - sr.bottom + 48;
      }
    }
  };

  const block = (e: { preventDefault: () => void }) => e.preventDefault();

  const running = phase === 'running';
  const over = phase === 'letter' || phase === 'silence' || phase === 'survived';

  // Death by banned letter: everything but the fatal letter crumbles away.
  const crumbs = useMemo(() => {
    if (phase !== 'letter' || fatal === null) return null;
    const tok = tokenAt(text, fatal);
    const end = tok ? tok.end : fatal + 1;
    const shown = text.slice(0, end);
    // group characters by word so the falling letters keep the original line breaks
    const nodes: ReactNode[] = [];
    let word: ReactNode[] = [];
    const flush = (k: number) => {
      if (word.length) nodes.push(<span key={`w${k}`} className="crumb-word">{word}</span>);
      word = [];
    };
    Array.from(shown).forEach((ch, i) => {
      if (i === fatal) {
        word.push(
          <span key={i} className="fatal-letter">
            {ch}
          </span>
        );
        return;
      }
      if (ch === '\n' || ch === ' ') {
        flush(i);
        nodes.push(ch === '\n' ? <br key={i} /> : <span key={i}> </span>);
        return;
      }
      const dist = Math.abs(i - fatal);
      const style = {
        '--dx': `${(rand() - 0.5) * 120}px`,
        '--r': `${(rand() - 0.5) * 540}deg`,
        '--delay': `${650 + Math.min(900, dist * 9) + rand() * 120}ms`,
      } as CSSProperties;
      word.push(
        <span key={i} className="crumb" style={style}>
          {ch}
        </span>
      );
    });
    flush(shown.length);
    return nodes;
  }, [phase, fatal, text]);

  const mirror = crumbs ?? inked(text, dict, hardcore ? fogBefore : 0, running);

  return (
    <div
      ref={sheetRef}
      className={`paper sheet mx-auto w-full max-w-[720px] ${phase === 'silence' ? 'burnt' : ''} ${running || over ? 'running' : ''}`}
      onClick={() => {
        if (!over) taRef.current?.focus();
      }}
    >
      <div className="chrome px-5 pt-5 sm:px-8 sm:pt-7">{top}</div>

      {/* the bar: sticky while writing */}
      <div
        className="sticky top-0 z-10 flex items-center gap-3 px-5 py-2 sm:px-8"
        style={{
          background: running ? 'linear-gradient(var(--paper) 78%, rgba(244,236,220,0))' : 'transparent',
        }}
      >
        <div className="clock" ref={clockRef} aria-label="time left">
          <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
            <circle className="track" cx="23" cy="23" r="19" strokeWidth="3" fill="none" />
            <circle
              ref={ringRef}
              className="hand"
              cx="23"
              cy="23"
              r="19"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={RING}
              strokeDashoffset={0}
            />
          </svg>
          <span className="secs" ref={secsRef}>
            {RUN_SECONDS}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span key={bump} className={`t-type text-[26px] font-bold leading-none ${bump ? 'bump' : ''}`} style={{ display: 'inline-block' }}>
              {score}
            </span>
            <span className="muted text-sm">{score === 1 ? 'word' : 'words'}</span>
            {practice && <span className="smallcaps ml-1">· practice</span>}
            {hardcore && <span className="smallcaps ml-1" style={{ color: 'var(--stamp)' }}>· hardcore</span>}
          </div>
          <div
            ref={whisperRef}
            className="whisper text-sm"
            style={{ opacity: 0, transition: 'opacity 200ms' }}
            aria-live="polite"
          >
            {focused ? 'keep typing! the page is catching fire' : 'tap the page to keep typing!'}
          </div>
        </div>
        {phase !== 'ready' && <BannedStamp letter={letter} size={44} rot={-10} />}
      </div>

      <div className="relative px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="writer" style={{ minHeight: running ? '42vh' : undefined }}>
          <div className="mirror" aria-hidden="true">
            {mirror}
          </div>
          {!over && (
            <textarea
              ref={taRef}
              aria-label={`Keep typing here, without the letter ${letter.toUpperCase()}`}
              placeholder={
                dict
                  ? `Tap here and start typing. The clock starts on your first key.`
                  : 'Sharpening pencils…'
              }
              readOnly={!dict}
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
              onPaste={block}
              onDrop={block}
              onCut={hardcore ? block : undefined}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
          )}
        </div>

        {phase === 'letter' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <WordStamp size={36} rot={-12}>
              Typed a {letter.toUpperCase()}
            </WordStamp>
          </div>
        )}
        {phase === 'silence' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <WordStamp size={36} rot={-6} tone="ink">
              You stopped
            </WordStamp>
          </div>
        )}
        {phase === 'survived' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <WordStamp size={40} rot={-7} tone="good">
              Survived
            </WordStamp>
          </div>
        )}
      </div>
      <div className="chrome px-5 pb-6 sm:px-8">{below}</div>
    </div>
  );
};
