# V2 "In a world without the letter V": movie-trailer parody built from REAL Reddit screen recordings
# (Safari, r/TypeOrDieGame No. 8, practice runs) + real Reddit screenshots. Voice: gpt-4o-mini-tts clips t1..t12.wav.
# usage: python render.py IN_DIR OUT_DIR h|v [--stills t1,t2,...]
import sys, os, wave, math, subprocess, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

IN, OUT, MODE = sys.argv[1], sys.argv[2], sys.argv[3]
STILLS = [float(x) for x in sys.argv[5].split(',')] if len(sys.argv) > 5 and sys.argv[4] == '--stills' else None
os.makedirs(OUT, exist_ok=True)
FPS = 30; SR = 48000
BG = (16, 11, 9); CREAM = (243, 233, 216); STAMP = (196, 58, 40); EMBER = (255, 140, 50); DIM = (150, 132, 112)

def ttf(woff, out):
    p = os.path.join(OUT, out)
    if not os.path.exists(p):
        f = TTFont(os.path.join(IN, woff)); f.flavor = None; f.save(p)
    return p
COND = ttf('barlow-condensed-latin-800-normal.woff2', 'cond.ttf')
MONO = ttf('space-mono-latin-700-normal.woff2', 'mono.ttf')
_f = {}
def F(p, s):
    if (p, s) not in _f: _f[(p, s)] = ImageFont.truetype(p, s)
    return _f[(p, s)]

# ---------------- shots ----------------
# (voice clip, duration, source, src_start, speed, caption, fire level, panel brightness)
# r0 = feed post, r1 = silence death, r2 = V death, r3 = ghost replay; still: = real screenshot
SHOTS = [
    (1, 2.4, 'r1', 0.3, 0.0, 'IN A WORLD…', 0.0, 0.32),
    (2, 2.4, 'r1', 0.3, 0.0, 'WITHOUT THE LETTER V.', 0.0, 0.55),
    (3, 5.8, 'r1', 0.8, 1.0, 'ONE WRITER. ONE PAGE. SIXTY SECONDS.', 0.0, 1.0),
    (4, 3.0, 'r1', 6.6, 3.3, 'KEEP TYPING.', 0.0, 1.0),
    (5, 4.0, 'r1', 16.6, 1.25, 'STOP FOR FIVE SECONDS…', 0.0, 1.0),
    (6, 3.6, 'r1', 21.6, 1.0, '…AND THE PAGE BURNS.', 0.7, 1.0),
    (7, 3.3, 'r2', 5.6, 1.0, 'TYPE THE FORBIDDEN LETTER…', 0.15, 1.0),
    (8, 3.1, 'r2', 8.9, 1.0, '…AND YOU NEVER FINISH THE WORD.', 0.85, 1.0),
    (9, 6.5, 'r3', 0.8, 1.8, 'EVERY BURNT PAGE LEAVES A GHOST.', 0.6, 1.0),
    (10, 4.8, 'still:4-survivor-matchbook.png|3-death-flood.png', 0, 0, 'SOME PAGES SURVIVE. MOST DO NOT.', 0.0, 1.0),
    (11, 3.8, 'r0', 0.0, 1.0, 'TOMORROW, A NEW LETTER FALLS.', 0.0, 1.0),
    (12, 8.6, 'r0', 3.4, 0.0, '', 0.35, 0.8),
]
FIRST_KEY = {'r1': 1.5, 'r2': 1.2}; DEATH = {'r1': (22.0, 'QUIET'), 'r2': (9.0, 'V')}
starts = []; t = 0.0
for s in SHOTS: starts.append(t); t += s[1]
DUR = t
def shot_at(t):
    i = max(k for k in range(len(SHOTS)) if starts[k] <= t + 1e-9) if t > 0 else 0
    return i, t - starts[i]

# ---------------- audio ----------------
def readwav(p):
    with wave.open(p) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
N = int(DUR * SR) + SR
voice = np.zeros(N, np.float32); sfx = np.zeros(N, np.float32)
rng = np.random.default_rng(8)
VOFF = {1: 0.95, 2: 0.25}
for i, s in enumerate(SHOTS):
    c = readwav(os.path.join(IN, f't{s[0]}.wav')); a = int((starts[i] + VOFF.get(s[0], 0.2)) * SR); voice[a:a + len(c)] += c
