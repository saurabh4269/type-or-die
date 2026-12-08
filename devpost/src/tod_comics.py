# Builds the Type or Die comic pages (McCloud-style B&W panels, matchstick narrator).
import os
D='/private/tmp/claude-501/-Users-saurabh--t3-projects-reddit-game-of-day/6e5f996c-b7e9-49dd-8269-91112e7c06cc/scratchpad/comics-unused'
RED='#C8382A'
def match(pose='point',face='calm',burnt=False,flip=False,w=110):
    head = '#2b2826' if burnt else RED
    eyes = ('<path d="M38 34 l8 8 M46 34 l-8 8 M56 34 l8 8 M64 34 l-8 8" stroke="#eee" stroke-width="3"/>' if burnt else
            '<ellipse cx="41" cy="38" rx="3.6" ry="5" fill="#111"/><ellipse cx="60" cy="38" rx="3.6" ry="5" fill="#111"/>')
    mouth = {'calm':'<path d="M42 54 q9 7 18 0" stroke="#111" stroke-width="3" fill="none"/>',
             'worry':'<path d="M42 57 q9 -6 18 0" stroke="#111" stroke-width="3" fill="none"/><path d="M76 22 q4 8 0 12 q-5 -4 0 -12z" fill="#7cc4ff" stroke="#111" stroke-width="2"/>',
             'open':'<ellipse cx="51" cy="56" rx="7" ry="5" fill="#111"/>',
             'happy':'<path d="M40 51 q11 16 22 0 z" fill="#111"/>',
             'sweat':'<path d="M42 58 q9 -6 18 0" stroke="#111" stroke-width="3" fill="none"/><path d="M78 18 q5 9 0 13 q-6 -4 0 -13z M20 26 q-5 9 0 13 q6 -4 0 -13z M84 40 q4 7 0 10 q-5 -3 0 -10z" fill="#7cc4ff" stroke="#111" stroke-width="2"/>',
             'scream':'<ellipse cx="51" cy="58" rx="7" ry="10" fill="#111"/><path d="M34 26 l12 5 M68 26 l-12 5" stroke="#111" stroke-width="3"/>',
             'dead':'<path d="M42 56 h18" stroke="#eee" stroke-width="3"/>'}[ 'dead' if burnt else face]
    arms = {'point':'<path d="M42 96 L18 128 M58 96 L96 78" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="98" cy="77" r="4" fill="#111"/>',
            'shrug':'<path d="M42 96 L16 86 L8 70 M58 96 L84 86 L92 70" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>',
            'hold':'<path d="M42 96 L24 120 L40 128 M58 96 L80 116 L66 126" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>',
            'type':'<path d="M42 96 L62 126 L92 130 M58 96 L80 118 L104 122" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>',
            'panic':'<path d="M42 96 L16 72 L10 44 M58 96 L86 72 L92 44" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M4 40 l6 4 l6 -6 M86 38 l6 6 l6 -4" stroke="#111" stroke-width="3" fill="none" stroke-linecap="round"/>',
            'down':'<path d="M42 96 L28 140 M58 96 L72 140" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>'}[pose]
    smoke = '<path d="M50 6 q-10 -10 0 -18 q10 -8 0 -18 M62 4 q8 -8 0 -14" stroke="#888" stroke-width="3" fill="none"/>' if burnt else ''
    body = '#e9e2d6' if burnt else '#fff'
    tf = 'transform="translate(110,0) scale(-1,1)"' if flip else ''
    return f'''<svg viewBox="-5 -40 115 265" width="{w}" style="overflow:visible"><g {tf}>{smoke}
<rect x="40" y="66" width="22" height="112" rx="3" fill="{body}" stroke="#111" stroke-width="3.5"/>
<path d="M46 80 v80 M55 90 v60" stroke="#bbb" stroke-width="1.5"/>
{arms}
<path d="M45 178 L38 218 M57 178 L64 218" stroke="#111" stroke-width="4" stroke-linecap="round"/>
<path d="M51 8 C76 8 80 30 78 44 C76 64 62 72 51 72 C38 72 24 64 23 44 C22 28 30 8 51 8z" fill="{head}" stroke="#111" stroke-width="3.5"/>
{eyes}{mouth}</g></svg>'''

