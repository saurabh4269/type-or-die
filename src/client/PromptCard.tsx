import { context } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type { InitResponse, PromptResponse } from '../shared/api';
import { dayFor, type Day } from '../shared/day';
import { api, ApiError } from './lib';
import { cleanPrompt } from '../shared/prompt';
import { maskProfanity } from '../shared/text';

/** This post's day, with the community prompt the post was created with (postData), if any. */
export const dayOfPost = (
  dayKey: string
): Day & { promptBy?: string; promptFrom?: number } => {
  const day = dayFor(dayKey);
  const data = context?.postData as
    | {
        dayKey?: unknown;
        prompt?: unknown;
        promptBy?: unknown;
        promptFrom?: unknown;
      }
    | undefined;
  if (
    data?.dayKey === dayKey &&
    typeof data.prompt === 'string' &&
    typeof data.promptBy === 'string'
  )
    return {
      ...day,
      prompt: data.prompt,
      promptBy: data.promptBy,
      ...(typeof data.promptFrom === 'number'
        ? { promptFrom: data.promptFrom }
        : {}),
    };
  return day;
};

/** "Prompt by u/name, top writer of No. N" under a community prompt. */
export const PromptCredit = ({ day }: { day: ReturnType<typeof dayOfPost> }) =>
  day.promptBy ? (
    <p className="t-type mt-1 text-[12px] muted">
      Prompt by u/{day.promptBy}
      {day.promptFrom ? `, top writer of No. ${day.promptFrom}` : ''}
    </p>
  ) : null;

const left = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};

/** Yesterday's top writer writes tomorrow's prompt. Everyone else sees who is writing it. */
export const PromptCard = ({
  init,
  isMod,
}: {
  init: InitResponse;
  isMod: boolean;
}) => {
  const inv = init.promptInvite ?? null;
  const tom = init.tomorrowPrompt ?? null;
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(inv?.set ?? null);
  const [removed, setRemoved] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);

  if (removed)
    return (
      <p className="t-type text-[12px] muted">
        Removed. Tomorrow uses the game’s own prompt.
      </p>
    );

  // moderators see a player-written prompt for tomorrow and can remove it
  const modRow =
    isMod && tom?.text ? (
      <p className="t-type text-[12px] muted">
        Mod: tomorrow’s prompt by u/{tom.username}: “{tom.text}”{' '}
        <button
          type="button"
          className="link"
          onClick={() => {
            if (
              !window.confirm(
                'Remove it? Tomorrow falls back to the game’s own prompt.'
              )
            )
              return;
            api<PromptResponse>('/api/prompt/remove', {})
              .then(() => setRemoved(true))
              .catch(() => setErr('Could not remove it.'));
          }}
        >
          Remove
        </button>
      </p>
    ) : null;

  if (!inv || inv.removed) {
    if (!tom) return modRow;
    return (
      <div className="flex flex-col gap-1">
        <p className="t-type text-[12px] muted">
          Tomorrow’s prompt (No. {tom.forNumber}) is written by u/{tom.username}
          , top writer of No. {tom.fromNumber}. Top today and you write the next
          one.
        </p>
        {modRow}
      </div>
    );
  }

  const forL = inv.forLetter.toUpperCase();
  if (done)
    return (
      <div className="card p-4">
        <p className="eyebrow" style={{ color: 'var(--stamp)' }}>
          Your prompt is in
        </p>
        <p className="t-display mt-1 text-[22px] leading-tight">“{done}”</p>
        <p className="t-type mt-2 text-[12px] muted">
          It goes up on No. {inv.forNumber} (no {forL}) at midnight UTC,
          credited to you. Moderators can still remove it.
        </p>
      </div>
    );
  if (now >= inv.closesAt) return null;

  const submit = () => {
    setBusy(true);
    setErr(null);
    api<PromptResponse>('/api/prompt', { text })
      .then((r) => {
        setDone(r.text);
        setPreview(false);
      })
      .catch((e: unknown) =>
        setErr(
          e instanceof ApiError ? e.message : 'Could not save it. Try again.'
        )
      )
      .finally(() => setBusy(false));
  };
  const n = text.trim().length;
  const tidy = cleanPrompt(text, maskProfanity);

  return (
    <div className="card p-4">
      <p className="eyebrow" style={{ color: 'var(--stamp)' }}>
        You were the top writer of No. {inv.fromNumber}
      </p>
      <p className="t-display mt-1 text-[24px] leading-tight">
        Write tomorrow’s prompt.
      </p>
      <p className="t-type mt-1 text-[12px] muted">
        Everyone writes it on No. {inv.forNumber}, where the banned letter is{' '}
        {forL}. Closes in {left(inv.closesAt - now)}; if you skip it, the game
        picks one.
      </p>
      {!preview ? (
        <>
          <textarea
            className="mt-3 w-full rounded border p-2 text-[16px]"
            style={{
              borderColor: 'var(--line)',
              background: 'var(--paper)',
              color: 'var(--ink)',
            }}
            rows={2}
            maxLength={110}
            placeholder="e.g. Apologise to a houseplant you forgot to water."
            value={text}
            onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="t-type text-[12px] muted">
              {n}/110 · no links, keep it clean
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={n < 10}
              onClick={() => {
                if (tidy.ok) {
                  setErr(null);
                  setPreview(true);
                } else setErr(tidy.reason);
              }}
            >
              Preview
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="t-type mt-3 text-[12px] muted">
            The post title will read:
          </p>
          <p className="mt-1 text-[15px] leading-snug">
            Type or Die No. {inv.forNumber}: keep typing for 60 seconds. Today’s
            twist: no letter {forL}. “{tidy.ok ? tidy.text : text.trim()}”
            (prompt by you)
          </p>
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              className="btn btn-stamp"
              disabled={busy}
              onClick={submit}
            >
              {busy ? 'Saving…' : 'Use this prompt'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => setPreview(false)}
            >
              Edit
            </button>
          </div>
        </>
      )}
      {err && (
        <p className="mt-2 text-[14px]" style={{ color: 'var(--stamp)' }}>
          {err}
        </p>
      )}
      {modRow}
    </div>
  );
};
