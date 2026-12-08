import './index.css';

import { context, navigateToPost, showLoginPrompt, showToast } from '@devvit/web/client';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CommentResponse, FinishRequest, FinishResponse, InitResponse, MyResult, StartResponse } from '../shared/api';
import { coverFor, dayFor, isDayKey, prettyDay, todayKey } from '../shared/day';
import { lastWords, scoreText, tokenAt, type Dictionary } from '../shared/words';
import { api, ApiError, clock, loadDictionary, storage } from './lib';
import { setSound, soundOn } from './sound';
import { CommentSheet, Result, type RunView } from './Result';
import { Story } from './Story';
import { Graveyard, Wall, YesterdayRibbon } from './Community';
import { Writer, type RunEnd } from './Writer';
import { SpeakerIcon, Spinner } from './ui';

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

export const App = () => {
  const dayKey = postDay();
  const day = dayFor(dayKey);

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
  const [vvTop, setVvTop] = useState(0);
  // right after a run: the four story cards; otherwise (or after Skip) the result hub
  const [story, setStory] = useState(false);
  const [pinFromStory, setPinFromStory] = useState(false);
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
      // iOS scrolls the layout viewport when the keyboard opens; follow the visual viewport's
      // top so the NO-letter row and prompt stay pinned above the keyboard
      setVvTop(Math.max(0, vv.offsetTop));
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

  // Players keep typing for a beat after the run ends; don't let those spaces scroll the result.
  const endedAt = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typingField = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON');
      if (!typingField && performance.now() - endedAt.current < 2000) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
          setInit((prev) =>
            prev
              ? {
                  ...prev,
                  mine: r.mine,
                  stats: r.stats,
                  player: r.player,
                  // light today's match (or burn it) without a reload
                  week: prev.week.map((w) => (w.dayKey === dayKey && r.mine ? { ...w, outcome: r.mine.outcome } : w)),
                }
              : prev
          );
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
    [username, dayKey]
  );

  const onStart = useCallback(() => {
    setRunning(true);
    api<StartResponse>('/api/start', { dayKey, hardcore: runHardcore.current }).catch(() => {
      // the run still works; the server will just have no start time
    });
  }, [dayKey]);

  const onEnd = useCallback(
    (end: RunEnd) => {
      endedAt.current = performance.now();
      const view = fromEnd(end, dict, day.letter, runHardcore.current);
      setRunning(false);
      setRun(view);
      setRunPractice(practice);
      setStory(true);
      setPinFromStory(false);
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
          keys: end.keys,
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
    setStory(false);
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
  const meta = (
    <>
      <span className="t-type text-[13px] muted">No. {day.number}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleSound();
        }}
        className="grid h-9 w-9 place-items-center rounded"
        style={{ background: 'transparent', border: 0, color: sound ? 'var(--ink)' : 'var(--pencil)' }}
        aria-pressed={sound}
        aria-label={sound ? 'Sound on' : 'Sound off'}
      >
        <SpeakerIcon on={sound} />
      </button>
    </>
  );

  const L = day.letter.toUpperCase();
  // the start screen: the letter and the prompt are the interface; everything else is one line
  const top = (
    <div className="pt-4">
      {init && !init.isToday && (
        <p className="t-type mb-3 text-[12px] muted">
          Page for {prettyDay(dayKey)} ·{' '}
          {init.todayPostId ? (
            <button type="button" className="link" onClick={() => openPost(init.todayPostId!)}>
              Today’s letter →
            </button>
          ) : (
            'archive'
          )}
        </p>
      )}
      <div className="flex items-start gap-5">
        <div className="flex-none text-center">
          <p className="eyebrow">No</p>
          <p className="t-display text-[112px] leading-[0.78]" style={{ color: 'var(--stamp)', minWidth: '0.6em' }} aria-label={`No ${L}`}>
            {L}
          </p>
        </div>
        <p className="t-display min-w-0 pt-5 text-[30px] leading-[1.02] sm:text-[34px]" style={{ textWrap: 'balance' }}>
          {day.prompt}
        </p>
      </div>
      <p className="t-type mt-4 text-[13px]" style={{ color: 'var(--stamp)' }}>
        Don’t type {L}. Don’t stop for 5 seconds.
      </p>
    </div>
  );

  const toggleHardcore = () => {
    const on = !hardcore;
    setHardcore(on);
    runHardcore.current = on;
    storage.set('tt:hardcore', on ? '1' : '0');
  };

  const below = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          role="switch"
          aria-checked={hardcore}
          onClick={toggleHardcore}
          className="switch"
          title="No backspace, and each word blurs 2 seconds after you type it."
        >
          <span className="switch-track" aria-hidden="true">
            <span className="switch-knob" />
          </span>
          <span className="t-type text-[13px]">Hardcore</span>
        </button>
        {isPracticeRun && (
          <span className="t-type text-[12px] muted">
            Practice{init?.mine ? ` · official run: ${init.mine.score} words` : ''}
          </span>
        )}
        {!username && init && <span className="t-type text-[12px] muted">Logged out · not saved</span>}
      </div>
      {hardcore && <p className="t-type text-[12px] muted">No backspace. Words blur after 2 s.</p>}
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
      style={{
        height: vvh ? `${vvh}px` : '100dvh',
        position: 'fixed',
        inset: 0,
        top: vvTop,
        bottom: 'auto',
        ['--cover' as string]: coverFor(dayKey).bg,
        ['--cover-ink' as string]: coverFor(dayKey).ink,
      }}
    >
      <main ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" style={{ paddingBottom: 24 }}>
        {initError && (
          <div className="card mx-auto mb-3 mt-3 max-w-[720px] px-4 py-3 text-[14px]">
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
              Laying out today’s page <Spinner />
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
            prompt={day.prompt}
            meta={meta}
            top={top}
            below={below}
            onStart={onStart}
            onEnd={onEnd}
            scrollRef={scrollRef}
          />
        )}

        {tab === 'write' && !writing && run && story && (
          <div className="mx-auto h-full max-w-[720px]">
            <Story
              day={day}
              run={run}
              practice={runPractice}
              counted={counted}
              username={username}
              isToday={init?.isToday ?? true}
              week={init?.week ?? null}
              onShare={() => setCommentKind('piece')}
              onPin={() => {
                setPinFromStory(true);
                setStory(false);
              }}
              onLogin={login}
              onPractice={startPractice}
              onDone={() => {
                setStory(false);
                scrollRef.current?.scrollTo({ top: 0 });
              }}
            />
          </div>
        )}

        {tab === 'write' && !writing && run && !story && (
          <div className="mx-auto max-w-[720px] pb-6">
            <Result
              openPinPreview={pinFromStory}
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
              <div className="mt-6 px-4 sm:px-6">
                <YesterdayRibbon y={init.yesterday} onOpen={openPost} />
              </div>
            )}
          </div>
        )}

        {tab === 'wall' && (
          <div className="mx-auto flex max-w-[720px] flex-col gap-4 px-4 pb-6 pt-4 sm:px-6">
            <Wall
              loggedIn={Boolean(username)}
              isMod={init?.isMod ?? false}
              at={at}
              letter={day.letter}
              isToday={init?.isToday ?? true}
              yesterday={init?.yesterday ? <YesterdayRibbon y={init.yesterday} onOpen={openPost} /> : null}
            />
          </div>
        )}
        {tab === 'graveyard' && (
          <div className="mx-auto flex max-w-[720px] flex-col gap-4 px-4 pb-6 pt-4 sm:px-6">
            <Graveyard letter={day.letter} isToday={init?.isToday ?? true} />
            {init?.yesterday && <YesterdayRibbon y={init.yesterday} onOpen={openPost} />}
          </div>
        )}
      </main>

      {/* tabs: hidden while a page is being written */}
      {!running && !(story && tab === 'write' && !writing && run) && (
        <nav
          className="tabs mx-auto w-full max-w-[720px] px-3"
          role="tablist"
          aria-label="Sections"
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
