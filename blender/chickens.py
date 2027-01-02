"""Models, rigs and animates the racers.

  blender -b --python blender/chickens.py -- <name> <out.glb> [preview.png]
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

FEATHER, SKIN, EYE, CLOTH = 0, 1, 2, 3
X, FWD, UP = np.eye(3)

BASE = dict(
    hip=.60, body=(.345, .43, .335), chest=(.31, .27, .31), rump=(.21, .25, .19), neck=.17, neck_r=(.215, .185),
    head_r=.222, hip_w=.155, thigh_r=.125, shin_r=.034, eye_r=.090, beak_s=1.0, eye_az=40, iris_az=24, iris='#f2a51d',
    cell=.05, feather=1.0, density=1.0, pointed=False, fluff=0.0, pattern=None, edge='#222222', blush=None,
    col=dict(body='#f4efe6', belly='#ffffff', head='#fbf7ef', hackle='#fff8ea', wing='#e9e4dc', tip='#cfd6dc',
             tail='#12555c', tail2='#0b2f3b', comb='#d9252b', beak='#f7b32b', leg='#f2a22c', scarf='#12a5a0'),
    comb='single', comb_s=1.0, wattle=1.0, tail='sickle', wing_len=.36, wing='feather', scarf='scarf',
    lid=-6, brow=11, boots=0, gait=dict(S=.33, lift=.27, bounce=.05, waddle=8, pump=14), rubber=False,
    bare=1.0, socks=None, headband=None, iron=False, tail_dir=(0, -.8, .62), tail_seg=.17, trail=0)

CAST = dict(
    ace=dict(),
    marigold=dict(
        body=(.37, .44, .35), chest=(.34, .28, .32), neck=.12, tail='fan', comb='small', comb_s=.62, wattle=.6, lid=-16, beak_s=.84,
        brow=3, blush='#ff8f70', gait=dict(S=.30, lift=.23, bounce=.045, waddle=11, pump=16), eye_r=.094,
        col=dict(body='#e8942f', belly='#f8c471', head='#eda03a', hackle='#f6b04a', wing='#d07a22', tip='#a5571a',
                 tail='#a4521b', tail2='#5e2c14', comb='#de3030', beak='#f3c15a', leg='#e9a13a', scarf='#c51f3a')),
    scorch=dict(
        body=(.38, .46, .36), chest=(.35, .29, .33), neck=.15, neck_r=(.24, .2), comb='horns', wattle=.8, tail='dragon',
        wing='bat', wing_len=.44, pointed=True, density=1.12, feather=.86, lid=10, brow=16, iris='#ffd23a', shin_r=.042,
        gait=dict(S=.36, lift=.25, bounce=.055, waddle=6, pump=9), scarf='medal',
        col=dict(body='#1f8a4c', belly='#e6c24a', head='#239a55', hackle='#2fae5f', wing='#177042', tip='#d8332a',
                 tail='#1b7d46', tail2='#d8332a', comb='#f4cf4e', beak='#f6b426', leg='#f0b52d', scarf='#f7c531')),
    pip=dict(
        hip=.40, body=(.30, .32, .29), chest=(.27, .2, .26), rump=(.17, .19, .15), neck=.10, neck_r=(.235, .235),
        head_r=.268, beak_s=.62, hip_w=.12, thigh_r=.085, shin_r=.026, eye_r=.118, eye_az=36, comb='tuft', wattle=0, tail='stub',
        wing_len=.2, feather=.66, density=1.0, fluff=.6, scarf='bow', blush='#ff9d6b', lid=-30, brow=-4, iris='#3b2417',
        gait=dict(S=.22, lift=.17, bounce=.05, waddle=14, pump=8),
        col=dict(body='#ffd54a', belly='#fff0a0', head='#ffdf62', hackle='#ffe06a', wing='#f5bd32', tip='#e9a522',
                 tail='#f5bd32', tail2='#e9a522', comb='#ffe06a', beak='#ff8f2e', leg='#ff8f2e', scarf='#12a5a0')),
    disco=dict(
        comb='pom', wattle=.7, tail='sickle', pattern='laced', edge='#f7e6bd', neck=.18, lid=0, iris='#6a3cff',
        scarf='chain', gait=dict(S=.34, lift=.32, bounce=.075, waddle=14, pump=20),
        col=dict(body='#2b2140', belly='#4a3570', head='#241b36', hackle='#4c3392', wing='#33264f', tip='#8a56e8',
                 tail='#6a35d8', tail2='#e0408f', comb='#fff6e6', beak='#d9c9b0', leg='#8f86a8', scarf='#f6c43a')),
    bertha=dict(
        hip=.56, body=(.45, .52, .43), chest=(.42, .34, .40), rump=(.27, .29, .24), neck=.13, neck_r=(.27, .215),
        head_r=.21, hip_w=.2, thigh_r=.165, shin_r=.05, comb='small', comb_s=.7, wattle=.9, tail='fan', wing_len=.44,
        boots=1, lid=16, brow=6, pattern='barred', edge='#e9eef2', density=.92, feather=1.15, iris='#e06a1e',
        scarf='bandana', gait=dict(S=.28, lift=.19, bounce=.07, waddle=15, pump=9),
        col=dict(body='#2d3440', belly='#434d5c', head='#333c49', hackle='#3b4555', wing='#2a313c', tip='#1b2028',
                 tail='#1d2530', tail2='#0f141b', comb='#d42a30', beak='#e8b64c', leg='#e3a63a', scarf='#e8543a')),
    cotton=dict(
        hip=.52, body=(.39, .42, .37), chest=(.36, .29, .34), rump=(.25, .27, .24), neck=.10, neck_r=(.27, .25),
        head_r=.215, comb='puff', wattle=.35, tail='puff', fluff=1.0, feather=1.0, density=1.25, boots=1, wing_len=.3, beak_s=.8,
        lid=-6, brow=-6, iris='#3a86d8', blush='#ff9fc0', scarf='ribbon',
        gait=dict(S=.26, lift=.2, bounce=.06, waddle=12, pump=10),
        col=dict(body='#efe6fb', belly='#ffffff', head='#f8f1ff', hackle='#fbf6ff', wing='#dccdf2', tip='#c5b1e6',
                 tail='#d9c8f2', tail2='#c0a9e4', comb='#7b4f8f', beak='#5e6f9c', leg='#5f7199', scarf='#ff6fa3')),
    squeaks=dict(
        hip=.58, body=(.225, .27, .33), chest=(.2, .17, .25), rump=(.15, .2, .14), neck=.42, neck_r=(.125, .1), head_r=.15,
        hip_w=.12, thigh_r=.07, shin_r=.034, eye_r=.082, eye_az=48, iris_az=36, comb='small', comb_s=.8, wattle=.9,
        tail='rubber', wing='rubber', wing_len=.3, rubber=True, scarf=None, lid=-14, brow=0, iris='#1c1c1c',
        gait=dict(S=.36, lift=.36, bounce=.09, waddle=20, pump=26),
        col=dict(body='#ffd21f', belly='#ffe25c', head='#ffd62e', hackle='#ffd21f', wing='#ffc814', tip='#f4a90f',
                 tail='#ffc814', tail2='#f4a90f', comb='#ef2f2f', beak='#ff8a1c', leg='#ff8a1c', scarf='#ef2f2f')),
    stilts=dict(
        hip=1.18, body=(.20, .245, .205), chest=(.185, .16, .195), rump=(.125, .16, .12), neck=.17, neck_r=(.135, .118), head_r=.175,
        hip_w=.105, thigh_r=.078, shin_r=.03, bare=.27, socks=('#fff4dc', '#e2453c'), eye_r=.08, comb='plumes', comb_s=.62, wattle=.55,
        tail='stub', wing_len=.25, pointed=True, feather=.7, lid=2, brow=6, scarf=None,
        gait=dict(S=.46, lift=.4, bounce=.06, waddle=6, pump=10),
        col=dict(body='#7e95b3', belly='#cfdbe8', head='#a9bcd2', hackle='#93a9c6', wing='#566a88', tip='#28334a', tail='#4a5670',
                 tail2='#262f42', comb='#d9252b', beak='#f0b23c', leg='#ff8a5c', scarf='#e2453c')),
    clomp=dict(
        hip=.60, body=(.36, .37, .35), chest=(.35, .27, .33), rump=(.2, .2, .18), neck=.09, neck_r=(.225, .19), head_r=.2, hip_w=.27,
        thigh_r=.215, shin_r=.098, comb='small', comb_s=.62, wattle=.75, tail='stub', wing_len=.27, lid=10, brow=14, scarf=None,
        headband=('#e8432f', '#fff4dc'), gait=dict(S=.3, lift=.24, bounce=.08, waddle=13, pump=8),
        col=dict(body='#9b5a34', belly='#d9a06a', head='#a5623a', hackle='#c07a48', wing='#6e3c22', tip='#3b2015', tail='#3b2015',
                 tail2='#241410', comb='#d23a30', beak='#efb84e', leg='#f07a48', scarf='#e8432f')),
    duchess=dict(
        hip=.62, body=(.30, .40, .31), chest=(.275, .25, .29), rump=(.2, .24, .18), neck=.27, neck_r=(.18, .145), head_r=.19, hip_w=.14,
        shin_r=.03, comb='crest', wattle=0, tail='train', tail_dir=(0, -1, -.42), tail_seg=.34, trail=1.15, pointed=False, feather=.92, lid=20, brow=0,
        iris='#e0a53a', blush='#ff9ab8', scarf='pearls', gait=dict(S=.3, lift=.24, bounce=.035, waddle=5, pump=8),
        col=dict(body='#2f55d4', belly='#5f8cf2', head='#2b63dc', hackle='#1fa3c4', wing='#2443b4', tip='#f4d489', tail='#2a6fe0',
                 tail2='#142a86', comb='#f6c43a', beak='#f2d08a', leg='#93a0c0', scarf='#fff4e6', lid='#f4a8c4')),
    vane=dict(
        hip=.62, body=(.10, .43, .335), neck=.2, neck_r=(.15, .11), head_r=.195, hip_w=.145, shin_r=.027, eye_r=.088, eye_az=50, iris_az=30,
        comb='sheet', wattle=0, tail='sheet', wing='iron', wing_len=.38, bare=0, iron=True, scarf=None, lid=-4, brow=9, iris='#ffb52e',
        gait=dict(S=.35, lift=.29, bounce=.045, waddle=10, pump=7),
        col=dict(body='#59616f', belly='#474e5b', head='#5f6877', hackle='#5f6877', wing='#6c7585', tip='#a2abba', tail='#535b69',
                 tail2='#9c5a30', comb='#c8372f', beak='#e0a83e', leg='#d79f3a', scarf='#e0a83e')),
)


def per_ring(x, V, ends):
    """Spread one value per loft ring over that ring's vertices, plus the two end caps."""
    return np.concatenate([np.repeat(np.asarray(x, float), (len(V) - 2) // len(x)), ends])


def config(name):
    return bird_config(CAST[name])


def bird_config(spec):
    c = {**BASE, **spec}
    c['col'] = {k: lin(v) for k, v in {**BASE['col'], **spec.get('col', {})}.items()}
    c['gait'] = {**BASE['gait'], **spec.get('gait', {})}
    c['edge'] = lin(c['edge'])
    h, n = c['hip'], c['neck']
    s = c['body'][2] / .335
    c['bc'] = np.array([0, -.04, h + .10])
    c['cc'] = np.array([0, .15 * c['body'][1] / .43, h + .13])
    c['rc'] = np.array([0, -.34 * c['body'][1] / .43, h + .19 * s])
    c['na'] = np.array([0, .16, h + .27 * s])
    c['nb'] = np.array([0, .215, h + .27 * s + n])
    c['hc'] = c['nb'] + [0, .035, c['head_r'] * .42]
    c['sh'] = np.array([c['body'][0] * .84, .11, h + .23 * s])
    u = h - .04
    c['J'] = dict(hip=np.array([c['hip_w'], -.02, u]), ank=np.array([c['hip_w'] + .01, -.02 - u * .22, u * .47]),
                  ft=np.array([c['hip_w'] + .01, .01, .045]))
    return c


# ---------------------------------------------------------------- skeleton
def skeleton(c):
    J, hc, na, nb, sh, r = c['J'], c['hc'], c['na'], c['nb'], c['sh'], c['head_r']
    B = {}

    def b(n, a, t, p):
        B[n] = (np.array(a, float), np.array(t, float), p)

    b('root', (0, 0, 0), (0, 0, .15), None)
    b('hips', c['bc'] - [0, .02, .06], c['bc'] + [0, .1, 0], 'root')
    b('chest', c['bc'] + [0, .1, 0], na, 'hips')
    b('neck', na, nb, 'chest')
    b('head', nb, hc + [0, 0, r], 'neck')
    b('jaw', hc + [0, r * .72, -r * .25], hc + [0, r * 1.5, -r * .5], 'head')
    b('comb', hc + [0, 0, r * .8], hc + [0, -.02, r * 1.7], 'head')
    b('wattle', hc + [0, r * .8, -r * .4], hc + [0, r * .8, -r * 1.2], 'head')
    t0 = c['rc'] + [0, -c['rump'][1] * .55, .05]
    td, ts = unit(np.array(c['tail_dir'], float)), c['tail_seg']
    for i in range(3):
        b(f'tail{i + 1}', t0 + td * ts * i, t0 + td * ts * (i + 1), 'hips' if i == 0 else f'tail{i}')
    s0 = na + [0, -c['neck_r'][0] * .98 - .02, c['neck'] * .5 + .04]
    for i in range(3):
        b(f'scarf{i + 1}', s0 + [0, -.15 * i, 0], s0 + [0, -.15 * (i + 1), 0], 'chest' if i == 0 else f'scarf{i}')
    for sd, m in (('L', 1), ('R', -1)):
        k = np.array([m, 1, 1])
        for i, (a, e) in enumerate(((0, .4), (.4, .75), (.75, 1.05))):
            d = unit(np.array([1, -.1, 0])) * c['wing_len']
            b(f'wing{i + 1}{sd}', (sh + d * a) * k, (sh + d * e) * k, 'chest' if i == 0 else f'wing{i}{sd}')
        b(f'thigh{sd}', J['hip'] * k, J['ank'] * k, 'hips')
        b(f'shin{sd}', J['ank'] * k, J['ft'] * k, f'thigh{sd}')
        b(f'foot{sd}', J['ft'] * k, (J['ft'] + [0, .09, 0]) * k, f'shin{sd}')
        b(f'toes{sd}', (J['ft'] + [0, .09, 0]) * k, (J['ft'] + [0, .2, 0]) * k, f'foot{sd}')
        e = eye_center(c) * k
        b(f'lid{sd}', e, e + [0, 0, .06], 'head')
    return B


def eye_dir(c, az, el=6):
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])


def eye_center(c):
    return c['hc'] + eye_dir(c, c['eye_az']) * c['head_r'] * (.74 if not c['rubber'] else .82) + [0, 0, .012]


# ---------------------------------------------------------------- modelling
def model(c, lod=0):
    DETAIL['d'] = .5 if lod else 1.0
    B = skeleton(c)
    m = Mesh(list(B))
    col, hc, r, na, nb = c['col'], c['hc'], c['head_r'], c['na'], c['nb']
    R = np.random.default_rng(11)

    def body_sdf(p):
        d = ell(p, c['bc'], c['body'], pitch=.12)
        d = su(d, ell(p, c['cc'], c['chest']), .12)
        d = su(d, ell(p, c['rc'], c['rump'], pitch=.5), .14)
        d = su(d, cap(p, na - [0, 0, .06], nb, *c['neck_r']), .12)
        d = su(d, ell(p, hc, (r, r * 1.02, r * .98)), .07)
        for s in (-1, 1):  # cheeks
            d = su(d, ell(p, hc + [s * r * .5, r * .42, -r * .38], r * .5), .06)
        return d

    axis = unit(nb - na)
    nl = np.linalg.norm(nb - na)

    def body_w(p):
        a = ((p - na) @ axis) / nl
        wh = smooth(.7, 1.12 if nl > .15 else 1.35, a)
        wn = smooth(-.25, .5, a) * (1 - wh)
        rest = 1 - wh - wn
        ch = smooth(-.12, .16, p[:, 1]) * rest
        tl = smooth(.2, .48, -p[:, 1]) * .55 * (rest - ch)
        return dict(head=wh, neck=wn, chest=ch, tail1=tl, hips=rest - ch - tl)

    def body_c(p, n):
        a = ((p - na) @ axis) / nl
        q = mix(col['body'], col['belly'], smooth(.1, -.75, n[:, 2]) * .9)
        if c['pointed']:  # dragon belly plates run up the front
            q = mix(q, col['belly'], smooth(.55, .85, n[:, 1]) * smooth(1.15, .9, a))
        q = mix(q, col['hackle'], smooth(-.35, .35, a) * (1 - smooth(.3, .7, n[:, 1]) * float(c['pointed'])))
        q = mix(q, col['head'], smooth(.7, 1.2, a))
        if c['blush'] is not None:
            for s in (-1, 1):
                k = hc + eye_dir(c, 66, -26) * [s, 1, 1] * r
                q = mix(q, lin(c['blush']), smooth(.095, .03, np.linalg.norm(p - k, axis=1)) * .75)
        return q

    lo = np.array([-.55, -.75, .1])
    hi = np.array([.55, .62, hc[2] + r + .08])
    if c['iron']:
        sheet(m, c, body_w)
    else:
        V, F, N = surface_nets(body_sdf, lo, hi, c['cell'] * (.62 if c['rubber'] else .9) * (1 + .1 * lod))
        m.add(V, F, N, body_c(V, N) * (1 if c['rubber'] else .82), body_w(V), SKIN if c['rubber'] else FEATHER)

    # ---- plumage
    eyeL = eye_center(c)
    if not c['rubber'] and not c['iron']:
        fs = c['feather']
        FV, _, FN = surface_nets(body_sdf, lo, hi, .021, 1)

        def region(p):
            a = ((p - na) @ axis) / nl
            hd, nk = smooth(.75, 1.25, a), smooth(-.3, .35, a)
            L = (.155 * (1 - nk) + .135 * nk) * (1 - hd) + .075 * hd
            return L * fs, hd, nk

        def radius(p):
            L, hd, nk = region(p)
            rad = L * (.40 if not lod else .56) / math.sqrt(c['density'])
            face = np.zeros(len(p), bool)
            for s in (-1, 1):
                face |= np.linalg.norm(p - eyeL * [s, 1, 1], axis=1) < c['eye_r'] * 1.22
            face |= np.linalg.norm(p - (hc + [0, r * .95, -r * .22]), axis=1) < r * .5
            return np.where(face, np.inf, rad)

        ids = scatter(FV, FN, radius)
        P, Nn = FV[ids], FN[ids]
        L, hd, nk = region(P)
        D = np.stack([P[:, 0] * .3, -np.ones(len(P)), np.full(len(P), -.3)], 1)
        D = mix(D, np.stack([P[:, 0] * .5, np.full(len(P), -.45), -np.ones(len(P))], 1), nk)
        back = smooth(-.15, -.4, P[:, 1]) * (1 - nk)
        D = mix(D, np.stack([P[:, 0] * .9, np.full(len(P), -.35), -np.ones(len(P))], 1), smooth(-.16, -.42, P[:, 1]) * (1 - nk))
        D = unit(D) + R.normal(0, .10 + .3 * c['fluff'], P.shape)
        L = L * R.uniform(.88, 1.14, len(P)) * (1 + .25 * back) * (1 + .22 * lod)
        W = L * (.40 if not c['pointed'] else .46) * (1 - .22 * nk) * (1 - .52 * c['fluff'])
        lift = .10 + .24 * c['fluff'] + .10 * back
        rows, wf = ((0, .34, .66, .88), (.6, 1, .95, .6)) if not c['pointed'] else ((0, .3, .6, .84), (.8, 1, .8, .4))
        if lod:
            rows, wf = (0, .72), (.7, .95)
        bV, bF, bN, al, ac, k = blades(P, Nn, D, L, W, lift, .06 + .12 * c['fluff'], .16, rows=rows, wf=wf, fit=body_sdf)
        base = np.repeat(body_c(P, Nn) * R.uniform(.93, 1.06, (len(P), 1)), k, 0)
        cc = base * (.70 + .36 * al[:, None])
        if c['pattern'] == 'laced':
            edge = np.maximum(smooth(.6, 1, np.abs(ac)) * smooth(.3, .8, al), smooth(.85, 1, al))
            cc = mix(cc, c['edge'], edge * .55 * (1 - np.repeat(hd, k)))
        if c['pattern'] == 'barred':
            cc = mix(cc, c['edge'], ((al > .3) & (al < .7)) * .62)
        w = {b: np.repeat(x, k) for b, x in body_w(P).items()}
        m.add(bV, bF, bN, cc, w, FEATHER)

    # ---- face
    m.body_end = m.n  # Bind-pose ranges for fitting costumes.
    eyes(m, c, eyeL)
    beak(m, c)
    comb(m, c, R)
    if c['wattle'] and c['comb'] != 'horns':
        s = c['wattle']
        for sd in (-1, 1):
            f = lambda p: ell(p, hc + [sd * .035 * s, r * .92, -r * .62 - .035 * s], np.array([.032, .04, .075]) * s)
            V, F, N = surface_nets(f, hc + [-.15, -.05, -.4], hc + [.15, .4, .05], .02)
            m.add(V, F, N, col['comb'] * (.85 + .3 * smooth(0, 1, N[:, 1]))[:, None], dict(wattle=1), SKIN)

    wings(m, c, R)
    m.tail_start = m.n
    tail(m, c, R)
    m.legs_start = m.n
    legs(m, c, R, lod)
    neckwear(m, c, R, body_sdf)
    if c['headband']:
        headband(m, c, body_sdf)
    m.ao(.6, .26, 16, ground=None)
    return m, B


def eyes(m, c, E0):
    r, col = c['eye_r'], c['col']
    for sd, s in (('L', 1), ('R', -1)):
        k = np.array([s, 1, 1])
        E, d = E0 * k, eye_dir(c, c['eye_az']) * k
        # a silly toy looks in two directions at once
        az, el = c['iris_az'], 2
        if c['rubber']:
            az, el = (52, 22) if s > 0 else (20, -16)
        g = eye_dir(c, az, el) * k
        V, F, N = dome(E, d, UP, r, 0.02, 2.0, 9, 22)
        m.add(V, F, N, lin('#fffdf4') if not c['rubber'] else lin('#ffffff'), dict(head=1), EYE)
        if not c['rubber']:
            V, F, N = dome(E, g, UP, r * 1.012, 0.0, .80, 5, 22)
            t = smooth(-.7, .7, ((V - E) / r) @ UP)
            m.add(V, F, N, mix(lin(c['iris']) * 1.25, lin(c['iris']) * .45, t), dict(head=1), EYE)
        V, F, N = dome(E, g, UP, r * 1.026, 0.0, .56 if not c['rubber'] else .34, 4, 20)
        m.add(V, F, N, lin('#120b12'), dict(head=1), EYE)
        h = unit(g + UP * .42 + X * .22)
        V, F, N = dome(E, h, UP, r * 1.042, 0, .20, 3, 12)
        m.add(V, F, N, (1, 1, 1), dict(head=1), EYE)
        h = unit(g - UP * .34 - X * .2)
        V, F, N = dome(E, h, UP, r * 1.040, 0, .10, 2, 10)
        m.add(V, F, N, (.8, .85, .9), dict(head=1), EYE)
        # upper lid, a thick heavy brow shape that the lid bone rolls over the eye
        q = unit(d * math.cos(1.22) + UP * math.sin(1.22))
        lc = c['col'].get('lid', c['col']['head']) * (.8 if not c['rubber'] else .92)
        V, F, N = dome(E, q, d, r * 1.10, 0, 1.0, 6, 20)
        m.add(V, F, N, mix(lc, lc * .55, smooth(.8, 1.0, np.arccos(np.clip(unit(V - E) @ q, -1, 1)))), {f'lid{sd}': 1}, FEATHER)
        a = np.linspace(-1.25, 1.25, 9)
        side = unit(np.cross(q, d))
        C = [E + r * 1.11 * (q * math.cos(1.0) + (d * math.cos(t) + side * math.sin(t)) * math.sin(1.0)) for t in a]
        V, F = loft(C, [.004, .011, .015, .017, .018, .017, .015, .011, .004], 7, up=q)
        m.add(V, F, None, lc * .5, {f'lid{sd}': 1}, FEATHER)


def beak(m, c):
    hc, r, col = c['hc'], c['head_r'], c['col']
    b = hc + [0, r * (.80 + .08 * (1 - c['beak_s'])), -r * .12]
    k = (r / .215) * c['beak_s'] * (1.25 if c['rubber'] else 1)
    L = .185 * k
    t = np.linspace(0, 1, 8)
    C = np.stack([t * 0, b[1] + L * t, b[2] + .012 * np.sin(t * 2.4) - .085 * k * t ** 2.2], 1)
    w = (1 - t ** 1.7) * .082 * k + .004
    V, F = loft(C, np.stack([w, w * .74], 1), 14)
    g = col['beak']
    m.add(V, F, None, mix(g * .82, g * 1.12, smooth(b[1], b[1] + L, V[:, 1])), dict(head=1), SKIN)
    C = np.stack([t * 0, b[1] - .01 + L * .74 * t, b[2] - .045 * k - .032 * k * t], 1)
    w = (1 - t ** 2) * .064 * k + .004
    V, F = loft(C, np.stack([w, w * .5], 1), 12)
    m.add(V, F, None, g * .72, dict(jaw=1), SKIN)
    C = np.stack([t * 0, b[1] + L * .55 * t, b[2] - .02 * k - .03 * k * t], 1)
    V, F = loft(C, np.stack([(1 - t ** 2) * .035 * k + .003, (1 - t ** 2) * .012 + .002], 1), 8)
    m.add(V, F, None, lin('#d2354a'), dict(jaw=1), SKIN)
    if not c['rubber']:
        for s in (-1, 1):
            V, F, N = dome(b + [s * .038 * k, L * .3, .037 * k], (s * .8, .1, .75), UP, .009, 0, 1.4, 3, 8)
            m.add(V, F, N, g * .3, dict(head=1), SKIN)


def comb(m, c, R):
    hc, r, col, kind, s = c['hc'], c['head_r'], c['col'], c['comb'], c['comb_s']
    top = hc + [0, 0, r * .86]
    if kind in ('single', 'small', 'plumes'):
        n = 5
        A = np.linspace(38, -52, n)
        H = np.array([.085, .135, .155, .135, .10]) * s

        def f(p):
            q = p.copy()
            q[:, 0] = q[:, 0] / .42
            d = ell(q, hc + [0, -.03, r * .86], (.06, .15 * s ** .5, .085 * s))
            for a, h in zip(np.radians(A), H):
                o = hc + np.array([0, math.sin(a), math.cos(a)]) * r * .84
                e = o + np.array([0, math.sin(a * .75) - .12, math.cos(a * .75)]) * (h + .03)
                d = su(d, cap(q, o, e, .056 * s ** .5, .030 * s ** .5), .05)
            return d * .7

        V, F, N = surface_nets(f, hc + [-.06, -.36, 0], hc + [.06, .3, .55], .02)
        u = smooth(top[2] - .02, top[2] + .17 * s, V[:, 2])
        k = smooth(top[2] - .04, top[2] + .05, V[:, 2])
        m.add(V, F, N, mix(col['comb'] * .72, np.minimum(col['comb'] * 1.25, 1), u), dict(comb=k, head=1 - k), SKIN)
    elif kind == 'horns':
        for sd in (-1, 1):
            for (a, z, ln, w) in ((.62, .75, .27, .05), (.95, .25, .17, .036)):
                o = hc + np.array([sd * math.sin(a), -.1, z]) * r * .86
                t = np.linspace(0, 1, 9)[:, None]
                C = o + np.array([sd * .55, -.35, .75]) * ln * t + np.array([-sd * .10, -.1, .06]) * t ** 2
                V, F = loft(C, w * (1 - t[:, 0] ** 1.4) + .004, 10)
                g = per_ring((np.arange(9) % 2) * .14, V, (0, 0))
                m.add(V, F, None, col['comb'] * (.86 + g[:, None]), dict(head=1), SKIN)
            # crimson ear fins
            o = hc + np.array([sd * .92, -.18, -.05]) * r
            n = 5
            P = np.repeat(o[None], n, 0)
            D = np.array([[sd * .55, -1, a] for a in np.linspace(.75, -.55, n)])
            V, F, N, al, ac, k = blades(P, np.tile([sd * 1.0, .35, 0], (n, 1)), D, .17, .055, .1, .1, .0)
            m.add(V, F, N, mix(lin('#8e1620'), lin('#f0492e'), al), dict(head=1), SKIN)
        V, F = loft([hc + [0, r * (.75 - i * .5), r * (.62 + .34 * math.sin(i * 1.1 + .3))] for i in range(4)],
                    [.01, .04, .045, .01], 8)
        m.add(V, F, None, col['tail2'], dict(head=1), SKIN)
        for i in range(4):  # spine crest
            a = math.radians(20 - i * 38)
            o = hc + np.array([0, math.sin(a), math.cos(a)]) * r * .9
            V, F = loft([o, o + np.array([0, math.sin(a) - .25, math.cos(a)]) * (.11 - i * .012)], [(.022, .05), .003], 8)
            m.add(V, F, None, col['tail2'] * 1.1, dict(comb=1), SKIN)
    elif kind in ('pom', 'puff', 'tuft'):
        if kind == 'tuft':
            P = np.repeat((hc + [0, -.02, r * .92])[None], 5, 0)
            D = np.array([[x, -.35 + .1 * i, .9] for i, x in enumerate((-.5, -.2, .05, .28, .55))])
            V, F, N, al, ac, k = blades(P, np.tile([0, 1.0, .1], (5, 1)), D, [.13, .17, .2, .16, .12], .026, .0, -.35, .1)
            m.add(V, F, N, col['comb'] * (.8 + .3 * al[:, None]), dict(comb=1), FEATHER)
            return
        big = kind == 'pom'
        cc = hc + ([0, -.03, r * 1.02] if big else [0, -.05, r * .78])
        rr = np.array([.235, .235, .185]) if big else np.array([.19, .19, .13])
        f = lambda p: ell(p, cc, rr)
        V, F, N = surface_nets(f, cc - .3, cc + .3, .04)
        m.add(V, F, N, col['comb' if big else 'head'] * .75, dict(comb=1), FEATHER)
        FV, _, FN = surface_nets(f, cc - .3, cc + .3, .02, 1)
        ids = scatter(FV, FN, lambda p: np.where(p[:, 2] < cc[2] - rr[2] * .8, np.inf, .038 / DETAIL['d'] ** .6))
        P, Nn = FV[ids], FN[ids]
        D = unit(P - cc) * [1, 1, .3] + [0, -.12, -.45] + R.normal(0, .16, P.shape)
        L = R.uniform(.13, .2, len(P)) * (1.1 if big else .9)
        V, F, N, al, ac, k = blades(P, Nn, D, L, L * .27, .30, -.05, .15)
        g = col['comb'] if big else col['head']
        m.add(V, F, N, np.repeat(R.uniform(.9, 1.04, (len(P), 1)), k, 0) * g * (.68 + .36 * al[:, None]), dict(comb=1), FEATHER)
        if not big:
            for sd in (-1, 1):  # turquoise earlobes
                V, F, N = dome(hc + [sd * r * .9, r * .12, -r * .42], (sd, .4, 0), UP, .045, 0, 2.2, 6, 12, flat=.5)
                m.add(V, F, N, lin('#38c6d0'), dict(head=1), SKIN)
    if kind == 'plumes':  # a heron's long head feathers, streaming out behind
        for x, L, up in ((-.05, .30, .02), (.05, .34, .05), (0, .42, .09)):
            t = np.linspace(0, 1, 10)
            C = hc + np.stack([x * (.5 + t), -r * .55 - L * t, r * .62 + up * np.sin(t * 2.6) - .12 * t ** 2], 1)
            V, F = loft(C, np.stack([.026 * np.sin(np.pi * np.clip(t * .8 + .2, 0, 1)) ** .7 + .002, .010 * (1 - .6 * t)], 1), 8)
            tt = per_ring(t, V, (0, 1))
            k = smooth(0, .3, tt)
            m.add(V, F, None, mix(col['tail'], col['tail2'], tt), dict(comb=k, head=1 - k), FEATHER)
    elif kind == 'crest':  # five jewelled quills: near enough a tiara
        for a, L in ((-52, .15), (-27, .185), (0, .205), (27, .185), (52, .15)):
            a = math.radians(a)
            d = unit(np.array([math.sin(a), -.32, math.cos(a)]))
            o = hc + np.array([math.sin(a) * .62, -.18, .86]) * r
            t = np.linspace(0, 1, 5)
            V, F = loft(o + d * (L * t)[:, None], .011 - .004 * t, 7)
            m.add(V, F, None, col['comb'], dict(comb=1), EYE)
            e = o + d * (L + .022)
            V, F, N = dome(e, d, FWD, .036, 0, 3.1, 8, 12, squash=(.92, .62))
            m.add(V, F, N, mix(lin('#15b8c8'), lin('#2b46d8'), smooth(.3, -.9, N @ d)), dict(comb=1), EYE)
            V, F, N = dome(e - d * .030, d, FWD, .020, 0, 3.1, 5, 9)
            m.add(V, F, N, col['comb'] * 1.1, dict(comb=1), EYE)
    if c['comb'] == 'pom':  # star shades, because of course
        for sd in (-1, 1):
            o = hc + np.array([sd * .098, r * 1.02, r * .1])
            nrm = unit(np.array([sd * .42, 1, .05]))
            s1 = unit(np.cross(UP, nrm))
            u1 = np.cross(nrm, s1)
            for rad, dz, g in ((.125, 0, lin('#ff4fa0')), (.095, .012, lin('#171024'))):
                pts = []
                for i in range(10):
                    a = math.pi / 2 + i * math.pi / 5
                    q = rad if i % 2 == 0 else rad * .56
                    pts.append(o + (s1 * math.cos(a) + u1 * math.sin(a)) * q)
                fr = [p + nrm * (.022 + dz) for p in pts]
                bk = [p + nrm * (dz - .004) for p in pts]
                V = np.array(fr + bk + [o + nrm * (.03 + dz)])
                F = [(i, (i + 1) % 10, 20) for i in range(10)] + [(i, i + 10, (i + 1) % 10 + 10, (i + 1) % 10) for i in range(10)]
                V, F = split_flat(V, F)
                C = np.where((V @ u1 > o @ u1 + .02)[:, None] & (dz > 0), g * 4 + .03, g)
                m.add(V, F, None, C, dict(head=1), EYE)
        V, F = loft([hc + [-.07, r * 1.1, r * .14], hc + [0, r * 1.16, r * .16], hc + [.07, r * 1.1, r * .14]], .012, 8)
        m.add(V, F, None, lin('#ff4fa0'), dict(head=1), EYE)


def wings(m, c, R):
    col, ln = c['col'], c['wing_len']
    d0 = unit(np.array([1, -.1, 0]))

    def ww(t, sd):
        a, b = smooth(.28, .5, t), smooth(.64, .86, t)
        return {f'wing1{sd}': 1 - a, f'wing2{sd}': a * (1 - b), f'wing3{sd}': b}

    for sd, s in (('L', 1), ('R', -1)):
        k = np.array([s, 1, 1])
        S = c['sh']

        def put(V, F, N, C, W, mat):
            m.add(V * k, [f[::-1] for f in F] if s < 0 else F, None if N is None else N * k, C, W, mat)

        t = np.linspace(-.12, 1, 9)
        if c['wing'] == 'rubber':
            f = lambda p: su(ell(p, S + [ln * .42, -.06, 0], (ln * .62, .12, .045)),
                             su(ell(p, S + [ln * .8, -.13, 0], (.07, .13, .035)), ell(p, S + [ln * .45, -.15, 0], (.07, .12, .035)), .04), .05)
            V, F, N = surface_nets(f, S - [.1, .4, .1], S + [ln + .15, .25, .1], .026)
            put(V, F, N, mix(col['wing'], col['tip'], smooth(-.1, -.25, V[:, 1] - S[1])), ww((V[:, 0] - S[0]) / ln, sd), SKIN)
            continue
        if c['wing'] == 'iron':  # five cut blades, riveted to a bar
            V, F = loft(S + d0 * ln * t[:, None], np.stack([.040 - .012 * t, .026 - .008 * t], 1), 10)
            put(V, F, None, col['wing'] * .9, ww(((V - S) @ d0) / ln, sd), SKIN)
            for i, (q, ang, L) in enumerate(((.10, 2, .24), (.34, 12, .30), (.58, 26, .35), (.80, 42, .37), (1.0, 62, .35))):
                a = math.radians(ang)
                o = S + d0 * ln * q + [0, 0, .010 + .007 * i]
                u = np.linspace(0, 1, 8)
                C = o + np.array([math.sin(a), -math.cos(a), 0]) * (L * u)[:, None]
                wd = np.array([.030, .046, .054, .058, .058, .052, .034, .006])
                V, F = loft(C, np.stack([wd, np.full(8, .012)], 1), 10)
                tt = per_ring(u, V, (0, 1))
                put(V, F, None, mix(col['wing'] * (.86 + .07 * i), col['tip'], smooth(.72, 1, tt) * .8), ww(np.full(len(V), q), sd), SKIN)
                V, F, N = dome(o + [0, 0, .012], UP, FWD, .017, 0, 1.6, 4, 9, flat=.7)
                put(V, F, N, col['scarf'], ww(np.full(len(V), q), sd), EYE)
            continue
        V, F = loft(S + d0 * ln * t[:, None], np.stack([.062 - .025 * t, .042 - .02 * t], 1), 10)
        put(V, F, None, col['wing'] * .85, ww(((V - S) @ d0) / ln, sd), FEATHER)
        if c['wing'] == 'bat':
            tt = [.22, .5, .78, 1.0]
            tips = []
            for ti, ang, L in zip(tt, (0, 24, 48, 74), (.30, .40, .46, .44)):
                a = math.radians(ang)
                o = S + d0 * ln * ti
                tips.append((o, o + np.array([math.sin(a), -math.cos(a), .03]) * L, ti))
                q = np.linspace(0, 1, 5)[:, None]
                V, F = loft(o + (tips[-1][1] - o) * q, .017 - .012 * q[:, 0], 7)
                put(V, F, None, col['comb'] * .85, ww(np.full(len(V), ti), sd), SKIN)
            root = (S + [-.02, -.05, -.02], S + [-.02, -.24, -.04], 0)
            for (o0, e0, t0), (o1, e1, t1) in zip([root] + tips[:-1], tips):
                n = 6
                V, tv, al = [], [], []
                for i in range(n):
                    for j in range(n):
                        a, b = i / (n - 1), j / (n - 1)
                        sc = 1 - .26 * math.sin(math.pi * a) * b ** 2
                        p = (o0 * (1 - a) + o1 * a) * (1 - b * sc) + (e0 * (1 - a) + e1 * a) * b * sc
                        V.append(p + [0, 0, .02 * math.sin(math.pi * a) * b])
                        tv.append(t0 * (1 - a) + t1 * a)
                        al.append(b)
                F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]
                V = np.array(V)
                put(V, F, np.tile(UP, (len(V), 1)), mix(lin('#a81d22'), lin('#ff7a35'), np.array(al) ** 1.6), ww(np.array(tv), sd), SKIN)
            continue
        fl = c['fluff']
        layers = ((9, .12, 1.02, .24, .36, .050, -.004, 'tip', -.01), (8, .05, .95, .17, .22, .055, .016, 'wing', .0),
                  (7, 0, .9, .10, .13, .052, .034, 'wing', .03))
        for n, t0, t1, l0, l1, w, h, key, ff in layers:
            q = np.linspace(t0, t1, n)
            a = np.radians(np.interp(q, [0, 1], [-4, 66]))
            D = np.stack([np.sin(a), -np.cos(a), np.zeros(n)], 1) + R.normal(0, .02 + .1 * fl, (n, 3))
            P = S + d0 * ln * q[:, None] + [0, ff, h]
            L = np.interp(q, [0, .8, 1.02], [l0, l1, l1 * .92]) * (ln / .36) ** .8
            V, F, N, al, ac, kk = blades(P, np.tile(UP, (n, 1)), D, L, w * (ln / .36) ** .7 * (1 + .2 * fl), .02 + .2 * fl, .02, .10,
                                         rows=(0, .3, .62, .88), wf=(.6, .95, 1, .72))
            C = np.tile(col[key], (len(V), 1)) * (.72 + .36 * al[:, None])
            if key == 'tip':
                C = mix(np.tile(col['wing'], (len(V), 1)) * .85, col['tip'], smooth(.35, .8, al))
            if c['pattern'] == 'laced':
                C = mix(C, c['edge'], smooth(.85, 1, al) * .6)
            if c['pattern'] == 'barred':
                C = mix(C, c['edge'], ((al > .2) & (al < .5)) * .5)
            put(V, F, N, C, ww(np.repeat(q, kk), sd), FEATHER)


