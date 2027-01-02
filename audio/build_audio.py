"""Builds every tune and sound effect. uv run --no-project --with numpy --with scipy python audio/build_audio.py [names]"""
import json, subprocess, sys, tempfile, os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.io import wavfile
from synth import *
from song import Song, chord, pick
from menus import BPM as MENU_BPM, MENUS
from courses import COURSES
from rhythm import finish, kit, phrase, roll as drum_roll
import final_laps

OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'; OUT.mkdir(parents=True, exist_ok=True)
PAD = .25

R = range
GALLOP = [(0, 1), (.75, .75), (1, .9), (1.75, .75), (2, 1), (2.75, .75), (3, .9), (3.5, .8)]


def drive(s, chug=(), chop=GALLOP, wide=52, fills=(7, 15, 23, 31), bass=.52, g=1.):
    """What makes a tune a racing tune: four on the floor, a hard backbeat, a bass that never stops running, and a fill into every new section."""
    n = s.bars - 8  # leave the turnaround to each course
    last = [b for b in fills if b < n]
    s.hit(R(n), [0, 1, 2, 3], punch, .84 * g, 0, .01, .0008); s.hit(R(1, n, 2), [(3.5, .6)], punch, .84 * g, 0, .01, .0008)
    s.hit(R(n), [1, 3], crack, .52 * g, 0, .13, .001); s.hit(R(n), [1, 3], lambda: clap(), .22 * g, .1, .2)
    s.hit(R(n), [(i / 4, (.55, .3, 0, .4)[i % 4]) for i in range(16) if i % 4 != 2], lambda: hat(.022), .19 * g, .3, .02); s.hit(R(n), [.5, 1.5, 2.5, 3.5], openhat, .2 * g, -.25, .04)
    s.bass(R(n), [(i / 2, 'r' if i % 2 == 0 else '8', .4) for i in range(7)] + [(3.5, '5', .4)], synbass, bass * g, 33)
    for b in chug:
        for x, v in chop:
            r = chord(s.c(b, x), wide - 12)[0]
            for side in (-.62, .62): s.m.add(max(0, s.at(b, x) + s.r.normal(0, .003)), crunch(r + (0 if side < 0 else .04), round((.42 if x % 1 == 0 else .2) * s.b, 4)), .27 * g * v, side, .05)
    for b in last:  # a snare run and a rush of air into the next section
        for i in range(8): s.m.add(s.at(b, 2 + i / 4), crack(), (.13 + .045 * i) * g, .1, .1)
        s.m.add(s.at(b, 0), riser(round(4 * s.b, 4)), .26 * g, 0, .15); s.hit([(b + 1) % s.bars], [0], lambda: crash(), .34 * g, .15, .2)


