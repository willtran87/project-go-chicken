"""Small additive/subtractive synth used to build every sound in the game. Only needs numpy and scipy."""
import numpy as np
from functools import lru_cache
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(n):
    p = NOTE[n[0]]; i = 1
    while i < len(n) and n[i] in '#b': p += 1 if n[i] == '#' else -1; i += 1
    return p + 12 * (int(n[i:]) + 1)


def filt(x, kind, f, order=2):
    f = np.clip(np.atleast_1d(f) / (SR / 2), 1e-4, .99)
    return sosfilt(butter(order, f if len(f) > 1 else f[0], kind, output='sos'), x)


noise = lambda n: rng.uniform(-1, 1, n)
env = lambda t, a, d: np.minimum(t / max(a, 1e-4), 1) * np.exp(-np.maximum(t - a, 0) / d)


def adsr(n, a, r, hold=1.0):
    e = np.ones(n) * hold; k = min(int(a * SR), n); e[:k] = np.linspace(0, hold, k); k = min(int(r * SR), n); e[-k:] *= np.linspace(1, 0, k) ** 1.5
    return e


def fade(x, a=.002, b=.01):
    x = x.copy(); k = min(int(a * SR), len(x)); x[:k] *= np.linspace(0, 1, k); k = min(int(b * SR), len(x)); x[-k:] *= np.linspace(1, 0, k); return x


# ------------------------------------------------------------------ instruments: (midi, seconds) -> samples
@lru_cache(None)
def pluck(m, d, bright=1.0, sus=1.0, pos=.18):
    f = hz(m); t = T(d + .25); o = np.zeros_like(t); N = int(min(34, 15000 / f))
    for k in range(1, N + 1):
        fk = f * k * np.sqrt(1 + .00012 * k * k); a = abs(np.sin(np.pi * k * pos)) / k ** (1.55 - .55 * bright)
        o += a * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (1.6 + .55 * k ** 1.15) * (f / 220) ** .45 / sus)
    o += filt(noise(len(t)), 'bandpass', [900, 5200]) * np.exp(-t / .006) * .5 * bright
    e = np.where(t > d, np.exp(-(t - d) / .05), 1); return fade(o * e * .5)


banjo = lambda m, d: pluck(m, min(d, .7), 1.35, .55, .10)
guitar = lambda m, d: pluck(m, d, .75, 1.3, .2)
pizz = lambda m, d: pluck(m, .28, .35, .45, .3) * 1.5
ebass = lambda m, d: pluck(m, d, .35, 1.6, .28) * 1.5


@lru_cache(None)
def upright(m, d):
    f = hz(m); t = T(min(d, .9) + .12); o = sum(a * np.sin(2 * np.pi * f * k * t * (1 + .004 * np.exp(-t * 30))) * np.exp(-t * (2.2 + k * 1.3)) for k, a in enumerate([1, .62, .3, .16, .08, .05], 1))
    return fade(o * np.minimum(t / .006, 1) + filt(noise(len(t)), 'lowpass', 900) * np.exp(-t / .012) * .5, .002, .08) * .8


def _saw(f, t, vib=0., rate=5.6, n=26, slope=1.0, onset=.12):
    v = vib * np.sin(2 * np.pi * rate * t) * np.clip((t - onset) / .18, 0, 1); ph = 2 * np.pi * np.cumsum(f * 2 ** (v / 12)) / SR
    return sum(np.sin(ph * k) / k ** slope for k in range(1, int(min(n, 14000 / np.max(f))) + 1))


@lru_cache(None)
def fiddle(m, d):
    t = T(d + .06); f = np.full(len(t), hz(m)) * (1 - .018 * np.exp(-t / .03)); x = _saw(f, t, .22, 6.1, 24, .95)
    x = x * .5 + filt(x, 'bandpass', [420, 700]) * .5 + filt(x, 'bandpass', [1900, 3600]) * .85 + filt(noise(len(t)), 'bandpass', [2000, 6500]) * .05
    return x * adsr(len(t), .035, .07) * .34


