"""Scenery, hazards and items, all at chicken scale (a chicken is about 1.4 units tall).

  blender -b --python blender/props.py -- <farm|kitchen|forest|stadium|items|title> <out.glb> [preview.png]
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

MATTE, GLOSS, METAL, GLOW, LEAF = range(5)
SETS = {}
WOOD, WOOD2, CREAM, RED, HAY = '#a9713f', '#7d4f2e', '#f7ead0', '#b8372c', '#e3b24b'


def prop(group, ao=.75, dist=3.0, ground=0.0, rays=20):
    def deco(fn):
        SETS.setdefault(group, []).append((fn.__name__, fn, dict(strength=ao, dist=dist, ground=ground, rays=rays)))
        return fn
    return deco


def rot(p=0, y=0, r=0):
    """Degrees. p tilts nose up, y turns left, r leans to the left (in x, f, u space)."""
    p, y, r = map(math.radians, (p, y, r))
    Rp = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Ry = np.array([[math.cos(y), math.sin(y), 0], [-math.sin(y), math.cos(y), 0], [0, 0, 1]])
    Rr = np.array([[math.cos(r), 0, math.sin(r)], [0, 1, 0], [-math.sin(r), 0, math.cos(r)]])
    return Ry @ Rp @ Rr


class Prop(Mesh):
    def __init__(self):
        super().__init__()
        self.R, self.t = np.eye(3), np.zeros(3)
        self.r = np.random.default_rng(5)

    def at(self, t=(0, 0, 0), R=None):
        self.t, self.R = np.asarray(t, float), np.eye(3) if R is None else R
        return self

    def put(self, V, F, N, C, mat=MATTE):
        self.add(np.asarray(V) @ self.R.T + self.t, F, None if N is None else np.asarray(N) @ self.R.T, C, None, mat)

    def bx(self, c, s, col, mat=MATTE, r=None, b=None, var=.07, grad=0.0):
        """Chamfered box: the bevel shades smoothly off flat faces."""
        h = np.asarray(s, float) / 2
        b = min(h.min() * .5, .06 if b is None else b)
        V, N, F = [], [], []
        for ax in range(3):
            for sg in (-1, 1):
                n = np.zeros(3)
                n[ax] = sg
                o = [i for i in range(3) if i != ax]
                k = len(V)
                for su_, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    v = np.zeros(3)
                    v[ax] = sg * h[ax]
                    v[o[0]], v[o[1]] = su_ * (h[o[0]] - b), sv * (h[o[1]] - b)
                    V.append(v)
                    N.append(n)
                F.append((k, k + 1, k + 2, k + 3))
        V, N = np.array(V), np.array(N)
        # bridge the edges and corners
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for sj in (-1, 1):
                for sk in (-1, 1):
                    a = [m for m in range(24) if N[m][j] == sj and np.sign(V[m][k]) == sk]
                    q = [m for m in range(24) if N[m][k] == sk and np.sign(V[m][j]) == sj]
                    a.sort(key=lambda m: V[m][i])
                    q.sort(key=lambda m: V[m][i])
                    F.append((a[0], a[1], q[1], q[0]))
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    F.append(tuple(m for m in range(24) if (np.sign(V[m]) == (sx, sy, sz)).all()))
        R = np.eye(3) if r is None else r
        g = lin(col) * (1 + self.r.uniform(-var, var))
        C = np.tile(g, (24, 1)) * (1 + grad * (V[:, 2:3] / h[2]))
        self.put(V @ R.T + np.asarray(c, float), F, N @ R.T, C, mat)

    def tube(self, C, R, col, mat=MATTE, segs=10, tip=None, up=(0, 0, 1)):
        V, F = loft(C, R, segs, up=up)
        c = lin(col)
        if tip is not None:
            c = mix(c, lin(tip), np.concatenate([np.repeat(np.linspace(0, 1, len(C)), (len(V) - 2) // len(C)), [0, 1]]))
        self.put(V, F, smooth_normals(V, F), c, mat)

    def lathe(self, prof, col, mat=MATTE, segs=20, c=(0, 0, 0), R=None, crease=32, colfn=None):
        """Spin a (radius, height) profile. Corners sharper than `crease` degrees stay crisp."""
        prof = np.asarray(prof, float)
        T = unit(np.diff(prof, axis=0))
        n2 = np.stack([T[:, 1], -T[:, 0]], 1)
        a = np.linspace(0, 2 * math.pi, segs, endpoint=False)
        V, N, F = [], [], []

        def ring(p, n):
            k = len(V)
            for t in a:
                V.append((p[0] * math.cos(t), p[0] * math.sin(t), p[1]))
                N.append((n[0] * math.cos(t), n[0] * math.sin(t), n[1]))
            return k

        def nrm(i, j):
            if j < 0 or j >= len(n2) or n2[i] @ n2[j] < math.cos(math.radians(crease)):
                return n2[i]
            return unit(n2[i] + n2[j])

        for i in range(len(n2)):
            k0, k1 = ring(prof[i], nrm(i, i - 1)), ring(prof[i + 1], nrm(i, i + 1))
            for j in range(segs):
                q = (j + 1) % segs
                f = [k0 + j, k0 + q, k1 + q, k1 + j]
                if prof[i][0] < 1e-6:
                    f = [k0 + j, k1 + q, k1 + j]
                elif prof[i + 1][0] < 1e-6:
                    f = [k0 + j, k0 + q, k1 + j]
                F.append(tuple(f))
        V, N = np.array(V), np.array(N)
        C = colfn(V, N) if colfn else np.tile(lin(col), (len(V), 1))
        Q = np.eye(3) if R is None else R
        self.put(V @ Q.T + np.asarray(c, float), F, N @ Q.T, C, mat)

    def cy(self, a, b, r0, r1=None, col=WOOD, mat=MATTE, segs=12, bev=.0):
        a, b = np.asarray(a, float), np.asarray(b, float)
        r1 = r0 if r1 is None else r1
        L = np.linalg.norm(b - a)
        u = (b - a) / L
        s = unit(np.cross([0, 1, 0] if abs(u[1]) < .9 else [1, 0, 0], u))
        R = np.stack([s, np.cross(u, s), u], 1)
        v = bev or min(r0, L) * .12
        self.lathe([(0, 0), (r0 - v, 0), (r0, v), (r1, L - v), (max(r1 - v, 0), L), (0, L)], col, mat, segs, a, R)

    def ball(self, c, r, col, mat=MATTE, segs=14, R=None, colfn=None):
        r = np.asarray(r, float) * np.ones(3)
        V, F, N = dome((0, 0, 0), (0, 0, 1), (0, 1, 0), 1, 0, math.pi, max(6, segs * 2 // 3), segs)
        n = unit(V / r)
        Q = np.eye(3) if R is None else R
        P = V * r
        self.put(P @ Q.T + np.asarray(c, float), F, n @ Q.T, colfn(P, n) if colfn else lin(col), mat)

    def blob(self, f, lo, hi, cell, col, mat=MATTE):
        V, F, N = surface_nets(f, lo, hi, cell)
        self.put(V, F, N, col(V, N) if callable(col) else lin(col), mat)

    def slab(self, pts, depth, col, mat=MATTE, c=(0, 0, 0), R=None, side=None):
        """Extrude a 2D outline (x, u) by depth along f."""
        n = len(pts)
        A = np.array([[x, -depth / 2, y] for x, y in pts])
        B = A + [0, depth, 0]
        Q = np.eye(3) if R is None else R
        V, F = split_flat(np.vstack([A, B]), [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
        N = np.zeros_like(V)
        mid = V.mean(0)
        k = 0
        for q in F:
            p = V[list(q)]
            w = np.zeros(3)
            for i in range(1, len(q) - 1):
                w += np.cross(p[i] - p[0], p[i + 1] - p[0])
            w = unit(w)
            if k == 0:
                w = np.array([0, -1.0, 0])
            elif k == 1:
                w = np.array([0, 1.0, 0])
            else:
                area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
                a, b = pts[k - 2], pts[(k - 1) % n]
                w = unit(np.array([(b[1] - a[1]), 0, -(b[0] - a[0])]) * (1 if area > 0 else -1))
            N[list(q)] = w
            k += 1
        C = np.tile(lin(col), (len(V), 1))
        if side is not None:
            C[2 * n:] = lin(side)
        self.put(V @ Q.T + np.asarray(c, float), F, N @ Q.T, C, mat)

    def leaves(self, c, r, n, L, col, top, seed=1, W=.5, core=.8, mat=LEAF, droop=0.0, under=-.55):
        """A fluffy clump: leaf cards that borrow a sphere's normals, over a dark core."""
        g = np.random.default_rng(seed)
        r = np.asarray(r, float) * np.ones(3)
        d = unit(g.normal(size=(n, 3)))
        d = d[d[:, 2] > under]
        m = len(d)
        P = np.asarray(c, float) + d * r * g.uniform(.82, 1.04, (m, 1))
        D = unit(np.cross(d, unit(g.normal(size=(m, 3)))) + d * .35 + [0, 0, -droop])
        S = unit(np.cross(d, D))
        ll = L * g.uniform(.7, 1.3, (m, 1))
        V = np.stack([P - D * ll * .5, P + S * ll * W * .5 + d * ll * .10, P + D * ll * .5, P - S * ll * W * .5 + d * ll * .10], 1)
        F = [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(m)]
        h = smooth(-.7, .95, d[:, 2])
        C = mix(lin(col), lin(top), h) * g.uniform(.82, 1.14, (m, 1))
        C = np.repeat(C, 4, 0) * np.tile([.72, 1, 1.12, 1], m)[:, None]
        nn = np.repeat(unit(d / r + [0, 0, .12]), 4, 0)
        self.put(V.reshape(-1, 3), F, nn, C, mat)
        if core:
            self.ball(c, r * core, col, mat, 10, colfn=lambda p, q: np.tile(lin(col) * .42, (len(p), 1)))


def wob(p, s=1.0, a=1.0):
    """Cheap smooth noise for lumpy surfaces."""
    x, y, z = p[:, 0] * s, p[:, 1] * s, p[:, 2] * s
    return a * (np.sin(x * 1.7 + 1.3 * np.sin(y * 1.1)) * np.cos(z * 1.3 + y) + .5 * np.sin(y * 2.9 + z * 2.1 + x)) / 1.5


# =================================================================== FARM
@prop('farm', dist=6, rays=16)
def barn(m):
    W, L, H, D = 27, 40, 13.5, 8.6  # width, length, wall height, half door
    n = 30
    for s in (-1, 1):
        for i in range(n):
            f = -L / 2 + (i + .5) * L / n
            m.bx((s * W / 2, f, H / 2), (.5, L / n - .06, H), RED, var=.13, grad=.08)
        for u in (1.1, H - .6):
            m.bx((s * (W / 2 + .3), 0, u), (.35, L + .6, .9), CREAM)
        for f in (-13, 0, 13):  # windows with warm light inside
            m.bx((s * (W / 2 + .2), f, 7.5), (.5, 4.2, 4.2), CREAM)
            m.bx((s * (W / 2 + .42), f, 7.5), (.2, 3.4, 3.4), '#ffcf70', GLOW)
            m.bx((s * (W / 2 + .5), f, 7.5), (.3, .3, 3.6), CREAM)
            m.bx((s * (W / 2 + .5), f, 7.5), (.3, 3.6, .3), CREAM)
    prof = [(W / 2 + 1.6, H - .9), (W / 2 - 3.6, H + 7.2), (0, H + 11.6)]
    for e in (-1, 1):
        f = e * L / 2
        k = 22
        for i in range(k):
            x = -W / 2 + (i + .5) * W / k
            ax = abs(x)
            top = np.interp(ax, [0, W / 2 - 3.6, W / 2], [H + 11, H + 6.8, H + .3])
            bot = H - .6 if ax < D else 0
            m.bx((x, f, (top + bot) / 2), (W / k - .05, .5, top - bot), RED, var=.13)
        g = f + e * .35
        for s in (-1, 1):
            m.bx((s * (D + .3), g, H / 2), (1.0, .5, H), CREAM)
            m.bx((s * (W / 2), g, H / 2), (1.0, .6, H), CREAM)
            # doors folded open
            m.bx((s * (D + 3.0), g + e * .55, 6.2), (5.6, .4, 12.2), '#a52f27')
            for u in (.6, 11.8):
                m.bx((s * (D + 3.0), g + e * .8, u), (5.6, .2, .7), CREAM)
            for q in (-1, 1):
                m.bx((s * (D + 3.0), g + e * .8, 6.2), (.6, .2, 12.4), CREAM, r=rot(r=q * 24))
            a, b = prof[0], prof[1]
            m.bx((s * (a[0] + b[0]) / 2, g + e * .3, (a[1] + b[1]) / 2), (.9, .5, math.dist(a, b)), CREAM, r=rot(r=-s * math.degrees(math.atan2(a[0] - b[0], b[1] - a[1]))))
            a, b = prof[1], prof[2]
            m.bx((s * (a[0] + b[0]) / 2, g + e * .3, (a[1] + b[1]) / 2), (.9, .5, math.dist(a, b) + .3), CREAM, r=rot(r=-s * math.degrees(math.atan2(a[0] - b[0], b[1] - a[1]))))
        m.bx((0, g, H - .1), (2 * D + 2.6, .6, 1.3), CREAM)
        # hayloft window and a rooster weathervane sign
        m.bx((0, g, H + 5), (5.6, .5, 5.2), CREAM)
        m.bx((0, g + e * .22, H + 5), (4.4, .4, 4.0), '#3b2219')
        m.bx((0, g + e * .4, H + 3.6), (4.4, .5, 1.4), HAY)
    for s in (-1, 1):
        for a, b in ((prof[0], prof[1]), (prof[1], prof[2])):
            d = math.dist(a, b)
            ang = math.degrees(math.atan2(a[0] - b[0], b[1] - a[1]))
            for i in range(20):
                f = -L / 2 - 1.2 + (i + .5) * (L + 2.4) / 20
                m.bx((s * (a[0] + b[0]) / 2, f, (a[1] + b[1]) / 2 + .2), (.4, (L + 2.4) / 20 - .04, d + .5), '#6a5360', var=.12, r=rot(r=-s * ang))
    m.bx((0, 0, H + 11.9), (1.4, L + 3, .7), '#4c3c49')
    for f in np.linspace(-L / 2 + 5, L / 2 - 5, 5):  # rafters and posts
        m.bx((0, f, H - .3), (W, .9, .9), WOOD2)
        for s in (-1, 1):
            m.bx((s * (W / 2 - 1.2), f, H / 2), (.9, .9, H), WOOD2)
            m.bx((s * (W / 2 - 3.4), f, H - 2.6), (.6, .6, 6), WOOD2, r=rot(r=s * 45))
        m.ball((0, f, H - 2.2), (.55, .55, .75), '#ffd98a', GLOW, 10)
        m.cy((0, f, H - 1.5), (0, f, H - .5), .08, col='#2a2024')