def add(sig, at, gain=1.0):
    a = int(at * SR); b = min(N, a + len(sig)); sfx[a:b] += sig[:b - a] * gain
def env(n, attack, decay):
    x = np.arange(n) / SR; return np.minimum(1, x / max(attack, 1e-4)) * np.exp(-x / decay)
def hp(x): return np.diff(x, prepend=0)
def lp(x, k): return np.convolve(x, np.ones(k) / k, 'same')
def click(gain=0.5):
    n = int(0.03 * SR); return hp(rng.standard_normal(n)) * env(n, 0.0005, 0.006) * gain + np.sin(2 * np.pi * 1800 * np.arange(n) / SR) * env(n, 0.0005, 0.004) * gain * 0.3
def boom(gain=1.0, f=42):
    n = int(2.2 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * (f + 30 * np.exp(-x * 6)) * x) * np.exp(-x * 1.6) + lp(rng.standard_normal(n), 30) * np.exp(-x * 5) * 0.6) * gain
# match strike: scratch, then ignition whoosh, then a little crackle
n = int(0.16 * SR); add(hp(hp(rng.standard_normal(n))) * env(n, 0.01, 0.05) * 0.35, 0.35)
n = int(1.1 * SR); add(lp(rng.standard_normal(n), 6) * env(n, 0.05, 0.35) * 0.6, 0.48)
for k in range(10): add(click(0.25), 0.55 + rng.random() * 1.6)
# drone bed
x = np.arange(N) / SR
drone = (np.sin(2 * np.pi * 55 * x) + 0.6 * np.sin(2 * np.pi * 82.4 * x + 1)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * x)) * 0.045
drone += lp(rng.standard_normal(N), 200) * 0.6
sfx += drone * np.clip(x / 1.5, 0, 1)
# keystrokes during typing shots, faster in the fast-forward
for i, s in enumerate(SHOTS):
    if s[2] in ('r1', 'r2', 'r3') and s[4] > 0 and s[0] in (3, 4, 7, 9):
        tt = starts[i] + 0.1; end = starts[i] + s[1] - (0.6 if s[0] in (7,) else 0.2)
        if s[0] == 9: end = starts[i] + (9.0 - s[3]) / s[4]
        while tt < end:
            add(click(0.45), tt); tt += rng.uniform(0.06, 0.24) / max(1.0, s[4] * 0.8)
# heartbeat through the countdown
for k in range(4): add(boom(0.55, 38)[:int(0.5 * SR)], starts[4] + 0.6 + k * 0.85); add(boom(0.35, 38)[:int(0.4 * SR)], starts[4] + 0.85 + k * 0.85)
# booms on each death and on the title
BOOMS = [starts[5] + 0.9, starts[7] + 0.15, starts[8] + (9.2 - SHOTS[8][3]) / SHOTS[8][4], starts[11] + 0.15]
for b in BOOMS: add(boom(1.0), b)
# fire bed that follows the fire level
def fire_level(t):
    i, lt = shot_at(t); lv = SHOTS[i][6]
    if i == 5: lv *= min(1, max(0, (lt - 0.7) / 0.6))
    if i == 8: lv *= min(1, 0.4 + max(0, (lt - (9.0 - SHOTS[8][3]) / SHOTS[8][4]) / 0.4))
    if i == 11: lv *= min(1, lt / 0.4)
    return lv