@lru_cache(None)
def reed(m, d, hollow=.0):
    t = T(d + .05); o = np.zeros_like(t)
    for det in (-.06, .07):
        f = np.full(len(t), hz(m + det)); ph = 2 * np.pi * np.cumsum(f) / SR
        o += sum(np.sin(ph * k) * (1 if k % 2 else 1 - hollow) / k ** 1.12 for k in range(1, int(min(18, 11000 / hz(m))) + 1))
    return o * adsr(len(t), .02, .05) * .17


@lru_cache(None)
def clarinet(m, d):
    t = T(d + .05); v = .1 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .15) / .2, 0, 1); ph = 2 * np.pi * np.cumsum(hz(m + v)) / SR
    o = sum(np.sin(ph * k) * a for k, a in [(1, 1), (2, .07), (3, .42), (4, .06), (5, .2), (7, .1), (9, .05)])
    return (o + filt(noise(len(t)), 'bandpass', [1500, 5000]) * .02) * adsr(len(t), .022, .05) * .4


@lru_cache(None)
def brass(m, d, soft=0.):
    t = T(d + .07); f = hz(m) * (1 - .03 * np.exp(-t / .025)); v = .12 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - .22) / .25, 0, 1); ph = 2 * np.pi * np.cumsum(f * 2 ** (v / 12)) / SR
    b = (1 - np.exp(-t / .035)) * (.62 + .38 * np.exp(-t / .16)) * (1 - soft * .5); o = np.zeros_like(t)
    for k in range(1, int(min(22, 12000 / hz(m))) + 1): o += np.sin(ph * k) * np.clip(b, 0, 1) ** (1 + k * .22) / k ** .72
    return o * adsr(len(t), .014, .07) * .22


@lru_cache(None)
def tuba(m, d):
    t = T(d + .06); ph = 2 * np.pi * np.cumsum(hz(m) * (1 - .04 * np.exp(-t / .02))) / SR; b = (1 - np.exp(-t / .03)) * (.55 + .45 * np.exp(-t / .12))
    return sum(np.sin(ph * k) * b ** (1 + k * .35) / k ** .95 for k in range(1, 12)) * adsr(len(t), .012, .06) * .42


@lru_cache(None)
def whistle(m, d):
    t = T(d + .06); v = .28 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - .14) / .2, 0, 1); ph = 2 * np.pi * np.cumsum(hz(m + v) * (1 - .03 * np.exp(-t / .03))) / SR
    n = filt(noise(len(t)), 'bandpass', [hz(m) * .92, min(hz(m) * 1.08, 20000)]); return (np.sin(ph) + .06 * np.sin(2 * ph) + n * .35) * adsr(len(t), .03, .07) * .42


@lru_cache(None)
def mallet(m, d, kind='xylo'):
    p = {'xylo': [(1, 1, .16), (3, .5, .07), (6.1, .22, .03)], 'vibes': [(1, 1, 1.1), (4, .28, .35), (10, .08, .1)], 'celesta': [(1, 1, .7), (2, .18, .5), (4.02, .3, .22), (8.1, .1, .08)], 'glock': [(1, 1, .9), (2.76, .4, .35), (5.4, .25, .16)], 'music': [(1, 1, .5), (3.01, .25, .2), (5.2, .12, .08)]}[kind]
    t = T(max(p[0][2] * 3, .3)); f = hz(m); o = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (q * (440 / f) ** .3)) for r, a, q in p if f * r < 19000)
    if kind == 'vibes': o *= 1 + .22 * np.sin(2 * np.pi * 5.2 * t)
    return fade(o + filt(noise(len(t)), 'highpass', 2500) * np.exp(-t / .002) * .25, .001, .04) * .45


