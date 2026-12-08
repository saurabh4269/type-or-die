# Builds the Type or Die "HOW TO PLAY" (3 comic beats) and "KNOW YOUR SCREEN" (1 big screenshot, 3 callouts) pages.
# Replaces the dense manual.html. Narrator comes from tod_comics.match().
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from tod_comics import match
D = os.path.dirname(os.path.abspath(__file__))

HEAD = '''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Bangers&family=Comic+Neue:wght@700&family=Permanent+Marker&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>
:root{--ink:#24211F;--red:#C8382A;--cream:#F4EAD5;--paper:#FBF5E7}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:700px;height:%dpx;overflow:hidden}
body{position:relative;color:var(--ink);font-family:'Comic Neue',sans-serif;
 background:radial-gradient(rgba(200,56,42,.16) 1.3px,transparent 1.8px) 0 0/9px 9px,var(--cream)}
.frame{position:absolute;inset:12px;border:4px solid var(--ink);pointer-events:none}
.frame:after{content:"";position:absolute;inset:5px;border:1.5px solid var(--ink)}
.band{position:absolute;left:26px;right:26px;top:26px;height:128px;background:var(--ink);overflow:hidden;
 background-image:radial-gradient(rgba(244,234,213,.10) 1.4px,transparent 2px);background-size:8px 8px}
.kick{position:absolute;left:24px;top:16px;font-family:'Space Mono';font-size:15px;letter-spacing:2px;color:#E9B8AE}
.band h1{position:absolute;left:22px;top:38px;font-family:'Archivo Black';font-size:62px;line-height:1;color:var(--cream);letter-spacing:1px;
 text-shadow:4px 4px 0 var(--red)}
.pg{position:absolute;bottom:20px;left:0;right:0;text-align:center;font-family:'Archivo Black';font-size:18px}
.pg span{background:var(--cream);padding:0 14px}
.sticker{position:absolute;font-family:'Bangers';letter-spacing:1.5px;text-align:center;line-height:1}
</style></head><body>'''

def burning_match(w=200):
    # big diagonal match with a two-colour flame (ink + red on cream)
    return f'''<svg viewBox="0 0 200 200" width="{w}" style="overflow:visible"><g transform="rotate(28 100 100)">
<rect x="92" y="78" width="18" height="150" rx="3" fill="#E7C894" stroke="#F4EAD5" stroke-width="3"/>
<path d="M98 92 v120" stroke="#b9925c" stroke-width="2"/>
<ellipse cx="101" cy="78" rx="17" ry="21" fill="#C8382A" stroke="#F4EAD5" stroke-width="3"/>
<path d="M101 -38 C128 0 140 22 132 48 C126 66 114 74 101 74 C86 74 72 64 70 46 C66 20 86 8 92 -14 C96 2 100 8 106 12 C110 -6 106 -22 101 -38z" fill="#C8382A" stroke="#F4EAD5" stroke-width="3"/>
<path d="M101 10 C114 28 120 40 116 54 C112 64 106 68 101 68 C93 68 86 62 86 52 C86 38 96 32 101 10z" fill="#F4EAD5"/>
</g></svg>'''

def keyboard():
    keys = ''.join(f'<rect x="{8+c*17}" y="{40+r*15}" width="13" height="11" rx="2" fill="#fff" stroke="#24211F" stroke-width="2"/>' for r in range(3) for c in range(6))
    return f'''<svg viewBox="0 0 120 100" width="150"><rect x="4" y="2" width="104" height="34" rx="4" fill="#F4EAD5" stroke="#24211F" stroke-width="3"/>
<path d="M14 14 h46 M14 24 h70" stroke="#24211F" stroke-width="3"/><rect x="86" y="20" width="3" height="10" fill="#C8382A"/>
<rect x="2" y="36" width="108" height="52" rx="5" fill="#E9DFC9" stroke="#24211F" stroke-width="3"/>{keys}</svg>'''

