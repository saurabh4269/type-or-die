import { useEffect, useState } from 'react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import type { GraveyardResponse, Piece, WallResponse, Yesterday } from '../shared/api';
import { prettyDay } from '../shared/day';
import { api } from './lib';
import { DotsIcon, HeartIcon, SkullIcon, Spinner, TombIcon, BannedStamp } from './ui';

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
    <article className="card relative px-4 pb-3 pt-4" style={piece.hidden ? { opacity: 0.6, outline: '2px dashed var(--stamp)' } : undefined}>
      <p className="t-serif whitespace-pre-wrap text-[16px] leading-relaxed">{piece.text.trim()}</p>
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

export const Wall = ({
  loggedIn,
  isMod,
  at,
  letter,
  isToday,
}: {
  loggedIn: boolean;
  isMod: boolean;
  at: number;
  letter: string;
  isToday: boolean;
}) => {
  const [sort, setSort] = useState<'hearts' | 'new'>('hearts');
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
          <h2 className="t-serif text-[28px] italic leading-none" style={{ color: 'var(--paper)' }}>
            The Wall
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: 'rgba(244,236,220,.7)' }}>
            {isToday ? 'Today’s survivors.' : 'This page’s survivors.'} Sixty seconds each, not one {letter.toUpperCase()}.
          </p>
        </div>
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
                background: sort === s ? 'var(--paper)' : 'transparent',
                color: sort === s ? 'var(--ink)' : 'rgba(244,236,220,.75)',
              }}
            >
              {s === 'hearts' ? 'Most loved' : 'Newest'}
            </button>
          ))}
        </div>
      </header>
      {error && <p style={{ color: 'var(--paper)' }}>{error}</p>}
      {!data && !error && (
        <p className="t-type" style={{ color: 'var(--paper)' }}>
          Reading the Wall <Spinner />
        </p>
      )}
      {data && data.pieces.length === 0 && (
        <div className="card px-5 py-8 text-center">
          <p className="t-serif text-lg italic">No survivors yet.</p>
          <p className="muted mt-1 text-[14px]">The Wall is waiting for its first piece. Survive 60 seconds and pin yours.</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {data?.pieces.map((p) => (
          <PieceCard key={p.id} piece={p} loggedIn={loggedIn} isMod={isMod} at={at} onChange={(np) => update(p.id, np)} />
        ))}
      </div>
    </section>
  );
};

const BUCKET_LABELS = ['0', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const Graveyard = ({ letter, isToday }: { letter: string; isToday: boolean }) => {
  const [data, setData] = useState<GraveyardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<GraveyardResponse>('/api/graveyard')
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load the Graveyard.'));
  }, []);

  const deaths = data ? data.stats.letterDeaths + data.stats.silenceDeaths : 0;
  const max = data ? Math.max(1, ...data.hist) : 1;

  return (
    <section aria-label="The Graveyard">
      <h2 className="t-serif text-[28px] italic leading-none" style={{ color: 'var(--paper)' }}>
        The Graveyard
      </h2>
      <p className="mt-1 text-[13px]" style={{ color: 'rgba(244,236,220,.7)' }}>
        The words that killed us {isToday ? 'today' : 'on this page'}. Every number here is a real run.
      </p>
      {error && <p style={{ color: 'var(--paper)' }}>{error}</p>}
      {!data && !error && (
        <p className="t-type mt-3" style={{ color: 'var(--paper)' }}>
          Counting the fallen <Spinner />
        </p>
      )}
      {data && data.stats.played === 0 && (
        <div className="card mt-3 px-5 py-8 text-center">
          <p className="t-serif text-lg italic">No one has died yet.</p>
          <p className="muted mt-1 text-[14px]">Give it time.</p>
        </div>
      )}
      {data && data.stats.played > 0 && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="card px-5 py-4">
            <p className="smallcaps">Deadliest words</p>
            {data.fatal.length === 0 ? (
              <p className="muted mt-2 text-[14px]">Nobody has typed the {letter.toUpperCase()} yet. Everyone who died stopped typing.</p>
            ) : (
              <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {data.fatal.map((f, i) => (
                  <li
                    key={f.word}
                    className="paper-flat flex items-center gap-2 rounded-t-[40px] px-3 pb-2 pt-3"
                    style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)` }}
                  >
                    <span className="muted">
                      <TombIcon />
                    </span>
                    <span className="min-w-0">
                      <span className="t-serif block truncate text-[18px] italic">{f.word}</span>
                      <span className="muted block text-[12px]">killed {f.count}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card px-5 py-4">
            <p className="smallcaps">When people died (n = {data.stats.played})</p>
            <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label="Deaths by time, five-second buckets">
              {data.hist.map((v, i) => (
                <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1" title={i === 12 ? `${v} survived` : `${v} died ${BUCKET_LABELS[i]}–${Number(BUCKET_LABELS[i]) + 5}s`}>
                  <span className="t-type text-[10px] muted">{v || ''}</span>
                  <div
                    style={{
                      height: `${(v / max) * 80}px`,
                      minHeight: v ? 3 : 1,
                      width: '100%',
                      background: i === 12 ? 'var(--good)' : 'var(--ink)',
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
                  {i === 12 ? '60' : i % 2 === 0 ? `${BUCKET_LABELS[i]}` : ''}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[14px]">
              {deaths} died: <b>{data.stats.letterDeaths}</b> typed the {letter.toUpperCase()}, <b>{data.stats.silenceDeaths}</b> stopped typing.{' '}
              <b style={{ color: 'var(--good)' }}>{data.stats.survived}</b> survived.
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
        <BannedStamp letter={y.letter} size={40} rot={-6} />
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
          <blockquote className="t-serif mt-1 text-[15px] italic leading-relaxed">“{y.wordsmith.excerpt}”</blockquote>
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
        <button type="button" className="link mt-2 text-[13px]" onClick={() => onOpen(y.postId!)}>
          Open yesterday’s page →
        </button>
      )}
    </section>
  );
};

