import { useContext, useEffect, useState, type ReactNode } from 'react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import type { GraveyardResponse, MyResult, Piece, SharedLine, WallResponse, Yesterday } from '../shared/api';
import { prettyDay } from '../shared/day';
import { api, openComment, ReplayContext } from './lib';
import { Tombstone } from './Matchbook';
import { fmtClock } from '../shared/day';
import { BannedStamp, BurntPile, DotsIcon, HeartIcon, SkullIcon, Spinner } from './ui';

const toast = (text: string) => {
  try {
    showToast(text);
  } catch {
    // outside Reddit
  }
};

const login = () => {
  try {
    showLoginPrompt();
  } catch {
    toast('Log in to Reddit first.');
  }
};

const ago = (ts: number, at: number): string => {
  const m = Math.max(0, Math.round((at - ts) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return `${h}h ago`;
};

const TILTS = [-1.2, 0.8, -0.5, 1.1, -0.9];

const PieceCard = ({
  piece,
  loggedIn,
  isMod,
  at,
  onChange,
}: {
  piece: Piece;
  loggedIn: boolean;
  isMod: boolean;
  at: number;
  onChange: (p: Piece | null) => void;
}) => {
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const openReplay = useContext(ReplayContext);

  const heart = () => {
    if (!loggedIn) return login();
    if (piece.mine) return toast('That one’s yours.');
    const optimistic = { ...piece, hearted: !piece.hearted, hearts: piece.hearts + (piece.hearted ? -1 : 1) };
    onChange(optimistic);
    api<{ hearted: boolean; hearts: number }>('/api/wall/heart', { id: piece.id })
      .then((r) => onChange({ ...optimistic, hearted: r.hearted, hearts: r.hearts }))
      .catch((e: unknown) => {
        onChange(piece);
        toast(e instanceof Error ? e.message : 'Could not heart that.');
      });
  };

  const report = () => {
    setMenu(false);
    if (!loggedIn) return login();
    setBusy(true);
    api('/api/wall/report', { id: piece.id })
      .then(() => toast('Reported. Moderators will take a look.'))
      .catch((e: unknown) => toast(e instanceof Error ? e.message : 'Could not report.'))
      .finally(() => setBusy(false));
  };

  const moderate = (action: 'remove' | 'approve') => {
    setMenu(false);
    setBusy(true);
    api('/api/wall/moderate', { id: piece.id, action })
      .then(() => {
        toast(action === 'remove' ? 'Removed from the Wall.' : 'Approved.');
        onChange(action === 'remove' ? null : { ...piece, hidden: false, reports: 0 });
      })
      .catch((e: unknown) => toast(e instanceof Error ? e.message : 'Failed.'))
      .finally(() => setBusy(false));
  };

  return (
    <article
      className="scrap"
      style={{
        transform: `rotate(${TILTS[[...piece.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TILTS.length]}deg)`,
        ...(piece.hidden ? { opacity: 0.6, outline: '2px dashed var(--stamp)' } : {}),
      }}
    >
      <span className="scrap-pin" aria-hidden="true" />
      <p className="typeset">{piece.text.trim()}</p>
      <div className="mt-3 flex items-end gap-2 text-[13px]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="t-type truncate font-bold">u/{piece.username}</span>
            {piece.hardcore && (
              <span style={{ color: 'var(--stamp)' }} title="Hardcore: no backspace, blurred words">
                <SkullIcon size={15} />
              </span>
            )}
            {piece.mine && (
              <span className="smallcaps" style={{ color: 'var(--stamp)' }}>
                yours
              </span>
            )}
          </div>
          <span className="muted">
            {piece.score} words · {ago(piece.ts, at)}
          </span>
        </div>
        {piece.replay && (
          <button type="button" className="replay-btn" onClick={() => openReplay({ kind: 'fetch', id: piece.id, username: piece.username })} aria-label={`Replay u/${piece.username}'s run`}>
            ▶ Replay
          </button>
        )}
        <button
          type="button"
          onClick={heart}
          className="flex items-center gap-1 rounded px-2 py-1"
          aria-pressed={piece.hearted}
          aria-label={piece.hearted ? 'Remove heart' : 'Give a heart'}
          style={{ color: piece.hearted ? 'var(--stamp)' : 'var(--ink)', background: 'transparent', border: 0 }}
        >
          <HeartIcon filled={piece.hearted} />
          <span className="t-type font-bold">{piece.hearts}</span>
        </button>
        <button
          type="button"
          className="rounded px-1 py-1"
          style={{ background: 'transparent', border: 0 }}
          aria-label="More"
          aria-expanded={menu}
          onClick={() => setMenu((m) => !m)}
          disabled={busy}
        >
          <DotsIcon />
        </button>
      </div>
      {isMod && (piece.reports ?? 0) > 0 && (
        <p className="smallcaps mt-1" style={{ color: 'var(--stamp)' }}>
          {piece.reports} report{piece.reports === 1 ? '' : 's'}
          {piece.hidden ? ' · hidden' : ''}
        </p>
      )}
      {menu && (
        <div className="card absolute bottom-10 right-3 z-20 flex flex-col py-1 text-[14px]" role="menu">
          {!piece.mine && (
            <button type="button" role="menuitem" className="px-4 py-2 text-left" style={{ background: 'transparent', border: 0 }} onClick={report}>
              Report
            </button>
          )}
          {isMod && (
            <>
              <button type="button" role="menuitem" className="px-4 py-2 text-left" style={{ background: 'transparent', border: 0, color: 'var(--stamp)' }} onClick={() => moderate('remove')}>
                Remove (mod)
              </button>
              {piece.hidden && (
                <button type="button" role="menuitem" className="px-4 py-2 text-left" style={{ background: 'transparent', border: 0 }} onClick={() => moderate('approve')}>
                  Approve (mod)
                </button>
              )}
            </>
          )}
          {piece.mine && !isMod && <span className="muted px-4 py-2">Your piece</span>}
        </div>
      )}
    </article>
  );
};

/** The fatal letter, underlined in red, at the end of a shared last line. */
const FatalLine = ({ line, letter, died }: { line: string; letter: string; died: boolean }) => {
  const i = died ? line.toLowerCase().lastIndexOf(letter.toLowerCase()) : -1;
  if (i < 0) return <>{line}</>;
  return (
    <>
      {line.slice(0, i)}
      <span className="fatal">{line[i]}</span>
      {line.slice(i + 1)}
    </>
  );
};

/** Last words players chose to post as comments on this post (real comments, read back). */
export const SharedLines = ({ lines, letter, title }: { lines: SharedLine[]; letter: string; title: string }) => {
  const openReplay = useContext(ReplayContext);
  return (
  <div className="scrap" style={{ transform: 'rotate(-0.6deg)' }}>
    <span className="scrap-pin" aria-hidden="true" />
    <p className="smallcaps">{title}</p>
    <ul className="mt-2 flex flex-col gap-3">
      {lines.map((l) => (
        <li key={l.permalink} className="flex items-start gap-3">
          <Tombstone word={l.word ?? 'silence'} width={58} />
          <div className="min-w-0 flex-1">
          <p className="shared-line t-serif text-[19px] leading-snug">
            <FatalLine line={l.line.startsWith('…') ? l.line : `…${l.line}`} letter={letter} died={Boolean(l.word)} />
          </p>
          <p className="t-type mt-1 flex flex-wrap items-center gap-x-2 text-[12px] muted">
            <span>
              u/{l.username} · {l.word ? `typed the ${letter.toUpperCase()} at ${l.at}` : `went quiet at ${l.at}`}
            </span>
            <button type="button" className="link" onClick={() => openComment(l.permalink)}>
              Read the comment
            </button>
            {l.replay && (
              <button type="button" className="replay-btn" onClick={() => openReplay({ kind: 'fetch', id: l.replay!, username: l.username })} aria-label={`Replay u/${l.username}'s run`}>
                ▶ Replay
              </button>
            )}
          </p>
          </div>
        </li>
      ))}
    </ul>
  </div>
  );
};

const useShared = () => {
  const [shared, setShared] = useState<SharedLine[] | null>(null);
  useEffect(() => {
    api<GraveyardResponse>('/api/graveyard')
      .then((r) => setShared(r.shared ?? []))
      .catch(() => setShared([]));
  }, []);
  return shared;
};

export const Wall = ({
  loggedIn,
  isMod,
  at,
  letter,
  isToday,
  yesterday,
  onWrite,
  canWrite,
}: {
  loggedIn: boolean;
  isMod: boolean;
  at: number;
  letter: string;
  isToday: boolean;
  /** yesterday's ribbon: leads a quiet Wall, follows a busy one */
  yesterday?: ReactNode;
  /** the empty Wall's next step */
  onWrite: () => void;
  canWrite: boolean;
}) => {
  const [sort, setSort] = useState<'hearts' | 'new'>('hearts');
  const shared = useShared();
  const [data, setData] = useState<WallResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api<WallResponse>(`/api/wall?sort=${sort}`)
      .then((r) => live && setData(r))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load the Wall.'));
    return () => {
      live = false;
    };
  }, [sort]);

  const update = (id: string, p: Piece | null) =>
    setData((d) =>
      d ? { ...d, pieces: p ? d.pieces.map((x) => (x.id === id ? p : x)) : d.pieces.filter((x) => x.id !== id) } : d
    );

  return (
    <section aria-label="The Wall">
      <header className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="t-display text-[40px] leading-none">
            The Wall
          </h2>
          <p className="muted mt-1 text-[14px]">
            {data && data.pieces.length === 0
              ? `Survive 60 seconds without a ${letter.toUpperCase()} to pin your page here.`
              : `${isToday ? 'Today’s survivors.' : 'This page’s survivors.'} Not one ${letter.toUpperCase()}.`}
          </p>
        </div>
        {data && data.pieces.length >= 2 && (
        <div className="flex gap-1 text-[13px]" role="tablist" aria-label="Sort">
          {(['hearts', 'new'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={sort === s}
              onClick={() => setSort(s)}
              className="whitespace-nowrap rounded px-2 py-1"
              style={{
                border: 0,
                background: sort === s ? 'var(--ink)' : 'transparent',
                color: sort === s ? 'var(--paper)' : 'var(--ink)',
                boxShadow: sort === s ? undefined : 'inset 0 0 0 1px var(--hair)',
              }}
            >
              {s === 'hearts' ? 'Most loved' : 'Newest'}
            </button>
          ))}
        </div>
        )}
      </header>
      {data && data.pieces.length < 2 && (
        <div className="mb-3 flex flex-col gap-3">
          {yesterday}
          {shared && shared.length > 0 && (
            <SharedLines lines={shared} letter={letter} title={isToday ? 'Famous last words, shared today' : 'Famous last words, shared on this page'} />
          )}
        </div>
      )}
      {error && <p >{error}</p>}
      {!data && !error && (
        <p className="t-type" >
          Reading the Wall <Spinner />
        </p>
      )}
      {data && data.pieces.length === 0 && (
        <div className="flex items-center gap-4 py-4">
          <svg width="56" height="64" viewBox="0 0 56 64" aria-hidden="true">
            <rect x="6" y="10" width="44" height="50" rx="2" fill="none" stroke="var(--spent)" strokeWidth="1.5" strokeDasharray="4 4" transform="rotate(-3 28 35)" />
            <circle cx="28" cy="10" r="6" fill="var(--stamp)" />
          </svg>
          <div>
            <p className="t-display text-[24px] leading-tight">No pages pinned yet.</p>
            <p className="t-type mt-1 text-[13px] muted">Survive 60 seconds to be the first page pinned here.</p>
            {canWrite && (
              <button type="button" className="btn btn-stamp mt-3" onClick={onWrite}>
                Start typing →
              </button>
            )}
          </div>
        </div>
      )}
      {data && data.pieces.length > 0 && canWrite && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded border border-dashed px-3 py-2" style={{ borderColor: 'var(--stamp)' }}>
          <p className="t-type text-[13px]">Survive 60 seconds to pin yours.</p>
          <button type="button" className="btn btn-stamp shrink-0" onClick={onWrite}>
            Start typing →
          </button>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {data?.pieces.map((p) => (
          <PieceCard key={p.id} piece={p} loggedIn={loggedIn} isMod={isMod} at={at} onChange={(np) => update(p.id, np)} />
        ))}
      </div>
      {data && data.pieces.length >= 2 && yesterday ? <div className="mt-4">{yesterday}</div> : null}
    </section>
  );
};

const BUCKET_LABELS = ['0', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const Graveyard = ({ letter, isToday, mine }: { letter: string; isToday: boolean; mine: MyResult | null }) => {
  const [data, setData] = useState<GraveyardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<GraveyardResponse>('/api/graveyard')
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load the Graveyard.'));
  }, []);

  const max = data ? Math.max(1, ...data.hist) : 1;

  return (
    <section aria-label="The Graveyard">
      <h2 className="t-display text-[40px] leading-none">
        The Graveyard
      </h2>
      <p className="muted mt-1 text-[14px]">
        The words that killed us {isToday ? 'today' : 'on this page'}.
      </p>
      {mine && mine.outcome !== 'survived' && (
        <div className="mt-3 flex items-center gap-4">
          <Tombstone word={mine.outcome === 'letter' ? (mine.fatalWord ?? letter) : 'silence'} width={132} />
          <div className="min-w-0 flex-1">
            <p className="smallcaps">Here lies your page</p>
            <p className="t-display mt-1 text-[26px] leading-tight">
              {mine.outcome === 'letter' ? `Killed by “${mine.fatalWord ?? letter}”` : 'Went quiet'} at {fmtClock(mine.seconds)}.
            </p>
          </div>
        </div>
      )}
      {error && <p >{error}</p>}
      {!data && !error && (
        <p className="t-type mt-3" >
          Counting the fallen <Spinner />
        </p>
      )}
      {data && data.stats.played === 0 && (
        <div className="mt-3 flex items-center gap-4 py-4">
          <BurntPile words={[{ word: '…', count: 1 }]} />
          <p className="t-display text-[24px] leading-tight">Nobody has burned yet.</p>
        </div>
      )}
      {data && data.stats.played > 0 && (
        <div className="mt-3 flex flex-col gap-3">
          {data.shared?.length > 0 && <SharedLines lines={data.shared} letter={letter} title="Last lines, shared by their writers" />}
          <div className="py-2">
            <p className="smallcaps mb-3">The pile</p>
            {data.fatal.length === 0 ? (
              <p className="t-type text-[13px] muted">No {letter.toUpperCase()} typed yet. Everyone who died went quiet.</p>
            ) : (
              <BurntPile words={data.fatal} />
            )}
          </div>

          <div className="card px-5 py-4">
            <p className="smallcaps">When people died (n = {data.stats.played})</p>
            <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label="Deaths by time, five-second buckets">
              {data.hist.map((v, i) => (
                <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1" title={i === 12 ? `${v} survived` : `${v} died at ${BUCKET_LABELS[i]}–${Number(BUCKET_LABELS[i]) + 4} s`}>
                  <span className="t-type text-[10px] muted">{v || ''}</span>
                  <div
                    style={{
                      height: `${(v / max) * 80}px`,
                      minHeight: v ? 3 : 1,
                      width: '100%',
                      background: i === 12 ? 'var(--ink)' : 'var(--stamp)',
                      opacity: v ? 1 : 0.15,
                      borderRadius: '2px 2px 0 0',
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-[3px] text-[10px] muted t-type">
              {data.hist.map((_, i) => (
                <span key={i} className="flex-1 text-center">
                  {i === 12 ? 'lived' : i % 2 === 0 ? `${BUCKET_LABELS[i]}s` : ''}
                </span>
              ))}
            </div>
            {data.hist.some((v, i) => i < 12 && v > 0) && (
              <p className="t-type mt-2 text-[12px]">
                {data.hist
                  .map((v, i) => (i < 12 && v > 0 ? `${v} died at ${BUCKET_LABELS[i]}–${Number(BUCKET_LABELS[i]) + 4} s` : null))
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            <p className="mt-3 text-[14px]">
              <b>{data.stats.letterDeaths}</b> typed {letter.toUpperCase()} · <b>{data.stats.silenceDeaths}</b> went quiet · <b>{data.stats.survived}</b> survived
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export const YesterdayRibbon = ({ y, onOpen }: { y: Yesterday; onOpen: (postId: string) => void }) => {
  const s = y.stats;
  const survived = s.played ? Math.round((s.survived / s.played) * 100) : null;
  return (
    <section className="card relative overflow-hidden px-5 py-4" aria-label="Yesterday">
      <div className="flex items-start gap-3">
        <BannedStamp letter={y.letter} size={44} outline />
        <div className="min-w-0 flex-1">
          <p className="smallcaps">Yesterday · No. {y.number} · {prettyDay(y.dayKey)}</p>
          <p className="t-type mt-1 text-[14px]">“{y.prompt}”</p>
          <p className="mt-1 text-[13px] muted">
            {s.played
              ? `${s.played} wrote · ${survived}% survived${s.deadliest ? ` · deadliest: “${s.deadliest.word}”` : ''}`
              : 'Nobody played that page here.'}
          </p>
        </div>
      </div>
      {y.wordsmith && (
        <div className="mt-3">
          <div className="rule mb-3" />
          <p className="smallcaps" style={{ color: 'var(--stamp)' }}>
            Wordsmith of the day
          </p>
          <blockquote className="t-serif mt-1 text-[16px] italic leading-relaxed">“{y.wordsmith.excerpt}”</blockquote>
          <p className="mt-1 text-[13px]">
            <b className="t-type">u/{y.wordsmith.username}</b>
            <span className="muted">
              {' '}
              · {y.wordsmith.score} words · {y.wordsmith.hearts} ♥
            </span>
          </p>
        </div>
      )}
      {y.postId && (
        <button type="button" className="link mt-3 min-h-[32px] text-[15px]" onClick={() => onOpen(y.postId!)}>
          Open yesterday’s page →
        </button>
      )}
    </section>
  );
};

