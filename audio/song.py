"""Shared score and arrangement helpers for the game soundtrack."""
import numpy as np
from synth import Mix, midi, seq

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


def pick(s, bars, pattern, ins, gain, pan, base=55):
    """Pluck the current chord from low to high by index, resting on a dash."""
    for bar in bars:
        for i, k in enumerate(pattern):
            if k == '-': continue
            x = i * 4 / len(pattern)
            root, tones = chord(s.c(bar, x), base)
            n = (tones[:3] + [root + 12, tones[1] + 12])[int(k)]
            s.m.add(s.at(bar, x), ins(n, .32), gain * (1 if x % 1 == 0 else .72), pan, .2)