def farm(final=False):
    A, A2, B = 'G G C G G Em D D ', 'G G C G G D G G ', 'C C G G A7 A7 D D '
    bpm = 168
    mA = 'D5 E5 G5/2 G5 E5 D5/2 | B4/2 D5 B4 A4 G4/3 | C5 D5 E5/2 E5 D5 C5/2 | D5/2 B4 G4 D5/4 | D5 E5 G5/2 G5 A5 B5/2 | B5/2 A5 G5 E5/4 | A5 G5 F#5/2 E5 F#5 A5/2 | D5/6 -/2'
    mA2 = 'D5 E5 G5/2 G5 E5 D5/2 | B4/2 D5 B4 A4 G4/3 | C5 D5 E5/2 E5 D5 C5/2 | D5/2 B4 G4 D5/4 | D5 E5 G5/2 B5 A5 G5/2 | F#5/2 A5 F#5 E5 D5/3 | G5/3 D5 B4/2 D5/2 | G4/6 -/2'
    mB = 'E5/2 G5 E5 C5/2 E5/2 | G5/3 A5 G5/4 | D5/2 G5 D5 B4/2 D5/2 | G5/3 A5 B5/4 | C#6/2 B5 A5 E5/2 A5/2 | C#6/3 B5 A5/4 | A5 B5 A5 F#5 D5/2 F#5/2 | A5 A5 A5/2 -/4'
    if final: return final_laps.farm(bpm, A, mA, B, mB)
    s = Song(bpm, A + A2 + B + A2 + 'Em C G D Em C A7 D7')
    s.line(0, mA, whistle, .34, .15, .35, up=0); s.line(8, mA2, fiddle, .5, -.15, .22); s.line(16, mB, fiddle, .5, -.2, .22, harm=.5); s.line(16, mB, whistle, .16, .3, .35, up=12); s.line(24, mA2, fiddle, .52, -.2, .22, harm=.55); s.line(24, mA2, whistle, .2, .3, .35, up=12)
    for b in R(32):  # three-finger roll with the high drone string
        _, ts = chord(s.c(b), 55); t = ts + [ts[0] + 12]; roll = [t[0], t[2], 67, t[1], t[2], 67, t[3], t[2], t[0], t[1], 67, t[3], t[2], 67, t[1], t[2]]
        for i, n in enumerate(roll): s.m.add(s.at(b, i / 4), banjo(n, .3), (.32 if i % 4 == 0 else .2) * (1 if b >= 8 else .85) * s.r.uniform(.85, 1.1), .38, .1)
    s.bass(R(32), [(0, 'r', .9), (2, '5', .8)], upright, .95); s.bass([7, 15, 23, 31], [(3, 'a', .8)], upright, .8)
    s.comp(R(32), [1, 3], lambda n, d: pluck(n, .1, 1.1, .2), .22, .2, 62, -.4); s.comp(R(8, 32), [(0, .6), (2, .5)], guitar, .16, 1., 50, -.45)
    s.hit(R(32), [(i / 4, [1, .3, .55, .3][i % 4]) for i in range(16)], lambda: brush(), .2, .1); s.hit(R(16, 32), [.5, 1.5, 2.5, 3.5], lambda: block(1150), .1, -.5)
    for b, k in [(7, 1.), (23, 1.06), (31, 1.)]:
        for i, (x, g) in enumerate([(2, .9), (2.5, .9), (3, 1.)]): s.m.add(s.at(b, x), cluck(k * (1 + i * .05), i), g * .34, .1, .25)
        s.m.add(s.at(b, 3.25), bawk(k, 5), .32, .1, .3)
    drive(s, [*R(16, 24), *R(28, 32)], wide=55, g=.92)
    # Barn dance. The fiddle answers a banjo break over stomps and claps.
    break_ = phrase('E4 G4 B4 E5 G5 E5 B4 G4 | C5 E5 G5 E5 C5 G4 E4 G4 | B4 D5 G5 B5 A5 G5 D5 B4 | A4 D5 F#5 A5 F#5 D5 A4 F#4 | '
                    'G4/2 E5/3 D5 B4 G4 | E4 G4 C5/2 E5/3 G5 | A5 G5 E5 C#5 A4 C#5 E5 G5 | F#5/2 A5/2 D5/2 -/2')
    s.line(32, break_, banjo, .76, -.19)
    s.line(32, break_, fiddle, .37, .2, leg=.7)
    s.bass(R(32, 40), [(0, 'r', .9), (1.5, '8', .4), (2, '5', .84), (3, 'a', .72)], upright, 1.03)
    s.comp(R(32, 40), [.5, 1.5, 2.5, 3.5], guitar, .28, .45, 54, .39)
    s.hit(R(32, 40), [0, 2], punch, .87)
    s.hit(R(32, 40), [1, (1.5, .5), 3], clap, .54, -.16, .32)
    s.hit(R(36, 40), [1, 3], crack, .44)
    drum_roll(s, (39,))
    return finish(s, .8, 1.55)