@prop('farm')
def silo(m):
    m.lathe([(0, 0), (6.4, 0), (6.4, 1.2), (6, 1.3)] + [q for i in range(9) for q in ((6, 1.6 + i * 3), (6.18, 1.8 + i * 3), (6.18, 2.2 + i * 3), (6, 2.4 + i * 3))]
            + [(6, 29), (6.4, 29.2), (6.4, 30), (5.6, 32), (3.6, 34.2), (1.2, 35.4), (0, 35.6)], '#c9d2d8', METAL, 28,
            colfn=lambda V, N: np.where((V[:, 2] > 29)[:, None], lin(RED), lin('#d8dfe2') * (1 - .18 * ((V[:, 2] * 1.0 % 3) < .8))[:, None]))
    for i in range(24):
        m.bx((0, 6.5, 1 + i * 1.18), (1.7, .16, .16), '#7b8a92', METAL)
    for s in (-1, 1):
        m.bx((s * .85, 6.5, 14.5), (.16, .16, 28), '#7b8a92', METAL)


@prop('farm', dist=5)
def windmill(m):
    """A mill built over the road: a stone arch to race through, with the hub at (0, 9.6, 21.4) and the front facing +f.
    The sails are a separate piece so they can turn."""
    IN, OUT, D, H = 9.5, 14.4, 7.0, 13.2
    arc = [(IN * math.cos(a), 4.2 + 6.4 * math.sin(a)) for a in np.linspace(0, math.pi, 17)]
    m.slab([(-OUT, -3), (-OUT, H), (OUT, H), (OUT, -3), (IN, -3)] + arc + [(-IN, -3)], D * 2, '#8b7f7a', side='#9c9088')
    hole = lambda x, u: abs(x) < IN + 1.5 and (u < 4.2 or (x / (IN + 1.5)) ** 2 + ((u - 4.2) / 7.9) ** 2 < 1)
    ST = ['#b9ac9f', '#a99c92', '#c6b9a8']
    for e in (-1, 1):
        for row in range(9):  # coursed stone, front and back
            u, x, k = -2.1 + row * 1.8, -OUT, row
            while x < OUT - .3:
                w = min(m.r.uniform(1.9, 3.2) if x > -OUT or row % 2 else 1.3, OUT - x)
                if not any(hole(a, b) for a in (x + .1, x + w - .1) for b in (u - .8, u + .8)):
                    m.bx((x + w / 2, e * (D + .08), u), (w - .13, .4, 1.66), ST[k % 3], b=.12, var=.08)
                x += w
                k += 1
        for i in range(15):  # the ring of the arch
            a = math.pi * (i + .5) / 15
            key = i == 7
            m.bx(((IN + .85) * math.cos(a), e * (D + (.42 if key else .2)), 4.2 + 7.25 * math.sin(a)), (2.6 if key else 1.75, .8, 2.0 if key else 1.72), '#f0d9a2' if key else '#d8cbb8', b=.14, r=rot(r=-math.degrees(a)))
        for s in (-1, 1):
            for i in range(4):
                m.bx((s * (IN + .85), e * (D + .2), 3.3 - i * 1.8), (1.75, .8, 1.68), '#d8cbb8', b=.14)
            m.bx((s * 12.6, e * (D + .3), 7.4), (2.5, .5, 3.7), WOOD2, b=.08)
            m.bx((s * 12.6, e * (D + .52), 7.4), (1.8, .2, 3.0), '#ffcb6b', GLOW)
            m.bx((s * 12.6, e * (D + .62), 7.4), (.2, .16, 3.0), WOOD2)
            m.bx((s * 12.6, e * (D + .62), 7.4), (1.8, .16, .2), WOOD2)
            m.bx((s * 12.6, e * (D + .8), 5.2), (2.9, 1.1, .8), WOOD, b=.08)
            m.leaves((s * 12.6, e * (D + .9), 6.0), (1.4, .6, .5), 40, .7, '#3f7a34', '#e86a8a', 5)
    for s in (-1, 1):
        for row in range(9):
            u, f, k = -2.1 + row * 1.8, -D, row
            while f < D - .3:
                w = min(m.r.uniform(1.9, 3.2) if f > -D or row % 2 else 1.3, D - f)
                m.bx((s * (OUT + .08), f + w / 2, u), (.4, w - .13, 1.66), ST[k % 3], b=.12, var=.08)
                f += w
                k += 1
    # the gallery
    m.bx((0, 0, H + .1), (OUT * 2 + 1.0, D * 2 + 1.0, .7), CREAM, b=.12)
    for i in range(20):
        m.bx((-OUT - .2 + (i + .5) * (OUT * 2 + .4) / 20, 0, H + .56), (1.36, D * 2 + 1.6, .26), WOOD, var=.12)
    for i in range(15):
        x = -OUT + i * OUT * 2 / 14
        for e in (-1, 1):
            m.bx((x, e * (D + .45), H + 1.6), (.26, .26, 2.0), CREAM)
    for i in range(1, 7):
        for s in (-1, 1):
            m.bx((s * OUT, -D - .45 + i * (D * 2 + .9) / 7, H + 1.6), (.26, .26, 2.0), CREAM)
    for e in (-1, 1):
        m.bx((0, e * (D + .45), H + 2.6), (OUT * 2 + .5, .42, .3), CREAM, b=.08)
        m.bx((e * OUT, 0, H + 2.6), (.42, D * 2 + 1.2, .3), CREAM, b=.08)
    # the body and its cap
    B, T = H + .6, H + 6.4
    for i in range(16):
        a = 2 * math.pi * i / 16
        d = np.array([math.cos(a), math.sin(a)]) * 6.45
        m.bx((d[0], d[1], (B + T) / 2), (.6, 2.72, T - B + .2), CREAM if i % 2 else '#ecd9b4', r=rot_z(a) @ rot(r=-11.5), var=.05)
    m.lathe([(0, T - .3), (6.6, T - .3), (6.9, T + .1), (6.9, T + .8), (0, T + .8)], CREAM, segs=16)
    m.lathe([(0, T + .7), (6.7, T + .7), (6.5, T + 2.2), (5.6, T + 4.4), (4.0, T + 6.4), (2.0, T + 7.8), (0, T + 8.3)], RED, segs=16)
    m.lathe([(0, 0), (.5, .1), (.25, .5), (.7, 1.1), (.8, 1.7), (.4, 2.4), (0, 2.6)], '#f5c04a', GLOSS, 14, (0, 0, T + 8.1))
    m.bx((0, 5.6, 21.6), (4.2, 3.6, 4.4), WOOD2, b=.2)
    m.slab([(-2.9, 0), (2.9, 0), (0, 2.6)], 4.4, RED, c=(0, 5.8, 23.7), side='#9c2c22')
    m.cy((0, 4, 21.4), (0, 9.4, 21.4), .95, .75, WOOD2)
    for s in (-1, 1):
        m.bx((s * 6.7, 0, 16.8), (.5, 2.6, 3.2), WOOD2, r=rot(r=s * -11.5))
        m.bx((s * 6.9, 0, 16.8), (.4, 1.9, 2.5), '#ffcb6b', GLOW, r=rot(r=s * -11.5))


def rot_z(a):
    return np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1.0]])


@prop('farm', ground=None)
def sails(m):
    """Origin at the hub, turning about f."""
    m.cy((0, -.6, 0), (0, 1.0, 0), 1.3, 1.0, RED, segs=14)
    m.ball((0, 1.1, 0), (.7, .6, .7), '#f5c04a', GLOSS)
    for k in range(4):
        R = rot(r=90 * k + 45)
        m.at((0, 0, 0), R)
        m.bx((0, .2, 12.5), (.6, .5, 25), WOOD2)
        for i in range(11):
            m.bx((1.7, .15, 5 + i * 1.95), (3.9, .22, .24), WOOD)
        for x in (1.7, 3.6):
            m.bx((x, .15, 14.8), (.24, .22, 20), WOOD)
        for i in range(5):
            m.bx((2.0, .34, 6.9 + i * 3.92), (3.2, .10, 3.6), ['#fff3d8', RED][i % 2], b=.03)
    m.at()


@prop('farm')
def tractor(m):
    G = '#2f8f5b'
    m.bx((0, 2.6, 4.2), (3.4, 6.6, 2.6), G, GLOSS, b=.35)
    m.bx((0, 2.6, 5.6), (3.0, 6.3, .5), '#38a86b', GLOSS, b=.2)
    m.bx((0, 6.0, 4.2), (2.8, .3, 2.0), '#1e2426', METAL)
    for i in range(6):
        m.bx((0, 6.2, 3.4 + i * .34), (2.6, .12, .12), '#cfd6d6', METAL)
    for s in (-1, 1):
        m.ball((s * 1.15, 6.15, 5.1), (.5, .3, .5), '#fff1c4', GLOW)
        m.bx((s * 2.9, -2.4, 6.0), (1.8, 5.2, .4), G, GLOSS, b=.15)
        for f, r, w in ((-2.4, 3.1, 1.7), (4.6, 1.8, 1.1)):
            x = s * (2.9 if r > 2 else 2.4)
            m.lathe([(r * .5, -w * .3), (r * .55, -w / 2), (r * .9, -w / 2), (r, -w * .32), (r, w * .32), (r * .9, w / 2), (r * .55, w / 2), (r * .5, w * .3)], '#2b2a30', segs=24, c=(x, f, r), R=rot(r=90))
            m.lathe([(0, -w * .3), (r * .52, -w * .34), (r * .52, w * .34), (0, w * .3)], '#f4c93f', GLOSS, 20, (x, f, r), rot(r=90))
            m.ball((x + s * w * .3, f, r), (.2, .4, .4), RED, GLOSS)
            for i in range(16):
                a = 2 * math.pi * i / 16
                m.bx((x, f + r * math.cos(a), r + r * math.sin(a)), (w * .95, .34, .34), '#232228', r=rot(p=math.degrees(a)))
    m.bx((0, -2.6, 3.4), (3.6, 4.4, 1.0), '#23563b', GLOSS)
    m.bx((0, -3.4, 4.7), (2.2, 2.0, .7), '#2a2024', b=.2)
    m.bx((0, -4.4, 6.0), (2.2, .6, 2.4), '#2a2024', b=.25)
    m.cy((0, -.3, 4.8), (0, -1.0, 6.4), .12, col='#444')
    m.lathe([(.75, -.1), (.92, 0), (.75, .1), (.62, 0), (.75, -.1)], '#222', segs=18, c=(0, -1.05, 6.45), R=rot(p=24))
    m.cy((1.0, 4.2, 5.6), (1.0, 4.2, 8.6), .26, .26, '#5a5f63', METAL)
    m.cy((1.0, 4.2, 8.4), (1.0, 4.0, 9.1), .32, .32, '#3a3d40', METAL)
    for sx in (-1, 1):
        for f in (-4.6, -.6):
            m.cy((sx * 1.6, f, 4.2), (sx * 1.5, f, 9.6), .14, col='#333', mat=METAL)
    m.bx((0, -2.6, 9.8), (4.2, 5.2, .4), '#f4c93f', GLOSS, b=.15)


@prop('farm')
def hay_round(m):
    def cf(V, N):
        r = np.hypot(V[:, 0], V[:, 1])
        return mix(lin('#c18d34'), lin('#f0c768'), .5 + .5 * np.sin(r * 9)) * (.9 + .1 * np.sin(np.arctan2(V[:, 1], V[:, 0]) * 40))[:, None]
    m.lathe([(0, -1.9), (.6, -1.95), (1.2, -1.85), (1.8, -1.95), (2.3, -1.8), (2.5, -1.4), (2.55, -.5), (2.5, 0), (2.55, .5), (2.5, 1.4), (2.3, 1.8), (1.8, 1.95), (1.2, 1.85), (.6, 1.95), (0, 1.9)],
            HAY, segs=26, c=(0, 0, 2.45), R=rot(r=90), crease=80, colfn=cf)
    straws(m, 70, lambda g: ((g.uniform(-1.9, 1.9)), *(2.5 * np.array([math.cos(a := g.uniform(-.4, 3.5)), math.sin(a)]) + [0, 2.45])))


def straws(m, n, fn, L=.7):
    for _ in range(n):
        p = np.array(fn(m.r))
        d = unit(m.r.normal(size=3) + [0, 0, .3]) * L * m.r.uniform(.5, 1.2)
        m.tube([p - d * .5, p, p + d * .5], [.025, .03, .01], '#e9c063', segs=4, up=(0, 1, .1))


