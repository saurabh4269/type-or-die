import { createContext } from 'react';
import { navigateTo } from '@devvit/web/client';
import type { ReplaySource } from './Replay';
import type { ErrorResponse } from '../shared/api';
import { unpackDictionary, type Dictionary } from '../shared/words';
import wordsUrl from '../shared/words.txt?url';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const api = async <T>(path: string, body?: unknown): Promise<T> => {
  const init: RequestInit =
    body === undefined
      ? { method: 'GET' }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(path, init);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data as ErrorResponse | null;
    throw new ApiError(err?.message ?? `HTTP ${res.status}`, res.status);
  }
  return data as T;
};

export const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // storage can be blocked inside the webview; not critical
    }
  },
  del(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

/** Clocks live outside components so handlers stay lint-clean. */
export const clock = (): number => Date.now();
export const now = (): number => performance.now();
export const rand = (): number => Math.random();

let dictPromise: Promise<Dictionary> | null = null;
export const loadDictionary = (): Promise<Dictionary> => {
  dictPromise ??= fetch(wordsUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`dictionary ${r.status}`);
      return r.text();
    })
    .then(unpackDictionary)
    .catch((e: unknown) => {
      dictPromise = null;
      throw e;
    });
  return dictPromise;
};

export const vibrate = (pattern: number | number[]) => {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // unsupported
  }
};

export const reducedMotion = (): boolean => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** "Tomorrow's letter is drawn at midnight UTC (7:00 PM your time)." without revealing it. */
export const tomorrowLine = (): string => {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const local = next.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const hrs = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 3_600_000));
  const mins = Math.max(0, Math.floor(((next.getTime() - now.getTime()) % 3_600_000) / 60_000));
  return `Tomorrow’s letter is drawn at midnight UTC (${local} your time, in ${hrs}h ${mins}m).`;
};

export const openComment = (permalink: string) => {
  const url = permalink.startsWith('http') ? permalink : `https://www.reddit.com${permalink}`;
  try {
    navigateTo(url);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
};

/** Opens the ghost replay player (provided by game.tsx). */
export const ReplayContext = createContext<(src: ReplaySource) => void>(() => undefined);