lvl = np.array([fire_level(k / 100) for k in range(int(DUR * 100) + 100)])
lvs = np.repeat(lvl, SR // 100)[:N]; lvs = np.pad(lvs, (0, N - len(lvs)))
roar = lp(np.cumsum(rng.standard_normal(N)) * 0.02 - lp(np.cumsum(rng.standard_normal(N)) * 0.02, 2000), 8)
roar = roar / (np.abs(roar).max() + 1e-9)
crack = np.zeros(N, np.float32)
for k in range(int(DUR * 25)):
    a = int(rng.random() * (N - 2000)); crack[a:a + 400] += hp(rng.standard_normal(400)) * np.exp(-np.arange(400) / 60) * rng.random()
sfx += (roar * 0.35 + crack * 0.25) * lvs
venv = lp(np.abs(voice), 2400); duck = 1 - 0.75 * np.clip(venv / 0.015, 0, 1)
mix = voice * 1.7 + sfx * 0.4 * duck
mix = mix[:int(DUR * SR)]; mix = mix / max(1.0, np.abs(mix).max() / 0.95)
with wave.open(os.path.join(OUT, 'mix.wav'), 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
with wave.open(os.path.join(OUT, 'voice.wav'), 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(voice[:int(DUR * SR)], -1, 1) * 32767).astype(np.int16).tobytes())

if MODE == 'audio': print('audio only', round(DUR, 2)); sys.exit()
# ---------------- layout ----------------
if MODE == 'h':
    W, H = 1920, 1080; PH = 1000; PW = round(800 * PH / 1446); PX, PY = 1240, 40
    CAP = (130, 330, 1130, 760); CAPSZ = 132; TIM = (130, 110)
else:
    W, H = 1080, 1920; PW = 860; PH = round(1446 * PW / 800); PX, PY = (W - PW) // 2, 1920 - PH - 50
    CAP = (70, 60, 1010, 300); CAPSZ = 104; TIM = (PX + 24, PY + PH - 150)

# vignette + candle glow masks
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = PX + PW / 2, PY + PH / 2
rr = np.sqrt(((xx - cx) / (W * 0.75)) ** 2 + ((yy - cy) / (H * 0.75)) ** 2)
VIG = np.clip(1.2 - rr * 0.8, 0.3, 1)[..., None]
GLOW = np.exp(-(((xx - cx) / (W * 0.35)) ** 2 + ((yy - (PY + PH)) / (H * 0.45)) ** 2))[..., None]

# ---------------- sources ----------------
FILES = {'r0': 'r0-feed.mov', 'r1': 'r1-silence.mov', 'r2': 'r2-letter.mov', 'r3': 'r3-ghost.mov'}
CROP = {'r0': 180, 'r1': 282, 'r2': 282, 'r3': 282}
class Clip:
    def __init__(s, name, start):
        s.name, s.t0 = name, start; s.fps = 60.0; s.cur = None; s.ct = start - 1
        s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', os.path.join(IN, FILES[name]),
                                '-vf', f'crop=800:1446:0:{CROP[name]},scale={PW}:{PH}:flags=lanczos,fps=60', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                               stdout=subprocess.PIPE)
    def at(s, src_t):
        while s.ct + 1e-6 < src_t or s.cur is None:
            b = s.p.stdout.read(PW * PH * 3)
            if len(b) < PW * PH * 3: break
            s.cur = np.frombuffer(b, np.uint8).reshape(PH, PW, 3); s.ct = s.t0 if s.ct < s.t0 else s.ct + 1 / s.fps
        return s.cur
_clip = {}; _still = {}
def still(name):
    if name not in _still: _still[name] = np.array(Image.open(os.path.join(IN, name)).convert('RGB').resize((PW, PH), Image.LANCZOS))
    return _still[name]
def panel(i, lt):
    src, s0, sp = SHOTS[i][2], SHOTS[i][3], SHOTS[i][4]
    if src.startswith('still:'):
        names = src[6:].split('|'); k = min(int(lt / (SHOTS[i][1] / len(names))), len(names) - 1)
        return still(names[k]), None
    key = (i, src)
    if key not in _clip:
        for k in list(_clip): _clip[k].p.kill(); del _clip[k]
        _clip[key] = Clip(src, s0)
    st = s0 + lt * sp
    return _clip[key].at(st), st