@prop('farm')
def hay_square(m):
    for i in range(4):
        m.bx((0, -1.35 + i * .9, 1.05), (4.0, .92, 2.1), HAY, b=.18, var=.1)
    for x in (-1.0, 1.0):
        m.bx((x, 0, 1.05), (.12, 3.72, 2.16), '#c0392f', b=.02)
    straws(m, 60, lambda g: (g.uniform(-2, 2), g.uniform(-1.8, 1.8), 2.1) if g.random() < .5 else (g.uniform(-2, 2), g.choice([-1.8, 1.8]), g.uniform(.1, 2)))


@prop('farm', dist=1.5)
def fence(m):
    """One 6-unit bay, running along f."""
    m.bx((0, -3, 1.7), (.55, .55, 3.7), CREAM, b=.08)
    m.bx((0, -3, 3.65), (.75, .75, .28), CREAM, b=.08)
    for u, y in ((1.1, .4), (2.6, -.5)):
        m.bx((-.12, 0, u), (.22, 6.3, .62), '#fdf3df', b=.05, r=rot(p=y))


def tree(m, h, tr, blobs, bark, col, top, n=260, L=1.7, seed=3):
    g = np.random.default_rng(seed)
    t = np.linspace(0, 1, 7)[:, None]
    C = np.array([0, 0, 0]) + np.array([.3, .2, 0]) * np.sin(t * 4) * tr + np.array([0, 0, h]) * t
    m.tube(C, tr * (1.0 - .55 * t[:, 0]) * (1 + .7 * np.exp(-t[:, 0] * 14)), bark, segs=10)
    for a in range(5):
        an = a * 1.26 + .3
        o = np.array([math.cos(an), math.sin(an), 0])
        m.tube([o * tr * .5 + [0, 0, tr * .8], o * tr * 1.7 + [0, 0, tr * .25], o * tr * 2.7 - [0, 0, .2]], [tr * .5, tr * .34, tr * .1], bark, segs=7)
    for i, (x, y, z, r) in enumerate(blobs):
        if z < h * 1.5:
            m.tube([C[4], (C[4] + [x, y, z]) / 2 + [0, 0, -.5], [x, y, z]], [tr * .4, tr * .28, tr * .15], bark, segs=6)
        m.leaves((x, y, z), (r, r, r * .84), int(n * (r / 4) ** 1.4), L, col, top, seed=seed * 10 + i)


@prop('farm', dist=5, rays=12)
def oak(m):
    tree(m, 11, 1.15, [(0, 0, 18, 6), (5, 1, 15, 4.4), (-4.6, 2, 15.6, 4.6), (.6, -4.8, 15, 4.4), (0, 4.4, 14.2, 4.2), (-2, -2, 21, 4)], '#6d4a34', '#3f7a34', '#a8c94c')


@prop('farm', dist=5, rays=12)
def apple_tree(m):
    tree(m, 7, .8, [(0, 0, 11, 4.6), (3.4, .6, 9.4, 3.2), (-3.2, 1, 9.8, 3.4), (0, -3.2, 9.6, 3.2)], '#7a5540', '#4c8a38', '#c4d65a', seed=8)
    g = np.random.default_rng(4)
    for _ in range(26):
        d = unit(g.normal(size=3) * [1, 1, .6] + [0, 0, -.1])
        m.ball(np.array([0, 0, 10.4]) + d * [5.6, 4.8, 3.6], .42, '#e0342b', GLOSS, 8)


@prop('farm', dist=4, rays=12)
def poplar(m):
    tree(m, 8, .8, [(0, 0, 8, 2.6), (0, 0, 12, 3.1), (0, 0, 16, 3.0), (0, 0, 20, 2.5), (0, 0, 24, 1.8)], '#75523a', '#3c7440', '#9ec254', n=300, seed=5)


@prop('farm', dist=2, rays=12)
def bush(m):
    m.leaves((0, 0, 1.2), (2.2, 2, 1.7), 170, 1.0, '#3f7f38', '#a6cb50', 7)
    m.leaves((1.8, .5, .9), (1.4, 1.4, 1.2), 80, .9, '#3f7f38', '#a6cb50', 8)


@prop('farm', dist=2, rays=10)
def corn(m):
    """A clump of five stalks."""
    g = np.random.default_rng(2)
    for x, y in ((0, 0), (1.5, .8), (-1.3, 1.0), (.8, -1.4), (-1.1, -1.0)):
        h = g.uniform(6.2, 8)
        b = g.uniform(-.3, .3, 2)
        m.tube([(x, y, 0), (x + b[0] * .4, y + b[1] * .4, h * .5), (x + b[0], y + b[1], h)], [.16, .13, .05], '#6f9a3a', LEAF, 6)
        for i in range(8):
            u = h * (.14 + .1 * i)
            a = i * 2.4 + g.uniform(-.4, .4)
            d = np.array([math.cos(a), math.sin(a), 0])
            L = g.uniform(1.6, 2.5)
            o = np.array([x, y, u])
            m.tube([o, o + d * L * .4 + [0, 0, .9], o + d * L * .8 + [0, 0, .7], o + d * L * 1.15 + [0, 0, -.3]], [(.09, .03), (.24, .03), (.2, .025), (.02, .01)], '#5c8f34', LEAF, 5, '#a9c84f')
        o = np.array([x, y, h * .55])
        d = unit(np.array([g.normal(), g.normal(), 1.2]))
        m.tube([o, o + d * .3, o + d * .9, o + d * 1.25], [.12, .27, .24, .06], '#f6c437', GLOSS, 8)
        for k in range(5):
            a = k * 1.26
            m.tube([(x + b[0], y + b[1], h - .1), (x + b[0] + math.cos(a) * .5, y + b[1] + math.sin(a) * .5, h + .9)], [.05, .02], '#e6c777', LEAF, 4)


@prop('farm', dist=1.5, rays=12, ground=None)
def sunflower(m):
    m.tube([(0, 0, 0), (.1, 0, 3), (0, .1, 5.4), (0, .5, 6.1)], [.17, .14, .11, .1], '#5f9138', LEAF, 7)
    for i, a in enumerate((0, 2.4, 4.6, 1.2)):
        o = np.array([0, 0, 1.4 + i])
        d = np.array([math.cos(a), math.sin(a), 0])
        m.tube([o, o + d * .8 + [0, 0, .4], o + d * 1.7 + [0, 0, -.1]], [(.08, .03), (.5, .03), (.03, .01)], '#4d8a35', LEAF, 6, '#8fc04a')
    R = rot(p=68)
    for ring, (n, L, z) in enumerate(((16, 1.5, 0), (16, 1.25, .1))):
        for i in range(n):
            a = 2 * math.pi * (i + ring * .5) / n
            d = np.array([math.cos(a), math.sin(a), .12])
            P = np.array([d * .5, d * L * .75 + [0, 0, .05], d * (L + .35)]) + [0, 0, z]
            m.tube(P @ R.T + [0, .6, 6.1], [(.12, .04), (.26, .03), (.02, .01)], '#f2a51c', LEAF, 6, '#ffd848')
    m.lathe([(0, -.1), (.85, -.05), (.92, .12), (.7, .26), (0, .3)], '#5b3420', segs=18, c=(0, .6, 6.1), R=R, crease=60,
            colfn=lambda V, N: mix(lin('#3a2015'), lin('#8a5526'), .5 + .5 * np.sin(np.hypot(V[:, 0], V[:, 1]) * 14)))


@prop('farm', dist=1.5)
def pumpkin(m):
    f = lambda p: ell(p, (0, 0, 1), (1.4, 1.4, 1.05)) + .09 * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5)) - .09
    m.blob(f, (-1.7, -1.7, -.3), (1.7, 1.7, 2.3), .16, lambda V, N: mix(lin('#d9641b'), lin('#f79a35'), np.abs(np.sin(np.arctan2(V[:, 1], V[:, 0]) * 5))), GLOSS)
    m.tube([(0, 0, 1.8), (.05, .1, 2.3), (.3, .2, 2.6)], [.2, .14, .12], '#5b7f34', segs=6)


@prop('farm', dist=2)
def scarecrow(m):
    m.bx((0, 0, 3.6), (.4, .4, 7.2), WOOD2)
    m.bx((0, 0, 5.4), (6, .34, .34), WOOD2)
    m.blob(lambda p: su(ell(p, (0, 0, 4.6), (1.1, .7, 1.7)), cap(p, (-2.3, 0, 5.4), (2.3, 0, 5.4), .5), .5) + .04 * np.sin(p[:, 2] * 7), (-3.2, -1.2, 2.5), (3.2, 1.2, 6.6), .22,
           lambda V, N: np.where(((np.floor(V[:, 0] * 1.6) + np.floor(V[:, 2] * 1.6)) % 2 < 1)[:, None], lin('#c43a34'), lin('#7d2430')))
    m.ball((0, 0, 7.3), (.95, .85, .95), '#e8cf98')
    for s in (-1, 1):
        m.ball((s * .36, .78, 7.45), (.13, .08, .16), '#2a1a16')
        for i in range(9):
            a = m.r.uniform(-1, 1, 3) * [.3, .35, .35]
            m.tube([(s * 2.6, 0, 5.4), np.array([s * 3.5, 0, 5.2]) + a], [.06, .03], '#e9c063', segs=4)
    m.tube([(-.4, .8, 7.05), (0, .88, 6.95), (.4, .8, 7.1)], .05, '#2a1a16', segs=5)
    m.lathe([(0, 7.75), (2.0, 7.65), (2.05, 7.8), (1.0, 8.05), (.85, 9.0), (.4, 9.4), (0, 9.3)], '#b98a45', segs=16)


@prop('farm')
def water_tower(m):
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        m.cy((6 * math.cos(a), 6 * math.sin(a), 0), (4 * math.cos(a), 4 * math.sin(a), 20), .5, col=WOOD2, segs=8)
    for u, r in ((7, 5.3), (14, 4.6)):
        for i in range(4):
            a, b = math.pi / 4 + i * math.pi / 2, math.pi / 4 + (i + 1) * math.pi / 2
            m.cy((r * math.cos(a), r * math.sin(a), u), (r * math.cos(b), r * math.sin(b), u), .26, col=WOOD, segs=6)
            m.cy((r * math.cos(a), r * math.sin(a), u - 6), (r * math.cos(b), r * math.sin(b), u), .16, col=WOOD, segs=6)
    for i in range(24):
        a = 2 * math.pi * i / 24
        m.bx((6 * math.cos(a), 6 * math.sin(a), 25), (.4, 1.6, 10), '#c98b52', r=rot_z(a), var=.14)
    for u in (21.5, 25, 28.5):
        m.lathe([(6.1, u - .25), (6.4, u - .2), (6.4, u + .2), (6.1, u + .25)], '#6a5a55', METAL, 24)
    m.lathe([(0, 19.8), (6.4, 19.8), (6.4, 20.3), (0, 20.3)], WOOD2, segs=24)
    m.lathe([(7.0, 29.8), (7.0, 30.1), (0, 34.4)], RED, segs=24)
    egg = lambda p: ell(p * [1, 1, 1 - .0], (0, 6.3, 25), (2.3, .7, 3.0))
    m.blob(egg, (-3, 5, 21), (3, 7.6, 29), .4, '#fff6e0', GLOSS)


@prop('farm')
def coop(m):
    W, L, B = 9, 7, 3
    for i in range(4):
        m.bx(((-1) ** i * 3.8, (-3 if i < 2 else 3), 1.6), (.7, .7, 3.4), WOOD2)
    m.bx((0, 0, B), (W + .6, L + .6, .5), WOOD2)
    for i in range(9):
        u = B + .5 + i * .62
        for f in (-1, 1):
            m.bx((0, f * L / 2, u), (W, .3, .66), '#4aa3a0', var=.08)
        for s in (-1, 1):
            m.bx((s * W / 2, 0, u), (.3, L, .66), '#4aa3a0', var=.08)
    for s in (-1, 1):
        for i in range(9):
            m.bx((s * 2.9, -L / 2 - .4 + i * 1.0, B + 7.4), (7.0, .96, .28), '#8d4a3b', r=rot(r=s * 38), var=.12)
    for f in (-1, 1):
        m.slab([(-W / 2, 0), (W / 2, 0), (0, 3.7)], .3, '#4aa3a0', c=(0, f * L / 2, B + 5.7))
        m.ball((0, f * (L / 2 + .15), B + 7.2), (.8, .1, .8), '#ffd27a', GLOW)
    m.slab([(-1.3, 0), (1.3, 0), (1.3, 2.6), (.9, 3.4), (0, 3.8), (-.9, 3.4), (-1.3, 2.6)], .3, '#2a1a1e', c=(0, L / 2 + .12, B + .3))
    m.bx((0, L / 2 + 3, 1.7), (2.2, 6.6, .2), WOOD, r=rot(p=-26))
    for i in range(7):
        m.bx((0, L / 2 + .6 + i * .85, 2.95 - i * .42), (2.2, .2, .2), WOOD2)


