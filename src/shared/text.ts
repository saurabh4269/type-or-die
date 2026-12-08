import type { MyResult } from './api';
import type { Day } from './day';
import { fmtClock } from './day';

export const MAX_TEXT = 1400;

// A deliberately small mask list for the public Wall. Players' own comments are
// their own words and are not altered.
const MASK = [
  'fuck', 'fucking', 'fucker', 'shit', 'shitty', 'bitch', 'cunt', 'dick', 'cock', 'pussy',
  'asshole', 'bastard', 'slut', 'whore', 'fag', 'faggot', 'nigger', 'nigga', 'retard',
  'retarded', 'twat', 'wank', 'wanker', 'spic', 'chink', 'kike', 'tranny',
];
const MASK_RE = new RegExp(`\\b(${MASK.join('|')})\\b`, 'gi');

export const maskProfanity = (text: string): string =>
  text.replace(MASK_RE, (m) => m[0] + '•'.repeat(Math.max(1, m.length - 1)));

export const verdictLine = (day: Day, r: Pick<MyResult, 'outcome' | 'seconds' | 'fatalWord'>): string => {
  const L = day.letter.toUpperCase();
  if (r.outcome === 'survived') return `60 seconds without a single ${L}`;
  if (r.outcome === 'letter') return `Typed the ${L} in “${r.fatalWord ?? '?'}” at ${fmtClock(r.seconds)}`;
  return `Stopped typing at ${fmtClock(r.seconds)}`;
};

export const scoreComment = (day: Day, r: MyResult, streak: number | null): string => {
  const L = day.letter.toUpperCase();
  const head = `Type or Die No. ${day.number} (no ${L}):`;
  const body =
    r.outcome === 'survived'
      ? `survived 60s, ${r.score} words${r.hardcore ? ' 💀 hardcore' : ''}`
      : r.outcome === 'letter'
        ? `${r.score} words, then typed the ${L} in “${r.fatalWord ?? '?'}” at ${fmtClock(r.seconds)}`
        : `${r.score} words, then stopped at ${fmtClock(r.seconds)}`;
  return `${head} ${body}${streak && streak > 1 ? ` · ${streak}-day streak` : ''}`;
};

const quote = (s: string): string =>
  s
    .trim()
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');

export const pieceComment = (day: Day, r: MyResult): string => {
  const L = day.letter.toUpperCase();
  if (r.outcome === 'survived') {
    return `*${day.prompt}* (60 seconds, no ${L}, ${r.score} words)\n\n${quote(r.text)}`;
  }
  const lw = r.lastWords.text;
  const tail = r.outcome === 'letter' ? `typed the ${L} in “${r.fatalWord ?? '?'}” at ${fmtClock(r.seconds)}` : `stopped typing at ${fmtClock(r.seconds)}`;
  return `My famous last words on *${day.prompt}* (no ${L}), ${tail}:\n\n${quote(`…${lw}`)}`;
};
