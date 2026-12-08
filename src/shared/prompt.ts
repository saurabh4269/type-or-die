/** A player-written prompt goes into a post title: keep it short, clean and link-free. */
export const MIN_PROMPT = 10;
export const MAX_PROMPT = 110;

/** `mask` is maskProfanity (src/shared/text.ts), passed in so this file has no imports. */
export const cleanPrompt = (
  raw: unknown,
  mask: (t: string) => string
): { ok: true; text: string } | { ok: false; reason: string } => {
  if (typeof raw !== 'string')
    return { ok: false, reason: 'Write a prompt first.' };
  let text = raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“]+|["”]+$/g, '');
  if (text.length < MIN_PROMPT)
    return { ok: false, reason: `At least ${MIN_PROMPT} characters.` };
  if (text.length > MAX_PROMPT)
    return { ok: false, reason: `At most ${MAX_PROMPT} characters.` };
  if (/https?:|www\.|\.(com|net|org|io|gg|ly)\b/i.test(text))
    return { ok: false, reason: 'No links, please.' };
  if (/(^|\s)\/?u\/\w/i.test(text))
    return { ok: false, reason: 'No username mentions, please.' };
  if (mask(text) !== text)
    return { ok: false, reason: 'Keep it clean: it goes in the post title.' };
  if (!/[.!?…]$/.test(text)) text += '.';
  return { ok: true, text: text.charAt(0).toUpperCase() + text.slice(1) };
};