@prop('farm', dist=2.5)
def cow(m):
    def f(p):
        d = box(p, (0, 0, 6.4), (2.1, 4.0, 2.2), 1.6)
        d = su(d, cap(p, (0, 3.4, 7.2), (0, 5.6, 8.6), 1.5, 1.2), 1.0)
        d = su(d, cap(p, (0, 5.4, 8.9), (0, 7.4, 8.0), 1.25, 1.0), .7)
        for s in (-1, 1):
            for y in (-2.9, 2.8):
                d = su(d, cap(p, (s * 1.35, y, 5), (s * 1.35, y, .5), .85, .55), .5)
            d = su(d, ell(p, (s * 1.9, 5.0, 9.4), (.95, .28, .45), roll=-s * .3), .2)
        return su(d, ell(p, (0, -1.8, 4.0), (1.1, 1.0, .8)), .4)

    def col(V, N):
        spots = np.zeros(len(V))
        for c, r in (((1.8, -1, 7.5), 2.0), ((-2, 1.6, 6.9), 1.9), ((.6, 3.9, 8.8), 1.5), ((-1.8, -3.3, 6), 1.5), ((1.7, 3, 5.0), 1.0), ((-.9, 5.8, 9.6), 1.0)):
            spots = np.maximum(spots, smooth(r + .16, r - .16, np.linalg.norm(V - c, axis=1) + wob(V, 1.6, .5)))
        q = mix(lin('#fbf4ea'), lin('#4b352f'), spots)
        q = mix(q, lin('#f0a59a'), smooth(6.7, 7.4, V[:, 1]) * smooth(8.7, 8.1, V[:, 2]))
        q = mix(q, lin('#f0a59a'), smooth(4.3, 3.8, V[:, 2]) * (np.abs(V[:, 0]) < 1) * (np.abs(V[:, 1] + 1.8) < 1.1))
        return mix(q, lin('#3a2b28'), smooth(.9, .6, V[:, 2]))
    m.blob(f, (-3.4, -5, -.2), (3.4, 9, 11), .36, col)
    for s in (-1, 1):
        m.tube([(s * .9, 5.1, 9.9), (s * 1.6, 5.1, 10.5), (s * 1.7, 5.3, 11.2)], [.3, .22, .05], '#efdcb0', GLOSS, 8)
        m.ball((s * 1.05, 6.45, 9.25), (.3, .32, .4), '#1a1216', GLOSS, 10)
        m.ball((s * .42, 8.35, 8.25), (.16, .1, .2), '#8a4a48', segs=8)
    m.tube([(0, -3.9, 7.8), (.2, -4.6, 7), (.1, -4.8, 4.6), (.1, -4.8, 3.6)], [.22, .16, .12, .34], '#fbf4ea', segs=7, tip='#4b352f')
    m.cy((0, 5.0, 6.7), (0, 5.2, 5.7), .4, .6, '#f2b632', METAL)


@prop('farm', dist=2)
def churn(m):
    m.lathe([(0, 0), (1.0, 0), (1.05, .1), (1.05, 2.2), (.6, 3.0), (.6, 3.3), (.85, 3.5), (.85, 3.65), (0, 3.7)], '#d3dbe0', METAL, 18)
    for s in (-1, 1):
        m.tube([(s * .6, 0, 3.0), (s * 1.2, 0, 2.9), (s * 1.05, 0, 2.2)], .08, '#aab4ba', METAL, 6, up=(0, 1, 0))


@prop('farm', dist=2)
def crate(m):
    for i in range(3):
        for s in (-1, 1):
            m.bx((s * 1.4, 0, .5 + i * .85), (.2, 3, .72), WOOD)
            m.bx((0, s * 1.4, .5 + i * .85), (3, .2, .72), WOOD)
    for a in (-1, 1):
        for b in (-1, 1):
            m.bx((a * 1.3, b * 1.3, 1.35), (.36, .36, 2.7), WOOD2)
    g = np.random.default_rng(1)
    for i in range(14):
        m.ball((g.uniform(-1, 1), g.uniform(-1, 1), 2.2 + g.uniform(0, .5)), (.42, .42, .55), ['#fff3e0', '#e9b98a'][i % 2], GLOSS, 9)


@prop('farm', dist=3)
def rock(m):
    m.blob(lambda p: ell(p, (0, 0, .6), (2.2, 1.7, 1.5)) + wob(p, 1.3, .35), (-3, -2.6, -.6), (3, 2.6, 2.8), .34, lambda V, N: mix(lin('#8d8791'), lin('#c9c0b4'), smooth(-.1, .9, N[:, 2])))


@prop('farm', dist=1.2, rays=10, ground=None)
def flowers(m):
    g = np.random.default_rng(3)
    for i in range(9):
        x, y = g.uniform(-1.4, 1.4, 2)
        h = g.uniform(.8, 1.7)
        c = ['#ffffff', '#ff6f91', '#ffd23f', '#a88bff'][i % 4]
        m.tube([(x, y, 0), (x + .05, y, h)], [.035, .025], '#5f9138', LEAF, 4)
        for k in range(6):
            a = k * math.pi / 3
            d = np.array([math.cos(a), math.sin(a), .25])
            o = np.array([x + .05, y, h])
            m.tube([o, o + d * .2, o + d * .34], [(.03, .015), (.11, .015), (.02, .01)], c, LEAF, 4)
        m.ball((x + .05, y, h + .05), .09, '#f7b21d', LEAF, 6)


@prop('farm', dist=2.5)
def arch(m):
    """Start gantry, spanning x. The lights are placed by the game."""
    for s in (-1, 1):
        m.bx((s * 9.6, 0, 6), (1.2, 1.2, 12), WOOD2, b=.12)
        m.bx((s * 9.6, 0, .6), (2.2, 2.2, 1.2), '#8b7f7a', b=.2)
        m.bx((s * 8.1, 0, 10.4), (.7, .7, 4.4), WOOD2, r=rot(r=-s * 45))
    m.bx((0, 0, 12.6), (21.6, 1.0, 3.6), RED, b=.15)
    for u in (10.8, 14.4):
        m.bx((0, 0, u), (22, 1.3, .5), CREAM, b=.1)
    for i in range(22):
        for j in range(2):
            m.bx((-9.9 + i * .94, 0, 15.1 + j * .94), (.92, .5, .92), ['#fff6e4', '#241d2c'][(i + j) % 2], b=.02, var=0)
    m.ball((0, 0, 17.6), (1.3, 1.3, 1.7), '#ffc53a', GLOSS, 18)


# =================================================================== KITCHEN
@prop('kitchen')
def cereal(m):
    m.bx((0, 0, 11), (15, 5, 22), '#ffb92e', b=.12, var=0)
    m.bx((0, 2.52, 16.6), (13, .1, 6), '#d8322c', b=.02, var=0)
    m.bx((0, 2.6, 8), (11.6, .1, 8.4), '#fff3d8', b=.02, var=0)
    m.ball((0, 2.6, 8.4), (3.6, .5, 3.4), '#ffffff', colfn=lambda P, N: np.tile(lin('#fff'), (len(P), 1)) if 0 else np.ones((len(P), 3)))
    m.ball((-.1, 2.9, 8.7), (1.5, .5, 1.45), '#ffb01f', GLOSS)
    m.bx((3.6, .8, 22.6), (7.6, 3.4, .16), '#e9a01c', r=rot(r=-26))
    g = np.random.default_rng(5)
    for i in range(18):
        a = g.uniform(0, 6.28)
        m.lathe([(.22, -.16), (.5, -.16), (.6, 0), (.5, .16), (.22, .16), (.14, 0), (.22, -.16)], '#d9903c', segs=10, c=(g.uniform(-4, 6), 6 + g.uniform(-2, 3), .3), R=rot(p=g.uniform(-40, 40), r=g.uniform(-40, 40)))


@prop('kitchen')
def milk(m):
    W = 7
    m.bx((0, 0, 7.5), (W, W, 15), '#f6fbff', b=.12, var=0)
    m.bx((0, 0, 2.2), (W + .08, W + .08, 4.0), '#2f86d6', b=.1, var=0)
    m.bx((0, 0, 12.6), (W + .08, W + .08, .8), '#2f86d6', b=.1, var=0)
    for s in (-1, 1):
        m.bx((0, s * 1.75, 17.1), (W, .2, 5.4), '#eaf3fb', r=rot(p=s * 41), var=0)
        m.slab([(-3.4, 0), (3.4, 0), (0, 4.0)], .12, '#dbe9f5', c=(s * 3.42, 0, 15), R=rot(y=90))
    m.bx((0, 0, 20.0), (W, .5, 2.2), '#2f86d6', b=.05)
    m.ball((0, W / 2, 8.3), (2.1, .3, 2.7), '#d8322c')


@prop('kitchen', dist=4)
def toaster(m):
    f = lambda p: box(p, (0, 0, 6.2), (9, 5, 5.2), 2.6)
    m.blob(f, (-10, -6, 0), (10, 6, 12.4), .7, lambda V, N: mix(lin('#d2402f'), lin('#f0604a'), smooth(2, 11, V[:, 2])), GLOSS)
    m.bx((0, 0, .9), (17, 9, 1.0), '#2a2530', b=.3)
    for y in (-1.8, 1.8):
        m.bx((0, y, 11.35), (13.4, 1.9, .3), '#1b1720', b=.1)
        m.bx((0, y, 11.42), (13.0, 1.5, .24), '#ff6a1f', GLOW, b=.05)
    for y in (-2.96, -.64, .64, 2.96):
        m.bx((0, y, 11.5), (13.8, .3, .3), '#e7ecee', METAL)
    m.bx((9.0, 0, 8), (.4, .7, 5), '#1b1720')
    m.bx((9.7, 0, 9.6), (1.6, 2.2, .8), '#20202a', b=.3)
    m.cy((9.0, 2.8, 4.2), (9.6, 2.8, 4.2), .8, .8, '#e7ecee', METAL)


@prop('kitchen', dist=3)
def toast(m):
    pts = [(-3, 0), (3, 0), (3.1, 4.2), (3.7, 5.2), (3.4, 6.5), (2.2, 7), (-2.2, 7), (-3.4, 6.5), (-3.7, 5.2), (-3.1, 4.2)]
    m.slab(pts, 1.1, '#e9b868', side='#9c5a26')
    m.slab([(x * .84, .5 + y * .86) for x, y in pts], 1.24, '#f3cf8c', side='#c98a44')


@prop('kitchen', dist=4, rays=14)
def pan(m):
    """Frying pan the track runs through; the rim is low so racers can hop in and out."""
    R = 25
    m.lathe([(0, .1), (R - 2, .1), (R - .4, .5), (R + 2.2, 4.4), (R + 2.8, 4.5), (R + 2.7, 3.9), (R + .4, 0), (R - 2, -.3)], '#3a3b46', GLOSS, 56, crease=50,
            colfn=lambda V, N: mix(lin('#2b2c36'), lin('#565966'), smooth(18, 26, np.hypot(V[:, 0], V[:, 1]))) * (1 + .05 * np.sin(np.hypot(V[:, 0], V[:, 1]) * 4))[:, None])


@prop('kitchen', dist=3)
def pan_handle(m):
    m.tube([(0, 0, 3), (0, 6, 4.6), (0, 14, 6), (0, 26, 6.4), (0, 30, 6.2)], [(2.0, .8), (1.5, .9), (1.9, 1.1), (2.2, 1.2), (1.0, .6)], '#c43b2c', GLOSS, 16)
    m.cy((0, 2, 2.6), (0, 2, 4.8), .7, col='#d7dde0', mat=METAL)


@prop('kitchen', dist=3)
def fried_egg_big(m):
    f = lambda p: ell(p, (0, 0, 0), (6.2, 5.6, .62)) + .55 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5 + 1) * smooth(2, 6, np.hypot(p[:, 0], p[:, 1])) * .3
    m.blob(f, (-7.5, -7, -.8), (7.5, 7, 1.2), .42, lambda V, N: mix(lin('#fffdf6'), lin('#c9852f'), smooth(5.0, 6.1, np.hypot(V[:, 0], V[:, 1] * 1.08) + wob(V, 1.4, .4)) * .8), GLOSS)
    m.ball((.4, .2, .5), (2.4, 2.4, 1.3), '#ffae17', GLOSS, 22)


@prop('kitchen', dist=2)
def bacon(m):
    n = 26
    t = np.linspace(0, 1, n)
    V, C = [], []
    k = 9
    for i in range(n):
        for j in range(k):
            y = j / (k - 1) - .5
            V.append((y * 3.6 + .25 * math.sin(t[i] * 23), (t[i] - .5) * 17, .7 + .55 * math.sin(t[i] * 24) + .12 * math.sin(j * 2)))
            C.append(lin(['#a8261c', '#c63c28', '#f3c7a0', '#b52f20', '#d14a30', '#f7d6b4', '#b52f20', '#a8261c', '#8c1f18'][j]))
    F = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)]
    V = np.array(V)
    N = smooth_normals(V, F)
    N *= np.sign(N[:, 2:3])
    m.put(V, F, N, np.array(C), GLOSS)
    m.put(V - [0, 0, .28], F, -N, np.array(C) * .7, GLOSS)


@prop('kitchen')
def pancakes(m):
    z = 0
    for i in range(5):
        r = 8.4 - .35 * i + (.3 if i % 2 else 0)
        ox, oy = .35 * math.sin(i * 2.2), .35 * math.cos(i * 1.7)
        m.lathe([(0, z), (r - .5, z), (r, z + .45), (r, z + 1.05), (r - .5, z + 1.5), (0, z + 1.5)], '#d58a3c', segs=34, c=(ox, oy, 0), crease=70,
                colfn=lambda V, N: mix(lin('#f2cf90'), lin('#b8692a'), smooth(.2, .9, np.abs(N[:, 2]))))
        z += 1.5
    m.blob(lambda p: su(ell(p, (0, 0, z), (5.4, 5, .5)) + .4 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 4) * .5,
                        np.minimum(cap(p, (4.4, 1.5, z), (8.5, 2.4, z - 3.8), .8, .6), cap(p, (-3.5, 3.4, z), (-5.6, 6.2, z - 5), .8, .7)), .9), (-9, -7, z - 7), (10, 9, z + 1.4), .42, '#8f3f10', GLOSS)
    m.bx((0, 0, z + 1.2), (3.2, 3.2, 1.6), '#ffe373', GLOSS, r=rot(y=20, p=6), b=.3)