@lru_cache(None)
def organ(m, d):
    t = T(d + .03); f = hz(m); r = 6.4; o = sum(a * np.sin(2 * np.pi * f * k * t + .05 * k * np.sin(2 * np.pi * r * t)) for k, a in [(.5, .6), (1, 1), (1.5, .45), (2, .6), (3, .35), (4, .3), (6, .12), (8, .16)])
    return np.tanh(o * (1 + .12 * np.sin(2 * np.pi * r * t)) * .45) * adsr(len(t), .006, .03) * .42


@lru_cache(None)
def tine(n, d):
    """A soft electric piano with a little bell in the attack."""
    t = T(d + .22)
    phase = 2 * np.pi * hz(n) * t
    tone = np.sin(phase + 1.4 * np.exp(-t * 5) * np.sin(2 * phase))
    tone += .35 * np.sin(phase * 1.004) + .12 * np.sin(phase * 2) * np.exp(-t * 3)
    return .45 * tone * np.exp(-t * .95) * adsr(len(t), .006, .22)


def vibes(n, d): return mallet(n, 0, 'vibes')
def chime(n, d): return mallet(n, 0, 'celesta')
def wood(n, d): return mallet(n, 0, 'xylo')


@lru_cache(None)
def strings(n, d):
    """Soft bow attack, three slightly different vibrato rates."""
    t = T(d + .19)
    voices = sum(_saw(np.full(len(t), hz(n + det)), t, .12, rate, 12, 1.25)
                 for det, rate in ((-.09, 4.7), (.01, 5.3), (.08, 5.8)))
    return voices * adsr(len(t), min(d * .4, .15), .22) * .12


@lru_cache(None)
def glass(n, d):
    """A struck, icy bell. The high partials die away before the note."""
    t = T(d + .48)
    p = 2 * np.pi * hz(n) * t
    x = np.sin(p + 1.25 * np.exp(-t * 12) * np.sin(2.01 * p))
    x += .36 * np.sin(p * 1.006) + .24 * np.sin(p * 3.97) * np.exp(-t * 7)
    return x * np.exp(-t * 2.6) * adsr(len(t), .003, .48) * .38


@lru_cache(None)
def droplet(n, d):
    """A small rising bubble with a resonant tail."""
    t = T(d + .11)
    p = 2 * np.pi * hz(n) * (t + .024 * np.exp(-t / .036))
    return (np.sin(p) + .26 * np.sin(2 * p)) * np.exp(-t * 7) * adsr(len(t), .006, .1) * .6


@lru_cache(None)
def pulse(n, d):
    """Arcade pulse wave with moving duty cycle and band-limited harmonics."""
    t = T(d + .035)
    p = 2 * np.pi * hz(n) * t
    w = .32 + .12 * np.sin(2 * np.pi * 3.8 * t)
    x = sum(np.sin(np.pi * k * w) * np.cos(k * p) / k
            for k in range(1, min(18, int(13500 / hz(n))) + 1))
    return x * adsr(len(t), .004, .04) * (.34 + .12 * np.exp(-t * 14))


@lru_cache(None)
def pan_drum(n, d):
    """Curved steel, with a sharp octave and a pitch scoop on impact."""
    t = T(d + .21)
    p = 2 * np.pi * hz(n) * (t - .0013 * np.exp(-t / .025))
    x = np.sin(p) + .7 * np.sin(2.012 * p) * np.exp(-t * 4) + .38 * np.sin(3 * p) * np.exp(-t * 9)
    return x * adsr(len(t), .005, .22) * np.exp(-t * 3.3) * .42


def theremin(seq, spb, glide=.09):
    """seq: [(midi or None, beats)], one continuous voice."""
    n = int(sum(b for _, b in seq) * spb * SR); p = np.zeros(n); a = np.zeros(n); i = 0; last = next(m for m, _ in seq if m)
    for m, b in seq:
        k = int(b * spb * SR); j = min(i + k, n)
        if m: p[i:j] = m; a[i:j] = 1; last = m
        else: p[i:j] = last
        i = j
    c = np.exp(-1 / (glide * SR)); p = sosfilt([[1 - c, 0, 0, 1, -c, 0]], p - p[0]) + p[0]; c = np.exp(-1 / (.05 * SR)); a = sosfilt([[1 - c, 0, 0, 1, -c, 0]], a)
    t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(hz(p + .32 * np.sin(2 * np.pi * 6.1 * t))) / SR
    return (np.sin(ph) + .22 * np.sin(2 * ph) + .07 * np.sin(3 * ph)) * a * .42