def matches(out, h=60):
    one = lambda dead: f'''<svg viewBox="0 0 30 90" width="26" style="overflow:visible">
{'' if dead else '<path d="M15 -26 C26 -12 28 -2 24 6 C21 12 18 14 15 14 C10 14 6 10 6 4 C6 -6 13 -10 15 -26z" fill="#C8382A" stroke="#24211F" stroke-width="2.5"/>'}
{'<path d="M12 -8 q-8 -10 0 -18 q8 -8 0 -16" stroke="#8a827a" stroke-width="2.5" fill="none"/>' if dead else ''}
<rect x="11" y="18" width="9" height="{70 if not dead else 56}" rx="2" fill="{'#2e2a27' if dead else '#E7C894'}" stroke="#24211F" stroke-width="2.5"/>
<ellipse cx="15.5" cy="17" rx="8" ry="10" fill="{'#3a3532' if dead else '#C8382A'}" stroke="#24211F" stroke-width="2.5"/></svg>'''
    return '<div style="display:flex;gap:6px;align-items:flex-end">' + ''.join(one(i < out) for i in range(5)) + '</div>'

def beat(n, title, line, art, top, h=262, tsize=60):
    return f'''<div style="position:absolute;left:40px;right:40px;top:{top}px;height:{h}px;background:var(--paper);border:4px solid var(--ink);box-shadow:7px 7px 0 var(--ink)">
<div style="position:absolute;left:0;top:0;width:290px;height:100%;overflow:hidden;border-right:4px dashed var(--ink)">{art}</div>
<div style="position:absolute;left:310px;right:18px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
<div style="display:flex;align-items:center;gap:12px"><div style="flex:none;width:50px;height:50px;border-radius:50%;background:var(--red);color:var(--cream);border:3px solid var(--ink);font-family:'Archivo Black';font-size:30px;display:flex;align-items:center;justify-content:center">{n}</div>
<div style="font-family:'Bangers';font-size:{tsize}px;letter-spacing:2px;line-height:.95">{title}</div></div>
<div style="font-size:30px;line-height:1.15;margin-top:14px">{line}</div></div></div>'''

A1 = f'''<div style="position:absolute;left:10px;top:24px">{match('type','happy',w=100)}</div>
<div style="position:absolute;left:118px;top:150px">{keyboard()}</div>
<div style="position:absolute;left:120px;top:12px;font-family:'Space Mono';font-size:24px;line-height:1.05;color:var(--ink)">
<div style="transform:rotate(-8deg) translate(40px,0)">pigeon,</div><div style="transform:rotate(5deg) translate(70px,8px);color:var(--red)">please</div><div style="transform:rotate(-4deg) translate(30px,16px)">step…</div></div>
<div class="sticker" style="left:178px;top:112px;font-size:28px;color:var(--red);transform:rotate(-6deg)">TAP TAP!</div>'''
A2 = f'''<div style="position:absolute;left:6px;top:28px">{match('shrug','sweat',w=100)}</div>
<div style="position:absolute;left:116px;top:110px">{matches(2)}</div>
<div class="sticker" style="left:130px;top:20px;font-size:42px;color:var(--red);transform:rotate(-6deg)">TSSSS…</div>'''
A3 = f'''<div style="position:absolute;left:142px;top:4px;font-family:'Bangers';font-size:250px;line-height:1;color:var(--red);-webkit-text-stroke:5px var(--ink);transform:rotate(6deg)">V</div>
<div style="position:absolute;left:8px;top:32px">{match('panic','scream',w=100)}</div>
<div class="sticker" style="left:96px;top:10px;font-size:34px;transform:rotate(-12deg)">AAAH!</div>'''

H1 = 1080
how = (HEAD % H1) + f'''<div class="frame"></div>
<div class="band"><div class="kick">TYPE OR DIE · INSTRUCTION BOOKLET</div><h1>HOW TO PLAY</h1></div>
<div style="position:absolute;right:22px;top:-10px;z-index:3">{burning_match(140)}</div>
<div class="sticker" style="left:250px;top:140px;z-index:4;background:var(--red);color:var(--cream);border:3px solid var(--ink);padding:7px 12px 5px;font-size:24px;transform:rotate(-4deg);box-shadow:3px 3px 0 var(--ink)">WARNING: FLAMMABLE BOOKLET</div>
{beat(1, 'TYPE!', 'Write anything, nonstop, for 60 seconds.', A1, 196)}
{beat(2, "DON'T STOP!", 'Go quiet and the matches burn out. Then the page burns.', A2, 486)}
{beat(3, 'NEVER TYPE THE <span style="color:var(--red)">BANNED LETTER!</span>', "Today it's <b style='color:var(--red)'>V</b>. Type it once and you're out.", A3, 776, tsize=48)}
<div class="sticker" style="left:530px;top:176px;z-index:4;width:112px;height:112px;border-radius:50%;background:var(--cream);border:4px solid var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(12deg);box-shadow:3px 3px 0 var(--ink)"><span style="font-size:52px;color:var(--red)">60</span><span style="font-size:24px">SEC</span></div>
<div class="pg"><span>— 3 —</span></div></body></html>'''
open(os.path.join(D, 'howto-beats.html'), 'w').write(how)