@prop('kitchen')
def syrup(m):
    m.lathe([(0, 0), (4, 0), (4.4, .5), (4.4, 8), (3.6, 11.5), (1.7, 14), (1.5, 16), (1.9, 16.2), (1.9, 18.6), (1.2, 19.2), (0, 19.3)], '#9c4a14', GLOSS, 26,
            colfn=lambda V, N: np.where((V[:, 2] > 15.9)[:, None], lin('#d8322c'), mix(lin('#6f2c0a'), lin('#c06a1e'), smooth(0, 14, V[:, 2]))))
    m.lathe([(4.5, 2.4), (4.5, 7.6)], '#fff3d8', segs=26)
    m.ball((0, 4.4, 5), (1.7, .4, 1.9), '#d8322c')
    m.tube([(0, -1.5, 13.4), (0, -4.4, 14), (0, -5.6, 11), (0, -4.4, 8)], .55, '#9c4a14', GLOSS, 10, up=(1, 0, 0))


@prop('kitchen')
def mug(m):
    m.lathe([(0, 0), (4.2, 0), (4.8, .5), (4.9, 9.2), (4.7, 9.5), (4.4, 9.2), (4.3, 1), (0, .9)], '#3aa6a0', GLOSS, 30,
            colfn=lambda V, N: np.where(((V[:, 2] > 6.4) & (V[:, 2] < 7.6) | (V[:, 2] < 1))[:, None], lin('#fff3d8'), lin('#2f9c96')))
    m.lathe([(0, 8.0), (4.35, 8.0)], '#4b2513', GLOSS, 30, colfn=lambda V, N: np.tile(lin('#5b2f18'), (len(V), 1)))
    m.tube([(0, 4.6, 7.6), (0, 7.6, 7.8), (0, 8.6, 5.2), (0, 7.4, 2.8), (0, 4.7, 2.6)], .75, '#2f9c96', GLOSS, 12, up=(1, 0, 0))
    m.slab([(-1.5, 0), (1.5, 0), (1.0, 1.5), (1.4, 2.8), (.5, 2.3), (0, 3.1), (-.5, 2.3), (-1.4, 2.8), (-1.0, 1.5)], .25, '#fff3d8', GLOSS, (4.85, 0, 2.6), rot(y=90))


@prop('kitchen')
def shaker(m):
    m.lathe([(0, 0), (2.8, 0), (3, .4), (2.6, 6.4), (2.3, 7.4)], '#f4f8fa', GLOSS, 10, crease=20)
    m.lathe([(2.5, 7.2), (2.6, 7.4), (2.6, 8.4), (2.0, 9.6), (0, 10.2)], '#c9d1d6', METAL, 20)
    for i in range(7):
        a = i * 2.4
        m.ball((math.sin(a) * .22 * i, math.cos(a) * .22 * i, 10.05 - .04 * i), .16, '#22222a', segs=6)


@prop('kitchen')
def jam(m):
    m.lathe([(0, 0), (4, 0), (4.4, .5), (4.4, 6), (3.8, 7)], '#b3122a', GLOSS, 26, colfn=lambda V, N: mix(lin('#8e0c22'), lin('#e0304a'), smooth(0, 7, V[:, 2])))
    m.lathe([(4.1, 6.8), (4.3, 7), (4.3, 8.4), (3.9, 8.8), (0, 8.8)], '#fff3d8', segs=26,
            colfn=lambda V, N: np.where((((np.arctan2(V[:, 1], V[:, 0]) * 6 / math.pi).round() + (np.hypot(V[:, 0], V[:, 1])).round()) % 2 < 1)[:, None], lin('#fff'), lin('#d8322c')))
    m.lathe([(4.5, 1.6), (4.5, 5.2)], '#fff3d8', segs=26)


@prop('kitchen', dist=3)
def carton(m):
    """Egg carton, 2 x 5, open."""
    f = lambda p: box(p, (0, 0, 1.4), (5.0, 12.4, 1.6), .5) + .5 * np.sin(p[:, 0] * 1.35 + 1.6) * 0
    m.bx((0, 0, 1.2), (9.6, 23.6, 2.0), '#a8a3b5', b=.4)
    for s in (-1, 1):
        m.bx((s * 5.0, 0, 1.6), (.7, 24.4, 3.2), '#b9b4c6', b=.3)
        m.bx((0, s * 12, 1.6), (10.4, .7, 3.2), '#b9b4c6', b=.3)
    for i in range(5):
        for s in (-1, 1):
            y = -9.4 + i * 4.7
            m.lathe([(1.0, 2.0), (1.7, 3.1), (2.1, 3.2), (2.25, 2.6)], '#c5c0d2', segs=14, c=(s * 2.4, y, 0))
            if (i + (s > 0)) % 4 != 3:
                m.lathe([(0, 1.3)] + [(1.7 * math.sin(a) * (1 - .12 * (1 - math.cos(a))), 3.4 - 2.2 * math.cos(a)) for a in np.linspace(.2, math.pi, 12)], '#f4d9b8', GLOSS, 16,
                        c=(s * 2.4, y, 0), crease=80, colfn=lambda V, N, q=(i * 2 + s) % 3: np.tile(lin(['#fff6ea', '#e5b48a', '#f4d9b8'][q]), (len(V), 1)))
    m.bx((-7.2, 0, 7.0), (.7, 24, 10.6), '#b9b4c6', r=rot(r=-22), b=.4)


@prop('kitchen', dist=2, ground=None)
def rolling_pin(m):
    """Origin at the centre, lying along x."""
    p = [(0, -12), (.7, -12), (1.0, -11.6), (1.05, -10), (.7, -8.6), (.75, -8.1), (2.3, -8), (2.5, -7.6), (2.5, 7.6), (2.3, 8), (.75, 8.1), (.7, 8.6), (1.05, 10), (1.0, 11.6), (.7, 12), (0, 12)]
    m.lathe(p, '#d9a066', GLOSS, 26, R=rot(r=90), colfn=lambda V, N: np.where((np.abs(V[:, 2]) > 8.05)[:, None], lin('#c63c28'), lin('#e0ab70') * (.93 + .07 * np.sin(np.arctan2(V[:, 1], V[:, 0]) * 3 + V[:, 2] * .2))[:, None]))


@prop('kitchen', dist=2)
def spoon(m):
    m.blob(lambda p: sub(ell(p, (0, 11, 1.2), (3.4, 4.8, 1.5)), ell(p, (0, 11, 2.3), (3.0, 4.3, 1.6)), .15), (-4, 5.5, -.6), (4, 16.4, 2.4), .34, '#dfe6ea', METAL)
    m.tube([(0, 7, 1.2), (0, 3, 1.5), (0, -6, .9), (0, -12, .8), (0, -13.4, .8)], [(.8, .4), (.6, .4), (.9, .35), (1.3, .35), (.5, .2)], '#dfe6ea', METAL, 10)


@prop('kitchen', dist=2)
def fork(m):
    m.tube([(0, 5, 1.0), (0, 2, 1.4), (0, -6, .8), (0, -12, .7), (0, -13.4, .7)], [(2.1, .3), (.7, .4), (.9, .35), (1.3, .35), (.5, .2)], '#dfe6ea', METAL, 10)
    for i in range(4):
        x = -1.65 + i * 1.1
        m.tube([(x, 4.6, 1.0), (x, 8, .9), (x, 12.4, 1.5)], [(.4, .28), (.34, .26), (.12, .1)], '#dfe6ea', METAL, 8)


@prop('kitchen', dist=2)
def sugar(m):
    m.bx((0, 0, 1.1), (2.2, 2.2, 2.2), '#fffaf2', b=.22, var=.02)


@prop('kitchen', dist=3)
def donut(m):
    m.blob(lambda p: torus(p, (0, 0, 1.6), 3.3, 1.7, .9), (-5.6, -5.6, -.4), (5.6, 5.6, 3.8), .42,
           lambda V, N: np.where((V[:, 2] > 1.7 + .3 * np.sin(np.arctan2(V[:, 1], V[:, 0]) * 7))[:, None], lin('#ff7fb0'), lin('#dc9a4e')), GLOSS)
    g = np.random.default_rng(3)
    for i in range(46):
        a, b = g.uniform(0, 6.28), g.uniform(.5, 2.6)
        n = np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)])
        o = np.array([math.cos(a) * 3.3, math.sin(a) * 3.3, 1.6]) + n * [1.7, 1.7, 1.53]
        d = unit(np.cross(n, g.normal(size=3))) * .32
        m.cy(o - d, o + d, .11, col=['#fff', '#ffd23f', '#38c6d0', '#7a5cff'][i % 4], segs=5)


@prop('kitchen', dist=3)
def orange(m):
    m.ball((0, 0, 3.4), (3.6, 3.6, 3.4), '#f7941d', GLOSS, 24)
    m.ball((0, 0, 6.75), (.5, .5, .14), '#4d8a35')


@prop('kitchen', dist=4)
def teapot(m):
    cf = lambda V, N: np.where((np.abs(V[:, 2] - 5.4) < .5)[:, None], lin('#ffb92e'), lin('#f7f1e6'))
    m.lathe([(0, 0), (4, 0), (4.4, .6), (6.6, 4), (6.6, 7), (4.6, 10), (3.2, 10.6), (3.3, 11), (2, 12), (.8, 12.4), (.6, 13), (1.1, 13.8), (0, 14.4)], '#f7f1e6', GLOSS, 30, crease=40, colfn=cf)
    m.tube([(0, 5.4, 4), (0, 9, 5.6), (0, 10.4, 9), (0, 12, 10.6)], [1.7, 1.1, .8, .7], '#f7f1e6', GLOSS, 12, up=(1, 0, 0))
    m.tube([(0, -5.4, 8.6), (0, -9, 9.4), (0, -10.4, 6.4), (0, -8.4, 3.6), (0, -5.8, 3.4)], .7, '#ffb92e', GLOSS, 12, up=(1, 0, 0))


@prop('kitchen', dist=3)
def book(m):
    m.bx((0, 0, 1.5), (17, 24, 2.4), '#fbf1dc', b=.1)
    for u in (.2, 2.8):
        m.bx((0, 0, u), (18, 25, .4), '#2f6fb3', b=.08, var=0)
    m.bx((-8.9, 0, 1.5), (.5, 25, 3.0), '#275e99', b=.2)
    m.bx((1, 0, 3.02), (12, 17, .06), '#ffcf4a', b=.02)
    m.ball((1, 0, 3.0), (3.6, 4.6, .25), '#fff6ea')


@prop('kitchen', dist=3)
def whisk(m):
    m.cy((0, -12, 3), (0, 0, 3), 1.0, 1.0, '#2f6fb3', GLOSS, 14)
    for i in range(7):
        a = i * math.pi / 7
        c, s = math.cos(a), math.sin(a)
        t = np.linspace(0, 2 * math.pi, 22)
        r = 3.0 * np.sin(t / 2) ** 1.0 * np.sign(np.cos(t / 2))
        P = np.stack([r * c, 6.5 - 6.5 * np.cos(t / 2 * 1.0 * 1.0) * 0 + 13 * np.sin(t / 2) ** 1.5 * .5 * 2 - 6.5, 3 + r * s], 1)
        m.tube(P, .13, '#dfe6ea', METAL, 5, up=(c * .3 + .1, .2, 1))


@prop('kitchen', dist=8, rays=10)
def cabinet(m):
    """One bay of the kitchen wall behind the table."""
    m.bx((0, 0, 20), (40, 24, 40), '#4e8f8b', b=.5)
    for s in (-1, 1):
        m.bx((s * 10, 12.2, 19), (17.6, 1, 33), '#62a8a2', b=.4)
        m.bx((s * 10, 12.7, 19), (12, .8, 26), '#569a95', b=.4)
        m.ball((s * 3.4, 13.6, 24), 1.2, '#f2c14a', METAL)
    m.bx((0, 1, 41), (41, 27, 2.6), '#e9dcc6', GLOSS, b=.5)


@prop('kitchen', dist=8, rays=10, ground=None)
def window(m):
    m.bx((0, 0, 0), (70, 2, 56), '#fff6e4', b=.6)
    m.bx((0, .9, 0), (62, 1, 48), '#fff0c0', GLOW, b=.3)
    m.bx((0, 1.6, 0), (2.4, 1.4, 50), '#fff6e4', b=.3)
    m.bx((0, 1.6, 4), (64, 1.4, 2.4), '#fff6e4', b=.3)
    m.bx((0, 4, -28), (78, 10, 3), '#fff6e4', b=.6)
    for s in (-1, 1):
        for i in range(7):
            m.tube([(s * (38 - i * 2.6), 3.4, 30), (s * (39 - i * 2.2), 3.4 + (i % 2), 0), (s * (41 - i * 1.6), 3.4, -27)], [(1.7, .9), (1.6, .9), (1.9, .9)], ['#d8463c', '#fff3e0'][i % 2], MATTE, 8)


# =================================================================== FOREST
@prop('forest', dist=6, rays=12)
def gnarl(m):
    """A twisted old tree with reaching branches."""
    B = '#4a3b4d'
    t = np.linspace(0, 1, 12)
    C = np.stack([1.6 * np.sin(t * 4), 1.1 * np.sin(t * 5 + 1) - .9, 23 * t], 1)
    m.tube(C, 2.1 * (1 - t) ** .7 + .5 + 1.3 * np.exp(-t * 12), B, segs=12, tip='#6b5a72')
    for a in range(7):
        an = a * .9
        o = np.array([math.cos(an), math.sin(an), 0])
        m.tube([o * 1.2 + [0, 0, 2.6], o * 3.4 + [0, 0, .8], o * 5.6 + [math.sin(a) * 1.2, 0, .3], o * 7.4 - [0, 0, .6]], [1.0, .7, .4, .1], B, segs=7)
    g = np.random.default_rng(6)
    for i in range(9):
        k = 5 + i % 6
        an = i * 2.3
        o = C[k]
        d = np.array([math.cos(an), math.sin(an), .5])
        L = g.uniform(5, 9)
        P = [o, o + d * L * .4 + [0, 0, .5], o + d * L * .8 + [0, 0, -.4 + g.uniform(-1, 1)], o + d * L * 1.15 + [0, 0, 1.6]]
        m.tube(P, [.6, .42, .26, .05], B, segs=6)
        for q in (1, 2):
            e = unit(d + g.normal(size=3) * .8)
            m.tube([P[q], P[q] + e * 1.8, P[q] + e * 3.2 + [0, 0, .8]], [.24, .15, .03], B, segs=5)
        m.leaves(P[3], (2.6, 2.6, 1.6), 90, 1.3, '#2b4a52', '#5f9a86', 20 + i, core=.6)
    m.leaves((C[-1][0], C[-1][1], 23.6), (5, 5, 3), 260, 1.5, '#2b4a52', '#6aa58e', 40)