# ------------------------------------------------------------------ drums
@lru_cache(None)
def kick(p=1.0): t = T(.32); return fade(np.sin(2 * np.pi * np.cumsum(46 * p + 120 * p * np.exp(-t / .028)) / SR) * np.exp(-t / .11) + filt(noise(len(t)), 'highpass', 1500) * np.exp(-t / .003) * .3)
@lru_cache(None)
def snare(tone=190, len_=.13): t = T(.3); return fade(np.sin(2 * np.pi * tone * t) * np.exp(-t / .05) * .6 + filt(noise(len(t)), 'highpass', 1400) * np.exp(-t / len_ * 1.4) * .75)
@lru_cache(None)
def brush(v=0): t = T(.16); return filt(noise(len(t)), 'bandpass', [2200, 9000]) * env(t, .012, .035) * .9
@lru_cache(None)
def hat(o=.03): t = T(min(.5, o * 6)); return fade(filt(noise(len(t)), 'highpass', 7200) * np.exp(-t / o) * .7)
@lru_cache(None)
def shaker(v=0): t = T(.1); return filt(noise(len(t)), 'bandpass', [4500, 12000]) * env(t, .022, .02) * .8
@lru_cache(None)
def block(f=920): t = T(.12); return fade((np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.42 * t)) * np.exp(-t / .022))
@lru_cache(None)
def cowbell(v=0): t = T(.35); s = np.sign(np.sin(2 * np.pi * 562 * t)) + np.sign(np.sin(2 * np.pi * 845 * t)); return fade(filt(s, 'bandpass', [600, 3200]) * np.exp(-t / .07) * .45)
@lru_cache(None)
def clap(v=0): t = T(.25); e = sum(np.where(t >= o, np.exp(-(t - o) / q), 0) for o, q in [(0, .006), (.011, .006), (.023, .05)]); return fade(filt(noise(len(t)), 'bandpass', [900, 4200]) * e)
@lru_cache(None)
def tom(f=110): t = T(.4); return fade(np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .03))) / SR) * np.exp(-t / .13))
@lru_cache(None)
def crash(v=0): t = T(1.9); return fade(filt(noise(len(t)), 'highpass', 3800) * np.exp(-t / .5) * .6 + filt(noise(len(t)), 'bandpass', [5200, 9000]) * np.exp(-t / .22) * .4)
@lru_cache(None)
def clink(f=2900): t = T(.6); return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / q) for r, a, q in [(1, 1, .16), (1.52, .6, .1), (2.31, .5, .06), (3.7, .3, .03)])) * .4
@lru_cache(None)
def pot(f=420): t = T(.5); return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / q) for r, a, q in [(1, 1, .12), (1.59, .8, .09), (2.14, .5, .07), (3.6, .4, .04)]) + filt(noise(len(t)), 'highpass', 3000) * np.exp(-t / .004)) * .4


# ------------------------------------------------------------------ the racing engine: punchy drums, a running bass and driving chords
@lru_cache(None)
def punch(): t = T(.3); return fade(np.tanh(1.7 * np.sin(2 * np.pi * np.cumsum(50 + 190 * np.exp(-t / .017)) / SR) * np.exp(-t / .105)) + filt(noise(len(t)), 'highpass', 2600) * np.exp(-t / .0035) * .55)
@lru_cache(None)
def crack(): t = T(.32); return fade(np.tanh(1.5 * (np.sin(2 * np.pi * np.cumsum(188 + 90 * np.exp(-t / .012)) / SR) * np.exp(-t / .06) * .8 + filt(noise(len(t)), 'highpass', 1300) * np.exp(-t / .085) * .85)))
@lru_cache(None)
def openhat(): t = T(.3); return fade(filt(noise(len(t)), 'highpass', 6500) * np.exp(-t / .085) * .6)
@lru_cache(None)
def riser(d): t = T(d); u = t / d; n = noise(len(t)); return fade((filt(n, 'highpass', 3500) * u ** 2.4 + filt(n, 'bandpass', [700, 3000]) * u ** 1.6 * (1 - u)) * .8, .01, .02)


