# Type or Die

**Tagline:** Keep typing for 60 seconds. Stop for 5 and your page burns. Today's twist: one banned letter.

## How to play
1. Open today's post and tap **Start typing**. Your first key starts a 60-second clock.
2. Keep writing to the prompt: pause for 5 seconds, or type today's banned letter anywhere, and your page burns.
3. Survive and your score is the number of different real words you wrote. Your first run each day counts; later runs are practice.

## Inspiration
There's a well-known kind of writing app that deletes everything if you stop typing for five seconds. It's terrifying, and it works: you stop editing yourself and just write. We wanted that adrenaline in a Reddit post, shared by a whole community every day. The plain version gets old fast, and anyone can mash keys. So each day adds one twist: a **banned letter**. Monday's is something rare like Q. By Sunday it's **E**. That one rule turns panic typing into a skill game, and it makes everyone's output funny to read.

## What it does
- **What's daily:** a new page at 00:01 UTC with its own edition number ("No. 8"), prompt, banned letter (rare on Monday, always E on Sunday) and cover colour. A row of matches shows your recent days (lit = survived, burnt = died), tomorrow's letter stays hidden until midnight UTC, and yesterday's best piece is featured as **Wordsmith of the day**.
- **Famous last words:** when you die, the result leads with sharing your last line as a comment (after a preview). The Graveyard reads those real comments back and shows each full line with the fatal letter underlined.
- Each day the app posts a new page with a prompt ("Convince a pigeon to move out of your way") and a banned letter set in giant type on the feed card.
- You write for 60 seconds. Hesitate for 2 seconds and five match heads appear and burn out one per second, while your words fade to grey and a red vignette closes in from the edges; at 5 seconds the screen floods red: "You went quiet." Type the banned letter, anywhere and in any case, and the page freezes with that letter underlined in red: your famous last words.
- Your score is the number of **different real words** you wrote, checked against a public-domain dictionary of 173k words, so mashing keys scores nothing. The server re-scores every run.
- One result card shows your score, your percentile among today's writers, your streak, and the community reveal: today's survival rate and the **deadliest word**.
- **The Wall**: survivors pin their 60-second pieces, Reddit hearts them, and yesterday's most-loved piece becomes **Wordsmith of the day**.
- **The Graveyard**: the words that killed us today as tombstones, plus a histogram of when people died. It's collective comedy built from real data.
- Comments follow Reddit's rules: one pinned app comment per day. "Comment my score" replies under it as you, after a preview. Sharing your piece or your famous last words is your own choice, as a top-level comment.
- Hardcore mode: no backspace, and your words blur two seconds after you type them. You get a skull next to your name.

## How we built it
- **Devvit Web** (React 19, Vite, Hono, Tailwind 4) with an inline feed card and an expanded game view.
- **Scheduler** posts each day at 00:01 UTC. **postData** pins each post to its own day, so old pages still work. **Redis** holds the per-day boards, fatal-word counts, histogram, Wall, hearts, reports and streaks.
- **Server-side verification**: the same tokenizer and dictionary run on the server. It checks the banned letter, plausibility and a server-side start time before anything reaches the board. Only your first run counts.
- An **input engine** built for phone keyboards. A transparent textarea sits over a mirror layer that inks recognised words. Rules are checked on `input` events, so Android IME, swipe typing, autocorrect and dictation all go through the same rules. Paste is blocked, and the layout follows `visualViewport` so the keyboard never covers the page.
- Art direction: paper and ink. Courier Prime, Fraunces and Special Elite are self-hosted, the textures are SVG noise, and the sound is WebAudio-synthesised (off by default). There are no image files at all.

## Challenges we ran into
- Mobile keyboards. Gboard reports `keyCode 229`, swipe typing commits whole words, and autocorrect rewrites text. We dropped key events entirely and diff the textarea's value on every input.
- Bundling a dictionary with no external fetch. We prefix-compressed ENABLE from 1.7 MB to 560 KB, lazy-loaded it in the game view, and bundled the same file into the server for re-scoring.
- Making cold start honest. Every number is real, and an empty Wall or Graveyard looks intentional, not broken.

## What we learned
- A single constraint (one banned letter) does more for replay value than a feature list.
- In a community game, the best content is what players make: last words, survivor pieces and the deadliest word of the day.

## What's next
- A weekly "Lipogram of the week" chosen from Wordsmiths of the day.
- Devvit Journeys events and the Games tab.
- Community-submitted prompts, voted on by the subreddit.

## Built with
devvit, devvit-web, react, typescript, vite, hono, tailwindcss, redis, enable-wordlist, webaudio

## Links
- App listing: https://developers.reddit.com/apps/type-or-die
- Subreddit: https://www.reddit.com/r/TypeOrDieGame/
- Demo post: https://www.reddit.com/r/TypeOrDieGame/comments/1yftquo/
- Earlier pages: No. 7 https://www.reddit.com/r/TypeOrDieGame/comments/1yftv85/ · No. 6 https://www.reddit.com/r/TypeOrDieGame/comments/1yfzpew/
- Code: games/tongue-tied (public repository link pending approval)

## Built during the hackathon
All of it was written on 2026-12-08, starting from the official Devvit React template (first commit 08:29 IST). The git history shows each step: server and writing engine in the morning, the public demo subreddit in the afternoon, then the Matchbook redesign, daily variety and two review rounds in the evening (v0.0.9 to v0.0.16), each version uploaded and checked on real Reddit. See the README for the timeline.

## AI assistance
Built with an AI coding agent (Claude) under the team’s direction. The matchbook theme illustration was generated with an image model; the UI is hand-built. See the README for the full disclosure.
