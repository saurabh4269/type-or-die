# Type or Die: design

> **Keep typing for 60 seconds. Stop for 5 and your page burns.** Today's twist: one banned letter.

Player-facing name: **Type or Die** (app `type-or-die`). "Tongue-Tied" is the internal code name (folder `games/tongue-tied`).
The core is *Don't Stop* (inspired by the 5-second rule of "most dangerous" writing apps). Every screen leads with it. The banned letter is the daily twist that makes each day different and makes the writing fun to read.

This file describes what the player sees, moment by moment. The spec (`../../specs/tongue-tied.md`) is the minimum; this is the version we are building.

## 0. The feeling we want

A writing class where the teacher is a little bit evil. The game should feel like a sheet of paper in a typewriter with a red-ink editor standing behind you. You are on stage for sixty seconds, a bit frantic. Then comes the laugh: you see what you managed to write without an E, and what everyone else wrote. Dying should be funny, not a punishment. Your famous last words are the payoff even when you lose.

## 1. Art direction

**Desk and paper.** The page sits on a dark walnut desk (`#231b15` with a soft vignette). The paper is warm off-white (`#f4ecdc`) with a very light grain made from an SVG turbulence data-URI, no image downloads, and one slightly darker deckled edge shadow. Because the paper always sits on the desk, the game looks right in both Reddit light and dark mode: the desk is the theme.

**Ink palette**
| Token | Hex | Use |
|---|---|---|
| paper | `#f4ecdc` | sheet |
| paper-2 | `#e9dfca` | cards on paper, rules |
| ink | `#1f1a16` | valid words, body text (15.8:1 on paper) |
| pencil | `#7d7366` | unknown words, secondary text (4.6:1 on paper, AA) |
| stamp | `#c2321f` | the banned letter, death, primary button (5.3:1 on paper) |
| char | `#3b2416` | burn edges |
| ember | `#e9782f` | burn glow, streak |
| desk | `#231b15` | background |

**Type** (self-hosted with @fontsource, all OFL or Apache-2.0):
- *Courier Prime* is the typewriter: the prompt and everything the player writes.
- *Fraunces* (variable, italic) is the editor's voice: headlines, "Famous last words", the typeset survival card.
- *Special Elite* is the rubber stamp: TONGUE-TIED, SURVIVED, WENT QUIET, the weekday letters.

No icon font and no emoji in the chrome. Hand-drawn inline SVG for the heart, the skull (hardcore), the flame (streak) and the speaker.

**Motion** (all disabled or reduced under `prefers-reduced-motion`):
- *Ink-in*: when a word is recognised it goes from pencil grey to ink with a 180 ms blur-to-sharp. You see your vocabulary "take".
- *Stamp slam*: scale 2.4 → 1, rotate -14° → -8°, a 90 ms overshoot, then the ink spreads (a box-shadow pulse). Used for the banned letter on first load and for every verdict.
- *The fuse*: after 2 s of silence the paper edges char inward. An inset shadow grows from char to transparent, with an ember glow and an SVG turbulence mask so the edge is ragged, not a clean gradient. At 3.5 s a heartbeat pulse plays (paper scale 1.000 → 1.006) along with a vibration on Android. At 5 s the page is gone. Any keystroke snaps the edges back with a quick exhale.
- *Crumble*: on a banned-letter death, each character of the text becomes a span and falls with gravity, a random spin and a stagger from the fatal letter outward, while the fatal letter swells in red and stays.
- *Burn*: on a silence death the char reaches the centre, the text goes brown then ash-grey, and "WENT QUIET" is stamped over it.
- *Typeset*: on survival the monospace draft cross-fades into a justified Fraunces card with a drop cap, as if it had been printed.

**Sound** is off by default; a speaker toggle sits in the corner and the choice is remembered. Everything is synthesised with WebAudio, so there are no audio files: a key clack (8 ms filtered noise with a random pitch), a soft thock per recognised word, a carriage-return bell when you survive, a stamp thump when you die, and a quiet crackle while the fuse burns.

**Haptics** use `navigator.vibrate` where the browser supports it (Android): heartbeat pulses during the last 1.5 s of the fuse, and one long buzz on death.