CSS='''<link href="https://fonts.googleapis.com/css2?family=Comic+Neue:wght@700&family=Bangers&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box;margin:0;padding:0}
body{background:#fff;font-family:'Comic Neue',sans-serif;color:#111}
.page{padding:18px}
.grid{display:grid;gap:14px}
.p{position:relative;border:3px solid #111;background:#fff;overflow:hidden}
.b{position:absolute;background:#fff;border:2.5px solid #111;border-radius:50%;padding:16px 20px;text-transform:uppercase;font-size:17px;line-height:1.12;text-align:center;font-weight:700}
.cap{position:absolute;background:#FFF3C8;border:2.5px solid #111;padding:6px 10px;text-transform:uppercase;font-size:15px;font-weight:700;line-height:1.15}
.fig{position:absolute}
.title{font-family:'Bangers';font-size:34px;letter-spacing:2px;margin:0 0 10px 2px}
.title span{color:#C8382A}
.sfx{position:absolute;font-family:'Bangers';color:#C8382A;letter-spacing:2px}
.shot{position:absolute;border:2.5px solid #111;overflow:hidden;background:#f5ecda}
.credit{font-size:12px;text-align:right;margin-top:6px;font-family:'Space Mono'}
</style>'''
def tail(dirn): # balloon tail rotation helper
    return {'bl':'left:22%;bottom:-11px;transform:rotate(45deg) skew(12deg,12deg)',
            'br':'right:22%;bottom:-11px;transform:rotate(45deg) skew(12deg,12deg)',
            'l':'left:-10px;top:45%;transform:rotate(135deg)',
            'r':'right:-10px;top:45%;transform:rotate(-45deg)'}[dirn]
def balloon(x,y,w,text,t='bl',fs=17):
    return f'<div class="b" style="left:{x}px;top:{y}px;width:{w}px;font-size:{fs}px">{text}<style>.b{id(text)%99999}</style></div>'.replace('</div>',f'<i style="position:absolute;{tail(t)};width:18px;height:18px;background:#fff;border-right:2.5px solid #111;border-bottom:2.5px solid #111;display:block"></i></div>',1)

matches = lambda out: '<div style="display:flex;gap:16px;align-items:flex-end">'+''.join(
    f'<div style="width:7px;height:{38 if i<out else 48}px;background:{"#2a2623" if i<out else "#9b7a52"};border:2px solid #111;position:relative;border-radius:2px"><div style="position:absolute;top:-14px;left:-7px;width:17px;height:19px;border-radius:50% 50% 45% 45%;border:2px solid #111;background:{"#3a3532" if i<out else "#C8382A"}"></div></div>' for i in range(5))+'</div>'