@lru_cache(None)
def synbass(m, d):
    t = T(d + .03); x = _saw(np.full(len(t), hz(m)), t, n=24, slope=.95) + .5 * np.sign(np.sin(2 * np.pi * hz(m) * t)); lo, hi = filt(x, 'lowpass', 340), filt(x, 'lowpass', 1500); k = np.exp(-t / .075)
    return np.tanh((lo * 1.1 + hi * k * .9) * .8) * adsr(len(t), .004, .03) * .62


@lru_cache(None)
def crunch(m, d):
    """A chugging power chord: root, fifth and octave through a hot amplifier."""
    t = T(d + .04); x = sum(_saw(np.full(len(t), hz(m + i + e)), t, n=20, slope=1.) * a for i, a in ((0, 1), (7, .8), (12, .55)) for e in (-.05, .06))
    return filt(filt(np.tanh(x * 1.6), 'lowpass', 3600), 'highpass', 110) * adsr(len(t), .003, .04) * (.55 + .45 * np.exp(-t / .12)) * .36


@lru_cache(None)
def lead(m, d):
    """Three bright saws a hair apart, for tunes that have to cut through."""
    t = T(d + .05); f = np.full(len(t), hz(m)); x = sum(_saw(f * 2 ** (e / 12), t, .14, 5.8, 22, .9, .16) for e in (-.09, 0, .1))
    return filt(x, 'lowpass', 6500) * adsr(len(t), .008, .05) * (.75 + .25 * np.exp(-t / .1)) * .15


# ------------------------------------------------------------------ chickens
FORM = [(950, 260, 1.0), (1900, 380, .75), (3100, 520, .42), (4600, 900, .16)]