@prop('forest', dist=6, rays=12)
def pine(m):
    m.tube([(0, 0, 0), (0, 0, 28)], [1.3, .2], '#4d3a44', segs=8)
    g = np.random.default_rng(9)
    for i in range(9):
        u = 5 + i * 2.7
        r = 6.4 * (1 - i / 9.6)
        n = max(9, int(24 - i * 1.6))
        for k in range(n):
            a = 2 * math.pi * (k + .5 * (i % 2)) / n + g.uniform(-.08, .08)
            d = np.array([math.cos(a), math.sin(a), 0])
            o = np.array([0, 0, u + 1.8])
            m.tube([o + d * .3, o + d * r * .55 - [0, 0, .5], o + d * r * g.uniform(.9, 1.1) - [0, 0, 2.6]], [(.3, .16), (1.0 * r / 6 + .3, .12), (.06, .03)], '#24434e', LEAF, 5, '#5c9a90')


@prop('forest', dist=2.5)
def shroom(m):
    """Glowing toadstool."""
    m.tube([(0, 0, 0), (.15, 0, 1.6), (0, 0, 3.4)], [.75, .5, .6], '#e8dcec', segs=12)
    m.lathe([(.5, 3.2), (2.6, 2.7), (3.0, 3.0), (2.9, 3.6), (2.1, 4.8), (1.0, 5.5), (0, 5.7)], '#c23a7a', GLOSS, 24, crease=60,
            colfn=lambda V, N: mix(lin('#7a2a8a'), lin('#ff5fa0'), smooth(2.8, 5.6, V[:, 2])))
    m.lathe([(.55, 3.0), (2.55, 2.66)], '#7ff5e0', GLOW, 24)
    for i in range(11):
        a, b = i * 2.4, .35 + .09 * i
        n = np.array([math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b)])
        m.ball(np.array([0, 0, 3.2]) + n * [3.0, 3.0, 2.5], .22 + .1 * (i % 3), '#aefff0', GLOW, 7)


@prop('forest', dist=2)
def shroom_small(m):
    for x, y, h, r in ((0, 0, 1.6, .8), (1.1, .5, 1.0, .55), (-.8, .8, .8, .45), (.3, -.9, .7, .4)):
        m.tube([(x, y, 0), (x, y, h)], [.16, .12], '#cfeee8', segs=6)
        m.lathe([(.1, h - .1), (r, h - .15), (r * .95, h + .15), (r * .5, h + .55), (0, h + .65)], '#4fe8d0', GLOW, 12, c=(x, y, 0), crease=60, colfn=lambda V, N: mix(lin('#1f9aa8'), lin('#8dffe6'), smooth(.0, 1, N[:, 2])))


@prop('forest', dist=7, rays=14)
def log_tunnel(m):
    """Hollow trunk along f, wide enough to race through."""
    n, L, R = 30, 34, 10.5
    V, N, F, C = [], [], [], []
    k = 14
    for side in (0, 1):
        o = len(V)
        for i in range(k):
            y = -L / 2 + L * i / (k - 1)
            for j in range(n):
                a = 2 * math.pi * j / n
                rr = R + (1.5 if side == 0 else 0) + .35 * math.sin(a * 6 + y * .2) + .3 * math.sin(a * 11) + (.9 * math.sin(a * 5 + 2) if i in (0, k - 1) else 0) * .3
                yy = y + (1.2 * math.sin(a * 4) + .7 * math.sin(a * 9 + 1)) * (1 if i == k - 1 else -1 if i == 0 else 0)
                V.append((rr * math.cos(a), yy, rr * math.sin(a) + 6.4))
                N.append(np.array([math.cos(a), 0, math.sin(a)]) * (1 if side == 0 else -1))
                g = .5 + .5 * math.sin(a * 6 + y * .2)
                C.append(mix(lin('#4a3340'), lin('#7d5a55'), np.array([g]))[0] if side == 0 else mix(lin('#7a4d33'), lin('#c08550'), np.array([.5 + .5 * math.sin(a * 13 + y * .1)]))[0])
        for i in range(k - 1):
            for j in range(n):
                q = (j + 1) % n
                F.append((o + i * n + j, o + i * n + q, o + (i + 1) * n + q, o + (i + 1) * n + j))
    m.put(V, F, N, np.array(C))
    V2, F2, N2 = [], [], []
    for e, i in ((-1, 0), (1, k - 1)):
        for j in range(n):
            q = (j + 1) % n
            z = len(V2)
            V2 += [V[i * n + j], V[i * n + q], V[k * n + i * n + q], V[k * n + i * n + j]]
            N2 += [(0, e, 0)] * 4
            F2.append((z, z + 1, z + 2, z + 3))
    m.put(V2, F2, N2, lin('#d9a66b'))
    for i in range(16):  # moss and shelf mushrooms
        a, y = m.r.uniform(.5, 2.7), m.r.uniform(-15, 15)
        m.leaves((12 * math.cos(a), y, 12 * math.sin(a) + 6.4), (2.4, 2.4, .9), 40, .9, '#2e5a48', '#7fbf6a', 60 + i, core=.7)
    for s in (-1, 1):
        for i in range(5):
            m.lathe([(0, -.2), (1.2, -.1), (1.3, .15), (0, .4)], '#7ff5e0', GLOW, 12, c=(s * 10.0, -12 + i * 6, 8 + (i % 3)))


@prop('forest', dist=2)
def lantern(m):
    m.tube([(0, 0, 0), (.1, 0, 5), (.3, 0, 8.4), (1.4, 0, 9.4), (2.4, 0, 9.0)], [.4, .28, .24, .2, .14], '#3e303c', segs=8, up=(0, 1, 0))
    m.at((2.4, 0, 6.6))
    m.lathe([(0, 0), (.8, 0), (.8, .25), (0, .25)], '#2a2230', METAL, 8)
    m.ball((0, 0, 1.0), (.6, .6, .75), '#ffb347', GLOW, 10)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        m.cy((.72 * math.cos(a), .72 * math.sin(a), .1), (.72 * math.cos(a), .72 * math.sin(a), 1.9), .06, col='#2a2230', segs=5)
    m.lathe([(1.0, 1.8), (.9, 2.0), (.2, 2.5), (0, 2.5)], '#2a2230', METAL, 8)
    m.at()


@prop('forest', dist=2)
def grave(m):
    m.slab([(-1.5, 0), (1.5, 0), (1.55, 3), (1.1, 4), (0, 4.4), (-1.1, 4), (-1.55, 3)], .7, '#8f8aa3', R=rot(r=4))
    m.slab([(-.9, 1), (.9, 1), (.6, 1.6), (.8, 2.6), (.3, 2.2), (0, 2.8), (-.3, 2.2), (-.8, 2.6), (-.6, 1.6)], .8, '#6d6885', c=(0, 0, .4), R=rot(r=4))
    m.leaves((0, .6, .1), (2, 1.2, .5), 36, .7, '#2e5a48', '#6fae72', 3)


@prop('forest', dist=2, rays=10, ground=None)
def fern(m):
    for i in range(9):
        a = i * 2 * math.pi / 9
        d = np.array([math.cos(a), math.sin(a), 0])
        L = 2.2 + .5 * (i % 3)
        m.tube([(0, 0, 0), d * L * .4 + [0, 0, 1.3], d * L * .8 + [0, 0, 1.5], d * L * 1.15 + [0, 0, .7]], [(.1, .03), (.36, .03), (.3, .03), (.03, .01)], '#2c5f55', LEAF, 5, '#79c08a')


@prop('forest', dist=3)
def boulder(m):
    m.blob(lambda p: ell(p, (0, 0, 1.2), (3.4, 2.8, 2.6)) + wob(p, .9, .5), (-4.6, -4, -1), (4.6, 4, 5), .5,
           lambda V, N: mix(mix(lin('#4e4a66'), lin('#7f7a99'), smooth(-.4, .6, N[:, 2])), lin('#5f9a6a'), smooth(.55, .9, N[:, 2] + wob(V, 1, .2))))


@prop('forest', dist=2)
def jack(m):
    f = lambda p: ell(p, (0, 0, 1.6), (2.2, 2.2, 1.7)) + .14 * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5)) - .14
    m.blob(f, (-2.7, -2.7, -.5), (2.7, 2.7, 3.7), .26, lambda V, N: mix(lin('#b04a12'), lin('#ee8428'), np.abs(np.sin(np.arctan2(V[:, 1], V[:, 0]) * 5))), GLOSS)
    m.tube([(0, 0, 3), (.1, .1, 3.7), (.5, .2, 4.1)], [.32, .22, .2], '#50663a', segs=6)
    for s in (-1, 1):
        m.slab([(-.45, 0), (.45, 0), (0, .8)], .5, '#ffc04a', GLOW, (s * .8, 1.98, 1.8), rot(y=-s * 22))
    m.slab([(-1.2, .5), (-.6, .2), (-.3, .45), (0, .1), (.3, .45), (.6, .2), (1.2, .5), (.6, -.3), (-.6, -.3)], .5, '#ffc04a', GLOW, (0, 2.12, 1.0))


@prop('forest', dist=5, rays=14, ground=None)
def hut(m):
    """The witch's hut. Origin sits at the hips; the legs are separate."""
    W, L = 13, 12
    m.bx((0, 0, .4), (W + 2, L + 2, 1.0), '#4b3340', b=.2)
    for i in range(10):
        u = 1.5 + i * 1.0
        for f in (-1, 1):
            m.cy((-W / 2 - .6, f * L / 2, u), (W / 2 + .6, f * L / 2, u), .56, col=['#7c5444', '#6b463c'][i % 2], segs=7)
        for s in (-1, 1):
            m.cy((s * W / 2, -L / 2 - .6, u + .5), (s * W / 2, L / 2 + .6, u + .5), .56, col=['#6b463c', '#7c5444'][i % 2], segs=7)
    for s in (-1, 1):
        for i in range(8):
            for j in range(7):
                a = .5 + j * 1.75
                m.bx((s * (a * .62 + .4), -L / 2 - 1.2 + (i + .5) * 1.82 + .3 * (j % 2), 20.6 - a * .78), (2.3, 1.8, .34), '#4a3c5c', r=rot(r=s * 47), var=.22)
    for f in (-1, 1):
        m.slab([(-W / 2, 0), (W / 2, 0), (0, 9)], .7, '#6b463c', c=(0, f * L / 2, 11.4))
        m.lathe([(0, -.4), (1.5, -.4), (1.5, .4), (0, .4)], '#ffb83d', GLOW, 14, (0, f * (L / 2 + .2), 14.2), rot(p=90))
        m.bx((0, f * (L / 2 + .6), 14.2), (3.2, .3, .3), '#33242f')
        m.bx((0, f * (L / 2 + .6), 14.2), (.3, .3, 3.2), '#33242f')
    m.slab([(-1.7, 0), (1.7, 0), (1.7, 5), (0, 6.6), (-1.7, 5)], .6, '#33242f', c=(-1.5, L / 2 + .5, 1.2))
    m.slab([(-1.4, 0), (1.4, 0), (1.4, 4.8), (0, 6.2), (-1.4, 4.8)], .6, '#8a4f3a', c=(-1.5, L / 2 + .7, 1.2))
    m.bx((3.7, L / 2 + .5, 6), (3.4, .6, 3.6), '#33242f')
    m.bx((3.7, L / 2 + .7, 6), (2.6, .6, 2.8), '#ffb83d', GLOW)
    m.bx((3.7, L / 2 + .95, 6), (.3, .4, 3), '#33242f')
    m.tube([(4.5, -2, 14), (4.6, -2, 20), (5.6, -2, 22.4)], [1.2, 1.0, 1.1], '#6f6880', segs=8, up=(0, 1, 0))
    for f in np.linspace(-6, 6, 4):  # tail feathers, naturally
        m.tube([(f * .5, -L / 2, 6), (f * .8, -L / 2 - 4, 10), (f * 1.3, -L / 2 - 7, 9), (f * 1.5, -L / 2 - 8.6, 6)], [(.7, .2), (1.3, .2), (1.1, .2), (.1, .05)], '#6a3b66', segs=8, tip='#b0527c')


@prop('forest', dist=4, rays=14, ground=None)
def hut_leg(m):
    """One leg, origin at the hip, foot flat 22 units below."""
    m.blob(lambda p: cap(p, (0, 0, 0), (0, -4, -10), 3.2, 1.2) + .16 * np.sin(p[:, 2] * 3 + 2 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 3)), (-4.4, -7, -12.4), (4.4, 4.4, 4.4), .5,
           lambda V, N: mix(lin('#8a4a5c'), lin('#c9705f'), smooth(-9, 2, V[:, 2])))
    t = np.linspace(0, 1, 16)
    A, T = np.array([0, -4, -10.0]), np.array([0, .6, -21])
    m.tube(A + (T - A) * t[:, None], 1.05 * (1 + .12 * (np.arange(16) % 2)) * (1.1 - .3 * np.sin(math.pi * t)), '#e0a53a', GLOSS, 12)
    m.ball(T, 1.35, '#d99a30', GLOSS)
    for ang, L in ((0, 7), (36, 5.8), (-36, 5.8), (180, 3.4)):
        a = math.radians(ang)
        d = np.array([math.sin(a), math.cos(a), 0])
        q = np.linspace(0, 1, 9)
        C = T + d * L * q[:, None] + np.array([0, 0, 1]) * (.5 * np.sin(q * 6) - .25)[:, None]
        m.tube(C, 1.0 * (1 + .12 * (np.arange(9) % 2)) * (1 - .3 * q), '#e6ad42', GLOSS, 10)
        e = C[-1]
        m.tube([e, e + d * 1.2, e + d * 2.3 - [0, 0, .5]], [.66, .42, .05], '#3a2a2e', GLOSS, 8)


