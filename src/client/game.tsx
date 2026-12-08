import './index.css';

import { context, navigateToPost, showLoginPrompt, showToast } from '@devvit/web/client';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CommentResponse, FinishRequest, FinishResponse, InitResponse, MyResult, StartResponse } from '../shared/api';
import { DIFFICULTY, dayFor, isDayKey, prettyDay, todayKey, weekOf, WEEKDAY_NAMES, type Day } from '../shared/day';
import { lastWords, scoreText, tokenAt, type Dictionary } from '../shared/words';
import { api, ApiError, clock, loadDictionary, storage } from './lib';
import { setSound, soundOn } from './sound';
import { CommentSheet, Result, type RunView } from './Result';
import { Graveyard, Wall, YesterdayRibbon } from './Community';
import { Writer, type RunEnd } from './Writer';
import { BannedStamp, SpeakerIcon, Spinner } from './ui';

type Tab = 'write' | 'wall' | 'graveyard';

const postDay = (): string => {
  const data = context?.postData as { dayKey?: unknown } | undefined;
  return isDayKey(data?.dayKey) ? data.dayKey : todayKey();
};

const toast = (text: string) => {
  try {
    showToast(text);
  } catch {
    // outside Reddit (local harness)
  }
};

const login = () => {
  try {
    showLoginPrompt();
  } catch {
    toast('Log in to Reddit to save.');
  }
};

const openPost = (postId: string) => {
  try {
    navigateToPost(postId as `t3_${string}`);
  } catch {
    toast('Could not open that post here.');
  }
};

const fromMine = (m: MyResult): RunView => ({
  outcome: m.outcome,
  seconds: m.seconds,
  score: m.score,
  text: m.text,
  fatalIndex: m.fatalIndex,
  fatalWord: m.fatalWord,
  lastWords: m.lastWords,
  hardcore: m.hardcore,
});

const fromEnd = (end: RunEnd, dict: Dictionary | null, letter: string, hardcore: boolean): RunView => {
  const score = dict ? scoreText(dict, end.text, end.fatalIndex ?? Infinity).score : 0;
  const fatalWord = end.fatalIndex !== null ? (tokenAt(end.text, end.fatalIndex)?.norm ?? letter) : null;
  return {
    outcome: end.outcome,
    seconds: Math.round(end.seconds * 10) / 10,
    score,
    text: end.text,
    fatalIndex: end.fatalIndex,
    fatalWord,
    lastWords: lastWords(end.text, end.fatalIndex ?? end.text.length),
    hardcore,
  };
};