def kitchen(final=False):
    A, B = 'F D7 Gm C7 F D7 Gm/C7 F ', 'Bb Bbm F D7 G7 G7 C7 C7 '
    bpm = 158
    mA = 'C5 D5 C5/2 A4/2 C5/2 | F#5/2 E5 D5 C5/2 A4/2 | Bb4 C5 Bb4/2 G4/2 Bb4/2 | E5/2 D5 C5 Bb4/2 G4/2 | C5 D5 C5/2 F5/2 A5/2 | C6/2 A5 F#5 D5/2 C5/2 | Bb4/2 D5 G5 F5 E5 D5 C5 | F5/2 F5/2 F5/2 -/2'
    mB = 'D5/3 F5 Bb5/4 | Db5/3 F5 Bb5/4 | C5/3 F5 A5/4 | C5/3 F#5 A5/4 | B4 D5 F5 G5 A5 G5 F5 D5 | B5/2 G5/2 F5/2 D5/2 | C5 E5 G5 Bb5 C6/4 | C6 Bb5 G5 E5 C5/2 -/2'
    if final: return final_laps.kitchen(bpm, A, mA, B, mB)
    s = Song(bpm, A + A + B + A + 'Dm G7 C7 F Bb G7 Gm C7', swing=.07)
    xy = lambda n, d: mallet(n, d, 'xylo'); vb = lambda n, d: mallet(n, d, 'vibes')
    s.line(0, mA, clarinet, .5, -.12, .2); s.line(8, mA, clarinet, .46, -.12, .2, harm=.45); s.line(8, mA, xy, .3, .3, .15, up=12); s.line(16, mB, reed, .5, .1, .22, harm=.5); s.line(16, mB, xy, .2, .35, .2, up=12); s.line(24, mA, clarinet, .5, -.15, .2, harm=.5); s.line(24, mA, xy, .34, .3, .15, up=12)
    for b in R(32): s.bass([b], [(0, 'r', .9), (1, '3', .9), (2, '5', .9), (3, 'a' if b % 2 else '3', .9)], upright, .85)
    s.comp(R(32), [(.5, .7), (1.5, 1), (2.5, .7), (3.5, 1)], lambda n, d: pizz(n, .2), .2, .3, 57, .35); s.comp(R(16, 24), [0], vb, .16, 3, 57, -.35, .3)
    s.hit(R(32), [0, 1, 1.5, 2, 3, 3.5], lambda: brush(), .22, .15); drive(s, R(16, 32), [(.5, 1), (1.5, 1), (2.5, 1), (3.5, 1)], 55, g=.88)
    s.hit(R(4, 32), [(1.5, 1), (3, .7)], lambda: clink(2900), .16, -.45, .3); s.hit(R(8, 32), [(.5, .8), (2.5, 1)], lambda: clink(3700), .1, .5, .3); s.hit(R(8, 32, 2), [2, 2.5, 3], lambda: pot(410), .22, .3, .2); s.hit(R(9, 32, 2), [2, 2.5, 3], lambda: pot(560), .2, -.3, .2)
    s.hit([7, 15, 23, 31], [3], lambda: pot(300), .5, 0, .4); s.hit([15, 31], [2.5], lambda: cluck(1.2, 3), .34, 0, .25); s.hit([15, 31], [3], lambda: cluck(1.35, 4), .4, 0, .25)
    # A pan and cutlery solo. The left and right pans trade the backbeat.
    pots = phrase('A4 D5 F5/2 - F5 E5 D5 | B4/2 G4/2 -/2 G4 B4 | C5 E5 G5/2 Bb5 G5 E5 C5 | A4/3 C5 F5/2 -/2 | '
                  'D5 F5 Bb5/2 - F5 D5 Bb4 | B4 D5 F5/2 G5/2 D5/2 | Bb4 G4 D5 Bb4 G5/2 F5/2 | E5/2 - C5 G4 Bb4 C5 E5')
    s.line(32, pots, wood, .56, -.14)
    s.line(32, pots, brass, .47, .24, leg=.66, harm=.5)
    s.bass(R(32, 40), [(0, 'r', .72), (1, '5', .68), (2, '8', .73), (3, 'a', .8)], upright, .98)
    s.comp(R(32, 40), [.5, 1.5, 2.5, 3.5], pizz, .26, .3, 53, -.3)
    kit(s, R(32, 40), [0, 1.5, 2, 3.5], gain=.85, cymbal=brush)
    s.hit(R(32, 40), [0, 1.5, 3], lambda: pot(365), .43, -.45)
    s.hit(R(32, 40), [.5, 2, 2.5, 3.5], lambda: pot(574), .37, .45)
    s.hit([35, 39], [2, 2.5, 3, 3.5], clink, .25, .23, .32)
    return finish(s, .55, 1.55)