def tail(m, c, R):
    col, B, kind = c['col'], c['rc'] + [0, -c['rump'][1] * .55, .05], c['tail']

    def tw(t):
        a, b = smooth(.15, .45, t), smooth(.5, .85, t)
        return dict(tail1=1 - a, tail2=a * (1 - b), tail3=b)

    def plume(a, spread, L, w, arc, C, thick=.011, n=10, pw=.7):
        """One long feather that rises, arcs over and droops."""
        t = np.linspace(0, 1, n)
        P, p, ang = [], B + [spread * .05, 0, 0], math.radians(a)
        for i in range(n):
            P.append(p.copy())
            h = math.cos(ang)
            p = p + np.array([math.sin(spread) * (h * .5 + .5), -h * math.cos(spread), math.sin(ang)]) * L / (n - 1)
            ang -= math.radians(arc) / (n - 1)
        wd = w * np.sin(np.pi * np.clip(t * .86 + .10, 0, 1)) ** pw
        V, F = loft(P, np.stack([wd, np.full(n, thick) * (1 - t * .6)], 1), 8)
        tt = per_ring(t, V, (0, 1))
        m.add(V, F, None, mix(C[0] * .7, C[1], tt), tw(tt), FEATHER)

    s = c['body'][1] / .43
    if kind == 'sickle':
        for a, sp, L, w, arc in ((66, -.10, .80, .055, 150), (70, .12, .84, .055, 160), (54, -.34, .74, .052, 130), (56, .36, .74, .052, 135),
                                 (38, -.58, .62, .05, 100), (40, .6, .62, .05, 105), (80, .02, .62, .055, 90), (22, -.36, .5, .05, 60),
                                 (22, .36, .5, .05, 60), (48, 0, .6, .055, 95)):
            plume(a, sp, L, w, arc, (col['tail2'], np.minimum(col['tail'] * R.uniform(.9, 1.3), 1)))
    elif kind == 'train':
        def trail(sp, L, z1, w, C, n, eye):
            """A feather that spills off the rump and runs out low behind her, so it never blocks the view."""
            t = np.linspace(0, 1, n)
            P = B + np.stack([sp * .10 + math.sin(sp) * L * t, .10 - math.cos(sp) * L * t,
                              .05 * np.sin(t * 2.2) - (B[2] - z1) * smooth(.04, 1.05, t) - .05 * abs(sp) * t], 1)
            wd = w * (.34 + .66 * smooth(.15, .85, t)) * np.sqrt(np.clip(1 - (np.maximum(t - .84, 0) / .165) ** 2, 0, 1)) + .002
            V, F = loft(P, np.stack([wd, np.full(n, .012)], 1), 8)
            tt = per_ring(t, V, (0, 1))
            m.add(V, F, None, mix(mix(C[0], C[1], tt), C[2], smooth(.62, .9, tt)), tw(tt * L / 1.12), FEATHER)
            if eye:  # the famous eyes
                i = int(n * .82)
                up = unit(np.cross(unit(P[i + 1] - P[i - 1]), X) * -1)
                up = up if up[2] > 0 else -up
                for rad, h, g in ((w * .82, .010, col['comb']), (w * .60, .016, lin('#14b3b0')), (w * .36, .022, lin('#1a1f7a'))):
                    V, F, N = dome(P[i] + up * h, up, FWD, rad, 0, 1.5, 3, 14, flat=.10, squash=(1, 1.18))
                    m.add(V, F, up * np.ones((len(V), 1)), g, tw(np.full(len(V), t[i] * L / 1.12)), FEATHER)

        teal = lin('#1fb0b4')
        for i, sp in enumerate(np.linspace(-.40, .40, 9)):
            trail(sp, 1.12 - .5 * abs(sp), .33 + .02 * (i % 2), .092, (col['tail2'], col['tail'] * R.uniform(.9, 1.15), teal), 15, True)
        for i, sp in enumerate(np.linspace(-.42, .42, 6)):
            trail(sp, .66 - .22 * abs(sp), .56, .084, (col['tail2'], col['tail'] * 1.15, teal), 12, True)
        for sp in np.linspace(-.75, .75, 7):
            trail(sp, .34, .72, .066, (col['body'] * .8, col['tail'], col['tip']), 9, False)
    elif kind == 'fan':
        for i, sp in enumerate(np.linspace(-.85, .85, 9)):
            plume(62 - 34 * abs(sp), sp, (.44 - .08 * abs(sp)) * s, .062 * s, 30, (col['tail2'], col['tail'] * R.uniform(.9, 1.2)), pw=.45)
        for i, sp in enumerate(np.linspace(-.6, .6, 6)):
            plume(44 - 20 * abs(sp), sp, .32 * s, .06 * s, 30, (col['tail'], col['body']), pw=.45)
    elif kind in ('stub', 'puff'):
        n, L = (7, .15) if kind == 'stub' else (46, .24)
        sp = R.uniform(-1.1, 1.1, n) if kind == 'puff' else np.linspace(-.7, .7, n)
        a = np.radians(R.uniform(-15, 85, n) if kind == 'puff' else np.full(n, 40))
        D = np.stack([np.sin(sp) * np.cos(a), -np.cos(sp) * np.cos(a), np.sin(a)], 1)
        Nn = unit(np.cross(np.cross(D, UP), D) + [0, -.2, .1])
        P = B + D * .02 - [0, -.06, .02]
        V, F, N, al, ac, k = blades(P, Nn, D, L * R.uniform(.8, 1.15, n), L * .28, .1, .1, .1)
        m.add(V, F, N, mix(col['tail2'], col['tail'] * 1.05, al), tw(al * .6), FEATHER)
    elif kind == 'dragon':
        n = 15
        t = np.linspace(0, 1, n)
        C = np.stack([0 * t, B[1] + .1 - .66 * np.sin(t * 2.1) / .87 * (1 - .12 * t), B[2] - .08 - .03 * np.sin(t * 3.1) + .52 * t ** 2], 1)
        V, F = loft(C, .10 * (1 - t) ** .8 + .024, 12)
        tt = per_ring(t, V, (0, 1))
        m.add(V, F, None, mix(col['tail'], col['tail'] * .75, tt), tw(tt), SKIN)
        for i in range(2, n - 1, 2):
            o = C[i] + [0, -.01, .11 * (1 - t[i]) ** .8 + .01]
            V, F = loft([o, o + [0, -.05, .085 * (1.2 - t[i])]], [(.018, .042), .003], 8)
            m.add(V, F, None, col['tail2'], {b: float(x) for b, x in tw(np.array([t[i]])).items()}, SKIN)
        e, d = C[-1], unit(C[-1] - C[-2])
        q = np.array([0, .22, .5, 1])
        V, F = loft(e + d * .22 * q[:, None], [(.02, .02), (.1, .03), (.06, .024), (.003, .003)], 10)
        m.add(V, F, None, col['tail2'], dict(tail3=1), SKIN)
    elif kind == 'rubber':
        f = lambda p: su(su(cap(p, B + [0, .12, -.05], B + [0, -.1, .16], .07, .04), cap(p, B + [0, .1, -.05], B + [0, -.16, .06], .07, .04), .05),
                         cap(p, B + [0, .12, -.02], B + [0, -.02, .2], .07, .04), .05)
        V, F, N = surface_nets(f, B - [.2, .3, .25], B + [.2, .3, .35], .026)
        m.add(V, F, N, mix(col['tail'], col['tail2'], smooth(.05, .2, V[:, 2] - B[2])), tw(smooth(.1, -.2, V[:, 1] - B[1]) * .8), SKIN)