def voice(pts, dur, growl=0., breath=.12, form=FORM, tilt=.55, amp=None, shift=1.0, seed=0, vib=0.):
    """pts: [(time 0..1, Hz)] pitch curve. A buzzing syrinx behind a small beak."""
    r = np.random.default_rng(seed); t = T(dur); u = t / dur; f = np.interp(u, [p[0] for p in pts], [p[1] for p in pts])
    j = np.interp(t, np.arange(0, dur + .02, .008), 1 + r.normal(0, .012 + .03 * growl, len(np.arange(0, dur + .02, .008)))); f = f * j * (1 + vib * np.sin(2 * np.pi * 26 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR; o = np.zeros_like(t); G = lambda q: sum(a * np.exp(-((q - c * shift) / (w * shift)) ** 2) for c, w, a in form) + .05
    for k in range(1, 26): o += np.sin(ph * k + k) * G(f * k) / k ** tilt * (f * k < 16000)
    if growl: o *= 1 + growl * np.sign(np.sin(2 * np.pi * 63 * t)) * .5; o = np.tanh(o * (1 + growl))
    o += filt(r.uniform(-1, 1, len(t)), 'bandpass', [1200 * shift, min(5200 * shift, 20000)]) * breath
    e = np.interp(u, *zip(*(amp or [(0, 0), (.06, 1), (.55, .75), (1, 0)]))); return o * e


def cat(*parts):
    """[(start, samples, gain)] -> one buffer."""
    n = max(int(s * SR) + len(x) for s, x, _ in parts); o = np.zeros(n)
    for s, x, g in parts: i = int(s * SR); o[i:i + len(x)] += x * g
    return o


def cluck(p=1.0, seed=0): return cat((0, voice([(0, 430 * p), (.3, 720 * p), (1, 400 * p)], .085, .1, .14, seed=seed), 1), (.0, filt(noise(500), 'highpass', 1800) * np.exp(-np.arange(500) / 60), .25))
def bawk(p=1.0, seed=0): return cat((0, cluck(p * .95, seed), .7), (.10, voice([(0, 520 * p), (.22, 1150 * p), (.6, 980 * p), (1, 540 * p)], .30, .42, .2, seed=seed + 1, amp=[(0, 0), (.08, 1), (.5, .8), (1, 0)]), 1))
def crow(p=1.0):
    a = [(0, 0), (.1, 1), (.7, .85), (1, 0)]
    return cat((0, voice([(0, 520 * p), (.4, 760 * p), (1, 700 * p)], .17, .2, .12, seed=1, amp=a), .8), (.20, voice([(0, 700 * p), (.4, 880 * p), (1, 830 * p)], .14, .2, .12, seed=2, amp=a), .85), (.37, voice([(0, 820 * p), (.3, 1010 * p), (1, 940 * p)], .22, .25, .12, seed=3, amp=a), .95),
               (.62, voice([(0, 900 * p), (.12, 1260 * p), (.45, 1210 * p), (.8, 860 * p), (1, 520 * p)], 1.15, .38, .16, seed=4, vib=.006, amp=[(0, 0), (.05, 1), (.55, .95), (.85, .5), (1, 0)]), 1.1))


# ------------------------------------------------------------------ mixing
class Mix:
    def __init__(self, seconds): self.n = int(round(seconds * SR)); self.L = np.zeros(self.n + SR * 4); self.R = np.zeros(self.n + SR * 4); self.sL = self.L.copy(); self.sR = self.L.copy()
    def add(self, t, x, g=1., pan=0., send=0.):
        i = int(round(t * SR)); x = x[:max(0, len(self.L) - i)]; l, r = np.cos((pan + 1) * np.pi / 4) * g * 1.2, np.sin((pan + 1) * np.pi / 4) * g * 1.2
        self.L[i:i + len(x)] += x * l; self.R[i:i + len(x)] += x * r
        if send: self.sL[i:i + len(x)] += x * l * send; self.sR[i:i + len(x)] += x * r * send
    def done(self, room=1.1, wet=.5, loop=True, drive=1.0, level=.89):
        k = T(room * 2.2); d = np.exp(-k / room * 3.2); a = filt(np.random.default_rng(1).normal(0, 1, len(k)) * d, 'bandpass', [260, 6500]); b = filt(np.random.default_rng(2).normal(0, 1, len(k)) * d, 'bandpass', [260, 6500])
        a /= np.sqrt((a ** 2).sum()); b /= np.sqrt((b ** 2).sum()); L = self.L + fftconvolve(self.sL, a)[:len(self.L)] * wet; R = self.R + fftconvolve(self.sR, b)[:len(self.R)] * wet
        if loop:  # wrap the tail back to the start so it goes round without a seam
            for x in (L, R): tail = x[self.n:]; x[:len(tail)] += tail
            L, R = L[:self.n], R[:self.n]
        X = np.stack([L, R], 1)
        # Let the high-pass filter hear the tail before bar one. Starting the
        # filter from silence puts a small step at the seam of sustained notes.
        if loop: X = np.concatenate([X[-SR // 8:], X])
        X = filt(X.T, 'highpass', 32).T[-len(L):]
        X /= np.sqrt((X ** 2).mean()) * 5.6; X = np.tanh(X * drive * 1.15) / np.tanh(1.6); return X / np.abs(X).max() * level


def seq(s, unit=.5):
    """'G4/2 A4 -/2' -> [(midi list or None, beats)], length in `unit` beats, '+' stacks notes."""
    o = []
    for w in s.replace('|', ' ').split(): n, _, d = w.partition('/'); o.append((None if n == '-' else [midi(q) for q in n.split('+')], float(d or 1) * unit))
    return o