def forest(final=False):
    A, B = 'Dm Dm A7 A7 Gm Dm A7 Dm ', 'Gm Gm Dm Dm E7 E7 A7 A7 '
    bpm = 154
    mA = 'D5/3 E5 F5/2 E5 D5 | A4/6 -/2 | C#5/3 D5 E5/2 D5 C#5 | A4/6 -/2 | Bb4/3 C5 D5/2 C5 Bb4 | A4/2 D5/2 F5/4 | E5 F5 E5 D5 C#5/2 E5/2 | D5/6 -/2'
    mB = 'G5/3 A5 Bb5/2 A5 G5 | D5/6 -/2 | F5/3 G5 A5/2 G5 F5 | D5/6 -/2 | E5 F5 E5 D#5 E5/2 G#5/2 | B5/4 G#5/4 | A5 Bb5 A5 G5 F5 E5 D5 C#5 | A4/4 A4 C#5 E5/2'
    if final: return final_laps.forest(bpm, A, mA, B, mB)
    s = Song(bpm, A + A + B + A + 'Bb F Gm Dm Bb Gm A7 A7')
    ce = lambda n, d: mallet(n, d, 'celesta'); th = lambda t, up=0: theremin([(n[0] + up if n else None, d) for n, d in seq(t)], s.b)
    s.line(0, mA, clarinet, .5, -.1, .3, up=-12); s.line(0, mA, lambda n, d: pizz(n, d), .16, .3, .3); s.m.add(s.at(8, 0), th(mA), .3, .1, .5); s.line(8, mA, clarinet, .34, -.3, .3, up=-12); s.m.add(s.at(16, 0), th(mB), .32, .1, .5); s.line(16, mB, fiddle, .26, -.3, .3, up=-12)
    s.m.add(s.at(24, 0), th(mA), .3, .15, .5); s.line(24, mA, fiddle, .4, -.2, .28, harm=.5); s.line(24, mA, clarinet, .3, -.35, .3, up=-12)
    for b in R(32):
        _, ts = chord(s.c(b), 74); t = ts + [ts[0] + 12]
        for i, k in enumerate([0, 2, 3, 2, 1, 2, 3, 2]): s.m.add(s.at(b, i / 2), ce(t[k % len(t)], .3), (.13 if b < 8 else .17) * (1.2 if i in (0, 3, 6) else .8), .4 if i % 2 else -.4, .4)
    s.bass(R(32), [(0, 'r', .8), (2, 'l', .7)], tuba, .62, 38, .1); s.bass(R(3, 32, 4), [(3, 'l', .4), (3.5, '3', .4)], tuba, .5, 38, .1)
    s.comp(R(32), [1, 3], lambda n, d: pizz(n, .2), .3, .3, 57, -.2, .25); s.comp(R(16, 32), [(1.5, .8), (3, 1)], lambda n, d: reed(n, .16, .3), .16, .3, 57, .3, .25)
    s.hit(R(32), [0, 1.5, 3], lambda: tom(82), .5, -.1, .15); s.hit(R(32), [(.5, .7), (1, 1), (2.5, .7), (3, 1)], lambda: block(700), .1, .45, .3); s.hit(R(4, 32), [2, 2.25, 2.5], lambda: block(1250), .07, -.45, .3); s.hit(R(8, 32), [i / 2 for i in range(8)], lambda: shaker(), .12, .3, .1)
    for b in (3, 19): s.line(b, '-/5 E4/1 E4/2', lambda n, d: whistle(n, d), .22, .55, .8)
    s.hit([7, 15, 31], [3, 3.5], lambda: cluck(.8, 2), .28, -.2, .5)
    drive(s, [*R(8, 16), *R(24, 32)], wide=50, g=.92)
    # Chase the hut through an echo of bells and scurrying strings.
    chase = phrase('F5/2 D5 Bb4 - D5 F5 Bb5 | A5/3 F5 C5/2 -/2 | G4 Bb4 D5 G5 Bb5 A5 G5 D5 | F5/2 E5 D5 A4/2 -/2 | '
                   'Bb4 F5/2 D5 Bb4 D5 F5 D5 | G4 D5/2 Bb4 G4 Bb4 D5 Bb4 | A4 C#5 E5 G5 Bb5 G5 E5 C#5 | A4/2 E5/2 C#5/2 -/2')
    s.line(32, chase, clarinet, .43, .14, .33, up=-12)
    s.line(32, chase, fiddle, .42, -.2, .37, leg=.74)
    s.line(32, '-/1.5 ' + chase, chime, .21, .44, .51)
    s.bass(R(32, 40), [(0, 'r', .81), (1.5, '5', .42), (2, 'r', .58), (3, '8', .62)], tuba, .81)
    pick(s, R(32, 40), '02130231', pizz, .45, -.38, 51)
    kit(s, R(32, 40), [0, .75, 1.5, 2.5, 3.5], gain=.9)
    s.hit(R(32, 40), [0, 1.5, 3], lambda: tom(94), .54, .14, .33)
    drum_roll(s, (35, 39), (168, 142, 186, 120, 97, 85))
    return finish(s, 1.3, 1.55)


