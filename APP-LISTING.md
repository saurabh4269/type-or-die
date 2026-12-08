# Type or Die: app directory listing

**App:** `type-or-die` · https://developers.reddit.com/apps/type-or-die
**Try it:** https://www.reddit.com/r/TypeOrDieGame/ (open the pinned post)

## Tagline (one line)
Keep typing for 60 seconds. Stop for 5, or type today's banned letter, and your page burns.

## Short description
A daily writing game that lives in a post. Every day at 00:01 UTC the app posts a new page with a prompt and one banned letter. Players write nonstop for 60 seconds, right in the feed, on phone or desktop. Pause for 5 seconds or type the banned letter and the page burns. Survivors pin their piece to the Wall. The word that killed each player goes to the Graveyard, and players can share their famous last words as a comment.

## How to play
1. Open today's post and tap **Start typing**. Your first key starts the clock.
2. Keep writing to the prompt. Don't stop for 5 seconds, and never type today's letter.
3. Survive 60 seconds to pin your page to the Wall and earn today's matchbook. Your first run counts; later runs are practice.

## Why communities install it
- **A daily ritual:** a numbered page every day (No. 8, No. 9...), with a letter that gets harder through the week (rare letters on Monday, E on Sunday), and yesterday's results and Wordsmith of the day under today's page.
- **Shared, not solo:** everyone writes to the same prompt and letter. The Wall shows survivors' pieces with hearts, and the Graveyard shows the words that killed people.
- **About a minute to play,** with nothing to install or sign up for.
- **Comments stay human:** the app posts one pinned prompt comment per day. It comments for a player only after they preview and confirm.

## For moderators
- Install it and today's page is posted and pinned right away; after that, a new page every day at 00:01 UTC.
- The subreddit menu has **Post today's Type or Die** and **Post yesterday's Type or Die** for a missing day. Nothing is posted twice.
- Moderators can remove or approve Wall pieces. Pieces with 3 or more reports are hidden until reviewed, and a light profanity mask applies to everything shown.
- No settings, no external services: game data lives in the app's Redis, and the app makes no outside network calls.

## Data and privacy
Stores each player's runs (text, timing, score) and Wall hearts for that subreddit only. No data leaves Reddit.