@prop('forest', dist=2)
def bridge_rail(m):
    """One 6-unit bay of rope rail along f."""
    m.tube([(0, -3, -1), (.06, -3, 1.6), (0, -3, 3.4)], [.36, .3, .32], '#5a4450', segs=7)
    for u in (3.0, 1.7):
        t = np.linspace(-3, 3, 7)
        m.tube(np.stack([t * 0, t, u - .5 * (1 - (t / 3) ** 2)], 1), .11, '#c6a77a', segs=6)


@prop('forest', dist=2)
def owl(m):
    m.blob(lambda p: su(ell(p, (0, 0, 1.4), (1.0, .9, 1.4)), ell(p, (0, .1, 2.7), (.95, .85, .8)), .3), (-1.4, -1.3, -.3), (1.4, 1.4, 3.8), .2, lambda V, N: mix(lin('#5b4660'), lin('#c9b3b8'), smooth(.2, .9, N[:, 1])))
    for s in (-1, 1):
        m.ball((s * .4, .82, 2.85), (.4, .2, .4), '#ffd34a', GLOW, 12)
        m.ball((s * .4, .98, 2.85), (.18, .1, .2), '#120c14', GLOSS, 8)
        m.tube([(s * .55, .2, 3.3), (s * .85, .2, 3.9)], [.22, .02], '#5b4660', segs=6)
    m.tube([(0, .9, 2.6), (0, 1.2, 2.4)], [.13, .02], '#e6a13a', segs=6)


# =================================================================== STADIUM
@prop('stadium', dist=8, rays=12)
def stand(m):
    """A 24-unit wide block of terraces facing +f, with an arcade behind."""
    S1, S2 = '#6a5a8c', '#54477a'
    m.bx((0, 0.4, 2.2), (24, 1.2, 4.4), '#a83248', b=.12)
    m.bx((0, 1.05, 3.9), (24, .3, .5), '#ffd05a', b=.05)
    for i in range(3):
        m.ball((-8 + i * 8, 1.1, 2.0), (.85, .2, 1.1), '#ffd05a')
    for i in range(8):
        m.bx((0, -2 - i * 3, 2.2 + i * 1.0), (24, 3.05, 4.4 + i * 2.0), S1 if i % 2 else S2, b=.1, var=.03)
    top = 20
    for i in range(4):
        x = -9 + i * 6
        m.bx((x - 2.4, -27.4, 12), (1.3, 3.2, 30), '#8a78ae', b=.2)
    m.bx((0, -27.4, 26.2), (24, 4.4, 2.2), '#9a88bd', b=.25)
    m.bx((0, -27.4, 14), (24, 3.6, 1.2), '#9a88bd', b=.2)
    for i in range(4):
        x = -9 + i * 6 + .6
        m.bx((x, -27.0, 6), (4.6, 1.0, 12), '#ffb45a', GLOW, b=.3)
        m.lathe([(0, -.5), (2.3, -.5), (2.3, .5), (0, .5)], '#ffb45a', GLOW, 16, (x, -27.0, 21), rot(p=90))
        m.bx((x, -27.0, 18.6), (4.6, 1.0, 4.8), '#ffb45a', GLOW, b=.1)
    for x in (-12, 0):
        m.cy((x, -27.4, 27), (x, -27.4, 34), .16, col='#c9c0dc', mat=METAL, segs=6)
        m.slab([(0, 0), (4.6, -.8), (0, -2.4)], .1, '#ff5a4a' if x else '#38c6d0', c=(x, -27.4, 34))


@prop('stadium', dist=6)
def floodlight(m):
    for s in (-1, 1):
        for f in (-1, 1):
            m.cy((s * 2.4, f * 2.4, 0), (s * 1.2, f * 1.2, 46), .34, .26, '#54506a', METAL, 6)
    for i in range(9):
        u = 2 + i * 5
        w = np.interp(u, [0, 46], [2.4, 1.2])
        for s in (-1, 1):
            m.cy((-w, s * w, u), (w * .95, s * w * .95, u + 4.4), .15, col='#54506a', mat=METAL, segs=5)
            m.cy((s * w, -w, u), (s * w * .95, w * .95, u + 4.4), .15, col='#54506a', mat=METAL, segs=5)
    m.bx((0, 1, 50), (15, 1.4, 9.4), '#2c2940', r=rot(p=-18), b=.2)
    for i in range(5):
        for j in range(3):
            o = np.array([-5.6 + i * 2.8, 1.8, 50 + (j - 1) * 2.8])
            m.lathe([(0, 0), (1.15, 0), (1.25, .5), (0, .55)], '#fff6d8', GLOW, 12, o + [0, .35 + (j - 1) * .9, 0], rot(p=-108))


@prop('stadium', dist=2)
def hurdle(m):
    for s in (-1, 1):
        m.bx((s * 3, 0, 1.05), (.34, .34, 2.1), '#fff3e0', b=.06)
        m.bx((s * 3, -.5, .15), (.4, 1.9, .3), '#fff3e0', b=.06)
    for i in range(6):
        m.bx((-2.5 + i, 0, 1.75), (1.0, .28, .7), ['#e0342b', '#fff3e0'][i % 2], b=.04, var=0)
    m.bx((0, 0, .8), (5.8, .2, .24), '#fff3e0')


@prop('stadium', dist=3)
def brazier(m):
    m.lathe([(0, 0), (2.2, 0), (2.2, .6), (1.2, 1.2), (.8, 2.4), (.8, 6), (1.2, 7), (2.9, 8.4), (3.1, 9.4), (2.7, 9.4), (2.2, 8.8), (0, 8.4)], '#c9953a', METAL, 20)
    m.lathe([(0, 9.0), (2.4, 9.0)], '#ff8a2a', GLOW, 16)


@prop('stadium', dist=6)
def rooster_statue(m):
    G = '#e0a93a'
    m.bx((0, 0, 3), (12, 16, 6), '#8a78ae', b=.4)
    m.bx((0, 0, 6.4), (10.4, 14.4, 1.0), '#a494c8', b=.3)

    def f(p):
        q = p - [0, 0, 7]
        d = ell(q, (0, -.4, 8.4), (3.6, 4.8, 3.6), pitch=.35)
        d = su(d, cap(q, (0, 2.4, 10), (0, 3.6, 15), 2.6, 1.7), 1.6)
        d = su(d, ell(q, (0, 4.0, 16.4), (1.9, 2.1, 1.9)), .8)
        d = su(d, cap(q, (0, 5.6, 16.8), (0, 8.2, 18), .75, .1), .4)
        for i in range(5):
            d = su(d, cap(q, (0, 3.9 - i * .8, 17.6), (0, 4.4 - i * 1.3, 20.2 - .35 * abs(i - 1)), .55, .25), .4)
        for s in (-1, 1):
            d = su(d, cap(q, (s * 1.7, -.4, 6), (s * 1.7, -.2, .6), 1.3, .5), .6)
            d = su(d, cap(q, (s * 1.7, -.6, .5), (s * 1.8, 2.4, .5), .55, .3), .3)
            d = su(d, ell(q, (s * 5.2, -1.6, 12.4), (3.6, 1.0, 3.9), roll=-s * .7), 1.0)
        for i in range(6):
            a = .4 + i * .32
            d = su(d, cap(q, (0, -4, 9.6), (math.sin(i * 2.2) * 1.2, -4 - 6.4 * math.cos(a), 9.6 + 7.4 * math.sin(a)), 1.0, .4), .7)
        return d
    m.blob(f, (-9.5, -12, 6.4), (9.5, 9.6, 28.6), .62, lambda V, N: mix(lin('#8a5a1e'), lin('#ffd36a'), smooth(-.7, .8, N[:, 2])), METAL)


@prop('stadium', dist=6, ground=None)
def balloon(m):
    """The golden egg balloon."""
    prof = [(1.5, -11)] + [(9.6 * math.sin(a) * (1 - .10 * (1 + math.cos(a))), -11.5 * math.cos(a) * 1.05 + .5) for a in np.linspace(.32, math.pi, 18)]
    m.lathe(prof, '#ffc53a', GLOSS, 28, crease=80, colfn=lambda V, N: np.where((np.abs(np.sin(np.arctan2(V[:, 1], V[:, 0]) * 7)) < .28)[:, None], lin('#fff0b8'), mix(lin('#e08a1a'), lin('#ffd257'), smooth(-10, 9, V[:, 2]))))
    for i in range(8):
        a = i * math.pi / 4
        m.cy((1.5 * math.cos(a), 1.5 * math.sin(a), -11), (1.8 * math.cos(a), 1.8 * math.sin(a), -16), .06, col='#6b4a35', segs=4)
    m.lathe([(0, -18.6), (1.7, -18.6), (2.0, -16.2), (2.2, -16), (1.9, -15.8), (1.6, -18)], '#a9713f', segs=14)


@prop('stadium', dist=3, rays=12)
def fan(m):
    """A tiny spectator. White so the game can tint each one."""
    m.blob(lambda p: su(ell(p, (0, -.05, .55), (.42, .48, .5)), ell(p, (0, .12, 1.08), (.3, .3, .32)), .2), (-.6, -.7, -.05), (.6, .6, 1.5), .15, '#ffffff')
    m.tube([(0, .36, 1.08), (0, .62, 1.02)], [.1, .01], '#f7a52b', segs=5)
    m.ball((0, .06, 1.42), (.05, .2, .13), '#e0342b', segs=6)
    for s in (-1, 1):
        m.ball((s * .15, .36, 1.16), (.05, .04, .07), '#1a1216', segs=5)
        m.ball((s * .42, -.05, .62), (.1, .3, .24), '#e9e2e0', segs=6)


@prop('stadium', dist=6)
def pillar(m):
    m.bx((0, 0, 1), (6, 6, 2), '#9a88bd', b=.3)
    m.lathe([(2.4, 2), (2.6, 2.4), (2.1, 3), (1.9, 20), (2.1, 21), (2.7, 21.6), (0, 21.6)], '#8a78ae', segs=16)
    m.bx((0, 0, 22.4), (6, 6, 1.6), '#9a88bd', b=.3)


@prop('stadium', dist=3, ground=None, rays=10)
def cloud(m):
    f = lambda p: su(su(ell(p, (0, 0, 0), (9, 6, 3.4)), ell(p, (6, 1, .6), (6, 4.6, 3)), 2), su(ell(p, (-6.4, -1, .3), (5.6, 4.4, 2.8)), ell(p, (1, 0, 3), (5, 4.4, 3.4)), 2), 2) + wob(p, .7, .3)
    m.blob(f, (-14, -8, -4.5), (14, 8, 8), .95, lambda V, N: mix(lin('#8f7fc4'), lin('#ffe2d2'), smooth(-.7, .8, N[:, 2])))


@prop('stadium', dist=5)
def bigscreen(m):
    m.bx((0, 0, 0), (30, 2, 17), '#2c2940', b=.4)
    m.bx((0, 1.1, 0), (27.6, .3, 14.6), '#3fd0ff', GLOW, b=.1)
    for s in (-1, 1):
        m.bx((s * 11, -.4, -16), (1.4, 1.4, 20), '#54506a', METAL)


# =================================================================== ITEMS
def egg_prof(r, h, n=14, a0=0.0, a1=math.pi):
    return [(r * math.sin(a) * (1 - .13 * (1 - math.cos(a)) * .9), h * (1 - math.cos(a)) * .5) for a in np.linspace(a0, a1, n)]


@prop('items', dist=.6, ground=None)
def crate_egg(m):
    """Mystery egg."""
    def cf(V, N):
        a = np.arctan2(V[:, 1], V[:, 0])
        z = (V[:, 2] * 3.2 + .35 * np.abs(((a / math.pi * 5) % 2) - 1)) % 1.4
        k = (np.floor((V[:, 2] * 3.2 + .35 * np.abs(((a / math.pi * 5) % 2) - 1)) / 1.4) % 3).astype(int)
        return np.array([lin('#ff5f9e'), lin('#ffd23f'), lin('#2fc4c9')])[k]
    m.lathe(egg_prof(.78, 2.0, 26), '#fff', GLOSS, 30, crease=80, colfn=cf)


@prop('items', dist=.5, ground=None)
def pepper(m):
    m.tube([(0, 0, 1.35), (0, .02, 1.1), (.02, .06, .7), (.0, .2, .3), (0, .46, .02)], [.2, .32, .28, .17, .02], '#e8231c', GLOSS, 14, tip='#ff7a1c', up=(1, 0, 0))
    m.tube([(0, 0, 1.3), (0, -.03, 1.5), (0, -.16, 1.72)], [.17, .07, .06], '#4d9a35', GLOSS, 8, up=(1, 0, 0))
    for i in range(5):
        a = i * 1.26
        m.tube([(0, 0, 1.4), (.18 * math.cos(a), .18 * math.sin(a), 1.4), (.33 * math.cos(a), .33 * math.sin(a), 1.2)], [(.04, .03), (.1, .03), (.01, .01)], '#4d9a35', segs=5)