def shout(p=1.):  # a packed grandstand, all at once
    r = np.random.default_rng(11); o = np.zeros(int(.6 * SR))
    for i in range(16): x = voice([(0, r.uniform(210, 420) * p), (.3, r.uniform(330, 560) * p), (1, r.uniform(220, 340) * p)], r.uniform(.28, .42), .2, .3, [(620, 200, 1), (1500, 300, .6), (2600, 400, .3)], seed=i); k = int(r.uniform(0, .035) * SR); o[k:k + len(x)] += x
    return o / 8


def stadium_parts(s, a, mel=True):
    mA = 'E5/3 E5 G5/2 F#5 E5 | E5/2 D5 C5 G4/4 | B4/3 B4 D5/2 C5 B4 | A4/6 A4 B4 | E5/3 F#5 G5/2 A5 G5 | E5/2 G5 E5 C5/4 | D5 E5 F#5/2 A5/2 F#5/2 | D5/2 F#5 A5 B5/4'
    return mA


def stadium(final=False):
    A, B = 'Em C G D Em C D B7 ', 'C D Em G C D B7 B7 '
    bpm = 172
    mA = stadium_parts(None, 0)
    mB = 'G5/3 E5 C5/2 E5/2 | F#5/3 D5 A4/2 D5/2 | E5/3 F#5 G5/2 B5/2 | B5/2 A5 G5 D5/4 | E5/2 G5/2 C6/2 B5/2 | A5/2 F#5/2 D6/2 A5/2 | B5/2 B5 B5 A5/2 F#5/2 | B5/6 -/2'
    if final: return final_laps.stadium(bpm, A, mA, B, mB, shout)
    s = Song(bpm, A + A + B + A + 'Am C G D Am C B7 B7')
    s.line(0, mA, brass, .5, -.1, .22); s.line(8, mA, brass, .5, -.15, .22, harm=.6); s.line(8, mA, lambda n, d: mallet(n, d, 'glock'), .14, .3, .3, up=12); s.line(16, mB, brass, .5, .1, .22, harm=.6); s.line(16, mB, organ, .16, -.3, .2); s.line(24, mA, brass, .54, -.15, .22, harm=.65); s.line(24, mA, brass, .2, .35, .3, up=12)
    s.bass(R(32), [(i / 2, 'r' if i % 4 != 3 else '8', .42) for i in range(8)], ebass, .62, 36); s.bass(R(32), [(0, 'r', .5), (1.5, 'r', .4), (3, '5', .5)], tuba, .34, 36, .1)
    s.comp(R(32), [(.5, .8), (1.5, 1), (2.5, .8), (3.5, 1)], organ, .13, .28, 60, .35, .15, 0); s.comp(R(16, 32), [(0, 1), (1.5, .8), (3, .8)], brass, .11, .3, 55, -.4, .25, 0)
    s.hit(R(8, 32), [0, 1, 2, 3], lambda: cowbell(), .13, -.35, .15); drive(s, [*R(8, 16), *R(24, 32)])
    for b in (7, 15, 23, 31): s.hit([b], [2, 2.25, 2.5, 2.75], lambda: tom(150), .34, -.2, .15); s.hit([b], [3, 3.25], lambda: tom(105), .4, .2, .15); s.hit([b], [3.5], lambda: tom(80), .5, .3, .15)
    s.hit([3, 11, 27], [2, 3], lambda: shout(), .55, 0, .4); s.hit([7, 15, 23, 31], [3], lambda: shout(1.15), .65, 0, .4)
    # Call and response between the arena organ and the cheering stands.
    chant = phrase('E5/2 A5/2 G5 E5 C5/2 | G5/2 E5/2 -/4 | B4/2 D5/2 G5 A5 B5/2 | A5/2 F#5/2 -/4 | '
                   'A5/3 G5 E5/2 C5/2 | G5/3 E5 C5/2 G4/2 | F#4 B4 D#5 F#5 A5/2 F#5/2 | B5/2 B5/2 -/4')
    s.line(32, chant, organ, .46, -.17)
    s.line(32, chant, brass, .52, .19, harm=.54)
    s.bass(R(32, 40), [(0, 'r', .73), (.75, '8', .24), (1.5, '5', .48), (2, 'r', .83), (3, '8', .69)], synbass, .55, 33)
    s.hit([33, 35, 39], [2, 3], shout, .72, .16, .54)
    s.hit(R(32, 40), [0, .5, 2, 2.5], lambda: tom(98), .53, -.09, .33)
    s.hit(R(32, 40), [1, 3], clap, .42, .26, .35)
    kit(s, R(32, 40), [0, .5, 2, 2.5])
    drum_roll(s, (37, 39), (211, 194, 166, 142, 118, 96, 88, 84))
    return finish(s, 1.1, 1.6)


