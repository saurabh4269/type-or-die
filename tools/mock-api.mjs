// Local UI harness: serves dist/client and a tiny in-memory /api/* that mimics the server.
// Usage: node --no-warnings tools/mock-api.mjs [port]   then open http://localhost:5182/
// Query flags on the page URL are forwarded via the Referer: ?seed=1 seeds sample LOCAL-ONLY
// community data for layout checks (never used for screenshots that claim real numbers).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { unpackDictionary, scoreText, findBanned, tokenAt, lastWords } from '../src/shared/words.ts';
import { dayFor, todayKey, addDays, stripOf } from '../src/shared/day.ts';

const root = path.resolve('dist/client');
const port = Number(process.argv[2] ?? 5182);
const dict = unpackDictionary(fs.readFileSync('src/shared/words.txt', 'utf8'));
const day = todayKey();

const state = {
  username: 'demo_writer',
  loggedIn: true,
  mine: null,
  player: null,
  runs: [],
  wall: [],
  hearts: new Set(),
  fatal: new Map(),
  hist: Array(13).fill(0),
  replays: new Map(),
};

const seed = () => {
  const names = ['quill_and_tea', 'mossy_paperclip', 'lipogram_larry', 'night_owl_ink', 'kettlebell_poet'];
  const texts = [
    'Dear fern, I am sorry. I forgot your water for a month and I let my cat chew your tips. You did not deserve that.',
    'My morning: a loud box on the wall sings at six, I drink hot brown water from a mug and stare at a glowing slab.',
    'Okay plant. Look. I know. I know. I will do better. I bought a mister and a tiny hat for you.',
  ];
  texts.forEach((t, i) => state.wall.push({ id: `u${i}`, username: names[i], text: t, score: scoreText(dict, t).score, hardcore: i === 1, hearts: 7 - i * 3, ts: Date.now() - i * 3600e3 }));
  [['the', 9], ['every', 4], ['never', 3], ['here', 2]].forEach(([w, c]) => state.fatal.set(w, c));
  state.hist = [0, 1, 2, 3, 4, 2, 2, 1, 1, 0, 1, 0, 3];
  // a local-only test tape for u0: one key per ~180 ms, with a 3.6 s hesitation after the first sentence
  {
    const t = texts[0];
    const ops = [];
    let at = 0;
    for (let i = 0; i < t.length; i++) {
      const dt = i === 0 ? 0 : t[i - 1] === '.' ? 3600 : 120 + ((i * 53) % 140);
      at += dt;
      if (at > 59000) break;
      ops.push([dt, i, 0, t[i]]);
    }
    state.replays.set('u0', { username: names[0], outcome: 'survived', seconds: 60, hardcore: false, ops });
  }
  state.runs = Array.from({ length: 22 }, (_, i) => ({ score: 10 + i * 2, outcome: i % 5 === 0 ? 'survived' : 'letter' }));
};
if (process.argv.includes('--seed')) seed();

const stats = () => {
  const played = state.runs.length;
  const survived = state.runs.filter((r) => r.outcome === 'survived').length;
  const letter = state.runs.filter((r) => r.outcome === 'letter').length;
  const top = [...state.fatal.entries()].sort((a, b) => b[1] - a[1])[0];
  return { played, survived, letterDeaths: letter, silenceDeaths: played - survived - letter, deadliest: top ? { word: top[0], count: top[1] } : null };
};

const mineView = () => {
  if (!state.mine) return null;
  const comp = (r) => r.score * 10 + (r.outcome === 'survived' ? 1 : 0);
  const of = state.runs.length;
  const below = state.runs.filter((r) => comp(r) < comp(state.mine)).length;
  return { ...state.mine, lastWords: lastWords(state.mine.text, state.mine.fatalIndex ?? state.mine.text.length), rank: of - below, of, percentile: of > 1 ? Math.round((below / (of - 1)) * 100) : null };
};

