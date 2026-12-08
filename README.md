# Type or Die

**Keep typing for 60 seconds. Stop for 5 and your page burns. Each day bans one letter. Type it and you're out.**

Type or Die is a daily writing game that lives inside a Reddit post. Every day the app posts a new page with a prompt ("Convince a pigeon to move out of your way.") and one banned letter. Anyone on the subreddit can play from the feed, in about a minute, on a phone or a computer. It's for subreddits that like writing, word games and a shared daily ritual: everyone gets the same letter and prompt, survivors pin their pieces to a Wall, and the words that killed people land in a Graveyard. Built on Reddit's Developer Platform (Devvit Web) for the *Reddit's Game of the Day* hackathon. App name: `type-or-die` (code folder `tongue-tied`).

## How to play
1. Open today's post and tap **Start typing**. Your first key starts a 60-second clock.
2. Keep writing to the prompt: pause for 5 seconds, or type today's banned letter anywhere, and your page burns.
3. Survive and your score is the number of different real words you wrote. Your first run each day counts; later runs are practice.

## What's daily
- **A new page every day at 00:01 UTC**, numbered like an edition (No. 8), with its own prompt, banned letter and cover colour (seven colourways, one per weekday).
- **The letter gets harder through the week**: Monday bans a rare letter (Q, Z, J, X) and Sunday is always E.
- **Your history**: a row of matches shows your recent days, lit if you survived and burnt if you died. Tomorrow's letter stays hidden until midnight UTC; the game shows when that is in your time zone.
- **Yesterday carries over**: yesterday's letter, its survival rate and its **Wordsmith of the day** (the most-hearted piece) appear under today's page.

## For moderators
- Install the app on your subreddit. It posts today's page right away and then a new page every day at 00:01 UTC, each with one pinned prompt comment. Upgrades also create the two previous days' pages once, so the subreddit starts with three playable days.
- Subreddit menu (moderators only): **Post today's Type or Die** and **Post yesterday's Type or Die** create a missing page by hand. Nothing is posted twice for the same day.
- On the Wall, moderators can **Remove** or **Approve** pieces. Pieces with 3 or more reports are hidden until a moderator decides. A light profanity mask applies to everything shown.
- The app never comments on its own except the one pinned prompt comment per day. Players' comments are posted only after they preview and confirm them.
- No settings or external services are needed. The app uses Redis for game data and makes no outside network calls.