def title():
    """Stadium brass and fiddle at 162 bpm. Three title beats span two menu beats."""
    A = 'G D Em C G A7 D7 G/D7 '
    B = 'C G D G C G A7 D7 '
    C = 'Em C G D Em C A7 D7 '
    s = Song(MENU_BPM * 1.5, A + B + A + C + B + A)
    hook = ('G4 B4 D5/2 - B4 D5 G5 | F#5/2 D5 A4 - A4 D5/2 | B4 E5 G5/3 F#5 E5 B4 | C5/3 E5 G5/2 -/2 | '
            'D5/2 B4 G4 B4 D5 E5 G5 | A5/3 G5 E5/2 C#5/2 | D5 F#5 A5/2 - C5 B4 A4 | G4/3 B4 A4/2 -/2')
    answer = ('E5/3 C5 G4 A4 C5 E5 | D5/2 G5/2 B4/3 - | A4 D5 F#5/2 - E5 D5 A4 | B4/2 G4/2 D5/3 - | '
              'C5 E5 G5/2 E5 D5 C5 A4 | B4 D5 G5/2 D5 B4 G4/2 | A4/3 C#5 E5/2 A5/2 | F#5/2 D5/2 -/4')
    break_ = ('- B4 E5/2 G5/2 E5 D5 | C5/2 G4/2 A4 C5 E5/2 | - G4 B4/2 D5/2 G5 D5 | A4/3 F#4 D4/2 -/2 | '
              'E4 G4 B4/2 E5 G5 B5/2 | G5/3 E5 C5 G4 A4 C5 | C#5 E5 A5/2 G5 E5 C#5 A4 | D5/2 D5/2 F#5/2 A5/2')
    for b in (0, 16, 40):
        s.line(b, hook, brass, .52, -.12, .27, leg=.82, harm=.48)
        s.line(b, hook, fiddle if b == 16 else whistle, .18 if b == 0 else .25, .2, .27, leg=.82)
    for b in (8, 32):
        s.line(b, answer, fiddle, .45, .13, .23, harm=.4)
        s.line(b, answer, banjo, .35, -.26, up=-12)
    s.line(24, break_, organ, .34, -.12, leg=.76)
    s.line(24, break_, guitar, .34, .24)
    s.line(40, hook, fiddle, .28, .29, up=-12)
    band = [*R(24), *R(28, 48)]
    s.bass(R(48), [(0, 'r', .72), (1, '5', .44), (1.5, '8', .4), (2, 'r', .73), (3, '3', .46), (3.5, 'a', .4)], ebass, .57, 33)
    s.comp(band, [.5, (1.5, .62), 2.5, (3.5, .72)], guitar, .23, .32, 51, -.43, strum=.008)
    s.comp([*R(8, 16), *R(32, 40)], [1, (2.5, .7), 3], brass, .2, .37, 50, -.28)
    for b in band:
        root, notes = chord(s.c(b), 55)
        for i, n in enumerate([notes[0], notes[2], notes[1], root + 12, notes[2], notes[1], notes[0], notes[2]]):
            s.m.add(s.at(b, i / 2), banjo(n, .23), .28 if i % 2 else .35, .41, .13)
    s.hit(band, [0, 1.5, 2, (3.5, .7)], punch, .51)
    s.hit(band, [1, 3], lambda: snare(202, .1), .37, -.08, .18)
    s.hit(R(48), [1, 3], clap, .22, .16, .26)
    s.hit(R(48), [(i / 2, .55 if i % 2 == 0 else 1) for i in range(8)], lambda: hat(.036), .17, .31)
    s.hit((0, 16, 32, 40), [0], crash, .21, -.28, .19)
    for b in (7, 15, 23, 31, 39, 47):
        for i, freq in enumerate((190, 145, 123, 95)):
            s.m.add(s.at(b, 2.5 + i * .375), tom(freq), .36, .4 - .24 * i, .17)
    for b in (15, 39):
        s.m.add(s.at(b, 2), cluck(1.1, 3), .25, -.22, .22)
        s.m.add(s.at(b, 2.5), cluck(1.22, 4), .25, .22, .22)
        s.m.add(s.at(b, 3), bawk(1.04, 5), .29, 0, .2)
    return s.m.done(.94, .39, drive=1.15, level=.87), s.m.n / SR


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
    # overtaking, chains, crowds and close shaves
    S['pass'] = cat((0, swish(.26, 500, 2600), .8), (.03, mallet(79, .2, 'xylo'), .7), (.1, mallet(86, .3, 'glock'), .7)); S['passed'] = cat((0, swish(.3, 1700, 500), .6), (.03, mallet(72, .2, 'xylo'), .7), (.12, mallet(67, .25, 'xylo'), .7))
    S['lead'] = cat(*[(t, brass(n, d), g) for t, d, ns in ((0, .09, (67, 72)), (.11, .09, (71, 76)), (.22, .42, (72, 76, 79, 84))) for n in ns for g in (.7,)], (.22, crash()[:int(.7 * SR)] * np.linspace(1, 0, int(.7 * SR)), .3), *[(.24 + i * .045, mallet(84 + s, .3, 'glock'), .35) for i, s in enumerate((0, 4, 7, 12))])
    k = T(.42); S['flyby'] = (filt(noise(len(k)), 'bandpass', [300, 1500]) + filt(noise(len(k)), 'bandpass', [1500, 5200]) * np.exp(-((k - .15) / .07) ** 2) * 1.4) * np.exp(-((k - .17) / .1) ** 2)
    S['ring'] = cat((0, mallet(84, .4, 'glock'), .8), (0, mallet(88, .4, 'vibes')[:int(.5 * SR)] * np.linspace(1, 0, int(.5 * SR)), .6), (.05, mallet(91, .4, 'glock'), .6))
    S['ready'] = cat(*[(i * .06, lead(n, .09), .8) for i, n in enumerate((76, 80, 83, 88))], (.2, mallet(100, .3, 'glock'), .4)); S['record'] = cat(*[(i * .06, mallet(n, .4, 'glock'), .6) for i, n in enumerate((79, 83, 86, 91, 95, 98))], (.36, lead(91, .3), .5), (.36, lead(86, .3), .4), (.5, cluck(1.4, 3), .5))
    big = lambda a, z, d, n, sd: (lambda q: sum(cat((q.uniform(0, .07), voice([(0, q.uniform(*a)), (.3, q.uniform(*a) * z ** .4), (1, q.uniform(*a) * z)], d * q.uniform(.7, 1), .18, .3, [(620, 200, 1), (1500, 300, .6), (2600, 400, .3)], seed=i), 1), (d + .1, np.zeros(1), 0))[:int(d * SR)] for i in range(n)))(np.random.default_rng(sd))
    S['cheer'] = cat((0, big((230, 430), 1.5, 1.1, 18, 21), .16), (0, filt(noise(int(1.2 * SR)), 'bandpass', [700, 3400]) * np.sin(np.pi * np.clip(T(1.2) / 1.2, 0, 1)) ** .6, .35), *[(r.uniform(.1, .8), clap(), .16) for _ in range(26)]); S['aww'] = big((300, 420), .52, .95, 16, 22) / 8
    k = T(.85); S['jet'] = filt(noise(len(k)), 'bandpass', [120, 1900]) * env(k, .02, .3) * (1 + .35 * np.sin(2 * np.pi * 31 * k)) + filt(noise(len(k)), 'highpass', 3000) * env(k, .01, .1) * .5 + tone([(0, 70), (.2, 190), (1, 120)], .85, .3, (1, 2, 3)) * .5
    k = T(.6); S['chute'] = cat((0, filt(noise(4000), 'bandpass', [250, 3800]) * np.exp(-np.arange(4000) / 700), 1), (.03, filt(noise(len(k)), 'bandpass', [200, 1400]) * env(k, .02, .2) * (1 + .8 * np.sin(2 * np.pi * 19 * k)), .7), (0, fade(tone([(0, 170), (1, 60)], .25, .08)), .8))
    S['bumper'] = cat((0, block(1050), .6), (0, clink(1480), 1), (.012, clink(2217), .8), (0, fade(tone([(0, 520), (.2, 180), (1, 90)], .2, .05, (1, 2))), .8)); S['flipper'] = cat((0, tom(95), 1), (0, block(420), .8), (.05, block(300), .5), (0, swish(.3, 400, 2400), .5))
    S['wrong'] = cat(*[(t, reed(n, .16, .2), 1) for t in (0, .22) for n in (51, 57)]); S['whee'] = voice([(0, 620), (.25, 1500), (.6, 1650), (1, 900)], .75, .12, .16, seed=12, vib=.012, amp=[(0, 0), (.08, 1), (.7, .8), (1, 0)]); S['laugh'] = cat(*[(i * .115, cluck(1.35 - i * .06, 20 + i), .9 - i * .08) for i in range(5)])
    return S