const json = (res, code, body) => {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
};
const body = (req) => new Promise((r) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => r(b ? JSON.parse(b) : {})); });

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (p.startsWith('/api/')) {
      await new Promise((r) => setTimeout(r, 120)); // a little latency
      if (p === '/api/init') {
        const yd = dayFor(addDays(day, -1));
        // mock collection: two earlier days plus today once played
        const collection = [{ dayKey: addDays(day, -2), outcome: 'survived' }, { dayKey: addDays(day, -1), outcome: 'letter' }, ...(state.mine ? [{ dayKey: day, outcome: state.mine.outcome }] : []), ...(process.argv.includes('--no-art') ? [{ dayKey: addDays(day, 30), outcome: 'survived' }, { dayKey: addDays(day, 31), outcome: 'letter' }] : [])];
        return json(res, 200, {
          collection,
          type: 'init', postId: 't3_mock', dayKey: day, isToday: true, todayPostId: 't3_mock',
          username: state.loggedIn ? state.username : null, isMod: true, stats: stats(), mine: mineView(), player: state.player,
          // mock history: alternating past outcomes, one missed day, so every strip state renders
          week: stripOf(day).map((w, i) => {
            const future = w.dayKey > day;
            const past = w.dayKey < day;
            const outcome = w.dayKey === day ? (state.mine?.outcome ?? null) : past ? [ 'survived', 'letter', null, 'silence', 'survived', 'letter' ][i] ?? null : null;
            return { dayKey: w.dayKey, letter: future ? null : w.letter, outcome, future, noPage: i === 0 };
          }),
          yesterday: { dayKey: yd.dayKey, number: yd.number, letter: yd.letter, prompt: yd.prompt, stats: { played: 0, survived: 0, letterDeaths: 0, silenceDeaths: 0, deadliest: null }, wordsmith: null, postId: null },
        });
      }
      if (p === '/api/start') return json(res, 200, { type: 'start', practice: Boolean(state.mine) });
      if (p === '/api/finish') {
        const b = await body(req);
        const d = dayFor(day);
        const hit = findBanned(b.text, d.letter);
        if (b.outcome === 'letter' ? hit < 0 : hit >= 0) return json(res, 400, { status: 'error', message: 'Banned letter mismatch.' });
        const fi = b.outcome === 'letter' ? hit : null;
        const score = scoreText(dict, b.text, fi ?? Infinity).score;
        const fatalWord = fi !== null ? tokenAt(b.text, fi)?.norm ?? d.letter : null;
        const practice = Boolean(state.mine);
        if (!practice) {
          state.mine = { score, outcome: b.outcome, seconds: b.outcome === 'survived' ? 60 : Math.round(b.seconds * 10) / 10, hardcore: b.hardcore, text: b.text, fatalIndex: fi, fatalWord, pinned: false, commented: false };
          state.runs.push({ score, outcome: b.outcome });
          if (fatalWord) state.fatal.set(fatalWord, (state.fatal.get(fatalWord) ?? 0) + 1);
          state.hist[b.outcome === 'survived' ? 12 : Math.min(11, Math.floor(b.seconds / 5))]++;
          state.player = { streak: 3, best: 5, played: 4, survived: 1 };
          if (Array.isArray(b.keys) && b.keys.length) state.replays.set('me', { username: state.username, outcome: b.outcome, seconds: state.mine.seconds, hardcore: b.hardcore, ops: b.keys });
        }
        if (state.mine) state.mine.replay = state.replays.has('me');
        return json(res, 200, { type: 'finish', practice, mine: mineView(), run: { score, outcome: b.outcome, seconds: b.seconds }, stats: stats(), player: state.player });
      }
      if (p === '/api/wall') {
        const sort = url.searchParams.get('sort');
        const pieces = [...state.wall].sort((a, b) => (sort === 'new' ? b.ts - a.ts : b.hearts - a.hearts)).map((x) => ({ ...x, hearted: state.hearts.has(x.id), mine: x.id === 'me', replay: state.replays.has(x.id) }));
        return json(res, 200, { type: 'wall', pieces, total: pieces.length });
      }
      if (p === '/api/wall/pin') {
        if (!state.mine || state.mine.outcome !== 'survived') return json(res, 400, { status: 'error', message: 'Only survivors make the Wall.' });
        state.wall.push({ id: 'me', username: state.username, text: state.mine.text, score: state.mine.score, hardcore: state.mine.hardcore, hearts: 0, ts: Date.now() });
        state.mine.pinned = true;
        return json(res, 200, { ok: true });
      }
      if (p === '/api/wall/heart') {
        const { id } = await body(req);
        const piece = state.wall.find((x) => x.id === id);
        const on = !state.hearts.has(id);
        on ? state.hearts.add(id) : state.hearts.delete(id);
        piece.hearts += on ? 1 : -1;
        return json(res, 200, { hearted: on, hearts: piece.hearts });
      }
      if (p === '/api/wall/report' || p === '/api/wall/moderate') return json(res, 200, { ok: true });
      if (p === '/api/replay') {
        const r = state.replays.get(url.searchParams.get('id'));
        if (!r) return json(res, 404, { status: 'error', message: 'This run has no replay.' });
        return json(res, 200, { type: 'replay', ...r });
      }
      if (p === '/api/graveyard') {
        const fatal = [...state.fatal.entries()].sort((a, b) => b[1] - a[1]).map(([word, count]) => ({ word, count }));
        return json(res, 200, { type: 'graveyard', fatal, hist: state.hist, stats: stats(), shared: state.mine && state.mine.commented && state.mine.outcome !== 'survived' ? [{ username: state.username, line: lastWords(state.mine.text, state.mine.fatalIndex ?? state.mine.text.length).text, word: state.mine.fatalWord, at: '0:13', permalink: '/r/mock/comments/x/y/c1/', ...(state.replays.has('me') ? { replay: 'me' } : {}) }] : [] });
      }
      if (p === '/api/comment') {
        const b = await body(req);
        if (state.mine) state.mine.commented = true;
        return json(res, 200, { type: 'comment', commentId: 't1_mock', topLevel: b.kind === 'piece' || Boolean(b.message?.trim()) });
      }
      if (p === '/api/logout') { state.loggedIn = false; return json(res, 200, {}); }
      if (p === '/api/reset') { state.mine = null; state.player = null; state.replays.delete('me'); return json(res, 200, {}); }
      return json(res, 404, { status: 'error', message: 'no route' });
    }
    const f = path.join(root, p === '/' ? 'game.html' : p);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    const ext = path.extname(f);
    res.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' }[ext] || 'application/octet-stream');
    res.end(fs.readFileSync(f));
  })
  .listen(port, () => console.log(`mock on http://localhost:${port}`));
