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