def legs(m, c, R, lod=0):
    J, col, fat = c['J'], c['col'], c['shin_r']
    for sd, s in (('L', 1), ('R', -1)):
        k = np.array([s, 1, 1])
        H, A, T = J['hip'], J['ank'], J['ft']

        def put(V, F, N, C, W, mat):
            m.add(V * k, [f[::-1] for f in F] if s < 0 else F, None if N is None else N * k, C, W, mat)

        d = unit(A - H)
        bare, big, iron = c['bare'], fat > .07, c['iron']
        e = A - d * .03 if bare == 1 else H + (A - H) * bare
        if bare < 1:  # skin from the feathers down to a knobbly knee
            t = np.linspace(0, 1, 15)
            o = H + (A - H) * max(0, bare - .1)
            V, F = loft(o + (A - o) * t[:, None], fat * (1.05 + (0 if iron else .11) * (np.arange(15) % 2)), 10)
            put(V, F, None, col['leg'] * (.80 + (.1 if iron else .24) * per_ring(np.arange(15) % 2, V, (0, 0)))[:, None], {f'thigh{sd}': 1}, SKIN)
            V, F, N = dome(A, UP, FWD, fat * 1.62, 0, 3.1, 8, 12)
            put(V, F, N, col['leg'] * .95, {f'thigh{sd}': .5, f'shin{sd}': .5}, SKIN)
        if c['socks']:
            t = np.linspace(.34, .97, 21)
            C = A + (T - A) * t[:, None]
            V, F = loft(C, fat * np.r_[1.2, 2.0, 2.05, 1.85, np.full(17, 1.62)] + .004, 12)
            a, b2 = lin(c['socks'][0]), lin(c['socks'][1])
            stripe = per_ring(np.isin(np.arange(21), (3, 4, 7, 8, 18, 19, 20)), V, (0, 1))
            put(V, F, None, mix(a, b2, stripe), {f'shin{sd}': 1}, CLOTH)
        f = lambda p: cap(p, H + d * .03, e, c['thigh_r'], fat * 1.35)
        pad = .22 if not big else .32
        V, F, N = surface_nets(f, np.minimum(H, A) - pad, np.maximum(H, A) + pad, .04) if bare else (np.zeros((0, 3)), [], np.zeros((0, 3)))
        g = mix(col['body'], col['belly'], .35)[0] if col['body'].ndim > 1 else col['body'] * .6 + col['belly'] * .4
        if bare:
            put(V, F, N, g * (1 if c['rubber'] else .8), {f'thigh{sd}': 1}, SKIN if c['rubber'] else FEATHER)
        if not c['rubber'] and bare:
            FV, _, FN = surface_nets(f, np.minimum(H, A) - pad, np.maximum(H, A) + pad, .02, 1)
            ids = scatter(FV, FN, lambda p: np.where((p - H) @ d < (-.2 if big else 0), np.inf, .043 * (1 + .5 * lod) * (1.35 if big else 1)))
            P, Nn = FV[ids], FN[ids]
            L = R.uniform(.085, .12, len(P)) * (1 + .3 * c['fluff']) * (1.3 if big else 1)
            V, F, N, al, ac, kk = blades(P, Nn, d + R.normal(0, .1 + .2 * c['fluff'], P.shape), L, L * .4, .12 + .2 * c['fluff'], .05)
            C = np.tile(g, (len(V), 1)) * (.72 + .34 * al[:, None])
            if c['pattern'] == 'barred':
                C = mix(C, c['edge'], ((al > .3) & (al < .7)) * .5)
            put(V, F, N, C, {f'thigh{sd}': 1}, FEATHER)
        # scaly shank
        t = np.linspace(0, 1, 15)
        ring = 1 + (0 if c['rubber'] or iron else .11) * (np.arange(15) % 2)
        V, F = loft(A + (T - A) * t[:, None], fat * ring * (1.12 - .3 * np.sin(math.pi * t)), 10)
        tt = per_ring(t, V, (0, 1))
        sh = per_ring(np.arange(15) % 2, V, (0, 0))
        put(V, F, None, col['leg'] * (.80 + .24 * sh)[:, None], {f'thigh{sd}': smooth(.12, 0, tt) * .5, f'shin{sd}': 1 - smooth(.12, 0, tt) * .5}, SKIN)
        V, F, N = dome(T, UP, FWD, fat * 1.35, 0, 3.1, 8, 12)
        if big:  # flat-footed
            V[:, 2] = np.maximum(V[:, 2], .004)
        put(V, F, N, col['leg'] * .92, {f'foot{sd}': 1}, SKIN)
        # toes and claws
        q = fat / .034
        for ang, L in ((0, .205), (34, .165), (-34, .165), (180, .10)):
            a = math.radians(ang)
            dr = np.array([math.sin(a), math.cos(a), 0])
            t = np.linspace(0, 1, 8)
            C = T + dr * (L * q ** .5) * t[:, None] + np.array([0, 0, 1.0]) * (.010 * np.sin(t * math.pi * 2.2) - .016 * t)[:, None]
            C[:, 2] = np.maximum(C[:, 2], .026)
            if big:
                C[:, 2] += fat * .42 * (1 - .3 * t)
            V, F = loft(C, fat * (.86 + .13 * (np.arange(8) % 2)) * (1 - .28 * t), 9)
            if big:
                V[:, 2] = np.maximum(V[:, 2], .004)
            tt = ((V - T) @ FWD) / .2
            w = smooth(.35, .6, tt) if ang != 180 else np.zeros(len(V))
            put(V, F, None, col['leg'], {f'foot{sd}': 1 - w, f'toes{sd}': w}, SKIN)
            e = C[-1]
            V, F = loft([e - dr * .01, e + dr * .028, e + dr * .058 - [0, 0, .014]], [fat * .62, fat * .42, .002], 7)
            put(V, F, None, col['leg'] * .28 + .02, {f'toes{sd}' if ang != 180 else f'foot{sd}': 1}, SKIN)
        if c['boots']:
            n = 34
            t = R.uniform(.05, 1, n)
            a = R.uniform(-2.6, 2.6, n)
            P = A + (T - A) * t[:, None]
            Nn = np.stack([np.sin(a) * .9 + .3, -np.cos(a), np.zeros(n)], 1)
            L = R.uniform(.10, .16, n)
            V, F, N, al, ac, kk = blades(P + unit(Nn) * fat * .8, unit(Nn), np.array([0, 0, -1]) + unit(Nn) * .55, L, L * .38, .2, .12)
            V[:, 2] = np.maximum(V[:, 2], .02)
            g2 = col['belly'] if c['fluff'] > .5 else col['body']
            put(V, F, N, g2 * (.72 + .36 * al[:, None]), {f'shin{sd}': 1}, FEATHER)