@prop('items', dist=.5, ground=None)
def fried(m):
    f = lambda p: ell(p, (0, 0, .06), (.95, .88, .13)) + .06 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5 + 1) * smooth(.3, .9, np.hypot(p[:, 0], p[:, 1]))
    m.blob(f, (-1.2, -1.2, -.15), (1.2, 1.2, .35), .075, lambda V, N: mix(lin('#ffffff'), lin('#d9943a'), smooth(.78, .95, np.hypot(V[:, 0], V[:, 1]) + wob(V, 8, .06)) * .7), GLOSS)
    m.ball((.05, .02, .16), (.38, .38, .24), '#ffa910', GLOSS, 18)


@prop('items', dist=.5, ground=None)
def bowling(m):
    m.lathe([(r, z - .7) for r, z in egg_prof(.6, 1.5, 22)], '#fff', GLOSS, 26, crease=80,
            colfn=lambda V, N: np.where((np.abs(V[:, 2] - .02) < .2)[:, None], lin('#e0342b'), np.where((np.abs(V[:, 2] - .02) < .28)[:, None], lin('#241d2c'), lin('#fffaf0'))))


@prop('items', dist=.4, ground=None)
def shell_top(m):
    zig(m, True)


@prop('items', dist=.4, ground=None)
def shell_bottom(m):
    zig(m, False)


def zig(m, top):
    """Half an eggshell with a cracked edge, origin at the crack."""
    n, k = 28, 8
    for inner in (0, 1):
        V, N, C = [], [], []
        for i in range(k):
            for j in range(n):
                a = 2 * math.pi * j / n
                edge = (.13 if j % 2 else -.05) + .05 * math.sin(j * 2.3)
                t = i / (k - 1)
                ph = t * math.pi / 2
                r, z = .98 * math.cos(ph), (1.25 if top else 1.0) * math.sin(ph)
                z = z * (1 if top else -1) + edge * (1 - t) ** 3
                s = 1 - .06 * inner
                V.append((r * s * math.cos(a), r * s * math.sin(a), z * s))
                N.append(unit(np.array([r * math.cos(a), r * math.sin(a), z * .7])) * (-1 if inner else 1))
                C.append(lin('#fff4e2') if not inner else lin('#e8c9a8'))
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
        m.put(V, F, N, np.array(C), GLOSS)


@prop('items', dist=.4, ground=None)
def horn(m):
    m.at((0, 0, .9), rot(p=20))
    m.lathe([(.12, -.7), (.16, -.66), (.17, -.1), (.26, .2), (.72, .8), (.78, .84), (.68, .8), (.22, .2), (0, .1)], '#ffc53a', METAL, 22, R=rot(p=-90), crease=50)
    m.lathe([(0, -.9), (.2, -.9), (.22, -.7), (.12, -.66)], '#e0342b', GLOSS, 14, R=rot(p=-90))
    m.tube([(0, -.4, -.1), (0, -.3, -.5), (0, .05, -.5), (0, .12, -.15)], .07, '#e0342b', GLOSS, 8, up=(1, 0, 0))
    m.at()


@prop('items', dist=.6, ground=None)
def golden(m):
    m.lathe(egg_prof(.62, 1.6, 24), '#ffc22e', METAL, 30, crease=80, colfn=lambda V, N: mix(lin('#ff9d14'), lin('#ffe27a'), smooth(.1, 1.5, V[:, 2])))


@prop('items', dist=.3, ground=None)
def kernel(m):
    m.blob(lambda p: su(ell(p, (0, 0, .62), (.40, .24, .34)), ell(p, (0, 0, .24), (.19, .17, .26)), .2), (-.6, -.4, -.12), (.6, .4, 1.1), .1, lambda V, N: mix(lin('#fff0b8'), lin('#ffbf1f'), smooth(.1, .5, V[:, 2])), GLOSS)


FOX = '#e8641e'


def foxcol(V, N):
    return mix(lin(FOX), lin('#c94a14'), smooth(.2, 1, N[:, 2]) * .4)


@prop('items', dist=.8, ground=None)
def fox_body(m):
    f = lambda p: su(ell(p, (0, -.1, 0), (.42, 1.05, .46)), cap(p, (0, .5, .1), (0, 1.0, .45), .4, .3), .25)
    m.blob(f, (-.7, -1.4, -.7), (.7, 1.5, 1.0), .13, lambda V, N: mix(foxcol(V, N), lin('#fff0de'), smooth(.0, -.7, N[:, 2]) + smooth(.6, .95, N[:, 1]) * .9))


@prop('items', dist=.6, ground=None)
def fox_head(m):
    f = lambda p: su(su(ell(p, (0, .1, .05), (.44, .4, .38)), cap(p, (0, .4, -.05), (0, .95, -.14), .2, .08), .22), np.minimum(*(cap(p, (s * .26, 0, .3), (s * .4, -.05, .85), .16, .03) for s in (-1, 1))), .08)
    m.blob(f, (-.7, -.5, -.5), (.7, 1.2, 1.0), .085, lambda V, N: mix(mix(foxcol(V, N), lin('#fff0de'), smooth(-.02, -.16, V[:, 2])), lin('#2a1a1c'), smooth(.6, .78, V[:, 2])))
    m.ball((0, 1.04, -.12), (.09, .07, .08), '#1a1014', GLOSS, 10)
    for s in (-1, 1):
        m.ball((s * .2, .42, .16), (.09, .07, .1), '#ffe14a', GLOW, 10)
        m.ball((s * .19, .48, .16), (.035, .04, .08), '#120a0c', GLOSS, 6)
        m.tube([(s * .08, .45, .28), (s * .3, .38, .36)], .04, '#2a1a1c', segs=5)


@prop('items', dist=.6, ground=None)
def fox_leg(m):
    m.blob(lambda p: su(cap(p, (0, 0, 0), (0, -.04, -.5), .17, .1), cap(p, (0, -.04, -.5), (0, .08, -.86), .1, .1), .06), (-.3, -.35, -1.05), (.3, .35, .3), .075, lambda V, N: mix(foxcol(V, N), lin('#2a1a1c'), smooth(-.4, -.55, V[:, 2])))


@prop('items', dist=.6, ground=None)
def fox_tail(m):
    m.blob(lambda p: su(ell(p, (0, -.75, .1), (.3, .75, .3)), cap(p, (0, 0, 0), (0, -.4, .05), .12, .2), .2), (-.5, -1.7, -.4), (.5, .3, .6), .1, lambda V, N: mix(foxcol(V, N), lin('#fff6ea'), smooth(-1.0, -1.18, V[:, 1])))


@prop('items', dist=.4, ground=None)
def chick(m):
    m.blob(lambda p: su(ell(p, (0, -.02, .4), (.34, .38, .32)), ell(p, (0, .12, .78), (.27, .27, .26)), .14), (-.5, -.6, 0), (.5, .6, 1.15), .075, lambda V, N: mix(lin('#ffc22e'), lin('#ffe57a'), smooth(-.3, .8, N[:, 2])))
    m.tube([(0, .36, .77), (0, .54, .73)], [.08, .01], '#ff7a1c', GLOSS, 8)
    for s in (-1, 1):
        m.ball((s * .14, .34, .86), (.055, .04, .075), '#1a1014', GLOSS, 8)
        m.tube([(s * .05, .37, .93), (s * .21, .32, 1.0)], .025, '#a0520e', segs=5)
        m.ball((s * .34, -.05, .44), (.08, .24, .15), '#ffb51f', segs=8)
        m.tube([(s * .12, 0, .14), (s * .12, 0, 0)], .035, '#ff7a1c', segs=5)


@prop('items', dist=2)
def trophy(m):
    G = '#ffc53a'
    m.bx((0, 0, .3), (2.6, 2.6, .6), '#5b2331', GLOSS, b=.1)
    m.bx((0, 0, .8), (2.1, 2.1, .5), '#75303f', GLOSS, b=.1)
    m.lathe([(0, 1.0), (.85, 1.0), (.85, 1.15), (.3, 1.5), (.24, 2.1), (.4, 2.3), (1.3, 2.9), (1.55, 3.6), (1.65, 3.65), (1.6, 3.8), (1.4, 3.7), (0, 3.4)], G, METAL, 30)
    m.lathe([(r, z + 3.2) for r, z in egg_prof(1.0, 2.6, 24)], G, METAL, 30, crease=80, colfn=lambda V, N: mix(lin('#ff9d14'), lin('#ffe58a'), smooth(3.2, 5.6, V[:, 2])))
    for s in (-1, 1):
        for i in range(5):
            a = math.radians(12 + i * 17)
            o = np.array([s * 1.35, 0, 3.0 + i * .08])
            d = np.array([s * math.cos(a), 0, math.sin(a)])
            L = 1.7 + .22 * i
            m.tube([o, o + d * L * .4 + [0, 0, -.1], o + d * L * .8, o + d * L + [0, 0, .14]], [(.12, .06), (.2, .06), (.17, .05), (.02, .02)], G, METAL, 7, up=(0, 1, 0))


# =================================================================== TITLE
def title_objects(mats):
    # tools/build-art.mjs unpacks the web font to this file first
    ttf = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'title.ttf')
    font = bpy.data.fonts.load(ttf)
    obs = []
    for line, size, u in (('GO', 5.4, 4.0), ('CHICKEN!', 4.2, 0)):
        x = 0
        letters = []
        for ch in line:
            cu = bpy.data.curves.new('t', 'FONT')
            cu.body, cu.font, cu.size = ch, font, size
            cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = .6, .035, 1, 6
            o = bpy.data.objects.new('t', cu)
            bpy.context.scene.collection.objects.link(o)
            bpy.context.view_layer.update()
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            # a fat ink copy sits behind the face, like cut-out card on a fairground sign
            cu.offset, cu.extrude, cu.bevel_depth = size * .045, .62, .05
            bpy.context.view_layer.update()
            bk = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            a0, b0 = (np.array([v.co for v in q.vertices]) for q in (me, bk))
            # hold every point to a mitre limit, or sharp corners grow spikes
            near = a0[np.linalg.norm(b0[:, None, :2] - a0[None, :, :2], axis=2).argmin(1), :2]
            dv = b0[:, :2] - near
            b0[:, :2] = near + dv * np.minimum(1, size * .062 / np.maximum(np.linalg.norm(dv, axis=1), 1e-6))[:, None]
            bk.vertices.foreach_set('co', b0.ravel())
            bk.transform(Matrix.Translation((0, -size * .012, -.42)))
            nf = len(me.vertices)
            bm = bmesh.new()
            bm.from_mesh(me)
            bm.from_mesh(bk)
            bm.to_mesh(me)
            bm.free()
            bpy.data.objects.remove(o)
            V = np.array([v.co for v in me.vertices])
            w0, w1 = V[:, 0].min(), V[:, 0].max()
            letters.append((ch, me, V, w0, w1, x, nf))
            x += (w1 - w0) - size * .012
        W = x + size * .012
        for i, (ch, me, V, w0, w1, x0, nf) in enumerate(letters):
            cx = (w0 + w1) / 2
            P = np.stack([V[:, 0] - cx, V[:, 1], V[:, 2]], 1)
            C = np.zeros((len(P), 4))
            C[:, 3] = 1
            front = (P[:, 2] > .5) & (np.arange(len(P)) < nf)
            side = np.arange(len(P)) < nf
            g = mix(lin('#ffa416'), lin('#fff2a6'), smooth(size * .1, size * .62, P[:, 1])) if line == 'CHICKEN!' else mix(lin('#d3182a'), lin('#ff6a3d'), smooth(size * .1, size * .66, P[:, 1]))
            C[:, :3] = np.where(front[:, None], g, np.where(side[:, None], lin('#c2561a') if line == 'CHICKEN!' else lin('#8a1022'), lin('#231038')))
            a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', C.ravel())
            me.color_attributes.active_color = a
            # stand the text up facing +f and set its spot
            me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).ravel())
            me.materials.clear()
            me.materials.append(mats[GLOSS])
            ob = bpy.data.objects.new(f'letter_{0 if line == "GO" else 1}_{i}_{"bang" if ch == "!" else ch}', me)
            bx_ = x0 + (w1 - w0) / 2 - W / 2
            ob.location = (bx_, 0, u)
            bpy.context.scene.collection.objects.link(ob)
            obs.append(ob)
    return obs


def mats():
    return [material('matte', .86), material('gloss', .32), material('metal', .28, .9), material('glow', .6, emit=1.0), material('leaf', .8)]


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    group, out = args[0], args[1]
    reset()
    M = mats()
    obs, x, row, y = [], 0, 0, 0
    if group == 'title':
        obs = title_objects(M)
    else:
        only = args[3].split(',') if len(args) > 3 else None
        for name, fn, ao in SETS[group]:
            if only and name not in only:
                continue
            p = Prop()
            fn(p)
            p.ao(**ao)
            obs.append(p.build(name, M))
    print('TRIS', group, {o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in obs})
    if len(args) <= 3:
        export(out, obs)
    if len(args) > 2:
        h, xs = 0, 0
        if group != 'title':
            for i, o in enumerate(obs):  # line everything up, scaled to a common size, for a look
                bb = np.array([v.co for v in o.data.vertices])
                s = 2.4 / np.ptp(bb, 0).max()
                c = (bb.min(0) + bb.max(0)) / 2
                o.scale = (s, s, s)
                o.location = ((i % 6 - 2.5) * -2.9 - c[0] * s, (i // 6) * 3.2 * 0 - c[1] * s, -(i // 6) * 2.9 - c[2] * s)
            n = (len(obs) - 1) // 6
            render(args[2], (4, 26, 7 - n * 1.45), (0, 0, -n * 1.45), (1500, int(1500 * (n + 1.15) * 2.9 / 17.6)), 54, 24)
        else:
            render(args[2], (5, 32, 6), (0, 0, 3.6), (1200, 600), 50, 32)