## 2. Screens

### 2.1 Feed card (inline `splash`, 512 px tall, no scroll, no gestures)
A single paper card on the desk, tilted -0.6°.
- Top line, small caps: `TONGUE-TIED · No. 8 · Tue 8 Dec`.
- The **banned letter**, huge (120 px), in Special Elite inside a red rubber-stamp ring with a slash. It slams in once on load.
- "Today you can't type the letter **K**."
- The prompt in typewriter type: *"Apologise to your houseplant."*
- A 7-letter week strip (M T W T F S S, each day's banned letter, today circled) shows the difficulty curve at a glance: Monday rare letters, Sunday E.
- A real stats line, e.g. "112 wrote today · 41% survived · deadliest word: *kind*". When there is no data yet: "Nobody has tried today's letter yet. Go first." No fake numbers ever.
- The primary button is **Start writing**, which opens the expanded game.
- After you have played, the card says "You: 41 words, survived" or "You died on *kind* at 0:41", and the button becomes **See the Wall**.

### 2.2 Start (expanded `game`)
The same paper, now full screen. Top to bottom:
- Masthead: `TONGUE-TIED` in Fraunces, date and number, the sound toggle.
- The prompt in typewriter.
- The banned letter stamped in the right margin, as if an editor had stamped the page.
- The writing area itself is visible, with a blinking typewriter caret and the ghost text "Start typing. The clock starts on your first key."
- One hint line under it: "Stop for 5 seconds and the page burns. Type a K and you're done." It names today's letter.
- A small **Hardcore** switch: "No backspace. Your words blur after 2 seconds." Hardcore pieces get a skull on the Wall.
- Tabs at the bottom: **Write · Wall · Graveyard**. A "Yesterday" ribbon appears on the Wall and Graveyard tabs.

Tapping the paper focuses the textarea, which brings up the mobile keyboard. Nothing starts until the first character.

### 2.3 Writing
Everything secondary fades away (the tabs, hint, masthead and toggles) and the layout tightens to a single bar.
- Bar: a thin clock ring (SVG stroke) with seconds remaining in its middle, the word counter ("23 words", which ticks with a small bump), and the small banned-letter stamp as a constant reminder.
- Paper: your words. Recognised words ink in; unknown words stay pencil grey. The word under the caret stays neutral until you finish it. Words you have already used are inked but don't add to the score (the counter shows unique real words, which rewards vocabulary and kills "the the the").
- The fuse (§1) starts after 2 s of silence.
- At 10 s left the clock ring turns red; at 3 s left it ticks.
- In hardcore mode, words older than 2 s blur to 5 px.

### 2.4 Death by banned letter
The keyboard is dismissed (blur). The fatal letter balloons in stamp red, a diagonal **TONGUE-TIED** stamp slams with a thump and a buzz, and the rest of the text crumbles letter by letter. After 1.4 s the **Famous last words** card rises: your last sentence, with the fatal word underlined in red and the fatal letter circled. "Died on *kind* at 0:41."

### 2.5 Death by silence
The fuse completes: the char closes in and the text goes ash. **WENT QUIET** is stamped. "Went quiet at 0:23 after 19 words." The famous-last-words card shows your last sentence.

### 2.6 Survived
At 0:00 the bell rings, the textarea locks, and the draft typesets into a clean card: "60 seconds without a single K", the piece in Fraunces with a drop cap, and "— u/you · 41 words". **SURVIVED** is stamped in the corner.

### 2.7 Result (one screen, nothing to scroll past on desktop)
The verdict card (typeset piece or famous last words) sits on top. Below it is one panel:
- Score: **41 words**, with "unique real words" as the label.
- Rank: "Better than 63% of 112 writers today" (server-computed, real). For the first few writers: "You're writer #3 today. Come back tonight to see where you land."
- Streak: flame and "3-day streak". Best streak in small type.
- Community reveal: "Today 41% survived. The deadliest word is *kind* (killed 18)."
- **One** primary button:
  - Survived: **Pin it to the Wall** (an explicit tap that publishes your piece with your username).
  - Died: **Share famous last words** (opens the comment preview).
- Secondary row: *Comment my score* · *Practice run* · *Wall* · *Graveyard*.
- A practice run is labelled PRACTICE on the bar, never touches the board, and its result card says so.

### 2.8 The Wall
Survivors' pieces as small paper cards: the text, `u/name`, word count, a skull if hardcore, and a ❤ button with a count. Sort by **Most loved** or **Newest**. Your own card shows "yours". Each card has a ⋯ menu with *Report*; moderators also see *Remove*. Pieces with 3 or more reports hide automatically until a moderator restores or removes them. A light profanity mask is applied on display. Empty state: a blank card reading "No survivors yet. The Wall is waiting for its first piece."

### 2.9 The Graveyard
- A list of tombstones from real counts: "*kind* — killed 18", "*know* — 11", and so on, with the share of today's deaths.
- A survival-time strip: twelve 5-second buckets plus "survived", as ink bars with counts and an `n=` label.
- A split showing how people died: banned letter vs silence.
- Empty state: "No one has died yet. Give it time."

### 2.10 Yesterday
A ribbon on the Wall and Graveyard tabs (and on the result card) for the previous day: its letter and prompt, survival %, deadliest word, and **Wordsmith of the day**, yesterday's most-loved Wall piece with username and excerpt. Tapping it opens yesterday's post if one exists.

### 2.11 An older day's post
Old posts keep their own day (`postData.dayKey`) and are fully playable; the first run there counts on that day's board but not toward the streak. A slim banner says "This is the page for Mon 7 Dec. Today's letter is waiting" with a link to today's post.

## 3. Input handling (the hard part)

- One `<textarea>` with the text coloured transparent and `caret-color: ink`, laid exactly over a mirror `<div>` that renders the coloured word spans. Both use the same font, size, padding, wrap and `white-space: pre-wrap`, and they scroll together. This keeps native input (IME, swipe typing, dictation, selection) while letting us colour words.
- Attributes: `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck={false} data-gramm="false" enterKeyHint="enter"`. Autocorrect inserting a banned letter is still death. That is fair; the hint warns that the rule applies to every letter on the page.
- **All rules are checked on the `input` event, never `keydown`.** Android Gboard sends `keyCode 229` and composing text; iOS sends normal events; swipe typing inserts a whole word at once. On each input: diff the new value against the last accepted value. If the new value contains the banned letter (either case) anywhere, that is death, with the fatal index at the first occurrence. This catches composition, autocorrect, dictation and swipe.
- **Paste and drop** are blocked (`onPaste`, `onDrop` preventDefault). As a backstop, an insertion of more than 24 characters in one event is rejected (reverted), because swipe typing commits only one word at a time.
- **Hardcore no-backspace**: `beforeinput` with `inputType` starting `delete` calls preventDefault where the browser allows it. The backstop in `input` is that if the new value is not an extension of the old one, it is reverted to the old value. That works even where `beforeinput` is not cancellable (some Android composition).
- **Idle fuse**: `lastInputAt` updates on every accepted input. A `requestAnimationFrame` loop drives the fuse and the clock from `performance.now()`. The timer survives re-renders because it lives in refs, not in state.
- **Mobile keyboard covering the page**: the writing screen is sized to `visualViewport.height` (CSS var `--vvh`, updated on the `resize` and `scroll` events of `visualViewport`), so the bar stays at the top and the paper fills the space above the keyboard. The textarea scrolls internally to keep the caret visible. The body doesn't scroll during a run.
- **Keyboard dismissed mid-run** (back gesture or tap outside): the fuse keeps burning, which is the game's rule. A "tap the page to keep writing" whisper appears when the textarea is blurred during a run, and tapping anywhere on the paper refocuses it.
- **Tab hidden** (`visibilitychange`): the run continues and you will burn. That is honest: the clock is real time.
- Enter makes a newline. Tab is ignored.

## 4. Scoring and verification

- Dictionary: ENABLE (public domain, 172,819 words) plus a small hand-written supplement (`a`, `i`, contractions, everyday modern words like *email*, *wifi*, *selfie*). It is prefix-compressed to about 560 KB and lazy-loaded by the game view only (never by the feed card).
- Tokenising: lowercase, split on anything that isn't a letter or apostrophe, and trim apostrophes. A token is a word if it is in the dictionary, or its contraction form is (`don't` → `dont`, also in the supplement), or it is a possessive whose base is (`cat's` → `cat`).
- **Score = unique real words.** On a banned-letter death, the fatal word does not count.
- Server: `/api/start` records the server time when the first key is pressed (one per user per day for the counted run). `/api/finish` sends the text, the outcome, the claimed duration and a hardcore flag. The server:
  - re-tokenises and re-scores with the same shared code and dictionary;
  - checks the banned letter appears only at the death position (or not at all for a survival or silence death);
  - checks plausibility: length ≤ 20 chars/s × duration, duration ≤ server elapsed + 3 s, and a survival requires server elapsed ≥ 55 s;
  - records only the first finished run per user per day ("first run counts"); later runs come back marked practice.

## 5. Community and comments

- On post creation the app posts **one** prompt comment and pins it (`submitComment` runAs APP + `distinguish(true)`): "Famous last words & masterpieces go here 👇 Reply with your score, or post your piece."
- **Comment my score** opens a preview sheet with the exact text ("Tongue-Tied No. 8 (no K): survived 60s, 41 words 🔥3") and an optional message field. If the field is blank, it is posted as a reply to the pinned comment; if the player wrote a message, it goes top-level. It is posted as the user, only after they tap **Post comment**.
- **Share famous last words** / **Post my piece**: a preview of the player's own writing as a quote, posted top-level as the user after confirmation.
- Never automatic, never required, never combined with another action.

## 6. Daily content

- 63 hand-written (letter, prompt) days from 2026-12-01, following the weekday curve: Mon Z/Q/J/X · Tue V/K/B/Y · Wed W/P/G/F · Thu M/C/U/D · Fri L/H/D/R · Sat S/N/I/O/T/A · Sun E. After that it cycles with a seeded shuffle, so the game never runs out.
- Prompts are everyday, funny and safe (no politics, religion, identity, sex or tragedy).
- Day key is the UTC date; the scheduler posts at 00:01 UTC; the `post:{day}` key keeps it idempotent.

## 7. Edge cases

- **Logged out**: you can play the full run. The result card shows your score locally with "Log in to put this on today's board" (`showLoginPrompt`). The Wall and Graveyard are readable; hearts and reports prompt for login.
- **First player of the day**: the rank line says "You're the first writer today"; the Graveyard and Wall show their designed empty states; the feed card says "Go first."
- **Slow network**: the dictionary loads while you read the prompt, and the caret placeholder shows "sharpening pencils…" until it is ready (usually under 1 s). If `/api/finish` fails, the result card still renders from client-side scoring, keeps a retry button, and stores the payload in `localStorage` to retry on the next open.
- **Init fails**: the paper shows a typed error note and a Retry button; you can still play a practice run.
- **Already played**: opening the game goes straight to your result card (from the server), with Practice run available.
- **Rotation/resize**: everything is fluid from 320 to 1400 px; on desktop the paper caps at 720 px wide.

## 8. How this serves the judging criteria

- **Delightful UX**: within 3 s you see a red stamp with a letter and a prompt and know what to do; in 30 s you have played. The deaths are funny set pieces, the typeset card makes even a clumsy piece look published, and sound and haptics add texture without being required.
- **Polish**: one coherent paper-and-ink identity with custom type and no template UI. Explicit handling for mobile keyboards, IME, paste, reduced motion, AA contrast, logged out, cold start and errors. Inline, there are no scroll traps.
- **Reddit-y**: your output becomes the community's content. The Wall is meritocratic (hearts), the Graveyard is collective comedy from real data, Wordsmith of the day gives recognition, usernames give accountability, and comments follow the pinned-thread rule. It is not a game about Reddit.
- **Daily content**: a new letter and prompt every day on a visible weekly difficulty curve (Sunday E is the boss), a streak, yesterday's Wordsmith, and a first-run-counts leaderboard.