# ---------- KNOW YOUR SCREEN: one real screenshot (2-writing-under-pressure.png, 800 px wide = 2x of 400 css)
K = 0.535                # display px per source px
SX, SY = 250, 196        # screenshot position on the page
CW, CH = 778, 760        # source crop (drops "No. 8" + speaker; keeps the faded first line)
P = lambda x, y: (SX + x * K, SY + y * K)
H2 = 760
def label(x, y, big, small, w=190):
    return f'''<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px"><div style="font-family:'Permanent Marker';font-size:34px;line-height:1.0;color:var(--red)">{big}</div>
<div style="font-size:24px;line-height:1.12;margin-top:6px">{small}</div></div>'''
def arrow(x1, y1, cx, cy, x2, y2):
    return f'<path d="M{x1} {y1} Q{cx} {cy} {x2} {y2}" stroke="#24211F" stroke-width="8" fill="none" stroke-linecap="round" marker-end="url(#ah)"/>'
def ring(x, y, rx, ry, rot=-3):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="none" stroke="#C8382A" stroke-width="4.5" transform="rotate({rot} {x} {y})"/>'
tx, ty = P(158, 70); nx, ny = P(70, 128); mx, my = P(108, 238)
scr = f'''<div style="position:absolute;left:{SX}px;top:{SY}px;width:{CW*K:.0f}px;height:{CH*K:.0f}px;overflow:hidden;border:4px solid var(--ink);box-shadow:8px 8px 0 var(--ink);background:#F4EAD5">
<img src="2-writing-under-pressure.png" style="width:{800*K:.0f}px;display:block;margin:-4px 0 0 -4px"></div>'''
svg = f'''<svg style="position:absolute;left:0;top:0;z-index:5;overflow:visible" width="700" height="{H2}" viewBox="0 0 700 {H2}">
<defs><marker id="ah" markerWidth="3.4" markerHeight="3.4" refX="1.6" refY="1.7" orient="auto"><path d="M0 0 L3.4 1.7 L0 3.4z" fill="#24211F"/></marker></defs>
{ring(tx-14, ty, 74, 25)}{ring(nx-4, ny, 31, 14)}{ring(mx-8, my, 52, 18)}
{arrow(178, 226, 214, 214, SX+4, ty-4)}
{arrow(196, 360, 236, 320, SX+6, ny+12)}
{arrow(200, 520, 250, 470, SX+14, my+28)}</svg>'''
screen = (HEAD % H2) + f'''<div class="frame"></div>
<div class="band"><div class="kick">TYPE OR DIE · INSTRUCTION BOOKLET</div><h1 style="font-size:50px;top:48px">KNOW YOUR SCREEN</h1></div>
{scr}
{label(34, 196, 'TIME LEFT', 'Hit 0 and you survive.', 150)}
{label(34, 340, 'BANNED<br>LETTER', 'Type it and you&#8217;re out.', 160)}
{label(34, 500, 'THE<br>MATCHES', 'One burns out per quiet second.', 175)}
<div style="position:absolute;left:612px;top:614px">{match('point','happy',flip=True,w=40)}</div>
<div style="position:absolute;left:214px;top:628px;font-family:'Space Mono';font-weight:700;font-size:15px">real screen · r/TypeOrDieGame · page No. 8</div>
{svg}
<div class="pg"><span>— 4 —</span></div></body></html>'''
open(os.path.join(D, 'screen-callouts.html'), 'w').write(screen)
print('ok', H1, H2)