def neckwear(m, c, R, sdf):
    kind, col = c['scarf'], c['col']['scarf']
    if not kind:
        return
    na, nb = c['na'], c['nb']
    ce = na + (nb - na) * .42 + [0, 0, .02]
    tilt = .32
    cs, sn = math.cos(tilt), math.sin(tilt)

    def neck_ring(n, out):
        """Points around the neck, sitting just outside the skin whatever its shape."""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        d = np.stack([np.sin(a), np.cos(a) * cs, -np.cos(a) * sn], 1)
        t = np.full(n, .05)
        for _ in range(60):
            t += np.clip(out - sdf(ce + d * t[:, None]), -.02, .02)
        t = np.minimum(t, c['neck_r'][0] * 1.16 + out)
        return ce + d * t[:, None], d, a

    def band(th, out, n=44):
        P, d, a = neck_ring(n, out)
        P, a = np.vstack([P, P[:1]]), np.append(a, 2 * math.pi)
        rr = th * (1 + .16 * np.sin(a * 5) + .08 * np.sin(a * 11 + 1))
        V, F = loft(P, np.stack([rr * .72, rr * 1.25], 1), 12, cap_ends=False)
        nrm = unit(V - np.repeat(P, len(V) // len(P), 0))
        fold = np.sin(np.repeat(a, len(V) // len(P)) * 6 + nrm[:, 2] * 5)
        m.add(V + nrm * (.010 * fold[:, None]), F, nrm, col * (.86 + .22 * smooth(-1, 1, nrm[:, 2]) + .13 * fold)[:, None], w, CLOTH)

    front, _, _ = neck_ring(2, .05)
    Rr = np.linalg.norm(front[0] - ce) / cs - .02
    w = dict(neck=.45, chest=.55)
    if kind in ('scarf', 'bandana', 'ribbon', 'bow'):
        th = dict(scarf=.062, bandana=.058, ribbon=.032, bow=.032)[kind]
        band(th, th * .3 + (.03 if c['fluff'] > .5 else .014))
    if kind == 'scarf':
        s0 = na + [0, -c['neck_r'][0] * .98 - .02, c['neck'] * .5 + .04]
        V, F, N = surface_nets(lambda p: ell(p, s0 + [0, -.03, .02], (.062, .05, .055)), s0 - .15, s0 + .15, .025)
        m.add(V, F, N, col * .92, dict(chest=1), CLOTH)
        for sd, L in ((-1, .46), (1, .40)):
            t = np.linspace(0, 1, 12)
            C = np.stack([sd * (.03 + .05 * t), s0[1] - .03 - L * t, s0[2] + .012 * np.sin(t * 7 + sd)], 1)
            V, F = loft(C, np.stack([.034 + .034 * t, np.full(12, .009)], 1), 8)
            tt = per_ring(t, V, (0, 1))
            a, b = smooth(.2, .45, tt), smooth(.55, .8, tt)
            stripe = ((tt > .76) & (tt < .88))[:, None]
            m.add(V, F, None, np.where(stripe, lin('#fff4dc'), col * (.8 + .25 * tt[:, None])), dict(scarf1=1 - a, scarf2=a * (1 - b), scarf3=b), CLOTH)
    if kind == 'bandana':
        n = 9
        V, F = [], []
        for i in range(n):
            for j in range(n):
                a, b = i / (n - 1) * 2 - 1, j / (n - 1)
                wd = (1 - b) * 1.0
                V.append(ce + [math.sin(a * 1.1) * (Rr + .05) * wd, math.cos(a * 1.1 * wd) * (Rr + .075) + .03 * b, -.09 + .02 * abs(a) - .22 * b])
        F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]
        V = np.array(V)
        dots = (np.sin(V[:, 0] * 60) * np.sin(V[:, 2] * 60) > .55)[:, None]
        m.add(V, F, np.tile(unit(np.array([0, 1, .1])), (len(V), 1)), np.where(dots, lin('#fff4dc'), col), dict(chest=1), CLOTH)
    if kind in ('bow', 'ribbon'):
        o = ce + ([0, Rr + .03, -.03 - .3 * Rr] if kind == 'bow' else [0, -Rr - .02, .06])
        for sd in (-1, 1):
            V, F, N = surface_nets(lambda p: ell(p, o + [sd * .075, 0, .012], (.075, .028, .05), roll=sd * .3), o - .2, o + .2, .02)
            m.add(V, F, N, col * (.85 + .25 * smooth(-1, 1, N[:, 2]))[:, None], w, CLOTH)
        V, F, N = dome(o + [0, .005, 0], (0, 1, 0), UP, .034, 0, 3.1, 7, 12)
        m.add(V, F, N, col * .8, w, CLOTH)
    if kind == 'pearls':
        for p in neck_ring(22, .046)[0]:
            V, F, N = dome(p, UP, FWD, .031, 0, 3.1, 5, 8)
            m.add(V, F, N, col, w, EYE)
        o = ce + [0, (Rr + .055) * cs, -(Rr + .055) * sn - .062]
        V, F, N = dome(o, FWD, UP, .050, 0, 3.1, 7, 14, flat=.5, squash=(.86, 1.1))
        m.add(V, F, N, c['col']['comb'], dict(chest=1), EYE)
        V, F, N = dome(o + [0, .016, 0], FWD, UP, .036, 0, 1.6, 5, 14, flat=.6, squash=(.82, 1.1))
        m.add(V, F, N, lin('#e0285a'), dict(chest=1), EYE)
    if kind in ('medal', 'chain'):
        for p in neck_ring(28, .042)[0]:
            V, F, N = dome(p, (0, 0, 1), FWD, .022 if kind == 'chain' else .017, 0, 3.1, 5, 7)
            m.add(V, F, N, col, w, EYE)
        o = ce + [0, (Rr + .05) * cs, -(Rr + .05) * sn - .055]
        V, F = loft([o - [0, .014, 0], o - [0, .012, 0], o + [0, .012, 0], o + [0, .016, 0]], [.05, .062, .062, .05], 20)
        m.add(V, F, None, col, dict(chest=1), EYE)
        V, F, N = dome(o + [0, .012, 0], FWD, UP, .032, 0, 1.5, 5, 14, flat=.5, squash=(.8, 1.05))
        m.add(V, F, N, lin('#fff2c0'), dict(chest=1), EYE)


def headband(m, c, sdf):
    """A sweatband, sitting just outside the feathers."""
    r, o = c['head_r'], c['hc'] + [0, 0, c['head_r'] * .40]
    a = np.linspace(0, 2 * math.pi, 41)
    d = np.stack([np.sin(a), np.cos(a), np.cos(a) * .30], 1)
    for h, out, g in ((.038, .024, c['headband'][0]), (.012, .033, c['headband'][1])):
        t = np.full(len(a), .05)
        for _ in range(60):
            t += np.clip(out - sdf(o + d * t[:, None]), -.02, .02)
        t = np.minimum(t, r * 1.02 + out)
        V, F = loft(o + d * t[:, None], np.tile([[.018, h]], (len(a), 1)), 12, cap_ends=False)
        m.add(V, F, None, lin(g), dict(head=1), CLOTH)


def sheet(m, c, body_w):
    """Vane: a weathercock cut from one iron plate, on a brass arrow with a compass bar."""
    col, hc, r, h, T = c['col'], c['hc'], c['head_r'], c['hip'], .082
    na, nb = c['na'], c['nb']

    def e2(p, o, rr, pitch=0.0):
        q = p.copy()
        q[:, 0] = 0
        return ell(q, (0, *o), (10, *rr), pitch=pitch)

    def c2(p, a, b, ra, rb):
        q = p.copy()
        q[:, 0] = 0
        return cap(q, (0, *a), (0, *b), ra, rb)

    # tail: four sickles cut with daylight between them
    curls = []
    for rad, a0, a1, w0 in ((.50, 8, 128, .052), (.37, 12, 138, .046), (.245, 16, 146, .040)):
        o = np.array([-.30 - rad * .98, h + .20])
        q = np.radians(np.linspace(a0, a1, 9))
        P = np.stack([o[0] + rad * np.cos(q), o[1] + rad * 1.02 * np.sin(q)], 1)
        curls.append((P, w0 * np.array([.8, .95, 1.05, 1.1, 1.1, 1.0, .85, .6, .28])))

    def flat(p):
        d = e2(p, (-.06, h + .13), (.36, .245), .10)
        d = su(d, e2(p, (.15, h + .15), (.215, .245)), .10)
        d = su(d, e2(p, (-.34, h + .22), (.15, .125), .4), .10)
        d = su(d, c2(p, (na[1] - .01, na[2] - .05), (nb[1], nb[2]), .155, .118), .10)
        d = su(d, e2(p, (hc[1], hc[2]), (r, r)), .05)
        for P, w in curls:
            for i in range(len(P) - 1):
                d = np.minimum(d, c2(p, P[i], P[i + 1], w[i], w[i + 1]))
        for a, L in ((44, .075), (16, .125), (-12, .135), (-40, .10)):  # comb
            a = math.radians(a)
            o = np.array([hc[1] + math.sin(a) * r * .86, hc[2] + math.cos(a) * r * .86])
            d = su(d, c2(p, o, o + np.array([math.sin(a * .7) - .18, math.cos(a * .7)]) * (L + .03), .052, .024), .03)
        d = su(d, e2(p, (hc[1] + r * .72, hc[2] - r * .98), (.045, .085)), .02)  # wattle
        for f0, u0, k in ((-.20, .17, 1.0), (-.10, .12, 1.0), (.0, .08, .9)):  # slots, so the sky shows through
            d = sub(d, c2(p, (f0, h + u0), (f0 - .13 * k, h + u0 + .035), .021, .010), .012)
        return d

    def solid(p):
        a, b = flat(p), np.abs(p[:, 0]) - T
        ba = np.stack([a + .02, b + .02], 1)
        return np.linalg.norm(np.maximum(ba, 0), axis=1) + np.minimum(ba.max(1), 0) - .02

    V, F, N = surface_nets(solid, np.array([-.16, -1.32, h - .22]), np.array([.16, .62, hc[2] + r + .32]), .021)
    f, u = V[:, 1], V[:, 2]
    rim = smooth(-.045, -.008, flat(V))
    noise = np.sin(f * 13 + 2.2 * np.sin(u * 9)) * np.cos(u * 15 + 1.7 * np.sin(f * 11)) + .35 * np.sin(f * 41 + u * 13) * np.sin(u * 37 - f * 17)
    C = mix(col['body'], col['belly'], smooth(h + .15, h - .1, u))
    # engraved feathers: rows of scallops down the neck and body
    row = np.floor(u / .075)
    sc = np.hypot((f / .10 + .5 * (row % 2)) % 1 - .5, (u / .075) % 1 * .9)
    C = C * (1 - .34 * smooth(.42, .50, sc) * smooth(.62, .54, sc) * (1 - rim) * (u < hc[2] - .05))[:, None]
    C = mix(C, col['tail2'], smooth(.45, 1.35, noise + .8 * smooth(h + .16, h - .10, u)) * .7)  # rust, mostly low down
    C = mix(C, col['tip'], rim * .62 * (np.abs(V[:, 0]) > T * .55))  # edges worn bright
    ang = np.arctan2(f - hc[1], u - hc[2])
    red = (np.hypot(f - hc[1], u - hc[2]) > r * .98) & (u > hc[2] + r * .25) & (np.abs(ang) < 1.1)
    red |= (np.hypot((f - hc[1] - r * .72) / .06, (u - hc[2] + r * 1.02) / .10) < 1) & (f > hc[1] + r * .35)
    C = np.where(red[:, None], mix(col['comb'], col['comb'] * .6, smooth(.5, 1.2, noise)), C)
    W = body_w(V)
    tl = smooth(.36, .52, -f)
    W = {b: x * (1 - tl) for b, x in W.items()}
    far = smooth(.55, 1.05, -f)
    W['tail1'] = W['tail1'] + tl * (1 - far)
    W['tail2'] = tl * far
    m.add(V, F, N, C, W, SKIN)

    brass, hips = col['scarf'], dict(hips=1)
    for f0, u0 in ((.27, .16), (.20, .30), (-.28, .10), (-.06, .30), (.10, -.02)):  # rivets
        for s in (-1, 1):
            V, F, N = dome((s * T, f0, h + u0), (s, 0, 0), UP, .021, 0, 1.6, 4, 9, flat=.75)
            m.add(V, F, N, brass, {b: x for b, x in body_w(V).items()}, EYE)
    z = h - .055
    # the arrow, nose to tail
    V, F = loft([(0, f0, z) for f0 in (-.70, -.3, .1, .56)], .024, 9)
    m.add(V, F, None, brass * .92, hips, EYE)
    V, F = loft([(0, .52, z), (0, .54, z), (0, .80, z)], [(.03, .03), (.105, .105), .004], 8, twist=math.pi / 8)
    m.add(V, F, None, brass, hips, EYE)
    for wide in ((.17, .013), (.013, .12)):
        V, F = loft([(0, f0, z) for f0 in (-.86, -.82, -.62, -.50)], [(.02, .013) if wide[0] < .1 else (.10, .013), wide, wide, (.02, .013)], 10)
        m.add(V, F, None, mix(brass, brass * .7, smooth(-.5, -.86, V[:, 1])), hips, EYE)
    # the compass bar: W on her left, E on her right, readable from behind
    V, F = loft([(x, -.03, z) for x in (-.42, -.2, 0, .2, .42)], .021, 9)
    m.add(V, F, None, brass * .92, hips, EYE)
    V, F, N = dome((0, -.03, z), UP, FWD, .058, 0, 3.1, 8, 14)
    m.add(V, F, N, brass, hips, EYE)
    # strokes as (across, up), across growing to the right as seen from behind
    letters = {1: ((-.085, .085, -.045, -.085), (-.045, -.085, 0, .05), (0, .05, .045, -.085), (.045, -.085, .085, .085)),
               -1: ((-.05, .085, -.05, -.085), (-.05, .085, .06, .085), (-.05, 0, .04, 0), (-.05, -.085, .06, -.085))}
    for s, strokes in letters.items():
        for a0, b0, a1, b1 in strokes:
            P = np.array([[s * .50 - a, -.03, z + b] for a, b in ((a0, b0), (a1, b1))])
            V, F = loft(P[0] + (P[1] - P[0]) * np.linspace(-.04, 1.04, 4)[:, None], .023, 8, up=(0, 1, 0))
            m.add(V, F, None, brass, hips, EYE)


# ---------------------------------------------------------------- posing maths
def rx(a):
    return Quaternion((1, 0, 0), math.radians(a))


def ry(a):
    return Quaternion((0, 1, 0), math.radians(a))


def rz(a):
    return Quaternion((0, 0, 1), math.radians(a))


def q3(pitch=0, yaw=0, roll=0):
    """pitch + = beak down, yaw + = turn left, roll + = lean left."""
    return rz(yaw) @ rx(pitch) @ ry(roll)


class Pose:
    def __init__(self, c, B):
        self.c, self.B, self.q, self.loc = c, B, {}, {}

    def set(self, b, pitch=0, yaw=0, roll=0):
        self.q[b] = q3(pitch, yaw, roll)
        return self

    def world(self, b):
        """Accumulated rotation and position of a bone's head, in Blender space."""
        head, _, p = self.B[b]
        h = Vector((head[0], -head[1], head[2]))
        if p is None:
            A, P = Quaternion(), h
        else:
            pa, pp = self.world(p)
            ph = self.B[p][0]
            A, P = pa, pp + pa @ (h - Vector((ph[0], -ph[1], ph[2])))
        P = P + A @ self.loc.get(b, Vector())
        return A @ self.q.get(b, Quaternion()), P

    def leg(self, sd, x, f, u, pitch=0, curl=0, yaw=0, splay=0):
        """Two-bone IK putting the foot joint at (x, f, u); the ankle always bends backwards."""
        J = {k: Vector((v[0] * (1 if sd == 'L' else -1), -v[1], v[2])) for k, v in self.c['J'].items()}
        ph, pq = self.world('hips')[1], self.world('hips')[0]
        hh = self.B['hips'][0]
        H = ph + pq @ (J['hip'] - Vector((hh[0], -hh[1], hh[2])))
        T = Vector((x * (1 if sd == 'L' else -1), -f, u))
        l1, l2 = (J['ank'] - J['hip']).length, (J['ft'] - J['ank']).length
        d = T - H
        D = max(min(d.length, (l1 + l2) * .995), abs(l1 - l2) * 1.05)
        d.normalize()
        ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)
        pole = pq @ Vector(((splay if sd == 'L' else -splay), 1, .1))
        pole = (pole - d * pole.dot(d)).normalized()
        A = H + d * l1 * ca + pole * l1 * math.sqrt(max(0, 1 - ca * ca))
        T2 = H + d * D

        def frame(v, ref):
            y = v.normalized()
            xx = (ref - y * ref.dot(y)).normalized()
            z = xx.cross(y)
            return Matrix((xx, y, z)).transposed().to_quaternion()

        xr, xp = Vector((1, 0, 0)), pq @ Vector((1, 0, 0))
        A1 = frame(A - H, xp) @ frame(J['ank'] - J['hip'], xr).inverted()
        A2 = frame(T2 - A, xp) @ frame(J['ft'] - J['ank'], xr).inverted()
        self.q[f'thigh{sd}'] = pq.inverted() @ A1
        self.q[f'shin{sd}'] = A1.inverted() @ A2
        ft = q3(pitch, yaw * (1 if sd == 'L' else -1), 0)
        self.q[f'foot{sd}'] = A2.inverted() @ ft
        self.q[f'toes{sd}'] = rx(curl)
        return self

    def wing(self, sd, drop=70, sweep=30, mid=0, tip=0, bend=18):
        """drop: 0 = straight out, 90 = hanging down. sweep: swing the tip backwards."""
        s = 1 if sd == 'L' else -1
        self.q[f'wing1{sd}'] = rx(sweep) @ ry(drop * s)
        self.q[f'wing2{sd}'] = ry(mid * s) @ rz(-bend * s)
        self.q[f'wing3{sd}'] = ry(tip * s) @ rz(-bend * 1.2 * s)
        return self

    def lids(self, close=0, angry=None):
        """close: 0 open .. 1 shut."""
        a = self.c['brow'] if angry is None else angry
        base = self.c['lid']
        for sd, s in (('L', 1), ('R', -1)):
            self.q[f'lid{sd}'] = q3(base + close * (64 - base), 0, -a * s * (1 - close))
        return self


# ---------------------------------------------------------------- animation clips
TAU = math.tau


def sm(a, b, x):
    return float(smooth(a, b, x))


def stride(p, S, lift, duty, off=0):
    """Foot path for one leg. Returns forward, height, foot pitch, toe curl."""
    p %= 1
    if p < duty:
        x = p / duty
        roll = sm(.62, 1, x)
        return off + S * (1 - 2 * x), .045 + .10 * roll, -10 * (1 - sm(0, .2, x)) + 46 * roll, -34 * roll
    x = (p - duty) / (1 - duty)
    e = x * x * (3 - 2 * x)
    h = math.sin(math.pi * x ** .72)
    pit = 46 + 40 * math.sin(math.pi * min(1, x * 1.6)) if x < .62 else 46 - 56 * sm(.55, 1, x)
    return off - S + 2 * S * e, .045 + lift * h + .10 * (1 - sm(0, .3, x)), pit, 38 * math.sin(math.pi * x)


def legs_run(P, p, S, lift, duty, off=0, wide=0):
    w = P.c['hip_w'] + wide
    for sd, o in (('L', 0), ('R', .5)):
        f, u, pit, cu = stride(p + o, S, lift, duty, off)
        P.leg(sd, w * .82, f, u, pit, cu, yaw=5)


def scarf(P, a, lift=0, amp=1):
    for i in range(3):
        P.set(f'scarf{i + 1}', pitch=(-lift if i == 0 else 0) + amp * 13 * math.sin(a * 2 - i * 1.3), yaw=amp * 12 * math.sin(a - i * 1.1))


def clip_run(P, t, sprint=False):
    g, a = P.c['gait'], TAU * t
    b = g['bounce'] * (1.15 if sprint else 1)
    low = .075 if not sprint else .10
    P.loc['hips'] = Vector((.018 * math.sin(a), -.03 - .02 * math.sin(2 * a), -low + b * math.cos(2 * a - 1.5)))
    lean = 13 if not sprint else 30
    P.set('hips', lean + 4 * math.sin(2 * a - .4), 7 * math.sin(a), g['waddle'] * (.7 if sprint else 1) * math.sin(a + .5))
    P.set('chest', -4 + 3 * math.sin(2 * a), -5 * math.sin(a), -g['waddle'] * .35 * math.sin(a + .5))
    pump = g['pump'] * (.6 if sprint else 1) * math.sin(2 * a + .9)
    nk = (10 if not sprint else 24) + pump
    P.set('neck', nk, -2 * math.sin(a), -g['waddle'] * .3 * math.sin(a + .5))
    P.set('head', -(lean - 4 + nk) + (6 if not sprint else 10) - pump * .15, 0, -g['waddle'] * .3 * math.sin(a + .5))
    P.set('jaw', (4 if not sprint else 14) + 3 * math.sin(2 * a))
    P.set('comb', -10 - 11 * math.sin(2 * a - .2) - (14 if sprint else 0), 0, 9 * math.sin(a - .6))
    P.set('wattle', -10 + 20 * math.sin(2 * a - .5), 0, 14 * math.sin(a - .8))
    for i in range(3):
        P.set(f'tail{i + 1}', (4 if not sprint else -2) + 6 * math.sin(2 * a - .8 - i * .7), 7 * math.sin(a - .5 - i * .6), 0)
    for sd, s in (('L', 1), ('R', -1)):
        if sprint:
            P.wing(sd, 26 + 9 * math.sin(4 * a + s), 62, 8 * math.sin(4 * a - .9), 16 * math.sin(4 * a - 1.8), 26)
        else:
            P.wing(sd, 60 + 9 * math.sin(2 * a - .6) + 8 * s * math.sin(a), 58 - 10 * s * math.sin(a), 6 * math.sin(2 * a - 1.4), 10 * math.sin(2 * a - 2.2), 15)
    P.lids(.12 if sprint else 0, P.c['brow'] + (10 if sprint else 0))
    scarf(P, a, 14 if sprint else 6)
    legs_run(P, t, g['S'] * (1.2 if sprint else 1), g['lift'] * (1.15 if sprint else 1), .34 if sprint else .42, .01 if not sprint else -.05)


def clip_drift(P, t):
    """Sliding left: claws dug in, scrabbling, one wing up for balance."""
    a, g = TAU * t, P.c['gait']
    w = P.c['hip_w']
    P.loc['hips'] = Vector((.05, 0, -.13 + .012 * math.sin(4 * a)))
    P.set('hips', 14 + 2 * math.sin(4 * a), 6 + 3 * math.sin(2 * a), 17 + 2.5 * math.sin(4 * a + 1))
    P.set('chest', -2, 6, -4)
    P.set('neck', 8 + 4 * math.sin(4 * a), 8, -7)
    P.set('head', -16, 10, -8)
    P.set('jaw', 10 + 5 * math.sin(4 * a))
    P.set('comb', -12, 0, -20 + 8 * math.sin(4 * a - 1))
    P.set('wattle', 0, 0, -28 + 10 * math.sin(4 * a - 1))
    for i in range(3):
        P.set(f'tail{i + 1}', 3 * math.sin(4 * a - i), -13 + 4 * math.sin(2 * a - i), 0)
    P.wing('L', 38 + 7 * math.sin(4 * a), 12, 8 * math.sin(4 * a - 1), 12 * math.sin(4 * a - 2), 6)
    P.wing('R', -26 + 12 * math.sin(4 * a + 2), 8, -10 * math.sin(4 * a + 1), -16 * math.sin(4 * a), 4)
    P.lids(.06, P.c['brow'] + 8)
    scarf(P, a * 2, 8, 1.2)
    for sd, o in (('L', 0), ('R', .5)):
        x = (2 * t + o) % 1
        h = max(0, math.sin(TAU * x))
        f = (.15 if sd == 'R' else -.02) + .09 * math.cos(TAU * x)
        P.leg(sd, w * (.55 if sd == 'L' else 1.75), f, .045 + .085 * h, 22 * h - 8, -20 + 30 * h, yaw=(-16 if sd == 'L' else 26), splay=.3)


def clip_air(P, t, flap=False):
    a, w = TAU * t, P.c['hip_w']
    k = math.sin(a)
    P.loc['hips'] = Vector((0, 0, .05 * math.sin(a + 2.2) if flap else 0))
    P.set('hips', 4 if flap else 10, 0, 2.5 * math.sin(a) if not flap else 0)
    P.set('chest', -6)
    P.set('neck', 2 + (5 * k if flap else 0))
    P.set('head', -2)
    P.set('jaw', 22 if flap else 12)
    P.set('comb', -8 - 16 * math.sin(a - 1))
    P.set('wattle', 14 * math.sin(a - 1.4) - 10)
    for i in range(3):
        P.set(f'tail{i + 1}', -7 + 7 * math.sin(a - .8 - i * .8), 0, 0)
    for sd in 'LR':
        if flap:
            P.wing(sd, -8 - 52 * math.cos(a), -4 + 16 * math.sin(a), 30 * math.sin(a), 38 * math.sin(a - .7), -4)
        else:
            P.wing(sd, -12 + 9 * k, 14, 5 * math.sin(a - .8), 9 * math.sin(a - 1.6), 4)
    P.lids(-.05, P.c['brow'] * .5)
    scarf(P, a, 28, .8)
    base = P.c['hip'] - .04
    for sd, o in (('L', 0), ('R', .5)):
        x = TAU * (t + o)
        P.leg(sd, w * .95, -.04 + .17 * math.cos(x) * (1 if flap else .55), base * .44 + .10 * math.sin(x) * (1 if flap else .4), 48 + 18 * math.sin(x), 30)


def clip_idle(P, t, n=90):
    a, w = TAU * t, P.c['hip_w']
    # chickens look in snaps, not sweeps
    keys = ((0, 0, 0, 0), (.13, 26, 4, 8), (.30, 26, -6, -4), (.40, -30, 6, 0), (.58, -14, -4, 14), (.70, 12, 14, -10), (.84, 0, 0, 0), (1, 0, 0, 0))
    y = p = r = 0
    for (t0, y0, p0, r0), (t1, y1, p1, r1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            k = sm(t1 - .035, t1, t)
            y, p, r = y0 + (y1 - y0) * k, p0 + (p1 - p0) * k, r0 + (r1 - r0) * k
    br = math.sin(2 * a)
    P.loc['hips'] = Vector((.016 * math.sin(a), 0, -.018 + .008 * br))
    P.set('hips', 1.5 * br, 0, 2.6 * math.sin(a))
    P.set('chest', -1.6 * br)
    P.set('neck', -3 + p * .3 + 1.5 * br, y * .4)
    P.set('head', p * .7 + 2, y * .6, r)
    P.set('jaw', 14 * sm(.42, .45, t) * (1 - sm(.47, .5, t)) + 14 * sm(.52, .54, t) * (1 - sm(.56, .58, t)))
    P.set('comb', 0, 0, -3 * math.sin(a))
    P.set('wattle', 0, 0, 5 * math.sin(a - .6))
    for i in range(3):
        P.set(f'tail{i + 1}', 2 * br + 10 * sm(.6, .63, t) * (1 - sm(.65, .7, t)), 2 * math.sin(a - i * .5))
    for sd in 'LR':
        P.wing(sd, 78 + 1.5 * br, 62 + 1.2 * br, 4, 6, 14)
    bl = max(math.exp(-((t - c0) / .012) ** 2) for c0 in (.2, .52, .56, .9))
    P.lids(bl)
    scarf(P, a, -36, .25)
    for sd in 'LR':
        P.leg(sd, w, .02, .045, 0, 0, yaw=10)


def clip_ready(P, t):
    """On the start line: crouched, one foot raking the dirt."""
    a, w = TAU * t, P.c['hip_w']
    P.loc['hips'] = Vector((-.03, .01, -.11 + .012 * math.sin(2 * a)))
    P.set('hips', 15 + 2 * math.sin(2 * a), 0, -4)
    P.set('chest', 0)
    P.set('neck', 20 + 3 * math.sin(2 * a), 0, 2)
    P.set('head', -31 + 2 * math.sin(2 * a + 1), 0, 2)
    P.set('jaw', 4)
    P.set('comb', -6 * math.sin(2 * a))
    P.set('wattle', 8 * math.sin(2 * a - 1))
    for i in range(3):
        P.set(f'tail{i + 1}', 5 + 4 * math.sin(2 * a - i), 10 * math.sin(2 * a - i * .5))
    for sd in 'LR':
        P.wing(sd, 62 + 5 * math.sin(4 * a), 58, 0, 5 * math.sin(4 * a - 1), 18)
    P.lids(.10, P.c['brow'] + 10)
    scarf(P, a, -24, .4)
    P.leg('R', w, -.02, .045, 0, 0, yaw=12)
    x = (t * 2) % 1
    if x < .55:
        P.leg('L', w, .20 - .42 * sm(0, .55, x), .05, 20 * x, -18, yaw=6)
    else:
        y = (x - .55) / .45
        P.leg('L', w, -.22 + .42 * sm(0, 1, y), .05 + .15 * math.sin(math.pi * y), 50 * math.sin(math.pi * y), 20, yaw=6)


def clip_tumble(P, t):
    a, w = TAU * t, P.c['hip_w']
    P.loc['hips'] = Vector((0, 0, -.05))
    P.set('hips', 0, 0, 5 * math.sin(2 * a))
    P.set('neck', -18 + 14 * math.sin(2 * a), 12 * math.sin(a))
    P.set('head', -10 + 12 * math.sin(2 * a - 1), -16 * math.sin(a), 10 * math.sin(a))
    P.set('jaw', 34)
    P.set('comb', 20 * math.sin(2 * a), 0, 20 * math.sin(a))
    P.set('wattle', 30 * math.sin(2 * a - 1))
    for i in range(3):
        P.set(f'tail{i + 1}', 12 * math.sin(2 * a - i), 12 * math.sin(a - i))
    P.wing('L', -20 + 48 * math.sin(2 * a), 0, 20 * math.sin(2 * a - 1), 30 * math.sin(2 * a - 2), 0)
    P.wing('R', -20 + 48 * math.sin(2 * a + 1.6), 0, 20 * math.sin(2 * a + .6), 30 * math.sin(2 * a - .4), 0)
    P.lids(-.15, -14)
    scarf(P, a, 20, 1.6)
    h = P.c['hip']
    for sd, o in (('L', 0), ('R', .5)):
        x = TAU * (2 * t + o)
        P.leg(sd, w * 1.4, .14 + .16 * math.cos(x), h * .36 + .12 * math.sin(x), -10 + 40 * math.sin(x), 40, splay=.4)


def clip_win(P, t):
    a, w = TAU * t, P.c['hip_w']
    b = abs(math.sin(2 * a))
    side = math.sin(a)
    P.loc['hips'] = Vector((.07 * side, 0, -.10 + .13 * b))
    P.set('hips', -4 + 6 * b, 12 * side, 10 * side)
    P.set('chest', -6 * b, -8 * side, -4 * side)
    # Keep the beak facing forward while the wings and feet celebrate.
    P.set('neck', -2, -4 * side, -6 * side)
    P.set('head', 0)
    P.set('jaw', 26 * max(0, math.sin(4 * a)))
    P.set('comb', -14 * math.sin(4 * a - .8))
    P.set('wattle', 20 * math.sin(4 * a - 1))
    for i in range(3):
        P.set(f'tail{i + 1}', 8 * math.sin(4 * a - i), 16 * math.sin(a * 2 - i * .5))
    P.wing('L', 10 - 60 * sm(-.3, .9, side) + 10 * math.sin(4 * a), 10, -14, -18 * math.sin(4 * a - 1), 0)
    P.wing('R', 10 - 60 * sm(-.3, .9, -side) + 10 * math.sin(4 * a), 10, -14, -18 * math.sin(4 * a - 1), 0)
    P.lids(.55 if b > .5 else .1, -8)
    scarf(P, a * 2, -10, 1)
    for sd, s in (('L', 1), ('R', -1)):
        up = max(0, -side * s) * b
        P.leg(sd, w * 1.15, .03 + .08 * up, .045 + .22 * up, 24 * up, 24 * up, yaw=14)


def clip_lose(P, t):
    a, w = TAU * t, P.c['hip_w']
    P.loc['hips'] = Vector((0, 0, -.10 + .01 * math.sin(a)))
    P.set('hips', 12 + 1.5 * math.sin(a))
    P.set('chest', 5)
    P.set('neck', 30 + 2 * math.sin(a), 0)
    P.set('head', 12, 13 * math.sin(2 * a) * sm(.1, .3, t) * (1 - sm(.7, .9, t)))
    P.set('jaw', 3)
    P.set('comb', 26, 0, 8)
    P.set('wattle', -14)
    for i in range(3):
        P.set(f'tail{i + 1}', 16 + math.sin(a))
    for sd in 'LR':
        P.wing(sd, 80, 14, 4, 6, 6)
    P.lids(.45, -16)
    scarf(P, a, -52, .1)
    for sd in 'LR':
        P.leg(sd, w * .9, .02, .045, 0, 0, yaw=-6)


def clip_crow(P, t):
    """Wind up, then give it everything."""
    a, w = TAU * t, P.c['hip_w']
    up = sm(.14, .30, t) * (1 - sm(.80, .97, t))
    dn = sm(0, .10, t) * (1 - sm(.14, .28, t))
    vib = math.sin(t * 150) * up
    P.loc['hips'] = Vector((0, 0, -.02 - .10 * dn + .03 * up))
    P.set('hips', 14 * dn - 15 * up)
    P.set('chest', 4 * dn - 11 * up)
    P.set('neck', 26 * dn - 12 * up + vib)
    P.set('head', 8 * dn - 24 * up + vib)
    P.set('jaw', 46 * up * (.78 + .22 * math.sin(t * 44)))
    P.set('comb', 12 * up + 2 * vib)
    P.set('wattle', 26 * up + 3 * vib)
    for i in range(3):
        P.set(f'tail{i + 1}', -8 * up + 6 * dn)
    fl = up * math.sin(t * 58)
    for sd in 'LR':
        P.wing(sd, 76 - 88 * up + 26 * fl, 60 - 50 * up, -10 * up + 10 * fl, -14 * up + 14 * fl, 20 - 18 * up)
    P.lids(.96 * up, -4)
    scarf(P, a * 2, -30, .3)
    for sd in 'LR':
        P.leg(sd, w * 1.05, .02, .045 + .02 * up, 8 * up, -8 * up, yaw=12)


CLIPS = dict(idle=(clip_idle, 90), ready=(clip_ready, 40), run=(clip_run, 20),
             sprint=(lambda P, t: clip_run(P, t, True), 16), drift=(clip_drift, 16), air=(clip_air, 24),
             flap=(lambda P, t: clip_air(P, t, True), 8), tumble=(clip_tumble, 20), win=(clip_win, 48), lose=(clip_lose, 72),
             crow=(clip_crow, 80))


def rig(name, B):
    ad = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, t, p) in B.items():
        e = ad.edit_bones.new(n)
        e.head, e.tail = (a[0], -a[1], a[2]), (t[0], -t[1], t[2])
        e.align_roll((0, -1, .01) if abs(t[2] - a[2]) > abs(t[1] - a[1]) else (0, 0, 1))
        if p:
            e.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm


def animate(c, B, arm, clips=CLIPS):
    rest = {b.name: b.matrix_local.to_quaternion() for b in arm.data.bones}
    arm.animation_data_create()
    for clip, (fn, n) in clips.items():
        act = bpy.data.actions.new(clip)
        act.use_fake_user = True
        arm.animation_data.action = act
        prev = {}
        for f in range(n + 1):
            P = Pose(c, B)
            fn(P, f / n)
            if c['trail']:  # a long train hangs from the rump instead of tipping up with the lean
                nose = P.world('hips')[0] @ Vector((0, -1, 0))
                P.q['tail1'] = rx(math.degrees(math.asin(max(-1, min(1, nose.z)))) * c['trail']) @ P.q.get('tail1', Quaternion())
            for pb in arm.pose.bones:
                R = rest[pb.name]
                q = R.inverted() @ P.q.get(pb.name, Quaternion()) @ R
                if pb.name in prev and q.dot(prev[pb.name]) < 0:
                    q.negate()
                prev[pb.name] = q
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=f)
                if pb.name == 'hips':
                    pb.location = R.inverted() @ P.loc.get('hips', Vector())
                    pb.keyframe_insert('location', frame=f)


def materials(c):
    rub = c['rubber']
    return [material('feather', .86), material('skin', .30 if rub else .42 if c['iron'] else .5, metal=.35 if c['iron'] else 0, coat=.6 if rub else 0),
            material('eye', .08, coat=1), material('cloth', .9)]


def make(name):
    if name in ('lucky', 'tock', 'dottie', 'houdini'):
        import featured
        return featured.make(name)
    c = config(name)
    m, B = model(c)
    arm = rig(name, B)
    mats = materials(c)
    ob = m.build('hi', mats, arm)
    lo = model(c, 1)[0].build('lo', mats, arm)
    animate(c, B, arm)
    return c, arm, ob, lo


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    name, out = args[0], args[1]
    reset()
    c, arm, ob, lo = make(name)
    print('TRIS', name, sum(len(p.vertices) - 2 for p in ob.data.polygons), 'VERTS', len(ob.data.vertices), 'LO', sum(len(p.vertices) - 2 for p in lo.data.polygons))
    export(out, [arm, ob, lo], anim=True)
    lo.hide_render = True
    if len(args) > 2:
        clip, frame = (args[3], int(args[4])) if len(args) > 4 else ('idle', 0)
        arm.animation_data.action = bpy.data.actions[clip]
        bpy.context.scene.frame_set(frame)
        cams = dict(front=(2.6, 3.4, 1.7), back=(-1.6, -3.9, 2.1), side=(4.4, .3, 1.0))
        for v in (args[5].split(',') if len(args) > 5 else ['front']):
            render(args[2].replace('.png', f'_{v}.png'), cams[v], (0, 0, .72), (640, 640), 62, 24)
