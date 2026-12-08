import './index.css';

import { context, navigateToPost, showLoginPrompt, showToast } from '@devvit/web/client';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CommentResponse, FinishRequest, FinishResponse, InitResponse, MyResult, StartResponse } from '../shared/api';
import { coverFor, isDayKey, prettyDay, todayKey } from '../shared/day';
import { lastWords, scoreText, tokenAt, type Dictionary } from '../shared/words';
import { api, ApiError, clock, loadDictionary, ReplayContext, storage } from './lib';
import type { ReplayOp } from '../shared/replay';
import { Replay, type ReplaySource } from './Replay';
import { CommentSheet, Result, type RunView } from './Result';
import { Story } from './Story';
import { Graveyard, Wall, YesterdayRibbon } from './Community';
import { Writer, type RunEnd } from './Writer';
import { MuteButton, Spinner } from './ui';
import { dayOfPost, PromptCard, PromptCredit } from './PromptCard';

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
  const day = dayOfPost(dayKey);

  const [init, setInit] = useState<InitResponse | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [dict, setDict] = useState<Dictionary | null>(null);
  const [dictError, setDictError] = useState(false);
  const [tab, setTab] = useState<Tab>('write');
  const [runFlagged, setRunFlagged] = useState(false);
  const [hardcore, setHardcore] = useState(storage.get('tt:hardcore') === '1');
  const [writing, setWriting] = useState(false); // a Writer is mounted (vs. a result)
  const [running, setRunning] = useState(false); // the clock is ticking
  const [runKey, setRunKey] = useState(0);
  const [practice, setPractice] = useState(false);
  const [run, setRun] = useState<RunView | null>(null);
  // ghost replays: the run just written (kept in memory, practice included) and the open player
  const [tape, setTape] = useState<{ outcome: RunEnd['outcome']; seconds: number; ops: ReplayOp[] } | null>(null);
  const [replay, setReplay] = useState<ReplaySource | null>(null);
  const [runPractice, setRunPractice] = useState(false);
  // a practice page can be shared as its own comment (once per practice run)
  const [practiceShared, setPracticeShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [commentKind, setCommentKind] = useState<'score' | 'piece' | 'practice' | null>(null);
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
                  collection:
                    r.mine && !prev.collection?.some((b) => b.dayKey === dayKey)
                      ? [...(prev.collection ?? []), { dayKey, outcome: r.mine.outcome }].sort((a, b) => (a.dayKey < b.dayKey ? -1 : 1))
                      : prev.collection,
                }
              : prev
          );
          setRunPractice(r.practice || isPractice);
          setRunFlagged(Boolean(r.run.flagged));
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
      setTape(end.keys?.length ? { outcome: end.outcome, seconds: end.seconds, ops: end.keys } : null);
      const view = fromEnd(end, dict, day.letter, runHardcore.current);
      setRunning(false);
      setRun(view);
      setRunPractice(practice);
      setRunFlagged(false);
      setPracticeShared(false);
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
          suspect: end.suspect,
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

  const practiceShare =
    runPractice && run
      ? { outcome: run.outcome, seconds: run.seconds, score: run.score, fatalWord: run.fatalWord, lastWords: run.lastWords.text }
      : null;

  const postComment = async (message: string) => {
    if (!commentKind) return;
    const r = await api<CommentResponse>('/api/comment', {
      dayKey,
      kind: commentKind,
      message,
      ...(commentKind === 'practice' && practiceShare ? { practice: practiceShare } : {}),
    });
    if (commentKind !== 'practice')
      setInit((prev) => (prev && prev.mine ? { ...prev, mine: { ...prev.mine, commented: true } } : prev));
    else setPracticeShared(true);
    setCommentKind(null);
    toast(r.topLevel ? 'Posted to the comments.' : 'Replied under the pinned comment.');
  };

  // whenever the result replaces the page (or a new page starts), start at the top
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [writing, runKey]);


  const isPracticeRun = Boolean(counted) || practice;
  const officialAfterPractice = runPractice && Boolean(counted) && Boolean(run);
  // yesterday's card only when someone actually played that page
  const yday = init?.yesterday && init.yesterday.stats.played > 0 ? init.yesterday : null;

  // ---------- pieces of the start screen ----------
  const meta = (
    <>
      <span className="t-type text-[13px] muted">No. {day.number}</span>
      <MuteButton />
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
        <div className="min-w-0 pt-5">
          <p className="t-display text-[30px] leading-[1.02] sm:text-[34px]" style={{ textWrap: 'balance' }}>
            {day.prompt}
          </p>
          <PromptCredit day={day} />
        </div>
      </div>
      <p className="t-type mt-4 text-[13px]" style={{ color: 'var(--stamp)' }}>
        Don’t type {L}. Don’t stop for 5 seconds.
      </p>
      <p className="t-type mt-1 text-[12px] muted">Typed by hand only: paste and voice typing don’t count.</p>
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
      {init && <PromptCard init={init} isMod={init.isMod} />}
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
      <p className="t-type text-[12px] muted">{hardcore ? 'Hardcore on: no backspace, and words blur after 2 seconds.' : 'Hardcore: no backspace, and words blur after 2 seconds. Earns a skull.'}</p>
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
    <ReplayContext.Provider value={setReplay}>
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
              flagged={runFlagged}
              counted={counted}
              username={username}
              isToday={init?.isToday ?? true}
              week={init?.week ?? null}
              onShare={() => setCommentKind('piece')}
              onSharePractice={runPractice && run && !practiceShared ? () => setCommentKind('practice') : null}
              onPin={() => {
                setPinFromStory(true);
                setStory(false);
              }}
              onLogin={login}
              onPractice={startPractice}
              onToday={!(init?.isToday ?? true) && init?.todayPostId ? () => openPost(init.todayPostId!) : null}
              onDone={() => {
                setStory(false);
                scrollRef.current?.scrollTo({ top: 0 });
              }}
            />
          </div>
        )}

        {tab === 'write' && !writing && run && !story && (
          <div className="mx-auto max-w-[720px] pb-6">
            {init && (init.promptInvite || init.tomorrowPrompt) && (
              <div className="px-5 pt-4 sm:px-8">
                <PromptCard init={init} isMod={init.isMod} />
              </div>
            )}
            <Result
              flagged={runFlagged}
              openPinPreview={pinFromStory}
              collection={init?.collection ?? []}
              day={day}
              // the official run stays the headline; a practice run after it is a secondary row
              run={officialAfterPractice ? fromMine(counted!) : run}
              practiceRun={officialAfterPractice ? run : null}
              onWatchPractice={officialAfterPractice && tape ? () => setReplay({ kind: 'local', username: username ?? 'you', ...tape }) : null}
              username={username}
              practice={runPractice && !counted}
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
              onReplay={
                tape && !officialAfterPractice
                  ? () => setReplay({ kind: 'local', username: username ?? 'you', ...tape })
                  : counted?.replay && username
                    ? () => setReplay({ kind: 'fetch', id: 'me', username })
                    : null
              }
            />
            {yday && (
              <div className="mt-6 px-4 sm:px-6">
                <YesterdayRibbon y={yday} onOpen={openPost} />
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
              yesterday={yday ? <YesterdayRibbon y={yday} onOpen={openPost} /> : null}
              onWrite={() => (counted ? startPractice() : setTab('write'))}
              canWrite={!counted || counted.outcome !== 'survived'}
            />
          </div>
        )}
        {tab === 'graveyard' && (
          <div className="mx-auto flex max-w-[720px] flex-col gap-4 px-4 pb-6 pt-4 sm:px-6">
            <Graveyard letter={day.letter} isToday={init?.isToday ?? true} mine={counted} />
            {yday && <YesterdayRibbon y={yday} onOpen={openPost} />}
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
          practice={practiceShare}
          streak={init?.player?.streak ?? null}
          onCancel={() => setCommentKind(null)}
          onPost={postComment}
        />
      )}
      {replay && <Replay src={replay} letter={day.letter} onClose={() => setReplay(null)} />}
    </div>
    </ReplayContext.Provider>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
