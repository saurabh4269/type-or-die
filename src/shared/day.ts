// Daily content: one banned letter + one prompt per UTC day.
// Difficulty follows letter frequency through the week: Monday bans rare letters,
// Sunday bans E. Day No. 1 is Tue 2026-12-01.

const EPOCH_UTC = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;

export const RUN_SECONDS = 60;
export const FUSE_SECONDS = 5;

/** Banned-letter pools by UTC weekday (0 = Sunday). Ordered rare -> common. */
export const WEEK_POOLS: Record<number, string[]> = {
  1: ['z', 'q', 'j', 'x'],
  2: ['k', 'v', 'b'],
  3: ['p', 'y', 'g', 'f', 'w'],
  4: ['m', 'u', 'c', 'l'],
  5: ['d', 'h', 'r'],
  6: ['s', 'n', 'i', 'o', 't', 'a'],
  0: ['e'],
};

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DIFFICULTY: Record<number, string> = {
  1: 'gentle',
  2: 'easy',
  3: 'fair',
  4: 'tricky',
  5: 'hard',
  6: 'brutal',
  0: 'E-day',
};

/** Hand-written prompts: everyday, funny, safe. Used in order, then a seeded shuffle. */
export const PROMPTS: string[] = [
  'Apologise to your houseplant.',
  'Pitch a terrible startup.',
  'Describe your morning to a medieval peasant.',
  'Write a weather report for your brain.',
  'Review the last thing you ate, like a food critic.',
  'Explain the internet to your cat.',
  'Write the first page of your autobiography.',
  'Convince a pigeon to move out of your way.',
  'Leave a voicemail for your future self.',
  'Describe a sandwich as if it were a crime scene.',
  'Write a breakup letter to your alarm clock.',
  'Narrate a nature documentary about your sofa.',
  'Give a pep talk to a nervous potato.',
  'Write the rules of a sport you just invented.',
  'Describe your shoes to someone who has never seen feet.',
  'Write a five-star review of a puddle.',
  'Explain why you were late, and make it heroic.',
  'Write a toast for a pair of socks at their wedding.',
  'Describe the colour blue to a robot.',
  'Write a job advert for a dragon.',
  'Tell a ghost how to haunt your house properly.',
  'Write the instructions on a bottle of bravery.',
  'Describe your fridge like a real estate agent.',
  'Write a eulogy for your phone charger.',
  'Explain your hobby to a very confused grandparent.',
  'Write the speech a goldfish gives at graduation.',
  'Complain to the moon about the noise.',
  'Describe Monday as a person you just met.',
  'Write a postcard from inside a snow globe.',
  'Sell a used cloud.',
  'Write a lullaby for a grumpy volcano.',
  'Describe the perfect nap in great detail.',
  'Write the minutes of a meeting between your socks.',
  'Explain gravity to a toddler who is about to drop toast.',
  'Write a mission briefing for a squirrel.',
  'Describe a traffic jam as an epic battle.',
  'Write a thank-you note to a stranger who held a door.',
  'Plan the worst possible birthday party.',
  'Write a horoscope for a teapot.',
  'Describe your handwriting to a detective.',
  'Invent a new holiday and how to celebrate it.',
  'Write a letter from a lighthouse to the sea.',
  'Explain chess to a dog in the middle of a game.',
  'Describe a rainy afternoon to a desert.',
  'Write the diary of a shopping trolley.',
  'Interview a spoon about its career.',
  'Write an advert for silence.',
  'Describe the sound of your neighbourhood at night.',
  'Write a complaint from a ladder about being stepped on.',
  'Explain why the cat knocked the cup off the table.',
  'Write a travel guide to your own bedroom.',
  'Describe a snowman’s first and last day.',
  'Write a motivational poster for a snail.',
  'Tell the story of a lost sock’s great adventure.',
  'Describe a cup of tea to an alien.',
  'Write a sports commentary of you making breakfast.',
  'Apologise to the last fly you swatted.',
  'Write a recipe for a perfect Sunday.',
  'Describe your town from the view of a seagull.',
  'Write a fan letter to a cloud you saw today.',
  'Explain your job to a knight in armour.',
  'Write a pirate’s grocery list.',
  'Describe what the stairs think of you.',
  'Write an ad for a haunted bicycle.',
  'Give directions to your house using only landmarks of feelings.',
  'Describe a thunderstorm as a rock concert.',
  'Write a warning label for a toddler.',
  'Tell a houseguest about your house’s strange rules.',
  'Describe your dream library.',
  'Write a farewell speech from a melting ice cube.',
];

export type Day = {
  dayKey: string;
  number: number;
  letter: string;
  prompt: string;
  weekday: number;
};

export const dayKeyFor = (date: Date): string => date.toISOString().slice(0, 10);
export const todayKey = (): string => dayKeyFor(new Date());
export const isDayKey = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export const addDays = (dayKey: string, n: number): string => {
  const d = new Date(`${dayKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKeyFor(d);
};

export const dayNumber = (dayKey: string): number =>
  Math.floor((Date.parse(`${dayKey}T00:00:00Z`) - EPOCH_UTC) / DAY_MS) + 1;

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const dayFor = (dayKey: string): Day => {
  const number = dayNumber(dayKey);
  const weekday = new Date(`${dayKey}T00:00:00Z`).getUTCDay();
  const pool = WEEK_POOLS[weekday] ?? ['z'];
  const week = Math.floor(number / 7); // weeks start on Monday (No. 0 = Mon 2026-11-30)
  const letter = pool[((week % pool.length) + pool.length) % pool.length]!;
  const idx = number - 1;
  let prompt: string;
  if (idx >= 0 && idx < PROMPTS.length) {
    prompt = PROMPTS[idx]!;
  } else {
    const cycle = Math.floor(idx / PROMPTS.length);
    prompt = PROMPTS[(hash(`tt:${cycle}:${idx}`) + idx) % PROMPTS.length]!;
  }
  return { dayKey, number, letter, prompt, weekday };
};

/** Monday..Sunday of the week containing dayKey. */
export const weekOf = (dayKey: string): Day[] => {
  const wd = new Date(`${dayKey}T00:00:00Z`).getUTCDay();
  const monday = addDays(dayKey, -((wd + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayFor(addDays(monday, i)));
};

export const prettyDay = (dayKey: string): string =>
  new Date(`${dayKey}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const fmtClock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** One matchbook cover per weekday (index = UTC weekday, 0 = Sunday). Text colour passes AA on each. */
export const COVERS: { name: string; bg: string; ink: string }[] = [
  { name: 'coal', bg: '#27241F', ink: '#F7EFDC' }, // Sun: the E day
  { name: 'navy', bg: '#1E3557', ink: '#F7EFDC' },
  { name: 'oxblood', bg: '#7A2219', ink: '#F7EFDC' },
  { name: 'forest', bg: '#1F4A3A', ink: '#F7EFDC' },
  { name: 'mustard', bg: '#E2A93B', ink: '#27241F' },
  { name: 'plum', bg: '#4B2447', ink: '#F7EFDC' },
  { name: 'teal', bg: '#135459', ink: '#F7EFDC' },
];
export const coverFor = (dayKey: string) => COVERS[new Date(`${dayKey}T00:00:00Z`).getUTCDay()]!;

/** The match strip: the six days before dayKey, dayKey itself, and the day after (hidden if still future). */
export const stripOf = (dayKey: string): Day[] => Array.from({ length: 8 }, (_, i) => dayFor(addDays(dayKey, i - 6)));