# ---------- 4-panel strip: the banned letter and the fire
P1=f'''<div class="p" style="height:340px">
<div class="cap" style="left:10px;top:10px">Page No. 8, Tuesday.</div>
{balloon(18,48,250,"Every day, one letter is banned.",'bl')}
<div class="fig" style="left:30px;top:118px">{match('point','calm',w=90)}</div>
<div style="position:absolute;left:170px;top:150px;width:150px;height:150px;border:9px solid #C8382A;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:Bangers;font-size:120px;line-height:1">V</div>
<div style="position:absolute;left:174px;top:218px;width:142px;height:9px;background:#C8382A;transform:rotate(-45deg)"></div>
</div>'''
P2=f'''<div class="p" style="height:340px">
{balloon(14,12,300,"So you write around it. No “move.” No “very.” No “leave.”",'bl',16)}
<div class="shot" style="left:100px;top:140px;width:228px;height:150px"><img src="2-writing-under-pressure.png" style="width:300px;margin:-44px 0 0 -8px"></div>
<div class="fig" style="left:4px;top:118px">{match('hold','calm',w=90)}</div>
</div>'''
P3=f'''<div class="p" style="height:340px">
<div class="cap" style="left:10px;top:10px">Then you stop to think…</div>
<div class="sfx" style="left:200px;top:50px;font-size:34px;transform:rotate(8deg)">TSSS…</div>
<div style="position:absolute;left:170px;top:130px">{matches(2)}</div>
{balloon(140,178,185,"…and the matches start going out.",'l',15)}
<div class="fig" style="left:24px;top:108px">{match('shrug','worry',w=92)}</div>
<div class="cap" style="right:10px;bottom:10px;background:#fff;font-size:13px">One per second<br>of silence.</div>
</div>'''
P4=f'''<div class="p" style="height:340px;background:#fbe9e5">
<div class="shot" style="left:12px;top:12px;width:230px;height:170px"><img src="3-death-flood.png" style="width:280px;margin:-150px 0 0 -10px"></div>
<div class="fig" style="left:236px;top:110px">{match('down',burnt=True,w=88)}</div>
{balloon(18,196,220,"Type it once, anywhere, and the page burns.",'r',15)}
<div class="cap" style="left:12px;bottom:10px;background:#111;color:#fff">Those are your famous last words.</div>
</div>'''
strip=f'''<!doctype html><html><head><meta charset="utf-8">{CSS}</head><body><div class="page" style="width:700px">
<div class="title">THE <span>BANNED LETTER</span>, EXPLAINED IN FOUR PANELS</div>
<div class="grid" style="grid-template-columns:1fr 1fr">{P1}{P2}{P3}{P4}</div>
<div class="credit">Panels 2 and 4 use real screenshots from r/TypeOrDieGame, page No. 8.</div></div></body></html>'''
open(os.path.join(D,'comic-banned-letter.html'),'w').write(strip)

# ---------- 3-panel tech strip
T1=f'''<div class="p" style="height:300px">
{balloon(10,10,190,"Phone keyboards lie. Gboard says “keyCode 229” for everything.",'bl',14)}
<div class="fig" style="left:20px;top:118px">{match('hold','worry',w=80)}</div>
<div style="position:absolute;left:120px;top:190px;width:70px;height:100px;border:3px solid #111;border-radius:10px;font-family:'Space Mono';font-size:13px;text-align:center;padding-top:30px">229<br>229<br>229</div></div>'''
T2=f'''<div class="p" style="height:300px">
{balloon(10,10,190,"So we ignore keys and diff the text on every input.",'br',14)}
<div style="position:absolute;left:20px;top:140px;width:170px;font-family:'Space Mono';font-size:13px;line-height:1.6">
<div style="border:2px solid #111;padding:2px 6px">pigeon, plea</div>
<div style="text-align:center;font-size:18px">↓</div>
<div style="border:2px solid #111;padding:2px 6px">pigeon, please<b style="color:#C8382A">␣</b></div>
<div style="margin-top:8px;font-family:'Comic Neue';font-size:14px;line-height:1.25;text-transform:uppercase">swipe · autocorrect · dictation:<br>same rules</div></div>
</div>'''
T3=f'''<div class="p" style="height:300px">
{balloon(10,10,190,"Then the server re-types your run before it counts.",'bl',14)}
<div style="position:absolute;left:12px;top:150px;width:128px;border:3px solid #111;padding:6px;font-family:'Space Mono';font-size:10px;line-height:1.35;background:#f3f3f3">SERVER<br>[dt,pos,del,ins]<br>173k words<br>no V? ✓</div>
<div class="fig" style="left:142px;top:118px">{match('shrug','open',w=72)}</div></div>'''
tech=f'''<!doctype html><html><head><meta charset="utf-8">{CSS}</head><body><div class="page" style="width:700px">
<div class="title">HOW THE PAGE <span>KNOWS</span></div>
<div class="grid" style="grid-template-columns:1fr 1fr 1fr">{T1}{T2}{T3}</div></div></body></html>'''
open(os.path.join(D,'comic-tech.html'),'w').write(tech)
