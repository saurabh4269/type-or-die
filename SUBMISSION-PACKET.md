# Type or Die: Devpost submission packet

Every field below is ready to paste. Every number in it comes from the real app, the repo, or real plays on r/TypeOrDieGame. One Reddit account has played so far (u/saurabh42), and the game labels that as a sample of one (N = 1). Nothing here is made up.

## Project name
Type or Die

## Tagline (≤ 200 characters)
Keep typing for 60 seconds. Stop for 5, or type today's banned letter, and your page burns. A new page every day, written by the whole subreddit.

(145 characters)

## Links
| Field | Value |
|---|---|
| App listing (required) | https://developers.reddit.com/apps/type-or-die |
| Demo subreddit | https://www.reddit.com/r/TypeOrDieGame/ |
| Demo post (pinned, today's page, No. 8, no V) | https://www.reddit.com/r/TypeOrDieGame/comments/1yftquo/ |
| Earlier page (No. 7, no Q, a real 60-second survival) | https://www.reddit.com/r/TypeOrDieGame/comments/1yftv85/ |
| Public repository | https://github.com/saurabh4269/type-or-die |
| Video demo | **TBD: video link** |

The pinned post changes every day at 00:01 UTC (05:31 IST): the scheduler posts page No. 9 and pins it. The No. 8 link stays valid as an archive page. To link "today's page" instead, link the subreddit.

## Built with (tags)
devvit, devvit-web, reddit, react, typescript, vite, hono, tailwindcss, redis, webaudio, enable-wordlist, flux-2-pro

## The story (paste into "About the project")

Paste the text below. Wherever it says **[IMAGE n: upload …]**, upload that file from `games/tongue-tied/` with Devpost's image button and put the alt text in the image's description.

---

## Inspiration

There's a kind of writing app that deletes everything if you stop typing for five seconds. It's terrifying, and it works: you stop editing yourself and just write. We wanted that adrenaline inside a Reddit post, shared by a whole subreddit every day. Mashing keys is too easy, so each day adds one twist: **a banned letter**. Monday's is something rare like Q. By Sunday it's **E**.

**[IMAGE 1: upload `devpost/01a-how-to-play.png` here]**
*Alt text:* How to Play, a three-beat comic. 1, TYPE: the matchstick narrator types happily, "Write anything, nonstop, for 60 seconds." 2, DON'T STOP: the narrator sweats as the matches burn out, "Go quiet and the matches burn out. Then the page burns." 3, NEVER TYPE THE BANNED LETTER: the narrator screams at a giant red V, "Today it's V. Type it once and you're out."

**[IMAGE 2: upload `devpost/01b-know-your-screen.png` here]**
*Alt text:* Know Your Screen: a real Type or Die screen from r/TypeOrDieGame, page No. 8, with three hand-lettered callouts. Time left ("56s left."): hit 0 and you survive. Banned letter ("NO V"): type it and you're out. The matches: one burns out per quiet second.

**The fine print.** Your score is the number of **different real words** you wrote. Every word is checked against a public-domain dictionary of 173k words, so mashing keys scores nothing, and the server re-scores every run. Only your **first run each day** counts; later runs are practice. The matches appear after 2 seconds of silence, and at 5 seconds the page burns. The banned letter counts anywhere, in any case.

## What it does

Every day at 00:01 UTC a new page appears in the subreddit: a prompt, an edition number, its own matchbook cover and one banned letter.

1. Tap **Start typing**. Your first key starts a 60-second clock.
2. Keep writing. Go quiet for 5 seconds, or type the banned letter anywhere, and the page burns.
3. Survive, and your score is the number of **different real words** you wrote.

**[IMAGE 3: upload `devpost/02-comic-banned-letter.png` here]**
*Alt text:* Four-panel comic: the matchstick narrator explains the banned letter, the matches burning out, and famous last words.

Die, and your text chars away letter by letter from the fatal letter while the page floods red. Your last line comes back with that letter underlined: your **famous last words**, which you can share as a comment. The words that killed everyone land in **the Graveyard**, each on a tombstone. Survivors pin their pieces to **the Wall**, and Reddit hearts them.

**[IMAGE 4: upload `devpost/03-real-screens.png` here]**
*Alt text:* FIG. 2, three real screens from r/TypeOrDieGame in a Safari phone window, app v0.0.26. 2a: the feed card for page No. 6, with that page's own matchbook stamped BURNT, the banned letter E and a strip of matches for the week. 2b: the death flood, "You typed a V.", with the last word "leav" and the V underlined. 2c: the Graveyard, with a tombstone reading "leav" and the shared last line.

### Ghost replays and matchbooks

- **Ghost replays.** Tap **▶ Replay** on a Wall piece or a shared last line, and the run re-types itself with the writer's real rhythm. Where they hesitated, the dread comes back: matches burn, the page reddens, a heartbeat starts. Then it ends the way it really ended. Others can only watch runs whose words were already made public. You can always watch your own.
- **Matchbook of the day.** Every prompt has its own collectible cover. Survive and you keep it clean ("STILL ALIVE"). Die and it comes back charred and stamped BURNT. Your covers line up as a collection, one per day played.
- **The page is alive.** Typewriter clacks pitched by keyboard row, a heartbeat and drone the moment you pause, a strike for every burning match, and a crackle for every charred letter. All sound is synthesised in code. Android also vibrates.

**[IMAGE 5: upload `devpost/04-replays-and-matchbooks.png` here]**
*Alt text:* FIG. 3, three real screens from r/TypeOrDieGame, app v0.0.26. 3a: a ghost replay at the writer's real pause, with matches burning and "3s until the page burns". 3b: the result, "Your matchbook.", with the burnt pigeon cover for No. 8 and a collection of 3 books. 3c: 21 seconds of nonstop typing on Reddit, every key landing.

Also on every page: a row of matches for the week (lit = survived, burnt = died), your percentile and streak, today's survival rate and **deadliest word**, yesterday's **Wordsmith of the day**, and a Hardcore mode (no backspace, words blur after 2 seconds).

## How we built it

- **Devvit Web** (React 19, Vite, Hono, Tailwind 4), with an inline feed card and an expanded game view.
- **Scheduler** posts each page at 00:01 UTC and pins it. **postData** ties each post to its own day, so old pages still work. **Redis** holds the boards, fatal-word counts, the Wall, hearts, streaks, replays and each player's matchbook collection.
- **Server-side verification**: the same tokenizer and dictionary run on the server. It checks the banned letter, plausibility and a server-side start time before anything reaches the board.
- **The winner writes the prompt**: the top writer of each page writes the prompt for the day after next, during a 24-hour window. Their prompt goes into that day's post title and pinned comment, credited to them ("prompt by u/name"). If they skip it, or a moderator removes it, the game uses its own prompt list. Prompts are 10–110 characters, with no links, mentions or profanity, and the writer sees a preview first.
- **The winner writes the prompt**: the top writer of each page writes the prompt for the day after next, during a 24-hour window. Their prompt goes into that day's post title and pinned comment, credited to them ("prompt by u/name"). If they skip it, or a moderator removes it, the game uses its own prompt list. Prompts are 10–110 characters, with no links, mentions or profanity, and the writer sees a preview first.
- **Typed by hand only**: paste and voice typing don't count. The client refuses paste, drop, dictation and multi-word insertions (swipe typing and predictive text still work), and the server replays each run's recorded keystrokes and flags pages that arrived in phrase-sized chunks or with machine-regular timing. A flagged page is shown to its writer and counts nowhere.
- **Ghost replays**: each run is stored as timed edits (`[dt, pos, del, ins]`). The server accepts them only if they play back to exactly the verified text, within the run's time.
- **Senses**: a small WebAudio synth with a voice cap, a limiter, gesture unlock, a remembered mute and visibility suspend. There are no audio files.
- **Art**: one FLUX.2-pro matchbook cover per scheduled prompt, about 40 KB each as WebP. The burnt version, the banner, the stamp and every word on the art are drawn in code over the same image.

**[IMAGE 6: upload `devpost/05-comic-how-it-knows.png` here]**
*Alt text:* Three-panel comic: phone keyboards lie, so the game diffs the text on every input. Then the server re-checks and re-scores your run before it counts.

## Challenges we ran into

- **Phone keyboards.** Gboard reports `keyCode 229`, swipe typing commits whole words, and autocorrect rewrites text. We dropped key events and diff the text on every input.
- **A dictionary with no network calls.** We compressed a 1.7 MB word list to 560 KB and ship the same file to the server for re-scoring.
- **iPhone Safari.** Our haptics trick (a hidden switch input) stole focus after the first key. We caught it on real Reddit, made haptics skip while you type, and checked 60 seconds of typing in iOS WebKit with no lost keys.

## Accomplishments that we're proud of

Every number on screen is real. Every screen in this write-up is from real Reddit. An empty Wall looks intentional, not broken, and it tells you how to be the first page pinned there. The deadliest word of the day is written by the players.

## What we learned

One constraint (a single banned letter) does more for replay value than a feature list. In a community game the best content is what players make: last words, survivor pieces and the deadliest word.

## What's next

A weekly "Lipogram of the week" chosen from the Wordsmiths of the day, community-submitted prompts voted on by the subreddit, and Devvit Journeys events.

---

### Images to upload (in this order)
1. `devpost/01a-how-to-play.png`
2. `devpost/01b-know-your-screen.png`
3. `devpost/02-comic-banned-letter.png`
4. `devpost/03-real-screens.png`
5. `devpost/04-replays-and-matchbooks.png`
6. `devpost/05-comic-how-it-knows.png`

All are 1400 px wide PNGs. Every screen inside FIG. 2 and FIG. 3 is a real Reddit screenshot (app v0.0.26). The comics and manual pages are drawn in SVG and CSS around real screens. The FIG. 2a feed card shows page No. 6. That post was later mod-removed from the feed so the feed reads in order; the screenshot is still a real screen.

### More real screenshots (for the gallery, optional)
- `media/1-feed-card.png` through `media/7-graveyard-tombstone.png`: the final 390 px set from real Reddit, app v0.0.29. All seven side by side: `media/typeordie-contact-sheet-reddit-v0029-final-390-20261209-0025.png`
- The last check on Reddit (v0.0.30, phone and desktop): `media/typeordie-contact-sheet-reddit-v0030-e2e-390-20261209-0045.png`, `media/typeordie-desktop-reddit-v0030-e2e-*.png`

## Built during the submission period
The whole project was written during the submission period, on 2026-12-08 and the early hours of 2026-12-09 (IST). It started from the official Devvit React template (`reddit/devvit-template-react`, BSD-3-Clause). The first commit (08:29 IST) is that scaffold, and every later commit is new work. The repo has **65 commits** (as of 2026-12-09 02:35 IST), and the app went through **36 versions** (v0.0.1 to v0.0.36, the live version) with `devvit upload`. From v0.0.9 on, each version was installed on r/TypeOrDieGame and checked on real Reddit in Safari.

Milestones (from `git log`; the full history is in the repo):

| Time | Commit | What |
|---|---|---|
| 2026-12-08 08:29 IST | `92a2c00` | Scaffold tongue-tied from devvit template (via upvote-grid) |
| 2026-12-08 08:37 IST | `5ccc8c3` | Server: verified runs, wall, graveyard, pinned comment, daily content, ENABLE dictionary |
| 2026-12-08 08:50 IST | `b636b20` | Client: writer with fuse/crumble/burn, result, wall, graveyard, comment sheet, splash; mock harness |
| 2026-12-08 08:55 IST | `64ec687` | devvit init: registered type-or-die |
| 2026-12-08 10:01 IST | `aa69599` | Fix past-day copy, comment placeholder, survived stamp overlap; real Reddit screenshots; verification notes |
| 2026-12-08 15:49 IST | `e41bf39` | Inline fallback when expanded mode doesn't open; rejected runs say 'Not counted' without retry |
| 2026-12-08 16:02 IST | `36482af` | Public demo subreddit r/TypeOrDieGame: URLs, real screenshots, verification notes |
| 2026-12-08 20:19 IST | `c42273a` | Matchbook redesign: top-row HUD, idle-dread fuse, giant banned letter feed card, outcome result cards, pin preview |
| 2026-12-08 20:34 IST | `0928844` | Play screen redesign 2: top sliver + quiet NO V row, idle-only fuse, grey fade + red vignette dread, red flood on failure, Today's writers rows |
| 2026-12-08 20:50 IST | `fb43ea9` | Every day looks like a new day (v0.0.12) |
| 2026-12-08 21:19 IST | `ef02355` | Soft keyboard hardening: inputMode text, re-check on composition end, HUD follows the visual viewport (v0.0.16) |
| 2026-12-08 21:30 IST | `b665e31` | Inner screens: start screen is the letter + prompt + one line with a Hardcore switch; four tap-through story cards after a run (moment, numbers, commu… |
| 2026-12-08 22:02 IST | `9823060` | Senses pass, ghost replays, matchbook collection (v0.0.23) |
| 2026-12-08 22:18 IST | `9ce21f8` | iPhone (iOS 27 simulator, WebKit) checks: 60 s typing with no lost keys, pressure to flood, survivor matchbook |
| 2026-12-08 22:40 IST | `8bd7068` | Judge round 2 fixes (v0.0.26): real-calendar strip on archive pages, official result stays primary after practice, hide empty yesterday cards, empty W… |
| 2026-12-08 23:01 IST | `a5c3241` | Final Devpost (NES-manual + comic style): how-to-play and know-your-screen pages, FIG. 2/3 from real Reddit v0.0.26, comics; community icon and banner… |
| 2026-12-08 23:14 IST | `f93da43` | Judge round 3 fixes (v0.0.27): CTA on every death card (practice: Practice again), practice vs official on story cards, honest Graveyard pile caption,… |
| 2026-12-08 23:24 IST | `7c36bf3` | Subreddit branding live: burning-match icon, matchbook banners (desktop 2144x256, mobile 1280x384), sidebar with how-to-play + 'New page daily at 00:0… |
| 2026-12-08 23:26 IST | `4bd83e3` | Judge round 3, coordinator list (v0.0.28): bigger matchbook and huge last-words quote on story slide 1, share official last words from a practice deat… |
| 2026-12-08 23:38 IST | `1ea64f9` | v0.0.29: Wall CTA box at the top whenever you can still write (also on an empty Wall); subreddit theme charcoal + stamp red; Reddit v0.0.28 shots (rea… |
| 2026-12-09 00:38 IST | `6465238` | v0.0.30 (judge round 4): practice death slide gets 'Comment these last words' (preview first, posts only on tap; never marks the official run shared);… |
| 2026-12-09 00:48 IST | `bd63b0d` | v0.0.31: story slide 2 names runs in the same 5-second bucket instead of claiming 'longer than 0', and compares a practice to your own official run ex… |
| 2026-12-09 01:53 IST | `2f26cd2` | v0.0.34: typed-by-hand check. The client refuses paste, drop, dictation and multi-word insertions; the server replays recorded keystrokes and flags chunked or machine-timed runs, which count nowhere. |
| 2026-12-09 02:18 IST | `0ce890c` | v0.0.36: the winner writes the prompt. The top writer of day N writes day N+2's prompt during day N+1, credited in the post title; the game's own prompt is the fallback. |

Short version for the Devpost field:
> Built from scratch during the hackathon (Dec 8–9, 2026), starting from the official Devvit React template. Morning: the server-verified writing engine, scoring with a 173k-word public-domain dictionary, and the Wall and Graveyard. Afternoon: the public demo subreddit. Evening: the matchbook redesign, daily variety, and an inline fallback when expanded mode won't open. Night: sound, ghost replays, the matchbook collection, iPhone checks, and four rounds of fixes from cold reviews. After that: a typed-by-hand check against paste and dictation, and the day's top writer writing the prompt for the day after next. The app went through 36 versions, and from v0.0.9 on each was checked on real Reddit.

## AI-assistance disclosure (paste)
> This project was built with substantial help from an AI coding agent (Claude, by Anthropic), directed and reviewed by the team. The agent wrote most of the code, copy and docs. Image models made the matchbook theme illustration, the daily matchbook covers and the tombstone card (FLUX.2-pro via Azure AI Foundry for the covers and the tombstone). The UI, the burnt-cover effect, all text on the art, the comics and the manual pages are built in code (React, SVG, CSS). All sound is synthesised in code with WebAudio. The game concept (write nonstop or your page burns, plus a daily banned letter) came from the team. The dictionary is ENABLE (public domain, 172,819 words) plus 311 everyday words we added.

## Facts a judge might check (all real)
- Rules: 60-second run. The matches appear after 2 s of silence; at 5 s of silence the page burns. The banned letter counts anywhere, in either case. Your score is the number of different real words you wrote, checked against about 173k words (ENABLE's 172,819 plus our 311). Only your first run each day counts; later runs are practice.
- The server re-scores every counted run with the same dictionary, checks the banned letter, and checks plausibility (characters per second) and a server-side start time.
- Real plays so far, all by u/saurabh42:
  - No. 8 (no V): died on "leav" at 0:13 with 27 words; the last words were shared as a comment.
  - No. 7 (no Q): survived 60 s with 93 words and pinned the piece to the Wall.
  - No. 6 (no E): died. The post is now removed from the feed; the run stays in the data.
- Practice runs never count and never change your matchbook.
- Typed by hand only (v0.0.33): the server replays each run's keystrokes and flags pasted, dictated or machine-timed pages; they count nowhere. Honest note: No. 6's run on u/saurabh42 was typed by our scripted Safari test pass, and the new check flags its recorded keystrokes; No. 7 and No. 8 predate keystroke capture. Stored runs were not re-scored.
- No API keys, `.env` or outside network calls. Game data is in the app's Redis.

## Checks before submitting
- [x] Secrets: `git log -p` was searched for api key / secret / token / password / bearer. The only matches are dictionary words and code comments. `.env` is gitignored and was never committed.
- [x] The README covers setup from a fresh clone (Node 24+, `devvit login`, test subreddit, playtest, deploy), with no keys needed.
- [x] Live version v0.0.36 is installed on r/TypeOrDieGame and r/type_or_die_dev. v0.0.31 was checked end to end on r/TypeOrDieGame; the v0.0.34 typed-by-hand check and the v0.0.36 prompt card were checked on real Reddit on r/type_or_die_dev (practice runs and a test prompt only).
- [x] Repo URL: https://github.com/saurabh4269/type-or-die
- [ ] Video link
- [ ] Optional Developer Platform feedback survey (Saurabh)
