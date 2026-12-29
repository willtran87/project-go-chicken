"""Builds every tune and sound effect. uv run --no-project --with numpy --with scipy python audio/build_audio.py [names]"""
import json, subprocess, sys, tempfile, os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.io import wavfile
from synth import *

OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'; OUT.mkdir(parents=True, exist_ok=True)
PAD = .25
CH = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), '6': (0, 4, 7, 9), 'dim': (0, 3, 6, 9)}


def chord(c, base=48):
    r = 2 if len(c) > 1 and c[1] in '#b' else 1; root = midi(c[:r] + '0') % 12; b = base + (root - base) % 12; return b, [b + i for i in CH[c[r:]]]


class Song:
    def __init__(s, bpm, chords, swing=0., tail=0.):
        s.b = 60 / bpm; s.ch = [c.split('/') for c in chords.replace('|', ' ').split()]; s.bars = len(s.ch); s.sw = swing; s.m = Mix(s.bars * 4 * s.b + tail); s.r = np.random.default_rng(3)
    def at(s, bar, beat):
        f = beat % 1
        if s.sw and .4 < f < .6: beat += s.sw
        elif s.sw and (.2 < f < .3 or .7 < f < .8): beat += s.sw * .5
        return (bar * 4 + beat) * s.b
    def c(s, bar, beat=0): l = s.ch[bar % s.bars]; return l[min(len(l) - 1, int(beat / 4 * len(l)))]
    def hit(s, bars, beats, fn, g=.5, pan=0., send=.08, hum=.004):
        for b in bars:
            for x in beats: x, v = x if isinstance(x, tuple) else (x, 1); s.m.add(max(0, s.at(b, x) + s.r.normal(0, hum)), fn(), g * v * s.r.uniform(.88, 1.06), pan, send)
    def line(s, bar, txt, ins, g=.5, pan=0., send=.2, up=0, leg=.94, harm=None):
        t = 0
        for ns, d in seq(txt):
            if ns:
                a, z = s.at(bar, t), s.at(bar, t + d)
                for n in ns:
                    s.m.add(a + s.r.uniform(0, .006), ins(n + up, round((z - a) * leg, 4)), g, pan, send)
                    if harm:
                        _, tones = chord(s.c(bar + int(t // 4), t % 4)); pc = [q % 12 for q in tones]; h = n + up - 3
                        while h % 12 not in pc: h -= 1
                        s.m.add(a + .01, ins(h, round((z - a) * leg, 4)), g * harm, -pan or .25, send)
            t += d
    def bass(s, bars, pat, ins, g=.6, base=36, send=.03):
        for b in bars:
            for x, deg, d in pat: r, ts = chord(s.c(b, x), base); n = r + {'r': 0, '5': 7 if ts[2] - r != 6 else 6, '3': ts[1] - r, '8': 12, 'l': -5, 'a': None}.get(deg, 0) if deg != 'a' else chord(s.c(b + 1), base)[0] - 1; s.m.add(s.at(b, x), ins(n, round(d * s.b, 4)), g * s.r.uniform(.92, 1.05), 0, send)
    def comp(s, bars, beats, ins, g=.3, d=.4, base=55, pan=0., send=.12, strum=.012):
        for b in bars:
            for x in beats: x, v = x if isinstance(x, tuple) else (x, 1); [s.m.add(s.at(b, x) + i * strum, ins(n, round(d * s.b, 4)), g * v * s.r.uniform(.85, 1.05), pan, send) for i, n in enumerate(chord(s.c(b, x), base)[1])]


R = range


def farm():
    A, A2, B = 'G G C G G Em D D ', 'G G C G G D G G ', 'C C G G A7 A7 D D '; s = Song(152, A + A2 + B + A2)
    mA = 'D5 E5 G5/2 G5 E5 D5/2 | B4/2 D5 B4 A4 G4/3 | C5 D5 E5/2 E5 D5 C5/2 | D5/2 B4 G4 D5/4 | D5 E5 G5/2 G5 A5 B5/2 | B5/2 A5 G5 E5/4 | A5 G5 F#5/2 E5 F#5 A5/2 | D5/6 -/2'
    mA2 = 'D5 E5 G5/2 G5 E5 D5/2 | B4/2 D5 B4 A4 G4/3 | C5 D5 E5/2 E5 D5 C5/2 | D5/2 B4 G4 D5/4 | D5 E5 G5/2 B5 A5 G5/2 | F#5/2 A5 F#5 E5 D5/3 | G5/3 D5 B4/2 D5/2 | G4/6 -/2'
    mB = 'E5/2 G5 E5 C5/2 E5/2 | G5/3 A5 G5/4 | D5/2 G5 D5 B4/2 D5/2 | G5/3 A5 B5/4 | C#6/2 B5 A5 E5/2 A5/2 | C#6/3 B5 A5/4 | A5 B5 A5 F#5 D5/2 F#5/2 | A5 A5 A5/2 -/4'
    s.line(0, mA, whistle, .34, .15, .35, up=0); s.line(8, mA2, fiddle, .5, -.15, .22); s.line(16, mB, fiddle, .5, -.2, .22, harm=.5); s.line(16, mB, whistle, .16, .3, .35, up=12); s.line(24, mA2, fiddle, .52, -.2, .22, harm=.55); s.line(24, mA2, whistle, .2, .3, .35, up=12)
    for b in R(32):  # three-finger roll with the high drone string
        _, ts = chord(s.c(b), 55); t = ts + [ts[0] + 12]; roll = [t[0], t[2], 67, t[1], t[2], 67, t[3], t[2], t[0], t[1], 67, t[3], t[2], 67, t[1], t[2]]
        for i, n in enumerate(roll): s.m.add(s.at(b, i / 4), banjo(n, .3), (.32 if i % 4 == 0 else .2) * (1 if b >= 8 else .85) * s.r.uniform(.85, 1.1), .38, .1)
    s.bass(R(32), [(0, 'r', .9), (2, '5', .8)], upright, .95); s.bass([7, 15, 23, 31], [(3, 'a', .8)], upright, .8)
    s.comp(R(32), [1, 3], lambda n, d: pluck(n, .1, 1.1, .2), .22, .2, 62, -.4); s.comp(R(8, 32), [(0, .6), (2, .5)], guitar, .16, 1., 50, -.45)
    s.hit(R(32), [(i / 4, [1, .3, .55, .3][i % 4]) for i in range(16)], lambda: brush(), .2, .1); s.hit(R(32), [0, 2], lambda: kick(), .55, 0, .02); s.hit(R(8, 32), [1, 3], lambda: snare(210, .08), .26, 0, .1); s.hit(R(16, 32), [.5, 1.5, 2.5, 3.5], lambda: block(1150), .1, -.5)
    for b, k in [(7, 1.), (23, 1.06), (31, 1.)]:
        for i, (x, g) in enumerate([(2, .9), (2.5, .9), (3, 1.)]): s.m.add(s.at(b, x), cluck(k * (1 + i * .05), i), g * .34, .1, .25)
        s.m.add(s.at(b, 3.25), bawk(k, 5), .32, .1, .3)
    return s.m.done(.8, .42), s.m.n / SR


def kitchen():
    A, B = 'F D7 Gm C7 F D7 Gm/C7 F ', 'Bb Bbm F D7 G7 G7 C7 C7 '; s = Song(134, A + A + B + A, swing=.14)
    mA = 'C5 D5 C5/2 A4/2 C5/2 | F#5/2 E5 D5 C5/2 A4/2 | Bb4 C5 Bb4/2 G4/2 Bb4/2 | E5/2 D5 C5 Bb4/2 G4/2 | C5 D5 C5/2 F5/2 A5/2 | C6/2 A5 F#5 D5/2 C5/2 | Bb4/2 D5 G5 F5 E5 D5 C5 | F5/2 F5/2 F5/2 -/2'
    mB = 'D5/3 F5 Bb5/4 | Db5/3 F5 Bb5/4 | C5/3 F5 A5/4 | C5/3 F#5 A5/4 | B4 D5 F5 G5 A5 G5 F5 D5 | B5/2 G5/2 F5/2 D5/2 | C5 E5 G5 Bb5 C6/4 | C6 Bb5 G5 E5 C5/2 -/2'
    xy = lambda n, d: mallet(n, d, 'xylo'); vb = lambda n, d: mallet(n, d, 'vibes')
    s.line(0, mA, clarinet, .5, -.12, .2); s.line(8, mA, clarinet, .46, -.12, .2, harm=.45); s.line(8, mA, xy, .3, .3, .15, up=12); s.line(16, mB, reed, .5, .1, .22, harm=.5); s.line(16, mB, xy, .2, .35, .2, up=12); s.line(24, mA, clarinet, .5, -.15, .2, harm=.5); s.line(24, mA, xy, .34, .3, .15, up=12)
    for b in R(32): s.bass([b], [(0, 'r', .9), (1, '3', .9), (2, '5', .9), (3, 'a' if b % 2 else '3', .9)], upright, .85)
    s.comp(R(32), [(.5, .7), (1.5, 1), (2.5, .7), (3.5, 1)], lambda n, d: pizz(n, .2), .2, .3, 57, .35); s.comp(R(16, 24), [0], vb, .16, 3, 57, -.35, .3)
    s.hit(R(32), [0, 1, 1.5, 2, 3, 3.5], lambda: brush(), .22, .15); s.hit(R(32), [1, 3], lambda: hat(.05), .2, .2); s.hit(R(32), [0, 2], lambda: kick(1.1), .3, 0, .02)
    s.hit(R(4, 32), [(1.5, 1), (3, .7)], lambda: clink(2900), .16, -.45, .3); s.hit(R(8, 32), [(.5, .8), (2.5, 1)], lambda: clink(3700), .1, .5, .3); s.hit(R(8, 32, 2), [2, 2.5, 3], lambda: pot(410), .22, .3, .2); s.hit(R(9, 32, 2), [2, 2.5, 3], lambda: pot(560), .2, -.3, .2)
    s.hit([7, 15, 23, 31], [3], lambda: pot(300), .5, 0, .4); s.hit([15, 31], [2.5], lambda: cluck(1.2, 3), .34, 0, .25); s.hit([15, 31], [3], lambda: cluck(1.35, 4), .4, 0, .25)
    return s.m.done(.55, .36), s.m.n / SR


def forest():
    A, B = 'Dm Dm A7 A7 Gm Dm A7 Dm ', 'Gm Gm Dm Dm E7 E7 A7 A7 '; s = Song(128, A + A + B + A)
    mA = 'D5/3 E5 F5/2 E5 D5 | A4/6 -/2 | C#5/3 D5 E5/2 D5 C#5 | A4/6 -/2 | Bb4/3 C5 D5/2 C5 Bb4 | A4/2 D5/2 F5/4 | E5 F5 E5 D5 C#5/2 E5/2 | D5/6 -/2'
    mB = 'G5/3 A5 Bb5/2 A5 G5 | D5/6 -/2 | F5/3 G5 A5/2 G5 F5 | D5/6 -/2 | E5 F5 E5 D#5 E5/2 G#5/2 | B5/4 G#5/4 | A5 Bb5 A5 G5 F5 E5 D5 C#5 | A4/4 A4 C#5 E5/2'
    ce = lambda n, d: mallet(n, d, 'celesta'); th = lambda t, up=0: theremin([(n[0] + up if n else None, d) for n, d in seq(t)], s.b)
    s.line(0, mA, clarinet, .5, -.1, .3, up=-12); s.line(0, mA, lambda n, d: pizz(n, d), .16, .3, .3); s.m.add(s.at(8, 0), th(mA), .3, .1, .5); s.line(8, mA, clarinet, .34, -.3, .3, up=-12); s.m.add(s.at(16, 0), th(mB), .32, .1, .5); s.line(16, mB, fiddle, .26, -.3, .3, up=-12)
    s.m.add(s.at(24, 0), th(mA), .3, .15, .5); s.line(24, mA, fiddle, .4, -.2, .28, harm=.5); s.line(24, mA, clarinet, .3, -.35, .3, up=-12)
    for b in R(32):
        _, ts = chord(s.c(b), 74); t = ts + [ts[0] + 12]
        for i, k in enumerate([0, 2, 3, 2, 1, 2, 3, 2]): s.m.add(s.at(b, i / 2), ce(t[k % len(t)], .3), (.13 if b < 8 else .17) * (1.2 if i in (0, 3, 6) else .8), .4 if i % 2 else -.4, .4)
    s.bass(R(32), [(0, 'r', .8), (2, 'l', .7)], tuba, .62, 38, .1); s.bass(R(3, 32, 4), [(3, 'l', .4), (3.5, '3', .4)], tuba, .5, 38, .1)
    s.comp(R(32), [1, 3], lambda n, d: pizz(n, .2), .3, .3, 57, -.2, .25); s.comp(R(16, 32), [(1.5, .8), (3, 1)], lambda n, d: reed(n, .16, .3), .16, .3, 57, .3, .25)
    s.hit(R(32), [0, 1.5, 3], lambda: tom(82), .5, -.1, .15); s.hit(R(8, 32), [1, 3], lambda: snare(170, .1), .2, .05, .25); s.hit(R(32), [(.5, .7), (1, 1), (2.5, .7), (3, 1)], lambda: block(700), .1, .45, .3); s.hit(R(4, 32), [2, 2.25, 2.5], lambda: block(1250), .07, -.45, .3); s.hit(R(8, 32), [i / 2 for i in range(8)], lambda: shaker(), .12, .3, .1)
    for b in (3, 19): s.line(b, '-/5 E4/1 E4/2', lambda n, d: whistle(n, d), .22, .55, .8)
    s.hit([7, 15, 31], [3, 3.5], lambda: cluck(.8, 2), .28, -.2, .5)
    return s.m.done(1.7, .6), s.m.n / SR


def shout(p=1.):  # a packed grandstand, all at once
    r = np.random.default_rng(11); o = np.zeros(int(.6 * SR))
    for i in range(16): x = voice([(0, r.uniform(210, 420) * p), (.3, r.uniform(330, 560) * p), (1, r.uniform(220, 340) * p)], r.uniform(.28, .42), .2, .3, [(620, 200, 1), (1500, 300, .6), (2600, 400, .3)], seed=i); k = int(r.uniform(0, .035) * SR); o[k:k + len(x)] += x
    return o / 8


def stadium_parts(s, a, mel=True):
    mA = 'E5/3 E5 G5/2 F#5 E5 | E5/2 D5 C5 G4/4 | B4/3 B4 D5/2 C5 B4 | A4/6 A4 B4 | E5/3 F#5 G5/2 A5 G5 | E5/2 G5 E5 C5/4 | D5 E5 F#5/2 A5/2 F#5/2 | D5/2 F#5 A5 B5/4'
    return mA


def stadium():
    A, B = 'Em C G D Em C D B7 ', 'C D Em G C D B7 B7 '; s = Song(160, A + A + B + A); mA = stadium_parts(s, 0)
    mB = 'G5/3 E5 C5/2 E5/2 | F#5/3 D5 A4/2 D5/2 | E5/3 F#5 G5/2 B5/2 | B5/2 A5 G5 D5/4 | E5/2 G5/2 C6/2 B5/2 | A5/2 F#5/2 D6/2 A5/2 | B5/2 B5 B5 A5/2 F#5/2 | B5/6 -/2'
    s.line(0, mA, brass, .5, -.1, .22); s.line(8, mA, brass, .5, -.15, .22, harm=.6); s.line(8, mA, lambda n, d: mallet(n, d, 'glock'), .14, .3, .3, up=12); s.line(16, mB, brass, .5, .1, .22, harm=.6); s.line(16, mB, organ, .16, -.3, .2); s.line(24, mA, brass, .54, -.15, .22, harm=.65); s.line(24, mA, brass, .2, .35, .3, up=12)
    s.bass(R(32), [(i / 2, 'r' if i % 4 != 3 else '8', .42) for i in range(8)], ebass, .62, 36); s.bass(R(32), [(0, 'r', .5), (1.5, 'r', .4), (3, '5', .5)], tuba, .34, 36, .1)
    s.comp(R(32), [(.5, .8), (1.5, 1), (2.5, .8), (3.5, 1)], organ, .13, .28, 60, .35, .15, 0); s.comp(R(16, 32), [(0, 1), (1.5, .8), (3, .8)], brass, .11, .3, 55, -.4, .25, 0)
    s.hit(R(32), [0, 1.5, 2, (3.5, .7)], lambda: kick(), .8, 0, .03); s.hit(R(32), [1, 3], lambda: snare(185, .15), .5, 0, .16); s.hit(R(32), [(i / 2, 1 if i % 2 else .6) for i in range(8)], lambda: hat(.03), .2, .25); s.hit(R(8, 32), [0, 1, 2, 3], lambda: cowbell(), .13, -.35, .15); s.hit(R(32), [1, 3], lambda: clap(), .3, -.1, .25); s.hit(R(16, 32), [i / 4 for i in range(16)], lambda: shaker(), .1, -.3)
    for b in (7, 15, 23, 31): s.hit([b], [2, 2.25, 2.5, 2.75], lambda: tom(150), .34, -.2, .15); s.hit([b], [3, 3.25], lambda: tom(105), .4, .2, .15); s.hit([b], [3.5], lambda: tom(80), .5, .3, .15); s.hit([(b + 1) % 32], [0], lambda: crash(), .3, .2, .2)
    s.hit([3, 11, 27], [2, 3], lambda: shout(), .55, 0, .4); s.hit([7, 15, 23, 31], [3], lambda: shout(1.15), .65, 0, .4)
    return s.m.done(1.3, .45, drive=1.15), s.m.n / SR


def title():
    A, B = 'Em Em G D Em C B7 Em ', 'C G D Em C G B7 B7 '; s = Song(108, A + A + B + A)
    mA = 'E5/2 B5/4 A5 G5 | F#5 G5 E5/6 | G5/2 D6/4 B5 A5 | F#5/6 -/2 | E5/2 B5/4 A5 G5 | A5 B5 C6/4 E5/2 | D#5/2 F#5/2 B5/4 | E5/6 -/2'
    mB = 'C6/3 B5 G5/2 E5/2 | D5/2 G5/2 B5/4 | A5/3 G5 F#5/2 D5/2 | E5/6 -/2 | C6/3 B5 G5/2 E5/2 | D5/2 G5/2 D6/4 | B5 C6 B5 A5 F#5/2 D#5/2 | B4/6 -/2'
    s.line(0, mA, whistle, .4, .05, .5); s.line(8, mA, whistle, .4, .05, .5); s.line(8, mA, guitar, .28, -.3, .3, up=-12, harm=.6); s.line(16, mB, brass, .34, -.1, .35, up=-12, harm=.6); s.line(16, mB, whistle, .22, .2, .5); s.line(24, mA, whistle, .42, .05, .5); s.line(24, mA, brass, .24, -.2, .35, up=-12, harm=.7)
    for b in R(32):
        _, ts = chord(s.c(b), 52)
        for x, k in [(0, 0), (.5, 2), (.75, 1), (1, 2), (1.5, 0), (2, 1), (2.5, 2), (2.75, 1), (3, 2), (3.5, 1)]: s.m.add(s.at(b, x), guitar(ts[k], .5), .24, .32, .15)
    s.bass(R(32), [(0, 'r', .7), (2, '5', .7), (3.5, 'l', .3)], tuba, .44, 40, .08); s.bass(R(32), [(0, 'r', .8), (2, '5', .8)], upright, .6, 40)
    s.hit(R(32), [0, 2.5], lambda: kick(), .55, 0, .04); s.hit(R(8, 32), [1, 3], lambda: snare(180, .1), .28, 0, .25); s.hit(R(32), [(.5, .6), (1, 1), (1.5, .6), (2.5, .6), (3, 1), (3.5, .6), (3.75, .5)], lambda: shaker(), .22, -.3)
    s.hit(R(32), [(0, 1), (.5, .7), (.75, .7)], lambda: block(620), .1, .5, .3); s.hit(R(16, 32), [1, 3], lambda: clap(), .2, .1, .3)
    for b in R(1, 32, 2): s.hit([b], [2.5], lambda: cluck(.95, 1), .22, -.35, .3); s.hit([b], [3], lambda: cluck(1.1, 2), .25, -.35, .3)
    for b in (7, 15, 23, 31): s.m.add(s.at(b, 3), bawk(1.0, 8), .3, -.2, .4)
    return s.m.done(1.5, .5), s.m.n / SR


def opening():
    """Thirty-eight seconds, cut to picture. See src/cinematic/opening.js for the shots."""
    m = Mix(38.5); D = lambda t, x, g, p=0., s=.3: m.add(t, x, g, p, s); r = np.random.default_rng(5)
    pad = lambda n, d: (lambda t: sum(np.sin(2 * np.pi * hz(n + e) * t * k) / k ** 1.6 for e in (-.05, .05) for k in (1, 2, 3, 4)) * np.clip(t / 1.4, 0, 1) * np.clip((d - t) / 1.2, 0, 1) * .16)(T(d))
    for n in (40, 47, 52, 59, 64): D(0, pad(n, 5.2), .5, (n % 3 - 1) * .4, .6)
    for i, (n, t, d) in enumerate([('B4', .3, .5), ('E5', .8, .5), ('F#5', 1.1, 0)][:2]): D(t, whistle(midi(n), d), .3, .1, .8)
    for i in range(14): f0 = r.uniform(2600, 4300); t = T(.09); D(r.uniform(0, 4.4), np.sin(2 * np.pi * np.cumsum(f0 + 900 * np.sin(t * r.uniform(60, 120))) / SR) * np.sin(np.pi * t / .09), .035, r.uniform(-.9, .9), .6)
    # the walk to the line: a low tiptoe that tightens
    for i, t in enumerate(np.arange(4.6, 9.0, .375)): D(t, pizz([28, 28, 31, 28, 33, 28, 34, 35][i % 8] + 12, .3), .5 + i * .02, 0, .2); D(t + .1875, block(700 + i * 25), .10, .4, .4); D(t, tom(70), .16 + i * .02, 0, .3)
    for n in (52, 59): D(4.6, pad(n, 4.4), .35, .3 if n > 55 else -.3, .5)
    for i, t in enumerate((9., 10., 11.)):  # three lamps
        for n in (28, 40, 47, 52, 55): D(t, brass(n + 0, .5), .34, (n % 3 - 1) * .3, .5)
        D(t, tom(58), 1., 0, .5); D(t, kick(.8), .9, 0, .3)
        for k in range(3): D(t + .5 + k * .125, block(1100 + 120 * i), .08 * (k + 1), .3, .3)
    k = T(1.); D(11., filt(noise(len(k)), 'bandpass', [600, 9000]) * (k ** 3), .5, 0, .3)
    for i in range(16): D(11.25 + i * .046, snare(200, .06), .08 + i * .026, 0, .2)
    # GO: the stadium theme at 160
    B = .375; mel = stadium_parts(None, 0); bars = [b for b in mel.split('|')]; ch = 'Em C G D Em'.split() + ['Em', 'Em'] + 'C D Em G C D B7'.split()
    tunes = bars[:5] + ['', ''] + ['G5/3 E5 C5/2 E5/2', 'F#5/3 D5 A4/2 D5/2', 'E5/3 F#5 G5/2 B5/2', 'B5/2 A5 G5 D5/4', 'E5/2 G5/2 C6/2 B5/2', 'A5/2 F#5/2 D6/2 A5/2', '']
    for b, (c, tx) in enumerate(zip(ch, tunes)):
        t0 = 12 + b * 1.5; quiet = b in (5, 6)
        if b == 13: break
        root, ts = chord(c, 36)
        if not quiet:
            t = 0
            for ns, d in seq(tx):
                if ns:
                    for n in ns: D(t0 + t * B, brass(n, round(d * B * .94, 3)), .5, -.12, .28); h = n - 3; pc = [q % 12 for q in ts]; h = next(q for q in range(n - 3, n - 12, -1) if q % 12 in pc); D(t0 + t * B, brass(h, round(d * B * .94, 3)), .3, .3, .28)
                t += d
            for i in range(8): D(t0 + i * B / 2, ebass(root + (12 if i % 4 == 3 else 0), .16), .6, 0, .02); D(t0 + i * B / 2, hat(.03), .2 if i % 2 else .12, .3, .05)
            for x in (0, 1.5, 2, 3.5): D(t0 + x * B, kick(), .8, 0, .03)
            for x in (1, 3): D(t0 + x * B, snare(185, .15), .55, 0, .2); D(t0 + x * B, clap(), .3, -.1, .25)
            for x in (.5, 1.5, 2.5, 3.5): [D(t0 + x * B, organ(q + 24, .1), .12, .35, .15) for q in ts]
        else:
            for i in range(8):
                if b == 6 and i >= 4: break
                D(t0 + i * B / 2 * 1, pizz([40, 43, 46, 43, 47, 46, 43, 42][i], .2), .5, 0, .2); D(t0 + i * B / 2, block(800), .08, .4, .3)
    for t in (12., 22.5, 25.5, 28.5): D(t, crash(), .4, .2, .3)
    k = T(.9); D(20.1, filt(noise(len(k)), 'bandpass', [500, 7000]) * (k / .9) ** 2, .35, 0, .3); D(21., tom(48), 1.1, 0, .6); D(21., kick(.7), 1., 0, .4)
    for i in range(24): D(30.0 + i * .0625, snare(200, .06), .1 + i * .014, 0, .2)
    # the title lands
    for i in range(10): D(31.5 + .75 + i * .12, tom(60 + i * 6), .5, (i % 3 - 1) * .4, .4); D(31.5 + .75 + i * .12, clink(1700 + i * 170), .12, 0, .4)
    for n in (28, 40, 47, 52, 56, 59, 64, 68, 71): D(33.75, brass(n, 2.6), .36, (n % 5 - 2) * .2, .6)
    D(33.75, crash(), .7, 0, .5); D(33.75, kick(.8), 1.1, 0, .4); D(33.75, tom(55), 1, 0, .5)
    for i, x in enumerate((36.2, 36.4)): D(x, cluck(1.7 + i * .2, i), .35, .1, .3)
    D(36.6, bawk(1.75, 4), .4, .1, .4)
    return m.done(1.8, .5, loop=False, level=.92)[:int(38.5 * SR)], None


def win():
    m = Mix(4.2)
    for t, n, d in [(0, 'G4', .14), (.16, 'G4', .14), (.32, 'G4', .14), (.48, 'C5', .4), (.9, 'E5', .2), (1.12, 'G5', .3), (1.44, 'E5', .16), (1.62, 'G5', 1.5)]:
        for k, g in ((0, .5), (-5 if n[0] == 'C' else -4 if n[0] in 'G' else -4, .3), (-12, .3)): m.add(t, brass(midi(n) + k, d), g, k * .03, .4)
    for t in (0, .48, 1.12, 1.62): m.add(t, kick(), .7, 0, .1); m.add(t, crash(), .2, .2, .3)
    for i in range(12): m.add(1.62 + i * .09, mallet(72 + [0, 4, 7, 12][i % 4] + 12 * (i // 6), .4, 'glock'), .2, (i % 3 - 1) * .5, .5)
    m.add(2.0, crow(1.0), .3, 0, .4); return m.done(1.4, .45, loop=False), None


def lose():
    m = Mix(3.4)
    for t, n, d in [(0, 'Bb4', .36), (.42, 'A4', .36), (.84, 'Ab4', .36), (1.26, 'G4', 1.3)]: m.add(t, brass(midi(n) - 12, d, .4), .6, 0, .3); m.add(t, tuba(midi(n) - 24, d), .5, 0, .2)
    m.add(2.3, cluck(.8, 1), .5, 0, .3); return m.done(1., .4, loop=False), None


# ------------------------------------------------------------------ sound effects

def swish(d, a, z, g=1., shape=1.):
    t = T(d); u = t / d; ph = 2 * np.pi * np.cumsum(np.interp(u, [0, 1], [a, z])) / SR; n = filt(noise(len(t)), 'lowpass', 420); return n * np.cos(ph) * np.sin(np.pi * u ** shape) * 4 * g


def sfx():
    r = np.random.default_rng(9); S = {}; pk = lambda *a, **k: pluck(*a, **k)
    tone = lambda pts, d, dec, h=(1,): (lambda t: sum(np.sin(2 * np.pi * np.cumsum(np.interp(t / d, *zip(*pts))) / SR * k) / k for k in h) * np.exp(-t / dec))(T(d))
    S['hop'] = fade(tone([(0, 300), (1, 760)], .13, .09) * .5) + 0; S['hop'][:900] += filt(noise(900), 'highpass', 2000) * np.exp(-np.arange(900) / 160) * .3
    S['whoosh'] = swish(.42, 500, 1700); S['land'] = cat((0, fade(tone([(0, 150), (.3, 62), (1, 50)], .2, .06)), 1), (0, filt(noise(5000), 'lowpass', 1500) * np.exp(-np.arange(5000) / 900), .6))
    k = T(.38); S['drift'] = filt(noise(len(k)), 'bandpass', [900, 5200]) * env(k, .03, .14) * (1 + .5 * np.sin(2 * np.pi * 34 * k))
    for i, (n, x) in enumerate([(76, 1), (81, 1), (86, 1)], 1): S[f'charge{i}'] = cat(*[(j * .045, mallet(n + s, .3, 'glock'), .8) for j, s in enumerate([0, 4, 7, 12][:i + 1])], (0, swish(.25, 2500, 5200) * .3, .5))
    S['boost'] = cat((0, swish(.62, 350, 2300, 1.2, .6), 1), (0, fade(tone([(0, 110), (.25, 230), (1, 150)], .5, .2, (1, 2, 3))), .5)); S['pad'] = cat((0, S['boost'], .75), *[(i * .05, mallet(67 + s, .3, 'music'), .4) for i, s in enumerate((0, 4, 7, 12, 16))])
    k = T(1.1); S['pepper'] = cat((0, filt(noise(len(k)), 'bandpass', [180, 2600]) * env(k, .05, .42) * (1 + .4 * np.sin(2 * np.pi * 21 * k)), 1.), (0, S['boost'], .8), (.02, voice([(0, 500), (.2, 1300), (.7, 1200), (1, 800)], .55, .6, .3, seed=9), .3))
    S['trick'] = cat(*[(i * .055, mallet(n, .3, 'xylo'), .8) for i, n in enumerate((79, 83, 86, 91))], (0, swish(.3, 900, 2600), .4))
    S['hit'] = cat((0, fade(tone([(0, 420), (.2, 120), (1, 55)], .26, .07, (1, 2))), 1.1), (0, filt(noise(6000), 'bandpass', [400, 4200]) * np.exp(-np.arange(6000) / 900), .8), (.02, pot(300), .7)); S['squash'] = cat((0, fade(tone([(0, 90), (1, 38)], .5, .16, (1, 2))), 1.2), (.03, fade(tone([(0, 900), (.4, 300), (1, 190)], .32, .14, (1, 3))), .5), (0, filt(noise(9000), 'lowpass', 1200) * np.exp(-np.arange(9000) / 2200), .8))
    k = T(.9); S['roast'] = filt(noise(len(k)), 'bandpass', [300, 6000]) * env(k, .01, .3) + filt(noise(len(k)), 'highpass', 4000) * (r.uniform(0, 1, len(k)) > .994).astype(float) * 6 * env(k, .2, .4); S['slip'] = cat((0, fade(tone([(0, 480), (.35, 1500), (1, 620)], .42, .3, (1,))) , .6), (.0, swish(.4, 1500, 600), .5), (.4, S['land'], .8))
    S['clack'] = cat((0, block(820), 1), (.045, block(620), .6)); S['bump'] = cat((0, fade(tone([(0, 230), (1, 90)], .13, .045)), 1), (0, filt(noise(3500), 'bandpass', [500, 2600]) * np.exp(-np.arange(3500) / 700), .5))
    k = T(.7); S['boing'] = fade(np.sin(2 * np.pi * np.cumsum(230 + 420 * k + 95 * np.sin(2 * np.pi * 17 * k) * np.exp(-k * 4)) / SR) * np.exp(-k / .2)) + fade(tone([(0, 160), (1, 520)], .7, .1)) * .5
    k = T(1.); S['splash'] = filt(noise(len(k)), 'bandpass', [350, 4200]) * env(k, .02, .22) + cat(*[(r.uniform(.12, .6), fade(tone([(0, f := r.uniform(500, 1300)), (1, f * 2)], .06, .03)), .3) for _ in range(12)], (0, np.zeros(len(k)), 0))[:len(k)]; S['fall'] = fade(tone([(0, 1250), (1, 260)], 1.0, 1.4, (1, 2)) * .4)
    S['crack'] = cat(*[(t, filt(noise(1800), 'bandpass', [1400, 8000]) * np.exp(-np.arange(1800) / 260), g) for t, g in ((0, .8), (.035, 1), (.06, .5), (.1, .35))], (0, block(1500), .4)); S['box'] = cat((0, S['crack'], .7), *[(i * .035, mallet(n, .3, 'glock'), .5) for i, n in enumerate((84, 88, 91, 96))]); S['corn'] = cat((0, mallet(88, .3, 'music'), .9), (.05, mallet(95, .3, 'music'), .7))
    S['crow'] = cat((0, crow(.92), 1.0), (.62, filt(noise(int(.9 * SR)), 'lowpass', 500) * np.exp(-T(.9) / .3), .6)); S['golden'] = cat(*[(i * .07, mallet(n, .5, 'glock'), .5) for i, n in enumerate((72, 76, 79, 84, 88, 91, 96))], *[(i * .07, brass(n - 12, .5), .4) for i, n in enumerate((72, 76, 79, 84))])
    S['helmet'] = cat((0, pot(700), 1), (.06, block(1300), .6)); S['throw'] = cat((0, swish(.24, 700, 2200), 1), (0, S['hop'], .4)); S['cheep'] = cat(*[(i * .11, fade(tone([(0, 2600), (.4, 4100), (1, 3000)], .08, .08)), .5) for i in range(3)])
    S['howl'] = voice([(0, 330), (.25, 620), (.7, 600), (1, 380)], 1.25, .12, .12, [(700, 260, 1), (1300, 350, .5), (2600, 500, .2)], amp=[(0, 0), (.15, 1), (.7, .8), (1, 0)], seed=3); S['foxout'] = cat((0, voice([(0, 700), (.2, 1000), (1, 480)], .16, .5, .3, [(900, 300, 1), (2100, 500, .7)], seed=4), 1), (.2, voice([(0, 760), (.2, 1100), (1, 500)], .16, .5, .3, [(900, 300, 1), (2100, 500, .7)], seed=5), 1), (.38, S['howl'], .8))
    S['stomp'] = cat((0, fade(tone([(0, 95), (.3, 44), (1, 32)], .7, .2, (1, 2))), 1.4), (0, filt(noise(14000), 'lowpass', 700) * np.exp(-np.arange(14000) / 3600), 1)); S['splat'] = cat((0, filt(noise(6000), 'bandpass', [250, 2200]) * np.exp(-np.arange(6000) / 1100), 1), (.03, fade(tone([(0, 700), (1, 180)], .12, .05)), .5)); S['eggland'] = cat((0, S['land'], 1), (0, block(520), .7))
    S['step'] = cat((0, filt(noise(1500), 'bandpass', [700, 4200]) * np.exp(-np.arange(1500) / 210), .8), (0, fade(tone([(0, 210), (1, 110)], .04, .012)), .7)); S['stepsoft'] = filt(noise(3200), 'bandpass', [1500, 6500]) * env(np.arange(3200) / SR, .012, .018)
    S['cluck'] = cluck(1., 0); S['bawk'] = bawk(1., 0); S['squeak'] = cat((0, voice([(0, 900), (.25, 1750), (.6, 1500), (1, 950)], .22, .15, .45, [(1700, 500, 1), (3400, 700, .8)], seed=6), 1), (.24, voice([(0, 1500), (.5, 1100), (1, 700)], .16, .1, .5, [(1700, 500, 1), (3400, 700, .8)], seed=7), .5)); S['roar'] = voice([(0, 190), (.2, 330), (.6, 280), (1, 150)], .75, .9, .5, [(520, 260, 1), (1200, 400, .8), (2600, 600, .4)], seed=8); S['sneeze'] = cat((0, voice([(0, 420), (.6, 700), (1, 760)], .5, .2, .5, seed=12, amp=[(0, 0), (.8, .5), (1, .2)]), .6), (.86, S['roar'], 1.2), (.86, S['pepper'], 1.))
    S['move'] = mallet(76, .2, 'xylo') * .6; S['ok'] = cat((0, mallet(76, .2, 'xylo'), .7), (.07, mallet(83, .3, 'xylo'), .8), (.05, cluck(1.2, 2), .3)); S['back'] = cat((0, mallet(76, .2, 'xylo'), .6), (.07, mallet(69, .3, 'xylo'), .7)); S['count'] = cat((0, brass(64, .16), .9), (0, tom(90), .6)); S['go'] = cat((0, brass(76, .6), .9), (0, brass(71, .6), .6), (0, brass(64, .6), .6), (0, crash(), .3)); S['lap'] = cat(*[(i * .09, mallet(n, .4, 'glock'), .6) for i, n in enumerate((79, 84, 88))]); S['final'] = cat(*[(t, brass(n, .13), .8) for t, n in ((0, 72), (.14, 72), (.28, 76), (.42, 79), (.56, 84))], (.56, brass(76, .5), .6), (.56, brass(84, .5), .5))
    S['tick'] = block(1500) * .6; S['item'] = cat((0, mallet(84, .4, 'glock'), .6), (.06, mallet(91, .4, 'glock'), .6)); S['finish'] = cat((0, S['go'], .7), (.05, crash(), .6)); S['slam'] = cat((0, S['stomp'], .8), (0, pot(210), .5)); S['pop'] = fade(tone([(0, 420), (1, 1300)], .09, .06))
    return S


def crowd():
    n = int(8 * SR); X = np.zeros((n, 2)); r = np.random.default_rng(4); t = np.arange(n) / SR
    for c in (0, 1): X[:, c] = filt(r.normal(0, 1, n), 'bandpass', [280, 2300]) * (.55 + .2 * np.sin(2 * np.pi * t / 4 + c) + .1 * np.sin(2 * np.pi * t * 3 / 8 * 2 + 1))
    for i in range(150): x = (cluck if i % 5 else bawk)(r.uniform(.7, 1.7), i); k = r.integers(0, n); idx = (k + np.arange(len(x))) % n; p = r.uniform(0, 1); g = r.uniform(.15, .6); X[idx, 0] += x * g * (1 - p); X[idx, 1] += x * g * p
    a, b = X[: SR // 2].copy(), X[-SR // 2:].copy(); return X / np.abs(X).max() * .8, n / SR


def birds(night=False):
    n = int(12 * SR); X = np.zeros((n, 2)); r = np.random.default_rng(6 + night); t = np.arange(n) / SR
    for c in (0, 1): X[:, c] = filt(r.normal(0, 1, n), 'bandpass', [200, 900]) * .035
    if night:
        for f, k in ((4100, 13), (4700, 17)): X += (np.sin(2 * np.pi * f * t) * (np.sin(2 * np.pi * k * t) > .1) * (np.sin(2 * np.pi * t / 1.5) > -.2) * .035)[:, None]
        for i in range(4): x = filt(cat((0, whistle(64, .28), 1), (.42, whistle(64, .16), .7), (.62, whistle(64, .5), 1)), 'lowpass', 1500); k = int(r.uniform(0, 10) * SR); p = r.uniform(.1, .9); X[k:k + len(x), 0] += x[:n - k] * .3 * p; X[k:k + len(x), 1] += x[:n - k] * .3 * (1 - p)
    else:
        for i in range(44):
            d = r.uniform(.05, .14); q = T(d); f = r.uniform(2300, 4600); x = np.sin(2 * np.pi * np.cumsum(f + r.uniform(200, 1100) * np.sin(q * r.uniform(40, 150))) / SR) * np.sin(np.pi * q / d); k0 = r.uniform(0, 11); p = r.uniform(0, 1)
            for j in range(r.integers(2, 6)): k = int((k0 + j * (d + .04)) * SR); X[k:k + len(x), 0] += x[:max(0, n - k)] * .1 * p; X[k:k + len(x), 1] += x[:max(0, n - k)] * .1 * (1 - p)
    return X / np.abs(X).max() * .6, n / SR


def save(name, x, rate='112k'):
    f = tempfile.mktemp('.wav'); wavfile.write(f, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-codec:a', 'libmp3lame', '-b:a', rate, str(OUT / f'{name}.mp3')], check=True); os.unlink(f)


JOBS = dict(farm=farm, kitchen=kitchen, forest=forest, stadium=stadium, title=title, opening=opening, win=win, lose=lose, crowd=crowd, birds=birds, night=lambda: birds(True))


def run(name):
    if name == 'sfx':
        S = sfx(); idx = {}; parts = []; t = .1
        for k, x in S.items(): x = x / max(np.abs(x).max(), 1e-6) * .8; idx[k] = [round(t, 4), round(len(x) / SR, 4)]; parts.append((t, x, 1.)); t += len(x) / SR + .12
        save('sfx', cat(*parts, (t, np.zeros(2000), 0)), '96k'); return name, idx
    x, loop = JOBS[name]()
    if loop: k = int(PAD * SR); x = np.concatenate([x[-k:], x, x[:k]])
    save(name, x, '72k' if name in ('crowd', 'birds', 'night') else '112k'); return name, loop


if __name__ == '__main__':
    want = sys.argv[1:] or [*JOBS, 'sfx']; f = OUT / 'index.json'; idx = json.loads(f.read_text()) if f.exists() else {'pad': PAD, 'loops': {}, 'sfx': {}}
    with ProcessPoolExecutor(min(8, len(want))) as ex:
        for name, r in ex.map(run, want):
            if name == 'sfx': idx['sfx'] = r
            elif r: idx['loops'][name] = r
            print(name, 'ok', flush=True)
    f.write_text(json.dumps(idx, separators=(',', ':')))