def wind():
    n = int(6 * SR); X = np.zeros((n, 2)); r = np.random.default_rng(8); t = np.arange(n) / SR
    for c in (0, 1): X[:, c] = filt(np.tile(r.normal(0, 1, n), 2), 'bandpass', [240, 1500])[n:] * (.6 + .22 * np.sin(2 * np.pi * t / 3 + c * 1.7) + .14 * np.sin(2 * np.pi * t * 5 / 6 + c)) + filt(np.tile(r.normal(0, 1, n), 2), 'highpass', 3200)[n:] * .14
    return X / np.abs(X).max() * .8, n / SR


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


RACES = dict(farm=farm, kitchen=kitchen, forest=forest, stadium=stadium, **COURSES)
JOBS = dict(**RACES, title=title, opening=opening, win=win, lose=lose, crowd=crowd, birds=birds, night=lambda: birds(True), wind=wind, **MENUS)


def run(name):
    if name == 'sfx':
        S = sfx(); idx = {}; parts = []; t = .1
        for k, x in S.items(): x = x / max(np.abs(x).max(), 1e-6) * .8; idx[k] = [round(t, 4), round(len(x) / SR, 4)]; parts.append((t, x, 1.)); t += len(x) / SR + .12
        save('sfx', cat(*parts, (t, np.zeros(2000), 0)), '96k'); return name, idx
    if name.endswith('-final'):
        x, loop = RACES[name.removesuffix('-final')](final=True)
    else:
        x, loop = JOBS[name]()
    if loop: k = int(PAD * SR); x = np.concatenate([x[-k:], x, x[:k]])
    save(name, x, '72k' if name in ('crowd', 'birds', 'night', 'wind') else '112k'); return name, loop


if __name__ == '__main__':
    # A course and its finale share themes and tempo. Rebuild the pair together.
    want = {}
    for name in sys.argv[1:] or [*JOBS, 'sfx']:
        want[name] = None
        if name in RACES: want[name + '-final'] = None
    f = OUT / 'index.json'; idx = json.loads(f.read_text()) if f.exists() else {'pad': PAD, 'loops': {}, 'sfx': {}}
    with ProcessPoolExecutor(min(8, len(want))) as ex:
        for name, r in ex.map(run, want):
            if name == 'sfx': idx['sfx'] = r
            elif r: idx['loops'][name] = r
            print(name, 'ok', flush=True)
    f.write_text(json.dumps(idx, separators=(',', ':')))
