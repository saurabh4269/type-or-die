// Word recognition, shared by the client (live ink + score) and the server (re-scoring).
// Dictionary: ENABLE (public domain) + data/supplement.txt, packed by tools/pack-dict.mjs.

export type Dictionary = Set<string>;

/** Unpacks the prefix-compressed list (see tools/pack-dict.mjs). */
export const unpackDictionary = (packed: string): Dictionary => {
  const set = new Set<string>();
  let prev = '';
  let i = 0;
  while (i < packed.length) {
    const shared = packed.charCodeAt(i) - 48;
    i++;
    let j = i;
    while (j < packed.length && packed.charCodeAt(j) >= 97) j++;
    const word = prev.slice(0, shared) + packed.slice(i, j);
    set.add(word);
    prev = word;
    i = j;
  }
  return set;
};

export type Token = {
  start: number;
  end: number;
  /** lowercase, apostrophes normalised */
  norm: string;
};

const TOKEN_RE = /[A-Za-z'’]+/g;

export const tokenize = (text: string): Token[] => {
  const out: Token[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    let start = m.index ?? 0;
    let raw = m[0];
    // trim leading/trailing apostrophes (quotes) off the token
    while (raw.length && (raw[0] === "'" || raw[0] === '’')) {
      raw = raw.slice(1);
      start++;
    }
    while (raw.length && (raw.endsWith("'") || raw.endsWith('’'))) raw = raw.slice(0, -1);
    if (!raw) continue;
    out.push({ start, end: start + raw.length, norm: raw.toLowerCase().replace(/’/g, "'") });
  }
  return out;
};

export const isWord = (dict: Dictionary, norm: string): boolean => {
  if (dict.has(norm)) return true;
  if (!norm.includes("'")) return false;
  if (dict.has(norm.replace(/'/g, ''))) return true; // don't -> dont
  if (norm.endsWith("'s") && dict.has(norm.slice(0, -2))) return true; // cat's -> cat
  if (norm.endsWith("s'") && dict.has(norm.slice(0, -1))) return true;
  return false;
};

/** The canonical form used for "already used" checks. */
export const canonical = (norm: string): string => norm.replace(/'/g, '');

export type Scored = {
  score: number;
  /** total recognised words incl. repeats */
  realWords: number;
  /** all tokens */
  tokens: number;
};

/**
 * Score = number of unique real words. `excludeFrom` drops any token that
 * touches or follows that index (the fatal word on a banned-letter death).
 */
export const scoreText = (dict: Dictionary, text: string, excludeFrom = Infinity): Scored => {
  const seen = new Set<string>();
  let realWords = 0;
  const toks = tokenize(text);
  for (const t of toks) {
    if (t.end > excludeFrom) continue;
    if (!isWord(dict, t.norm)) continue;
    realWords++;
    seen.add(canonical(t.norm));
  }
  return { score: seen.size, realWords, tokens: toks.length };
};

/** The token that contains a given index (for the fatal word). */
export const tokenAt = (text: string, index: number): Token | null => {
  for (const t of tokenize(text)) if (index >= t.start && index < t.end) return t;
  return null;
};

/** The last sentence before `index` (inclusive of the fatal word), for "famous last words". */
export const lastWords = (text: string, index: number = text.length): { text: string; offset: number } => {
  const tok = tokenAt(text, Math.min(index, text.length - 1));
  const end = tok ? tok.end : Math.min(text.length, index + 1);
  const before = text.slice(0, end);
  // walk back to the previous sentence end, but keep at least ~6 words of context
  let start = 0;
  const re = /[.!?\n]+\s*/g;
  for (const m of before.matchAll(re)) {
    const after = (m.index ?? 0) + m[0].length;
    if (after < end - 1) start = after;
  }
  if (end - start < 30) {
    // too short; take ~90 chars back to a word boundary
    start = Math.max(0, end - 90);
    const sp = text.indexOf(' ', start);
    if (start > 0 && sp > -1 && sp < end) start = sp + 1;
  }
  if (end - start > 160) {
    start = end - 160;
    const sp = text.indexOf(' ', start);
    if (sp > -1 && sp < end) start = sp + 1;
  }
  return { text: text.slice(start, end), offset: start };
};

/** Index of the first character whose base letter is the banned one (é counts as e), or -1. */
export const findBanned = (text: string, letter: string): number => {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch.toLowerCase() === letter) return i;
    if (ch.charCodeAt(0) > 127) {
      const base = ch.normalize('NFD')[0]?.toLowerCase();
      if (base === letter) return i;
    }
  }
  return -1;
};