/** The week strip: each weekday's banned letter, today circled. */
const WeekStrip = ({ day }: { day: Day }) => {
  const week = weekOf(day.dayKey);
  return (
    <div className="flex items-end justify-between gap-1" aria-label="This week's letters, easiest to hardest">
      {week.map((d) => {
        const on = d.dayKey === day.dayKey;
        return (
          <div key={d.dayKey} className="flex flex-1 flex-col items-center gap-1">
            <span
              className="t-stamp grid place-items-center rounded-full text-[15px]"
              style={{
                width: 30,
                height: 30,
                color: on ? 'var(--stamp)' : 'var(--pencil)',
                border: on ? '2px solid var(--stamp)' : '1px dashed rgba(117,107,94,.5)',
              }}
            >
              {d.letter.toUpperCase()}
            </span>
            <span className="smallcaps" style={{ fontSize: 9, letterSpacing: '.1em', color: on ? 'var(--ink)' : undefined }}>
              {WEEKDAY_NAMES[d.weekday]}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const App = () => {
  const dayKey = postDay();
  const day = dayFor(dayKey);
  const L = day.letter.toUpperCase();

  const [init, setInit] = useState<InitResponse | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [dict, setDict] = useState<Dictionary | null>(null);
  const [dictError, setDictError] = useState(false);
  const [tab, setTab] = useState<Tab>('write');
  const [hardcore, setHardcore] = useState(storage.get('tt:hardcore') === '1');
  const [sound, setSoundState] = useState(soundOn());
  const [writing, setWriting] = useState(false); // a Writer is mounted (vs. a result)
  const [running, setRunning] = useState(false); // the clock is ticking
  const [runKey, setRunKey] = useState(0);
  const [practice, setPractice] = useState(false);
  const [run, setRun] = useState<RunView | null>(null);
  const [runPractice, setRunPractice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [commentKind, setCommentKind] = useState<'score' | 'piece' | null>(null);
  const [at, setAt] = useState(() => clock());
  const [vvh, setVvh] = useState<number | null>(null);
  const pending = useRef<FinishRequest | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const runHardcore = useRef(hardcore);

  const loadInit = useCallback(() => {
    api<InitResponse>('/api/init')
      .then((r) => {
        setInit(r);
        setAt(clock());
        if (r.mine) {
          setRun(fromMine(r.mine));
          setRunPractice(false);
          setWriting(false);
        } else {
          setWriting(true);
        }
      })
      .catch((e: unknown) => {
        setInitError(e instanceof Error ? e.message : 'Could not load today’s page.');
        setWriting(true);
      });
  }, []);

  useEffect(() => {
    loadInit();
    loadDictionary()
      .then(setDict)
      .catch(() => setDictError(true));
  }, [loadInit]);

  // Size the app to the visual viewport so the on-screen keyboard never covers the page.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      setVvh(vv.height);
      document.documentElement.style.setProperty('--vvh', `${vv.height}px`);
    };
    onResize();
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => {
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onResize);
    };
  }, []);

  const username = init?.username ?? null;
  const counted = init?.mine ?? null;

  const submit = useCallback(
    (req: FinishRequest, isPractice: boolean) => {
      if (!username) return;
      setSaving(true);
      setSaveError(null);
      pending.current = req;
      storage.set(`tt:pending:${req.dayKey}`, JSON.stringify(req));
      api<FinishResponse>('/api/finish', req)
        .then((r) => {
          pending.current = null;
          storage.del(`tt:pending:${req.dayKey}`);
          setInit((prev) => (prev ? { ...prev, mine: r.mine, stats: r.stats, player: r.player } : prev));
          setRunPractice(r.practice || isPractice);
          if (!r.practice && r.mine) setRun(fromMine(r.mine));
        })
        .catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 400) {
            // The server refused this run (e.g. failed the plausibility check); retrying cannot help.
            pending.current = null;
            storage.del(`tt:pending:${req.dayKey}`);
            setSaveError(`Not counted: ${e.message}`);
            return;
          }
          setSaveError(e instanceof Error ? `Not saved: ${e.message}` : 'Not saved.');
        })
        .finally(() => setSaving(false));
    },
    [username]
  );

  const onStart = useCallback(() => {
    setRunning(true);
    api<StartResponse>('/api/start', { dayKey, hardcore: runHardcore.current }).catch(() => {
      // the run still works; the server will just have no start time
    });
  }, [dayKey]);

  const onEnd = useCallback(
    (end: RunEnd) => {
      const view = fromEnd(end, dict, day.letter, runHardcore.current);
      setRunning(false);
      setRun(view);
      setRunPractice(practice);
      setWriting(false);
      setAt(clock());
      scrollRef.current?.scrollTo({ top: 0 });
      submit(
        {
          dayKey,
          text: end.text,
          outcome: end.outcome,
          seconds: end.seconds,
          fatalIndex: end.fatalIndex,
          hardcore: runHardcore.current,
        },
        practice
      );
    },
    [dict, day.letter, practice, submit, dayKey]
  );

  const startPractice = () => {
    runHardcore.current = hardcore;
    setPractice(Boolean(counted) || practice);
    setRun(null);
    setSaveError(null);
    setRunKey((k) => k + 1);
    setWriting(true);
    setTab('write');
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const pin = async () => {
    try {
      await api('/api/wall/pin', {});
      setInit((prev) => (prev && prev.mine ? { ...prev, mine: { ...prev.mine, pinned: true } } : prev));
      toast('Pinned to the Wall.');
      setTab('wall');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not pin.');
    }
  };

  const postComment = async (message: string) => {
    if (!commentKind) return;
    const r = await api<CommentResponse>('/api/comment', { dayKey, kind: commentKind, message });
    setInit((prev) => (prev && prev.mine ? { ...prev, mine: { ...prev.mine, commented: true } } : prev));
    setCommentKind(null);
    toast(r.topLevel ? 'Posted to the comments.' : 'Replied under the pinned comment.');
  };

  // whenever the result replaces the page (or a new page starts), start at the top
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [writing, runKey]);

  const toggleSound = () => {
    setSound(!sound);
    setSoundState(!sound);
  };

  const isPracticeRun = Boolean(counted) || practice;

  // ---------- pieces of the start screen ----------
  const top = (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="smallcaps">
          Daily No. {day.number} · {prettyDay(dayKey)} · twist: {DIFFICULTY[day.weekday]}
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSound();
          }}
          className="rounded p-1"
          style={{ background: 'transparent', border: 0, color: sound ? 'var(--ink)' : 'var(--pencil)' }}
          aria-pressed={sound}
          title={sound ? 'Sound on' : 'Sound off'}
        >
          <SpeakerIcon on={sound} />
        </button>
      </div>
      <h1 className="t-serif mt-1 text-[40px] font-semibold italic leading-none tracking-tight">Type or Die</h1>
      <p className="mt-2 text-[16px] leading-snug">
        Keep typing for 60 seconds. <b>Stop for 5 and your page burns.</b>
      </p>
      <div className="mt-4 flex items-center gap-4 rounded px-3 py-3" style={{ background: 'rgba(233,223,202,.65)' }}>
        <BannedStamp letter={day.letter} size={80} slam rot={-9} style={{ flex: 'none' }} />
        <div className="min-w-0">
          <p className="smallcaps" style={{ color: 'var(--stamp)' }}>
            {init && !init.isToday ? 'This page’s twist' : 'Today’s twist'}
          </p>
          <p className="text-[16px] font-bold leading-tight">No letter {L}. Type one and you’re out.</p>
          <p className="t-type mt-2 text-[16px] leading-snug">Prompt: “{day.prompt}”</p>
        </div>
      </div>
      {init && !init.isToday && (
        <p className="mt-3 rounded px-3 py-2 text-[13px]" style={{ background: 'var(--paper-2)' }}>
          This is the page for {prettyDay(dayKey)}.{' '}
          {init.todayPostId ? (
            <button type="button" className="link" onClick={() => openPost(init.todayPostId!)}>
              Today’s letter is waiting →
            </button>
          ) : (
            'A new letter arrives every day.'
          )}
        </p>
      )}
      <div className="rule mt-4" />
    </div>
  );

  const below = (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] leading-snug">
        Every real word scores. Mashing keys scores nothing. Your first run on this page counts for the board.
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-[14px]">
        <input
          type="checkbox"
          checked={hardcore}
          onChange={(e) => {
            setHardcore(e.target.checked);
            runHardcore.current = e.target.checked;
            storage.set('tt:hardcore', e.target.checked ? '1' : '0');
          }}
          className="mt-1 h-4 w-4 accent-[#b32c1a]"
        />
        <span>
          <b>Hardcore</b> <span className="muted">· no backspace, and your words blur after 2 seconds. Earns a skull on the Wall.</span>
        </span>
      </label>
      {isPracticeRun && <p className="smallcaps">Practice run · your first page already counted</p>}
      {!username && init && <p className="smallcaps">Playing logged out · log in to put your page on the board</p>}
      <div className="rule" />
      <WeekStrip day={day} />
      {dictError && (
        <p className="text-[14px]" style={{ color: 'var(--stamp)' }}>
          The dictionary didn’t load.{' '}
          <button
            type="button"
            className="link"
            onClick={() => {
              setDictError(false);
              loadDictionary()
                .then(setDict)
                .catch(() => setDictError(true));
            }}
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );

  return (
    <div
      className="desk flex flex-col"
      style={{ height: vvh ? `${vvh}px` : '100dvh', position: 'fixed', inset: 0, bottom: 'auto' }}
    >
      <main ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 pt-3 sm:px-6 sm:pt-6" style={{ paddingBottom: 24 }}>
        {initError && (
          <div className="card mx-auto mb-3 max-w-[720px] px-4 py-3 text-[14px]">
            {initError}{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                setInitError(null);
                loadInit();
              }}
            >
              Retry
            </button>{' '}
            <span className="muted">(you can still write a practice page)</span>
          </div>
        )}

        {tab === 'write' && !init && !initError && (
          <div className="paper mx-auto max-w-[720px] px-6 py-10 text-center">
            <p className="t-type">
              Feeding paper into the typewriter <Spinner />
            </p>
          </div>
        )}

        {tab === 'write' && (init || initError) && writing && (
          <Writer
            key={runKey}
            letter={day.letter}
            dict={dict}
            hardcore={hardcore}
            practice={isPracticeRun}
            top={top}
            below={below}
            onStart={onStart}
            onEnd={onEnd}
            scrollRef={scrollRef}
          />
        )}

        {tab === 'write' && !writing && run && (
          <div className="mx-auto max-w-[720px]">
            <Result
              day={day}
              run={run}
              username={username}
              practice={runPractice}
              counted={counted}
              player={init?.player ?? null}
              stats={init?.stats ?? null}
              saving={saving}
              saveError={saveError}
              isToday={init?.isToday ?? true}
              onRetrySave={() => pending.current && submit(pending.current, runPractice)}
              onLogin={login}
              onPin={pin}
              onComment={(k) => setCommentKind(k)}
              onPractice={startPractice}
              onWall={() => setTab('wall')}
              onGraveyard={() => setTab('graveyard')}
            />
            {init?.yesterday && (
              <div className="mt-4">
                <YesterdayRibbon y={init.yesterday} onOpen={openPost} />
              </div>
            )}
          </div>
        )}

        {tab === 'wall' && (
          <div className="mx-auto flex max-w-[720px] flex-col gap-4">
            <Wall loggedIn={Boolean(username)} isMod={init?.isMod ?? false} at={at} letter={day.letter} isToday={init?.isToday ?? true} />
            {init?.yesterday && <YesterdayRibbon y={init.yesterday} onOpen={openPost} />}
          </div>
        )}
        {tab === 'graveyard' && (
          <div className="mx-auto flex max-w-[720px] flex-col gap-4">
            <Graveyard letter={day.letter} isToday={init?.isToday ?? true} />
            {init?.yesterday && <YesterdayRibbon y={init.yesterday} onOpen={openPost} />}
          </div>
        )}
      </main>

      {/* tabs: hidden while a page is being written */}
      {!running && (
        <nav
          className="tabs mx-auto w-full max-w-[720px] px-3"
          role="tablist"
          aria-label="Sections"
          style={{ borderTop: '1px solid rgba(244,236,220,.12)' }}
        >
          {(
            [
              ['write', run && !writing ? 'Your page' : 'Write'],
              ['wall', 'Wall'],
              ['graveyard', 'Graveyard'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setAt(clock());
                scrollRef.current?.scrollTo({ top: 0 });
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {commentKind && counted && (
        <CommentSheet
          day={day}
          kind={commentKind}
          counted={counted}
          streak={init?.player?.streak ?? null}
          onCancel={() => setCommentKind(null)}
          onPost={postComment}
        />
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
