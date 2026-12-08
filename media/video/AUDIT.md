# V2 "In a world without the letter V": audit

Files: `typeordie_v2-in-a-world_16x9.mp4` (1920x1080), `typeordie_v2-in-a-world_9x16.mp4` (1080x1920), `typeordie_v2-voice-only.wav`. Brief: `story-brief.md`. Script: `src/lines.txt`. Renderer: `src/render.py` (Pillow frames piped to ffmpeg, rendered on a burst Azure VM). Raw footage: `raw/`.

| What | Status |
|---|---|
| App footage | **Real** screen recordings (macOS `screencapture -v`) of the live game on Reddit in Safari, 400 px window, 9 Dec 2026 ~01:55 IST: r/TypeOrDieGame post No. 8 (no V). `r0` feed post, `r1` practice run → "You went quiet.", `r2` practice run → "V caught you." on "mov", `r3` the app's own ghost replay of r2. Cropped to the game; nothing redrawn. |
| Typing in the footage | **Scripted**: the practice runs were typed by an automated System Events keystroke script (random 50–240 ms gaps), not by a person's hands. Practice only; nothing was posted, commented or voted. |
| Speed | "Keep typing" plays r1 at 3.3x, the countdown at 1.25x and the ghost replay at 1.8x. Everything else is real time. |
| Stills | Real Reddit screenshots: `4-survivor-matchbook.png` (No. 7, the account's real survival, 93 words) and `3-death-flood.png` (a practice run). |
| "ANY% NO-V" timer | **Added in the edit** (speedrun parody, not in the app). It counts from the first keystroke visible in each recording and freezes when the page burns. |
| Fire, embers, candle glow, shake | **Added in the edit**. The red flood and "You went quiet." / "V caught you." screens under them are the app's own. |
| Voice | **AI**: Azure OpenAI gpt-4o-mini-tts, voice "onyx", directed as a movie-trailer narrator; pitched down 8% with light echo. |
| Sound | Match strike, keystroke clicks, heartbeat, booms, fire roar and drone are **synthesised** in numpy. No music, no samples. |
| Length | 51.3 s, both cuts. 16:9 1920x1080 and 9:16 1080x1920, H.264 + AAC, loudness-normalised to -14 LUFS. |
| Speech-to-text check (gpt-4o-transcribe on the final 16:9 mix) | Word for word: "In a world without the letter V, one writer, one blank page, sixty seconds. Keep typing. Stop for five seconds and the page burns. Type the forbidden letter and you never finish the word. Every burnt page leaves a ghost. Every keystroke replayed. Some pages survive. Most do not. Tomorrow a new letter falls. Type or die. A new page every day on R slash type or die game." The first mix buried the voice under the effects; the effects are now ducked under the voice. |

Not yet done: nobody has watched it end to end with sound. It was checked only through this transcript and contact sheets (one frame every 3 s for 16:9, every 4.5 s for 9:16).

## Upload description (paste)
Type or Die is a daily writing game on Reddit: keep typing for 60 seconds. Stop for 5, or type today's banned letter, and your page burns. A new page and a new banned letter every day at r/TypeOrDieGame.

Disclosures: all app footage is real screen recording of the live game on Reddit (practice runs, typed by an automated keystroke script); parts are sped up (3.3x, 1.8x, 1.25x). The narrator voice is AI-generated (Azure OpenAI gpt-4o-mini-tts). The speedrun timer, fire and embers are added in the edit, and the sound effects are synthesised.
