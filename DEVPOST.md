# Type or Die

**Tagline:** Keep typing for 60 seconds. Stop for 5 and your page burns. Today's twist: one banned letter.

## Inspiration

There's a kind of writing app that deletes everything if you stop typing for five seconds. It's terrifying, and it works: you stop editing yourself and just write. We wanted that adrenaline inside a Reddit post, shared by a whole subreddit every day. Mashing keys is too easy, so each day adds one twist: **a banned letter**. Monday's is something rare like Q. By Sunday it's **E**.

![How to Play, a three-beat comic. 1, TYPE: the matchstick narrator types happily, "Write anything, nonstop, for 60 seconds." 2, DON'T STOP: the narrator sweats as the matches burn out, "Go quiet and the matches burn out. Then the page burns." 3, NEVER TYPE THE BANNED LETTER: the narrator screams at a giant red V, "Today it's V. Type it once and you're out."](devpost/01a-how-to-play.png)

![Know Your Screen: a real Type or Die screen from r/TypeOrDieGame, page No. 8, with three hand-lettered callouts. Time left ("56s left."): hit 0 and you survive. Banned letter ("NO V"): type it and you're out. The matches: one burns out per quiet second.](devpost/01b-know-your-screen.png)

**The fine print.** Your score is the number of **different real words** you wrote. Every word is checked against a public-domain dictionary of 173k words, so mashing keys scores nothing, and the server re-scores every run. Only your **first run each day** counts; later runs are practice. The matches appear after 2 seconds of silence, and at 5 seconds the page burns. The banned letter counts anywhere, in any case.

## What it does

Every day at 00:01 UTC a new page appears in the subreddit: a prompt, an edition number, its own matchbook cover and one banned letter.

1. Tap **Start typing**. Your first key starts a 60-second clock.
2. Keep writing. Go quiet for 5 seconds, or type the banned letter anywhere, and the page burns.
3. Survive, and your score is the number of **different real words** you wrote.

![Four-panel comic: the matchstick narrator explains the banned letter, the matches burning out, and famous last words.](devpost/02-comic-banned-letter.png)

Die, and your text chars away letter by letter from the fatal letter while the page floods red. Your last line comes back with that letter underlined: your **famous last words**, which you can share as a comment. The words that killed everyone land in **the Graveyard**, each on a tombstone. Survivors pin their pieces to **the Wall**, and Reddit hearts them.

![FIG. 2, three real screens from r/TypeOrDieGame in a Safari phone window, app v0.0.26. 2a: the feed card for page No. 6, with that page's own matchbook stamped BURNT, the banned letter E and a strip of matches for the week. 2b: the death flood, "You typed a V.", with the last word "leav" and the V underlined. 2c: the Graveyard, with a tombstone reading "leav" and the shared last line.](devpost/03-real-screens.png)

### Ghost replays and matchbooks

- **Ghost replays.** Tap **▶ Replay** on a Wall piece or a shared last line, and the run re-types itself with the writer's real rhythm. Where they hesitated, the dread comes back: matches burn, the page reddens, a heartbeat starts. Then it ends the way it really ended. Others can only watch runs whose words were already made public. You can always watch your own.
- **Matchbook of the day.** Every prompt has its own collectible cover. Survive and you keep it clean ("STILL ALIVE"). Die and it comes back charred and stamped BURNT. Your covers line up as a collection, one per day played.
- **The page is alive.** Typewriter clacks pitched by keyboard row, a heartbeat and drone the moment you pause, a strike for every burning match, and a crackle for every charred letter. All sound is synthesised in code. Android also vibrates.

![FIG. 3, three real screens from r/TypeOrDieGame, app v0.0.26. 3a: a ghost replay at the writer's real pause, with matches burning and "3s until the page burns". 3b: the result, "Your matchbook.", with the burnt pigeon cover for No. 8 and a collection of 3 books. 3c: 21 seconds of nonstop typing on Reddit, every key landing.](devpost/04-replays-and-matchbooks.png)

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

![Three-panel comic: phone keyboards lie, so the game diffs the text on every input. Then the server re-checks and re-scores your run before it counts.](devpost/05-comic-how-it-knows.png)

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

## Built with

devvit, devvit-web, react, typescript, vite, hono, tailwindcss, redis, enable-wordlist, webaudio, flux-2-pro

## Links

- App listing: https://developers.reddit.com/apps/type-or-die
- Subreddit: https://www.reddit.com/r/TypeOrDieGame/
- Demo post (today's page, No. 8): https://www.reddit.com/r/TypeOrDieGame/comments/1yftquo/
- Earlier page: No. 7 https://www.reddit.com/r/TypeOrDieGame/comments/1yftv85/
- Code: https://github.com/saurabh4269/type-or-die

## Built during the hackathon

All of it was written on 2026-12-08 and the early hours of 2026-12-09 (IST), during the submission period, starting from the official Devvit React template (first commit 08:29 IST). The git history shows each step:

- **Morning:** the server and the writing engine.
- **Afternoon:** the public demo subreddit.
- **Evening:** the matchbook redesign, daily variety and two review rounds (v0.0.9 to v0.0.16).
- **Night:** the senses pass, ghost replays and the matchbook collection (v0.0.17 to v0.0.24), then the iPhone checks and two rounds of fixes from cold reviews (v0.0.26 at 22:40 IST, v0.0.27 at 23:14 IST), then a third: a bigger matchbook and last-words quote on the first story card (v0.0.28, 23:26 IST) and a "Start typing" call to action at the top of the Wall (v0.0.29, 23:38 IST). The subreddit got its burning-match icon, matchbook banners and charcoal-and-red colours the same hour. A fourth review round added sharing from practice deaths, a readable 3-2-1 quiet warning and fuller story cards (v0.0.30–0.0.31, Dec 9, 00:55 IST), and then we closed the build.
- **After the build closed (Dec 9):** a typed-by-hand check, so pasted, dictated or scripted pages don't count (v0.0.32–0.0.34, 01:53 IST), and the winner writes the prompt: each page's top writer writes the prompt for the day after next (v0.0.35–0.0.36, 02:18 IST). The live version is v0.0.36 (36 numbered versions; Devvit also counts playtest builds).

We uploaded every version and checked it on real Reddit. See the README for the timeline.

## AI assistance

Built with an AI coding agent (Claude) under the team's direction. Image models made the matchbook theme illustration, the daily matchbook covers and the tombstone card (FLUX.2-pro for the covers and the tombstone). The comics, the matchstick narrator and the manual pages are drawn in SVG and CSS. The UI, the burnt effect, all text on the art and all sound are built in code. See the README for the full disclosure.