## Links
- Source code: https://github.com/saurabh4269/type-or-die
- Play now (demo post, today's page): https://www.reddit.com/r/TypeOrDieGame/comments/1yftquo/
- App listing: https://developers.reddit.com/apps/type-or-die
- Demo subreddit (public): https://www.reddit.com/r/TypeOrDieGame/ (a new page is posted and pinned there every day at 00:01 UTC; open the pinned post)
- Demo post (today's page, No. 8, Tue Dec 8, no V): https://www.reddit.com/r/TypeOrDieGame/comments/1yftquo/
- Earlier page: No. 7 (Mon, no Q) https://www.reddit.com/r/TypeOrDieGame/comments/1yftv85/ (No. 6, a page backfilled after No. 7, was removed from the feed by the moderator on Dec 9 so the feed reads in order; its run data is kept.)
- Development subreddit (playtests): r/type_or_die_dev

## Screenshots
| Feed card | Writing under pressure | Death flood | Survivor's matchbook |
|---|---|---|---|
| ![feed](media/1-feed-card.png) | ![pressure](media/2-writing-under-pressure.png) | ![flood](media/3-death-flood.png) | ![matchbook](media/4-survivor-matchbook.png) |

| Ghost replay | The Wall | Graveyard tombstone |
|---|---|---|
| ![replay](media/5-ghost-replay.png) | ![wall](media/6-wall.png) | ![tombstone](media/7-graveyard-tombstone.png) |

All seven are **real Reddit in Safari, app v0.0.29, 390–400 px window, taken 2026-12-09 00:05–00:25 IST.** The only account that has played is u/saurabh42, so every board is a sample of one and says so.
- **1, 6, 7:** page No. 8 (no V): the feed card with that player's real counted death on "leav", the Wall with its "Start typing" box, and the Graveyard tombstone for "leav".
- **2, 3, 5:** a practice run on No. 8. It typed a V-free sentence and then stopped: 2 is the pressure at "2s until the page burns", 3 is the flood when the page burns, and 5 is the ghost replay of that run at its real timing ("▶ Watch it").
- **4:** page No. 7 (no Q), where that player's counted run survived 60 seconds with 93 words: "Your matchbook", stamped STILL ALIVE.
- All seven side by side: `media/typeordie-contact-sheet-reddit-v0029-final-390-20261209-0025.png`.
- Today's pages and the next seven each have their own cover (FLUX.2-pro): `media/typeordie-matchbook-covers-no6-15-20261208-2205-senses.png`. A day without its own art falls back to a lone-match cover with the real day number: `media/typeordie-390-local-generic-cover-fallback-20261208-2215.png`.
- The full senses and replay flow on the local server (pause, char-away, flood, replay, Wall Replay button): `media/typeordie-contact-sheet-local-20261208-2205-senses.png`.

### Earlier rounds

Every screen in order, from real Reddit (v0.0.18, 400 px window, a practice run): `media/typeordie-contact-sheet-reddit-20261208-2150-inner.png`. The same flow from the local test server, including the red flood on death: `media/typeordie-contact-sheet-local-20261208-2150-inner.png`.

Every screenshot is from the real app on Reddit in Safari, showing real runs by the one account that has played so far (u/saurabh42). Nothing is mocked. Crops remove only the browser and account chrome. Current design: **Matchbook** (v0.0.12), with a new cover colour every day.

**Every day looks like a new day** (v0.0.12, real Reddit, 400 px window). Three consecutive daily posts, each playable: No. 6 (Sun, coal cover, no E, not played yet), No. 7 (Mon, navy, no Q, the player survived with 93 words) and No. 8 (Tue, oxblood, no V, the player died on "leav"). The match strip under each letter shows that player's days up to that post: lit match = survived, burnt match = died, dashed outline = no run, "?" = the next day, never revealed. (These three shots are v0.0.12; v0.0.13 drops the days before the first page and ends the strip at the post's own day.)

![three consecutive days side by side](media/typeordie-390-three-days-side-by-side-20261208-2215-fixes.png)

v0.0.14–0.0.15 on real Reddit (400 px window): the art band is smaller and tinted in each day's cover colour; the strip starts at the first daily page, ends at the post's own day plus "?", and carries a one-line legend.

| No. 6 start screen (unplayed) | Returning player, after sharing | Graveyard: shared last line, labelled buckets | Quiet Wall leads with yesterday + shared words |
|---|---|---|---|
| ![start](media/typeordie-390-no6-start-20261208-2215-fixes.png) | ![result](media/typeordie-390-no8-result-20261208-2215-fixes.png) | ![graveyard](media/typeordie-390-no8-graveyard-20261208-2215-fixes.png) | ![wall](media/typeordie-390-no8-wall-20261208-2215-fixes.png) |

The earlier three-day shot (v0.0.12, uneven crops) is `media/typeordie-390-three-days-side-by-side-20261208-2050-daily.png`.

| Writing (390 px) | Dread at 3 s (390 px) | "You went quiet." flood (390 px) | Typed-V result (390 px) |
|---|---|---|---|
| ![typing](media/typeordie-390-typing-20261208-2040-play2.png) | ![dread](media/typeordie-390-dread-3s-20261208-2040-play2.png) | ![flood](media/typeordie-390-flood-quiet-20261208-2040-play2.png) | ![result](media/typeordie-390-result-letter-20261208-2040-play2.png) |

The tables below are the v0.0.10 shots, before the round-2 writing screen and the daily covers.

| Feed card (desktop) | Feed card (390 px) | Writing, 3 s of silence (390 px) | Typed the V (390 px) |
|---|---|---|---|
| ![feed](media/typeordie-desktop-feed-20261208-matchbook.png) | ![feed 390](media/typeordie-390-feed-20261208-matchbook.png) | ![dread](media/typeordie-390-dread-20261208-matchbook.png) | ![typed V](media/typeordie-390-letter-card-20261208-matchbook.png) |

| Went quiet | Survived (practice) | Comment preview (390 px) | Graveyard (N = 1) |
|---|---|---|---|
| ![silence](media/typeordie-desktop-silence-20261208-matchbook.png) | ![survived](media/typeordie-desktop-survived-20261208-matchbook.png) | ![comment](media/typeordie-390-comment-consent-20261208-matchbook.png) | ![graveyard](media/typeordie-desktop-graveyard-20261208-matchbook.png) |

The earlier "typewriter" design (v0.0.9) is kept for comparison in `media/typeordie-*-20261208.png`, `media/raw/` and the other `media/*.png` files.

## Verified on Reddit (Dec 8, 2026, Safari)
**Version 0.0.10, Matchbook redesign, r/TypeOrDieGame.** Desktop window plus a 400 px-wide window (Reddit's phone layout):
- The feed card shows the giant banned letter, the prompt, the one-line rule, the player's real result ("You died on "leav" at 0:13 · 27 words") and one button.
- The counted run reopens as the TYPED V card with the V underlined in "leav", "Typed V at 0:13." and "27 unique words".
- Practice runs: idle dread (text blurred and red, 3 of 5 matches burnt, "2s before the page burns") and "Went quiet at 0:06." Typing "mo" then "v" showed TYPED V in the fuse row and froze the page with the V underlined. A first survival attempt died at 0:21 because our own test text contained "leaves"; the game caught it. A clean 60-second run then showed "Survived. 60 seconds without V."
- The Wall, the Graveyard (real N = 1) and the comment preview sheet were opened and cancelled at 390 px. Nothing was posted.
- Stray keys typed after a run ended no longer scroll the result page.

**Version 0.0.9** (previous design):
All runs are real and typed at human speed. One account has played, so every board shows a sample of one, and the game labels it that way ("You're the first writer today", "N = 1").
- **r/TypeOrDieGame, desktop, No. 8 (no V):** typed "leaving" at 0:13 after 27 words. The run is counted and shows the TYPED A V card. **Share famous last words** showed the exact comment text, posted nothing until Post was tapped, then posted it as the player. The Graveyard shows "leav", killed 1.
- **r/TypeOrDieGame, 390×844, No. 7 (no Q):** survived 60 s with 93 words, then **Pin it to the Wall**. The Wall shows the piece with byline and count. Past-page copy reads "first writer on this page"; after the 0.0.8 fix the card reads "This page's twist" and, for a returning player, "You: 93 words, survived · 1 wrote · 100% survived" (checked on 0.0.9).
- **r/TypeOrDieGame, desktop, second pass (practice run):** typed 15 words, then stopped. At about 3 s of silence the page charred and showed "keep typing! the page is catching fire". At 5 s it burned: YOU STOPPED, "Stopped typing at 0:06, 15 words in. The page burned." The result reads "Practice doesn't count" and keeps the real first run (27 words). The **Yesterday** ribbon below it (No. 7, no Q, Wordsmith of the Day) opened yesterday's post. Screenshots: `media/raw/typeordie-desktop-catching-fire-20261208.png`, `media/raw/typeordie-desktop-stopped-20261208.png`, `media/raw/typeordie-desktop-yesterday-20261208.png`.
- **Logged out (Safari private window):** the feed card shows live stats and **Start typing**. The game opens, and the Wall shows its empty state ("No survivors yet") over yesterday's ribbon. Screenshots: `media/raw/typeordie-desktop-loggedout-*.png`.
- **The winner writes the prompt**: the top writer of each page writes the prompt for the day after next, during a 24-hour window. Their prompt goes into that day's post title and pinned comment, credited to them ("prompt by u/name"). If they skip it, or a moderator removes it, the game uses its own prompt list. Prompts are 10–110 characters, with no links, mentions or profanity, and the writer sees a preview first.
- **Typed by hand only (v0.0.33):** the client refuses paste, drop, dictation and any single input event that inserts two or more words; swipe typing and predictive text (one word per event) still work. The server is the real guard: it replays the run's recorded keystrokes and flags the run if more than 25% of the characters arrived in multi-word or 15+ character chunks, if keys arrive with zero gap, or if key timing is machine-regular (gaps vary by less than 12%). A flagged run is shown to its writer with "Flagged: looked pasted or dictated, so this page doesn't count today" and counts nowhere (board, Wall, Graveyard, matchbook, streak). Pages under 40 characters are never flagged. Classifier: `src/shared/integrity.ts`, tests: `tests/integrity.test.ts`. Honest note: the only stored run with recorded keystrokes on r/TypeOrDieGame (No. 6, u/saurabh42) was typed by our scripted Safari test pass at a steady ~140 ms per key, and the new check flags it; it is kept as a test fixture. No. 7 and No. 8 predate keystroke capture and can't be re-checked. Existing runs were not re-scored.
- **Anti-cheat:** an automated run that typed about 40 characters per second was rejected by the server ("Too fast to be typed"). The client now says "Not counted" for that case and offers no retry.
- **Daily post:** installing creates today's post with the app's pinned comment and stickies it. The upgrade trigger backfills the two previous days' pages, once each per install (it created No. 6 on the v0.0.12 upgrade), so a new subreddit starts with three consecutive playable days.
- **r/type_or_die_dev (playtest):** desktop run stopped at 0:42 with 73 words, a past-day run with 99 words, and a 390 px practice run that survived.
- **Found and fixed on Reddit:** on a heavily loaded desktop Safari, the expanded view took 10+ s to open, or did not open at all, after **Start typing**. If nothing opens within 6 s, the button now changes to "Not opening? Play right here" and runs the game inside the post. If `requestExpandedMode` throws, the game opens inline straight away, as the Devvit docs recommend.

## Rules in detail
1. Open today's **Type or Die No. N** post. The feed card shows the rule, today's banned letter in giant type, the prompt (e.g. *"Convince a pigeon to move out of your way."*), and real stats from today's writers.
2. Tap **Start typing**, tap the page, and type. The clock starts on your first key.
3. **Don't stop.** After 2 seconds of silence five matches appear and burn out one per second while your words fade and a red edge closes in. At 5 seconds the page burns and you're out.
4. **Don't type today's letter**, anywhere, in any case. Accented letters count too (é counts as e). One slip and the page freezes with the fatal letter underlined in red.
5. Survive 60 seconds. Your score is the number of **different real words** you wrote, checked against a 173k-word dictionary. Mashing keys scores nothing, and repeating a word scores once.
6. **Your first run each day counts** for the daily board. Later runs are practice.

Difficulty follows letter frequency through the week: **Monday** bans a rare letter (Q, Z, J, X), and so on up the curve to **Sunday, which is always E**.

## Every feature
- **A new cover every day**: the masthead and the main button rotate through seven colourways keyed to the weekday (coal, navy, oxblood, forest, mustard, plum, teal; every text pair is at least 7:1 contrast), and each post carries its edition number ("Tue Dec 8 · No. 8"). The letter and the prompt also change daily, so two days never look alike in the feed.
- **Match strip**: your recent days as a row of matches on the feed card and the start screen (up to seven, starting at the first daily page, ending at this post's day). A lit match means you survived that day, a burnt match means you died, a dashed outline means no run, and the day after shows only "?" (later letters are never sent to the client, even on archive posts). Below it: "Tomorrow's letter is drawn at midnight UTC (5:30 AM your time, in 8h 44m)." The same line appears on the result screen.
- **Feed card** (inline, 512 px, no scrolling and no gestures): a masthead in the day's colour, a matchbook illustration, today's banned letter in giant type (88 px), the prompt, the one-line rule ("Write for 60 seconds. Type V or pause for 5 seconds and your page burns."), real stats ("12 wrote · 41% survived · deadliest word: 'every'"), and one **Start typing** button. After you play it shows your own result.
- **Start screen**: the banned letter in giant red type, today's prompt, one line ("Don't type V. Don't stop for 5 seconds.") and a Hardcore switch. The page itself says "First key starts the clock."
- **After a run, four story cards** (tap anywhere for the next, or "Skip to summary"): the moment (your famous last words, fatal letter underlined, or "Survived."), your numbers in one row (time, real words, rank today), the community (the Graveyard's burnt pile of fatal words with **Share your famous last words**, or the Wall's pinned pages with **Pin it to the Wall**), and tomorrow (your match strip, when the next letter is drawn, **Practice again**). Then the summary with the Your page / Wall / Graveyard tabs.
- **Ghost replays**: every counted run records its keystroke timing (one small op per input event). The server keeps it only if it plays back to exactly the submitted text within the run's time.
  - **▶ Replay** on a Wall piece or a shared last line re-types that run live with the writer's real rhythm. Their real hesitations bring the dread back: matches burn, the vignette closes in and the heartbeat starts. It ends in their real death or survival. Speed 1×/2×, skip to the end, replay again.
  - **▶ Watch your run** on your summary replays the run you just wrote (practice included) or your saved run of the day.
  - A replay shows a whole page, so other people can only watch runs whose words the writer already made public: a piece pinned to the Wall, or famous last words shared as a comment. Profanity is masked. Only runs recorded after capture shipped (v0.0.18) can replay; older ones show no button.
- **Matchbook of the day** (collectible): every prompt has its own matchbook cover (FLUX.2-pro art, no text in the image). Survive and you keep the clean cover with a STILL ALIVE banner. Die and the same cover comes back charred from the bottom, with a red BURNT stamp and embers, all drawn in CSS. The day number and prompt are drawn in code.
- **Your matchbook collection**: one cover per day you played, stored per user (`mb:<userId>` in Redis), shown as a row on your summary. It is the reason to come back tomorrow.
- **Writing screen**: calm and almost empty. Your words are the hero (22–24 px on paper). A 3 px timer sliver runs along the top edge, with one quiet row under it ("NO V · 37s") and the prompt in italics. A tiny "9 unique words" sits at the bottom, and all of it stays above the phone keyboard. **Idle dread:** the moment you pause for 2 seconds, five match heads slide in ("3s until the page burns") and burn out one per second. Your text fades toward faint grey while a red vignette closes in from every edge. The next keystroke snaps it all back in about 80 ms. With reduced motion you get the sharp countdown text instead of the fade and vignette. Android haptics pulse in the last 1.5 s.
- **Three endings**:
  - Every death first floods the whole view red with one huge line ("You typed a V." with the fatal fragment "…mov", or "You went quiet.") for about 0.6 s, then the result card slides up.
  - *Typed the letter*: the fatal letter is underlined in red inside its word, and the card shows your famous last words in big type ("…Just mo**v**"), then "Typed V at 0:23." and "The fatal word didn't count."
  - *Went quiet*: the card reads "Went quiet at 0:42."
  - *Survived*: "Survived." and "60 seconds without V.", with your full piece in a card.
- **Result card** (one screen): score, rank and percentile among today's first runs, day streak and best, today's survival rate and deadliest word, and **one** primary action:
  - **Pin it to the Wall** for survivors (a preview sheet shows exactly what goes public before you confirm);
  - **Share your famous last words** for the fallen (always the primary, with Visit the Graveyard and Practice run next to it).

  Below it, **Today's writers** links to the Wall (top pinned line) and the Graveyard (deadliest word). Secondary actions: Comment my score, Post my piece, Practice run.
- **Shared last words**: when a player shares their famous last words as a comment, the app reads those real comments back from the post (cached 60 s). The Graveyard shows each full last line with the fatal letter underlined and a link to the comment, and a quiet Wall (fewer than two pieces) leads with yesterday's Wordsmith and today's shared lines instead of an empty box.
- **The Wall**: today's survivors' pieces with username, word count and a skull for hardcore. Hearts (one per person, not on your own piece), sort by Most loved / Newest, Report, and a moderator-only Remove/Approve. Pieces with 3+ reports hide until a moderator decides. A light profanity mask applies on display.
- **The Graveyard**: "Here lies your page": a tombstone card with the word that killed you painted on its ribbon. Each shared last line gets a small tombstone with its fatal word. Then the words that killed people today, as a burnt pile, a histogram of death times in 5-second buckets plus survivors (each occupied bucket is spelled out, e.g. "1 died at 10–14 s"), and a breakdown of letter deaths vs stopping.
- **Yesterday ribbon**: yesterday's letter, prompt and stats, plus **Wordsmith of the day** (yesterday's most-hearted Wall piece).
- **Hardcore mode** (opt-in): no backspace, and words blur 2 seconds after you type them. Earns a skull on the Wall.
- **Comments, the allowed way**: the app posts one pinned prompt comment per daily post. *Comment my score* replies to it as the player, after a preview. If the player adds their own line, or shares their piece or last words, it goes top-level as the player. Nothing is ever posted automatically or required.
- **Sound and haptics** (all synthesised with WebAudio, no audio files; a speaker button mutes and is remembered; nothing plays before your first tap):
  - *Typewriter*: a clack on every key, pitched by keyboard row, with a thunk for space and a carriage return plus bell for Enter.
  - *Pressure*: pause for a moment and a heartbeat starts (60 rising to 140 bpm), with a 55 Hz drone opening up and a clock tick speeding up. Each burning match strikes and hisses. Your next key cuts it all and the room exhales.
  - *Death*: a fire whoosh. Your text chars away letter by letter, outward from the fatal letter, with embers. The red flood creeps in while it burns.
  - *Survival*: a match flare and a warm chord.
  - *Android*: vibrates on each key, with the heartbeat and on death and survival. On iPhone, sound carries it.
- **Accessibility**: WCAG AA contrast on the paper (coal 13.5:1, secondary brown 5.1:1, struck red 5.05:1, paper on the red NO-letter block 5.05:1), pinch-zoom allowed, 20 px writing text so iOS never zooms the input, `prefers-reduced-motion` respected, labelled controls, keyboard-friendly.
- **Logged-out players** can play a full run. Saving prompts Reddit login (`showLoginPrompt`).
- **Old posts** keep their own day and letter and say "Today's letter is waiting" with a link.

## Devvit features used
| Feature | Where |
|---|---|
| Interactive post: inline `splash` entry + expanded `game` entry (`requestExpandedMode`) | `devvit.json`, `src/client/splash.tsx`, `src/client/game.tsx` |
| Scheduler cron posts each day's page at 00:01 UTC, idempotent via `post:{day}` | `src/server/routes/scheduler.ts`, `src/server/core/post.ts` |
| `postData.dayKey` so every post keeps its own letter, prompt and boards | `post.ts`, `routes/api.ts` |
| Redis: per-day leaderboard zset, fatal-word zset (`zIncrBy`), histogram hash, Wall hash + hearts zset, reports, per-user streaks by `userId` | `src/server/core/game.ts` |
| Server-side verification: re-scores with the same dictionary, checks the banned letter, plausibility (chars per second) and a server-side start time | `verifyRun` in `game.ts` |
| `reddit.submitComment` as APP + `distinguish(true)` for the pinned prompt; `runAs: 'USER'` (`SUBMIT_COMMENT`) for player comments | `post.ts`, `/api/comment` |
| `reddit.getModerators` for mod-only Wall moderation | `routes/api.ts` |
| Mod menu items: "Post today's Type or Die", "Post yesterday's Type or Die" | `routes/menu.ts` |
| Triggers: `onAppInstall` posts the first page; `onAppUpgrade` makes sure today's exists | `routes/triggers.ts` |
| Client effects: `showToast`, `showLoginPrompt`, `navigateToPost` | `src/client/*` |

## Architecture
```
src/shared/   day.ts (letters, prompts, weekly curve) · words.ts (dictionary, tokenizer, scoring) · text.ts (comment text, mask) · api.ts (types)
              words.txt (packed dictionary, generated by tools/pack-dict.mjs)
src/server/   routes/api.ts (init, start, finish, wall, graveyard, comment) · core/game.ts (Redis model, verification) · core/post.ts
src/client/   splash.tsx (feed card) · game.tsx (app shell) · Writer.tsx (input engine) · Result.tsx · Community.tsx (Wall, Graveyard, Yesterday) · sound.ts
tools/        pack-dict.mjs · mock-api.mjs (local harness on :5182)
tests/        words.test.ts (node --test)
```
Input engine: a transparent `<textarea>` sits over a mirror `<div>` that renders coloured words, so native mobile input (IME, swipe typing, predictive text) keeps working. Rules are checked on `input` events by diffing values, never `keydown`. Paste and drop are blocked, and bulk insertions are rejected. The layout follows `visualViewport` so the keyboard never covers the page. See `DESIGN.md` for the full reasoning.

## Dictionary and license
- **ENABLE** (Enhanced North American Benchmark LExicon), 172,819 words, **public domain**. Source copy: `data/enable1.txt` (from norvig.com/ngrams/enable1.txt).
- Plus `data/supplement.txt`, about 300 everyday words ENABLE lacks (*a*, *I*, contractions, *email*, *wifi*, weekdays...), written by us and released under the same license as this repo.
- Packed with prefix compression to 561 KB (230 KB gzipped). The game view loads it lazily; the feed card never does. The server bundles the same file to re-score.
- Fonts (self-hosted via @fontsource): Barlow Condensed (OFL) and Space Mono (OFL). Older fonts from the first design are still listed in `package.json` but are no longer loaded.

## Run it
From a fresh clone. You need Node 24 or newer (the `engines` field; we used Node 26), a Reddit account, and a small subreddit you moderate for testing. No API keys, `.env` or outside services are needed.
1. `npm install`
2. `npx devvit login`: opens a browser to authorise the Devvit CLI with your Reddit account.
3. The app name `type-or-die` in `devvit.json` is ours. To upload your own copy, change `name` to a new app name first (or run `npx devvit init` to register one).
4. Set `dev.subreddit` in `devvit.json` to your test subreddit (ours is `type_or_die_dev`). Then `npm run dev` builds and runs `devvit playtest`, which installs the app there. On install it posts today's page. Open it and tap **Start typing**.
5. `npm run deploy` uploads a version (type check, lint, `devvit upload`). Then `npx devvit install <subreddit>` installs it on any subreddit you moderate.

Day to day:
```bash
npm run dev                 # devvit playtest in r/type_or_die_dev
npm run build && node --no-warnings tools/mock-api.mjs 5182   # local UI harness at http://localhost:5182/ (splash at /splash.html)
npm run test:unit && npm run test:types && npm run lint
npm run deploy              # upload a version
```

## What is real
Everything players see is real: every count, percentile, deadliest word, histogram bar, Wall piece and heart comes from actual runs stored in Redis for that subreddit. Cold start is designed rather than faked ("Nobody has tried today's letter yet. Go first."). The local mock harness (`tools/mock-api.mjs`) exists only for UI development and is never deployed.

## Built during the hackathon
Everything here was written on 2026-12-08 and the early hours of 2026-12-09 (IST), inside the submission period. The first commit (08:29 IST) is the official `reddit/devvit-template-react` scaffold, taken via our own `upvote-grid` reference app's config; every later commit is new work, and the git history shows each step:
- **08:37–10:01 IST:** the server (verified runs, Wall, Graveyard, pinned comment, daily content, the ENABLE dictionary), the writing client (banned-letter and silence deaths, real-word scoring, paste refusal, hardcore mode), unit tests, the first "typewriter" design and the first check on real Reddit.
- **15:49–16:05 IST:** an inline fallback when expanded mode doesn't open, sticky daily posts, archive-page copy, and the public demo subreddit r/TypeOrDieGame (v0.0.9).
- **20:19–21:19 IST:** the Matchbook redesign (v0.0.10), the round-2 writing screen with idle dread and the red flood (v0.0.11), daily variety (cover colourways, edition numbers, the match strip, the tomorrow teaser and backfilled archive pages, v0.0.12), then fixes from two review rounds: share-first result buttons, real shared last words in the Graveyard and on the Wall, practice-only copy, and soft-keyboard hardening (v0.0.13–0.0.16).

- **21:46–22:15 IST:** the senses pass (sound, pressure, char-away death), ghost replays, the matchbook-of-the-day covers and collection, and Graveyard tombstones (v0.0.22–0.0.24).
- **22:20–23:40 IST:** iPhone simulator checks and three rounds of fixes from cold judge reviews: real-calendar match strip on archive pages (v0.0.26), a button on every death card and practice-vs-official comparisons (v0.0.27), a bigger matchbook and last-words quote on the first story card plus "Share your official last words" from a practice death (v0.0.28), and a "Start typing" call to action at the top of the Wall (v0.0.29). The subreddit got its icon, banners, colours and sidebar.
- **Dec 9, 00:30–00:55 IST (round-4 judge fixes, then build closed):** "Comment these last words" on a practice death (preview first, posts only on tap), a readable quiet warning (dims to about half, no blur) with a big 3-2-1, a chart of where today's official pages fell on story slide 2, and your tombstone on slide 3 (v0.0.30–0.0.31).
- **Dec 9, 01:53 IST:** the typed-by-hand check. Paste, dictation and machine-timed runs are flagged and count nowhere (v0.0.32–0.0.34).
- **Dec 9, 02:18 IST:** the winner writes the prompt. Each page's top writer writes the prompt for the day after next, with the game's own list as the fallback (v0.0.35–0.0.36, the live version).

Each version was uploaded with `devvit upload`, installed on r/TypeOrDieGame and checked in Safari at phone and desktop widths; the screenshots in `media/` are from those checks.

## AI assistance disclosure
This project was built with substantial help from an AI coding agent (Claude, by Anthropic), directed by the team. The agent wrote most of the code, the prompts and the docs under human direction and review. Generated images:
- The matchbook theme illustration (`src/client/assets/matchbook.webp`) came from an image model.
- The daily matchbook covers (`src/client/assets/covers/`) and the tombstone card (`src/client/assets/tombstone.webp`) were made with FLUX.2-pro (Black Forest Labs, via Azure AI Foundry).

The UI, the burnt-cover effect and every piece of text on the art are hand-built in React and CSS. All sound is synthesised in code. The game concept ("Don't Stop" plus a daily banned letter) came from the team.

## License
BSD-3-Clause (template license). ENABLE word list: public domain.