# fire texture: smooth noise (bilinear-upscaled random grids) scrolled upward
_fr = np.random.default_rng(3)
def _smooth(gh, gw, h, w): return np.array(Image.fromarray((_fr.random((gh, gw)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(np.float32) / 255
FH, FW = H // 6, W // 6
N1 = _smooth(18, 14, FH * 3, FW); N2 = _smooth(40, 30, FH * 3, FW)
def fire_rgba(level, t):
    if level <= 0.01: return None
    h, w = FH, FW
    o1 = int(t * 55) % (2 * h); o2 = int(t * 120) % (2 * h)
    n = 0.6 * N1[2 * h - o1:3 * h - o1] + 0.4 * N2[2 * h - o2:3 * h - o2]
    ys = (np.arange(h)[:, None] / h)
    height = 0.22 + 0.5 * level
    a = np.clip((ys - (1 - height)) / height * 1.5 + (n - 0.5) * 1.5, 0, 1) ** 1.8 * min(1, level * 1.3)
    a *= 0.6 + 0.4 * np.clip(np.abs(np.arange(w) - w / 2)[None, :] / (w / 2) + 0.2, 0, 1)
    hot = np.clip(a * 1.3, 0, 1)
    col = np.zeros((h, w, 4), np.float32)
    col[..., 0] = 200 + 55 * hot; col[..., 1] = 30 + 120 * hot ** 2.2; col[..., 2] = 10 + 30 * hot ** 3; col[..., 3] = a * 230
    return Image.fromarray(col.astype(np.uint8), 'RGBA').resize((W, H), Image.BICUBIC)

def ease(x): x = min(max(x, 0), 1); return x * x * (3 - 2 * x)
def wrap(d, text, font, width):
    out, cur = [], ''
    for w_ in text.split():
        tst = (cur + ' ' + w_).strip()
        if d.textlength(tst, font=font) <= width or not cur: cur = tst
        else: out.append(cur); cur = w_
    if cur: out.append(cur)
    return out

def caption(frame, text, lt, red):
    if not text: return
    d = ImageDraw.Draw(frame); x0, y0, x1, y1 = CAP; size = CAPSZ
    f = F(COND, size); lines = wrap(d, text, f, x1 - x0)
    while len(lines) > 3: size -= 8; f = F(COND, size); lines = wrap(d, text, f, x1 - x0)
    lh = int(size * 1.0); tot = lh * len(lines); y = y0 + ((y1 - y0) - tot) // 2
    a = ease(lt / 0.45)
    for ln in lines:
        lw = d.textlength(ln, font=f); x = (W - lw) / 2 if MODE == 'v' else x0
        col = tuple(int(c * a + b * (1 - a)) for c, b in zip(STAMP if red else CREAM, BG))
        d.text((x, y), ln, font=f, fill=col, stroke_width=7, stroke_fill=BG); y += lh

def timer(frame, src, st):
    if src not in FIRST_KEY or st is None: return
    el = st - FIRST_KEY[src]
    if el < 0: return
    dt, why = DEATH[src]; dead = st >= dt
    el = min(el, dt - FIRST_KEY[src])
    d = ImageDraw.Draw(frame); x, y = TIM
    big = F(MONO, 64 if MODE == 'h' else 52); small = F(MONO, 26)
    txt = f'{int(el // 60)}:{el % 60:05.2f}'
    bw = d.textlength(txt, font=big) + 40
    d.rectangle((x, y, x + max(bw, 330), y + 118), fill=(8, 6, 5))
    d.text((x + 20, y + 10), 'ANY% NO-V', font=small, fill=STAMP)
    d.text((x + 20, y + 40), txt, font=big, fill=STAMP if dead else CREAM)
    if dead: d.text((x + max(bw, 330) - 20, y + 10), f'DNF · {why}', font=small, fill=STAMP, anchor='ra')

def endcard(frame, lt):
    d = ImageDraw.Draw(frame); a = ease(lt / 0.5)
    if MODE == 'h': x, y, s1 = 130, 300, 230
    else: x, y, s1 = W // 2, 30, 150
    col = tuple(int(c * a + b * (1 - a)) for c, b in zip(CREAM, BG))
    anchor = 'la' if MODE == 'h' else 'ma'
    d.text((x, y), 'TYPE OR DIE', font=F(COND, s1), fill=col, anchor=anchor)
    b = ease((lt - 0.8) / 0.5)
    c2 = tuple(int(c * b + bb * (1 - b)) for c, bb in zip(STAMP, BG)); c3 = tuple(int(c * b + bb * (1 - b)) for c, bb in zip(DIM, BG))
    fm = F(MONO, 44 if MODE == 'h' else 38)
    g = 60 if MODE == 'h' else 46
    d.text((x, y + s1 + 10), 'r/TypeOrDieGame', font=fm, fill=c2, anchor=anchor)
    d.text((x, y + s1 + 10 + g), 'A new page every day.', font=fm, fill=c3, anchor=anchor)
    if MODE == 'h': d.text((x, y + s1 + 130), 'Keep typing. Or burn.', font=fm, fill=c3, anchor=anchor)

def render(t):
    i, lt = shot_at(t); s = SHOTS[i]
    img, st = panel(i, lt)
    arr = img.astype(np.float32)
    br = s[7]
    if i == 0:  # match strike lights the page
        br = 0.0 if lt < 0.45 else s[7] * ease((lt - 0.45) / 0.5)
    if i <= 1: br *= 0.9 + 0.1 * math.sin(t * 13) * math.sin(t * 7.3)
    if i == 1: br = s[7] + (1 - s[7]) * 0.2 * ease(lt / s[1])
    if i == 11: br = 0.8
    frame = np.zeros((H, W, 3), np.float32); frame[:] = BG
    flick = 0.85 + 0.15 * math.sin(t * 9.1) * math.sin(t * 3.7 + 1)
    frame += GLOW * np.array(EMBER, np.float32) * 0.22 * flick * (0.4 + br)
    zoom = 1.0
    if i == 1: zoom = 1 + 0.5 * ease(lt / s[1])  # push into the banned letter
    if zoom != 1:
        z = Image.fromarray(img).resize((int(PW * zoom), int(PH * zoom)), Image.LANCZOS)
        ox, oy = int(PW * 0.12 * (zoom - 1) / 0.5 * 0), int(PH * 0.28 * (zoom - 1))
        arr = np.array(z.crop((int(PW * 0.1 * (zoom - 1)), oy, int(PW * 0.1 * (zoom - 1)) + PW, oy + PH))).astype(np.float32)
    frame[PY:PY + PH, PX:PX + PW] = arr * br
    frame *= VIG
    fr = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(fr); d.rectangle((PX - 2, PY - 2, PX + PW + 1, PY + PH + 1), outline=(40, 30, 26), width=2)
    fl = fire_rgba(fire_level(t), t)
    if fl is not None: fr.paste(fl, (0, 0), fl)
    # embers
    lv = fire_level(t)
    if lv > 0.05:
        r = random.Random(int(t * FPS) // 2)
        for k in range(int(60 * lv)):
            ex = r.random() * W; ey = H - ((r.random() * H + t * 260 * (0.5 + r.random())) % (H * 0.9))
            rad = 2 + r.random() * 4; d.ellipse((ex - rad, ey - rad, ex + rad, ey + rad), fill=(255, 170 + int(r.random() * 70), 60))
    if i == 11: endcard(fr, lt)
    else: caption(fr, s[5], lt, red=i in (1, 5, 7))
    timer(fr, s[2], st)
    # shake on booms
    sh = 0
    for b in BOOMS:
        if 0 <= t - b < 0.35: sh = int(16 * math.sin((t - b) * 80) * (0.35 - (t - b)) / 0.35)
    if sh: fr = Image.fromarray(np.roll(np.array(fr), sh, axis=1))
    # fade out the last half second
    if t > DUR - 0.6: fr = Image.fromarray((np.array(fr) * max(0, (DUR - t) / 0.6)).astype(np.uint8))
    return fr

if STILLS:
    for tt in STILLS: render(tt).save(os.path.join(OUT, f'still-{MODE}-{tt:05.2f}.png'))
    print('starts', [round(x, 2) for x in starts], 'dur', round(DUR, 2)); sys.exit()

out = os.path.join(OUT, f'video-{MODE}.mp4')
ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-i', os.path.join(OUT, 'mix.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
                       '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-af', 'loudnorm=I=-14:TP=-1.5', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for fi in range(int(DUR * FPS)):
    ff.stdin.write(render(fi / FPS).tobytes())
ff.stdin.close(); ff.wait()
print('wrote', out, round(DUR, 2))
