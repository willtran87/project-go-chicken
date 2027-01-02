"""Costumes, brasswork and fitted animations for Lucky, Tock, Dottie and The Great Houdini."""

from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector
import chickens as ch
from lib import Mesh, unit, smooth, lin, loft, material, mix, dome, split_flat
from math import sin, cos, pi, tau

A = np.asarray
X, Y, Z = np.eye(3)
FUR, SKIN, EYE, CLOTH, METAL, PAINT, GLOW = range(7)
navy, cream, gold, brass, red = '#191b32', '#fff5d9', '#ffbd3d', '#d67c26', '#e31b31'
spec = {
    'lucky': dict(
        hip=0.615,
        body=(0.32, 0.43, 0.325),
        neck=0.16,
        head_r=0.219,
        eye_r=0.091,
        lid=-5,
        brow=18,
        iris='#ff8b18',
        comb=None,
        wattle=0.76,
        scarf='scarf',
        wing_len=0.35,
        gait=dict(S=0.35, lift=0.3, waddle=6),
        col=dict(
            body='#1f2635',
            belly='#344257',
            head='#242738',
            hackle='#27374a',
            wing='#273d56',
            tip='#13152b',
            tail='#184660',
            tail2='#111322',
            comb='#e12634',
            beak='#ffb52d',
            leg='#e88d26',
            scarf='#de1127',
        ),
    ),
    'tock': dict(
        hip=0.49,
        body=(0.345, 0.357, 0.312),
        neck=0.155,
        head_r=0.229,
        eye_r=0.094,
        eye_az=37,
        iris_az=20,
        beak_s=0.77,
        iris='#08a3aa',
        lid=-24,
        brow=-3,
        hip_w=0.135,
        shin_r=0.032,
        wing_len=0.28,
        gait=dict(S=0.22, lift=0.22, bounce=0.04, waddle=10, pump=6),
        col=dict(head='#ac5327', beak='#f37a1d', leg='#993e26'),
    ),
    'dottie': dict(
        hip=0.57,
        body=(0.427, 0.488, 0.397),
        chest=(0.382, 0.313, 0.363),
        rump=(0.26, 0.294, 0.22),
        neck=0.155,
        neck_r=(0.253, 0.202),
        head_r=0.23,
        eye_r=0.088,
        eye_az=37,
        beak_s=0.86,
        hip_w=0.19,
        shin_r=0.045,
        wing_len=0.38,
        comb='small',
        comb_s=0.74,
        wattle=0.49,
        scarf=None,
        tail='fan',
        lid=-10,
        brow=5,
        iris='#654132',
        blush='#ff9488',
        gait=dict(S=0.3, waddle=14, lift=0.23),
        col=dict(
            body='#9da5b1',
            belly='#eae8dc',
            head='#d3d5d2',
            hackle='#c1c7c9',
            wing='#747f92',
            tip='#3a4256',
            tail='#495164',
            tail2='#263042',
            comb='#e32937',
            beak='#ffac26',
            leg='#eb9924',
        ),
    ),
    'houdini': dict(
        hip=0.605,
        body=(0.305, 0.406, 0.312),
        chest=(0.28, 0.25, 0.287),
        neck=0.208,
        head_r=0.208,
        hip_w=0.135,
        eye_r=0.086,
        beak_s=0.91,
        eye_az=38,
        iris='#64dcca',
        lid=-5,
        brow=2,
        comb=None,
        wattle=0.6,
        scarf=None,
        wing_len=0.335,
        gait=dict(S=0.325, waddle=12, lift=0.31, pump=10),
        col=dict(
            body='#1f2750',
            belly='#344779',
            head='#252a55',
            hackle='#334574',
            wing='#202044',
            tip='#f8f5ff',
            tail='#5839aa',
            tail2='#15233e',
            comb='#e6416b',
            beak='#ffb441',
            leg='#ce7026',
        ),
    ),
}


def matcol(k):
    return lin(k) if isinstance(k, str) else k


def geo(v, f, color, b='chest', mat=PAINT, n=None):
    m.add(A(v), f, n, matcol(color), {b: 1} if isinstance(b, str) else b, mat)


def frame(n, u=Z):
    n = unit(n)
    if abs(n @ u) > 0.998:
        u = -Y
    x = unit(np.cross(n, u))
    return x, np.cross(x, n), n


def ball(p, r, color, b='chest', mat=PAINT, axis=Z, up=Y, n=20):
    x, y, z = frame(axis, up)
    r = np.broadcast_to(r, 3)
    v, f, norm = dome([0, 0, 0], Z, Y, 1, 0.001, pi - 0.001, max(7, n // 2 + 1), n)
    M = A([x, y, z])
    geo(p + (v * r) @ M, f, color, b, mat, unit((norm / r) @ M))


def tube(pts, r, color, b='chest', mat=PAINT, n=10, up=Z, closed=False):
    if closed and np.linalg.norm(pts[0] - pts[-1]) < 0.00001:
        C = A(pts[:-1])
        count = len(C)
        tang = unit(np.roll(C, -1, axis=0) - np.roll(C, 1, axis=0))
        U = unit(np.cross(tang, up))
        V = np.cross(U, tang)
        q = np.arange(n) * tau / n
        normals = U[:, None, :] * np.cos(q)[None, :, None] + V[:, None, :] * np.sin(q)[None, :, None]
        v = C[:, None, :] + r * normals
        f = [
            (j * n + i, j * n + (i + 1) % n, ((j + 1) % count) * n + (i + 1) % n, ((j + 1) % count) * n + i)
            for j in range(count)
            for i in range(n)
        ]
        geo(v.reshape(-1, 3), f, color, b, mat, normals.reshape(-1, 3))
        return
    v, f = loft(pts, r, n, up=up, cap_ends=not closed)
    geo(v, f, color, b, mat)


def ring(p, axis, r, w, color, b='chest', mat=METAL, n=40, up=Z):
    x, y, z = frame(axis, up)
    rx, ry = np.broadcast_to(r, 2)
    q = np.linspace(0, tau, n + 1)
    C = p + rx * np.cos(q[:, None]) * x + ry * np.sin(q[:, None]) * y
    tube(C, w, color, b, mat, 10, z, True)


def lathe(p, axis, profile, color, b='chest', mat=PAINT, n=40, up=Z):
    x, y, z = frame(axis, up)
    v, f = loft([p + z * h for h, r in profile], [r for h, r in profile], n, up=y)
    geo(v, f, color, b, mat)


def disc(p, axis, r, thick, color, b='chest', mat=PAINT, n=36):
    h = thick / 2
    lathe(p, axis, [(-h, r * 0.92), (-h * 0.75, r), (0.72 * h, r), (h, 0.92 * r)], color, b, mat, n)


def patch(fn, us, vs, color, b='chest', mat=CLOTH, flip=False):
    v = A([fn(u, t) for t in vs for u in us])
    f = []
    n = len(us)
    for j in range(len(vs) - 1):
        for i in range(n - 1):
            a = j * n + i
            q = (a, a + 1, a + n + 1, a + n)
            f.append(q[::-1] if flip else q)
    geo(v, f, color, b, mat)


def badge(p, axis, points, thick, color, b='chest', mat=PAINT, up=Z):
    x, y, z = frame(axis, up)
    ring = A([p + x * a + y * c for a, c in points])
    n = len(points)
    v = np.vstack([ring + z * thick / 2, ring - z * thick / 2, [p + z * thick / 2, p - z * thick / 2]])
    f = []
    for i in range(n):
        j = (i + 1) % n
        f.extend([(j, i, 2 * n), (i + n, j + n, 2 * n + 1), (i, j, j + n, i + n)])
    v, f = split_flat(v, f)
    geo(v, f, color, b, mat)


def star(p, axis, r, color, b='chest', k=5, up=Z, mat=METAL):
    badge(
        p,
        axis,
        [(cos(a) * r * q, sin(a) * r * q) for i in range(k * 2) for a, q in [(pi / 2 + pi * i / k, 0.48 if i % 2 else 1)]],
        0.006,
        color,
        b,
        mat,
        up,
    )


def lettering(p, axis, word, width, color, b='chest', up=Z, font='arialbd.ttf', depth=0.003):
    x, y, z = frame(axis, up)
    cu = bpy.data.curves.new('mark', 'FONT')
    cu.body = word
    path = Path('C:/Windows/Fonts') / font
    if path.exists():
        cu.font = bpy.data.fonts.load(str(path), check_existing=True)
    cu.resolution_u = 6
    cu.extrude = depth
    cu.space_character = 1.0
    ob = bpy.data.objects.new('mark', cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = ob.to_mesh()
    V = A([tuple(v.co) for v in me.vertices])
    V -= (V.max(axis=0) + V.min(axis=0)) * 0.5
    scale = width / np.ptp(V[:, 0])
    V[:, :2] *= scale
    verts = p + V @ A([x, y, z])
    F = [tuple(reversed(f.vertices[:])) for f in me.polygons]
    v, f = split_flat(verts, F)
    geo(v, f, color, b, CLOTH)
    ob.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.curves.remove(cu)


def plume(pts, r, color, b='head', mat=FUR, up=Y):
    t = np.linspace(0, 1, 12)[:, None]
    a, d, e = A(pts)
    v, f = loft(
        a * (1 - t) ** 2 + 2 * d * t * (1 - t) + e * t * t,
        [(r * (0.03 + sin(pi * (0.04 + 0.95 * h)) ** 0.67), r * 0.26) for h in t[:, 0]],
        12,
        up=up,
    )
    g = ch.per_ring(t[:, 0], v, (0, 1))
    geo(v, f, mix(lin(color[0]), lin(color[1]), g**1.3), b, mat)


def ribbon(pts, r, color, b='chest', mat=CLOTH):
    pts = A(pts)
    q = np.linspace(0, 1, 21)[:, None]
    tube((1 - q) ** 2 * pts[0] + 2 * q * (1 - q) * pts[1] + q * q * pts[2], r, color, b, mat)


def drape(u, t, wizard):
    # A continuous shoulder cape. The hem finishes across the back,
    # ahead of the tail, and flares down on either side over the flanks.
    width = 0.17 + (0.196 if wizard else 0.181) * t**2
    y = 0.025 - 0.389 * t - (0.047 - 0.012 * t) * u * u
    if wizard:
        y += 0.06 * (1 - smooth(0, 0.41, t)) * u * u
    z = 1.016 - 0.084 * t * t + 0.019 * np.sin(pi * t) - (0.067 + 0.148 * t**1.65) * u * u
    z += (0.004 + 0.017 * t) * np.cos(4 * pi * u) * t
    if not wizard:
        z -= 0.052 - 0.043 * smooth(0.54, 1, t)
    return u * width, y, z


def cape(wizard=False):
    def cloth(u, t):
        return A(drape(u, t, wizard))

    color = '#51229a' if wizard else '#d91229'
    hem = '#ef2790' if wizard else '#ff742c'
    us = np.linspace(-1, 1, 65)
    ts = np.linspace(0, 1, 25)
    patch(cloth, us, ts, color, flip=True)
    if wizard:
        from mathutils.bvhtree import BVHTree

        panel = m.V[-1]
        quads = [
            (j, j + 1, j + 1 + len(us), j + len(us)) for j in range(len(panel) - len(us)) if j % len(us) != len(us) - 1
        ]
        fabric = BVHTree.FromPolygons(panel.tolist(), quads)
    for t in (1, 0.895):
        tube([cloth(u, t) for u in us], 0.013 if t == 1 else 0.006, hem if t == 1 else gold, mat=CLOTH)
    for u in (-1, 1):
        tube([cloth(u, t) for t in ts], 0.011, hem, mat=CLOTH)
    if wizard:
        # Seat the little gold stars on the actual folds. The base of
        # each point meets the cloth, even across a change of slope.
        for s in (-1, 1):
            for i, (u, t, r) in enumerate(
                [(0.77, 0.74, 0.031), (0.40, 0.776, 0.021), (0.56, 0.504, 0.026), (0.15, 0.585, 0.031)]
            ):
                u *= s
                a = cloth(u, t)
                n = unit(np.cross(cloth(u, t + 0.001) - a, cloth(u + 0.001, t) - a))
                star(a, n, r, '#ffdc72', 'chest', 4 if i % 2 else 5)
                for v in m.V[-1]:
                    surface = fabric.ray_cast(Vector(v + 0.05 * n), Vector(-n), 0.1)[0]
                    assert surface is not None
                    v[:] = A(surface) + n * (0.004 if (v - a) @ n > 0 else -0.0005)
    # The tail grows from the original feathered rump. Its pivot and
    # animation stay on the hips, independent of the shoulder garment.
    root = B['tail1'][0].copy() - 0.04 * Z - 0.018 * Y
    return fit_tail(root, 0.87, 'hips', -0.155)


"""Costume fitting specific to these four proposals."""


def size_for_costume():
    c['sh'][0] += dict(lucky=0.068, houdini=0.058, dottie=0.071, tock=0)[name]
    # The mechanical bird needs more neck travel above the brass bezel.
    c['neck'] += dict(tock=0.113, lucky=0.068, houdini=0.058, dottie=0.082)[name]
    c['nb'][2] = c['na'][2] + c['neck']
    c['hc'][2] = c['nb'][2] + c['head_r'] * 0.42
    if name == 'lucky':
        c['scarf'] = None
        c['wattle'] = 0.68
    if name == 'dottie':
        c['wing_len'] = 0.344


def fit_tail(root, scale, parent, angle=0.0):
    old = B['tail1'][0].copy()
    first, last = m.tail_start, m.legs_start
    rotation = A([[1, 0, 0], [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]])

    def place(p):
        return root + ((p - old) @ rotation) * scale

    m.V[0][first:last] = place(m.V[0][first:last])
    m.N[0][first:last] = m.N[0][first:last] @ rotation
    for i in range(1, 4):
        b = 'tail' + str(i)
        h, t, p = B[b]
        B[b] = (place(h), place(t), parent if i == 1 else p)
    return root, old


def undercoat():
    if name == 'tock':
        return
    end = m.body_end
    v = m.V[0][:end]
    w = m.W[0][:end]

    def bind(bone, alpha):
        w[:] *= 1 - alpha[:, None]
        w[:, m.bones.index(bone)] += alpha

    x, y, z = v.T
    # The surrounding plumage holds its shape as the long feathers fan out.
    h = m.bones.index('hips')
    t = m.bones.index('tail1')
    w[:, h] += w[:, t]
    w[:, t] = 0
    if name == 'dottie':
        # Keep the inner thigh feathers clear of the low side of the sash as
        # the knee swings forward. The shin and foot keep their full width.
        leg = m.V[0][m.legs_start :]
        upper = smooth(0.23, 0.365, leg[:, 2])
        leg[:, 0] -= 0.76 * upper * np.sign(leg[:, 0]) * np.maximum(abs(leg[:, 0]) - 0.184, 0)
        fit_sash(v, bind)
        return
    # Fit the concealed back plumage below the drape. The body still
    # moves with the hips below the coat hem.
    back = smooth(-0.55, -0.457, y)
    bind('chest', back * smooth(0.56, 0.75, z) * smooth(1.10, 0.93, z))
    z -= 0.064 * smooth(0.08, -0.22, y) * smooth(0.68, 0.97, z)
    # Follow the same contour as the short cape, including its pleats.
    # Project the back onto the cloth in plan view, then comb down only
    # the tips under that footprint. The lower rump still follows the hips.
    wizard = name == 'houdini'
    t = np.clip((0.025 - y) / 0.389, 0, 1)
    for _ in range(5):
        u = np.clip(x / drape(1, t, wizard)[0], -1.08, 1.08)
        t = np.clip(t + (drape(u, t, wizard)[1] - y) / 0.389, 0, 1)
    width = drape(1, t, wizard)[0]
    footprint = back * smooth(0.025, -0.098, y) * smooth(width + 0.079, width + 0.019, abs(x))
    top = drape(u, t, wizard)[2]
    depth = np.maximum(z - top + 0.076 + 0.024 * smooth(0.77, 0.97, t), 0)
    z -= footprint * (depth - depth / (1 + depth / 0.055))
    bind('chest', footprint * smooth(0.497, 0.666, z))
    bind('hips', 1 - back)
    if name == 'lucky':
        v[:, 1] -= 0.04 * smooth(0.295, 0.408, y) * smooth(0.56, 0.685, z) * smooth(1.126, 0.984, z)
        # Shape a recess to the exact height and slope of the two scarf folds.
        r = v[:, :2] - [0, 0.186]
        reach = np.linalg.norm(r, axis=1)
        facing = unit(r)[:, 1]
        dz = z - (0.922 - 0.048 * facing)
        belt = smooth(-0.125, -0.052, dz) * smooth(0.11, 0.048, dz)
        v[:, :2] -= unit(r) * (belt * np.maximum(reach - 0.218, 0))[:, None]
        bind('chest', smooth(-0.145, -0.081, dz) * smooth(0.122, 0.048, dz))
    else:
        # The bib has its own turned-in seam. Leave the natural volume of
        # the breast intact, compressing only feather tips behind the cloth.
        edge = 0.065 + 0.109 * np.clip((z - 0.558) / 0.39, 0, 1)
        coverage = smooth(0.12, 0.20, y) * smooth(0.462, 0.511, z) * smooth(1.054, 0.968, z)
        coverage *= smooth(edge + 0.092, edge + 0.031, abs(x))
        depth = np.maximum(y - shirt_front(x, z) + 0.069, 0)
        v[:, 1] -= coverage * (depth - depth / (1 + depth / 0.06))
        bind('chest', coverage)
        # Keep a soft roll of feathers above and below the collar, with a
        # narrow seat for its upper piping when Houdini turns his head.
        r = (v[:, :2] - [0, 0.169]) / [1, 0.918]
        n = unit(r)
        dz = z - (0.985 - 0.053 * n[:, 1])
        seat = smooth(-0.127, -0.067, dz) * smooth(0.083, 0.025, dz)
        radius = np.linalg.norm(r, axis=1)
        depth = np.maximum(radius - 0.18, 0)
        v[:, :2] -= n * [1, 0.918] * (seat * (depth - depth / (1 + depth / 0.041)))[:, None]
        bind('chest', seat)
    # Tuck under the fitted cap and move the covered crown with the skull.
    bind('head', smooth(c['hc'][2] - 0.1, c['hc'][2] + 0.004, z))
    if name == 'houdini':
        ax = unit([0.30, -0.13, 1])
        v[:] -= np.maximum((v - c['hc']) @ ax - 0.143, 0)[:, None] * ax
    else:
        q = v - c['hc']
        r = np.linalg.norm(q, axis=1)
        trim = smooth(-0.214, -0.113, q[:, 2]) * smooth(0.19, 0.055, q[:, 1])
        v[:] -= (np.maximum(r - 0.239, 0) * trim)[:, None] * unit(q)


def dressed_clip(fn, key):
    def play(P, t):
        fn(P, t)
        a = t * tau

        def damp(b, amount):
            if b in P.q:
                P.q[b] = ch.Quaternion().slerp(P.q[b], amount)

        if key == 'lose':
            # Droop the lids and let the shoulders sag without burying the
            # beak in the chest accessories.
            P.set('neck', 5 + 1.3 * cos(a))
            P.set('head', 4, 12 * sin(2 * a) * ch.sm(0.1, 0.3, t) * (1 - ch.sm(0.7, 0.9, t)), -5)
            P.lids(0.54, -16)
        if key == 'crow':
            windup = (1 - ch.sm(0.15, 0.30, t)) if name == 'lucky' else 0
            damp('head', 0.53 - 0.36 * windup)
            damp('neck', 0.4 - 0.19 * windup)
        if key == 'tumble':
            damp('neck', 0.25 if name == 'lucky' else 0.43)
            damp('head', 0.36 if name == 'lucky' else 0.47)
        if key == 'idle':
            damp('head', 0.72)
        if name == 'tock':
            damp('neck', 0.57)
            damp('head', 0.64)
            if key == 'sprint':
                # Tuck each foot under the dial on the return stroke.
                for sd, phase in [('L', t), ('R', t + 0.5)]:
                    f, z, pit, curl = ch.stride(phase, 0.206, 0.122, 0.34, -0.079)
                    P.leg(sd, 0.121, f, z, max(pit, 0), curl, yaw=8)
        else:
            if key == 'run' and name == 'dottie':
                ch.legs_run(P, t, 0.278, 0.186, 0.42, 0.013)
            if key in ['run', 'sprint', 'ready', 'drift']:
                damp('neck', 0.71)
                damp('head', 0.72)
            if key in ['flap', 'tumble', 'win', 'crow']:
                for sd in 'LR':
                    damp('wing1' + sd, 0.76)
            if key in ['idle', 'lose', 'ready'] and name == 'dottie':
                for sd in 'LR':
                    P.wing(sd, 59 + 2 * sin(2 * a), 56, 3, 4, 10)
            for i in range(1, 4):
                damp('tail' + str(i), 0.46)

    return play


def lucky():
    # Retain the neck band but replace the flat scarf tails with the cape.
    tail = m.W[0][:, [m.bones.index(f'scarf{i}') for i in (1, 2, 3)]].sum(1) > 0
    m.F, m.M = map(list, zip(*[(f, j) for f, j in zip(m.F, m.M) if not any(tail[i] for i in f)]))
    h = c['hc']

    # A scooped helmet rim clears the eyes. Two enamel stripes run from the visor to the nape.
    def shell(a, t, offset=0):
        low = 1.91 - 0.83 * smooth(0.23, 0.66, cos(a)) - 0.253 * smooth(0.02, -0.71, cos(a))
        ang = t * low
        return (
            h
            + [0, -0.026, 0.023]
            + A([0.293 + offset, 0.307 + offset, 0.299 + offset]) * [sin(a) * sin(ang), cos(a) * sin(ang), cos(ang)]
        )

    arc = np.linspace(-pi, pi, 97)
    patch(shell, arc, np.linspace(0.001, 1, 18), red, 'head', PAINT)
    for t, r, col in [(1, 0.022, navy), (0.962, 0.009, gold)]:
        tube([shell(a, t, 0.004) for a in arc], r, col, 'head', PAINT, 12, Z, True)
    for a in (0, pi):
        for d, w, col in [(0, 0.049, cream), (-0.069, 0.008, gold), (0.069, 0.008, gold)]:

            def stripe(u, t):
                r = shell(a, t, 0.003) - h - [0, -0.026, 0.023]
                return h + [0, -0.026, 0.023] + (d + u * w) * X + r * np.sqrt(1 - ((d + u * w) / 0.295) ** 2)

            patch(stripe, np.linspace(-1, 1, 8), np.linspace(-0.01, 0.95, 28), col, 'head', PAINT, flip=(a == 0))
    for s in (-1, 1):
        n = unit(A([s, 0.21, 0.06]))
        p = h + [s * 0.272, -0.011, 0.021]
        # Padded cheek panels, ivory racing number and brass fasteners.
        ball(p - [0, 0, 0.034], (0.121, 0.139, 0.037), '#361d26', 'head', PAINT, n, Z)
        disc(p + n * 0.024, n, 0.115, 0.034, gold, 'head', METAL)
        disc(p + n * 0.042, n, 0.096, 0.018, cream, 'head')
        lettering(p + n * 0.053, n, '13', 0.144, navy, 'head', font='ariblk.ttf')
        for side in (-1, 1):
            ball(p + n * 0.029 + side * 0.094 * Y - 0.061 * Z, 0.012, gold, 'head', METAL)
        for i in range(3):
            a = s * (0.64 + 0.07 * i)
            ribbon(
                [
                    shell(a, 0.59 + 0.036 * i, 0.003),
                    shell(a - 0.07 * s, 0.62 + 0.04 * i, 0.006),
                    shell(a - 0.19 * s, 0.73 + 0.015 * i, 0.003),
                ],
                0.0035 if i < 1 else 0.002,
                '#ffddbc',
                'head',
            )
        for i in range(2):
            a = s * (2.08 + 0.42 * i)
            star(shell(a, 0.73, 0.006), unit(shell(a, 0.73) - h), 0.059 - 0.012 * i, cream, 'head', mat=PAINT)
    root, old = cape()
    angle = np.linspace(0, tau, 81)
    band = [A([0.237 * sin(u), 0.186 + 0.266 * cos(u), 0.921 - 0.048 * cos(u) + 0.007 * sin(4 * u)]) for u in angle]
    tube(band, 0.051, '#db1729', mat=CLOTH, n=16, closed=True)
    tube(
        [v - 0.033 * Z + 0.006 * sin(3 * u) * Y for u, v in zip(angle, band)],
        0.044,
        '#bc1125',
        mat=CLOTH,
        n=16,
        closed=True,
    )
    p = A([0, 0.494, 0.742])
    n = unit(Y + 0.135 * Z)
    for s in (-1, 1):
        for i in range(3):
            plume(
                [
                    p + s * 0.065 * X - i * 0.026 * Z,
                    p + s * 0.15 * X + (1 - i) * 0.035 * Z,
                    p + s * (0.218 - 0.025 * i) * X + (2 - i) * 0.041 * Z - 0.056 * Y,
                ],
                0.019,
                (brass, '#ffe579'),
                'chest',
                METAL,
            )
    for k, (r, col) in enumerate([(0.134, navy), (0.119, gold), (0.102, cream)]):
        disc(p + 0.012 * k * n, n, r, 0.027, col, 'chest', METAL if k == 1 else PAINT)
    lettering(p + 0.04 * n, n, '13', 0.154, navy, font='ariblk.ttf')
    # One smouldering feather and an ashy curl at the tip.
    p = root + [0.203, -0.398, 0.303]
    plume(
        [root + [0.024, 0.024, -0.047], root + [0.202, -0.14, 0.51], p], 0.043, ('#253b52', '#ff4a12'), 'tail1', FUR, up=X
    )
    ball(p, 0.017, '#ffad20', 'tail1', GLOW)
    t = np.linspace(0, 1, 19)
    tube(
        [p + [0.012 * sin(8 * u), -0.12 * u + 0.031 * sin(7 * u), 0.154 * u] for u in t],
        0.002 + 0.008 * np.sin(pi * t) ** 0.5,
        '#84889a',
        'tail1',
        CLOTH,
    )
    for side in (-1, 1):
        ball(p + [0.04 * side, -0.042, 0.055 + 0.023 * side], (0.006, 0.007, 0.014), '#ff7e22', 'tail1', GLOW)


def tock():
    copper = '#bd5426'
    teal = '#108181'
    deep = '#0e3c49'
    mint = '#44c6b4'
    bright = '#ffc05a'
    ruby = '#e33221'
    h = c['hc']
    C = A([0, -0.012, 0.612])
    # Gilded shell with a piped seam and a porcelain clock set into the chest.
    ball(C, (0.365, 0.392, 0.325), brass, 'hips', METAL, n=40)
    ring(C - 0.018 * Z, Z, (0.364, 0.39), 0.016, bright, 'hips')
    lathe(C, Z, [(0.21, 0.238), (0.245, 0.235), (0.264, 0.22), (0.28, 0.215)], teal, 'chest', PAINT)
    ring(C + 0.268 * Z, Z, 0.213, 0.018, gold)
    for j in range(6):
        disc([0, 0.16 + 0.014 * j, 0.835 + 0.042 * j], Z, 0.16 - 0.012 * j, 0.06, deep if j % 2 else gold, 'neck', METAL)
    first = len(m.V)
    n = unit(Y + 0.14 * Z)
    p = A([0, 0.35, 0.588])
    up = unit(Z - 0.14 * Y)
    for i, (r, col, mt) in enumerate(
        [(0.23, deep, PAINT), (0.217, gold, METAL), (0.185, copper, METAL), (0.164, cream, PAINT)]
    ):
        disc(p + i * 0.017 * n, n, r, 0.043, col, 'chest', mt, 56)
    ring(p + 0.074 * n, n, 0.173, 0.011, bright)
    for i in range(12):
        u = up * cos(i * pi / 6) + X * sin(i * pi / 6)
        v = p + 0.076 * n
        tube([v + u * (0.113 if i % 3 == 0 else 0.128), v + u * 0.149], 0.008 if i % 3 == 0 else 0.005, deep)
        ball(p + 0.044 * n + u * 0.201, 0.009, bright, 'chest', METAL, n=10)
    for i, (d, l, col) in enumerate([(-1, 0.083, deep), (0.93, 0.121, deep), (3.5, 0.094, ruby)]):
        v = p + (0.084 + 0.009 * i) * n
        q = up * cos(d) + X * sin(d)
        tube([v - 0.026 * q, v, v + q * l], [0.007, 0.013, 0.007] if i < 2 else 0.004, col)
    ball(p + 0.112 * n, 0.022, gold, 'chest', METAL)
    for block, weights in zip(m.V[first:], m.W[first:]):
        block[:] = p + 0.88 * (block - p) + [0, 0.017, 0.011]
        weights[:] = 0
        weights[:, m.bones.index('hips')] = 1
    # Polished head, ear pivots, and a copper comb made of rounded vanes.
    ball(h, (0.249, 0.235, 0.231), bright, 'head', METAL, n=40)
    ring(h - 0.014 * Z, Z, (0.248, 0.235), 0.009, brass, 'head')
    for i in range(3):
        a = 0.48 - i * 0.51
        d = A([0, sin(a), cos(a)])
        ball(h + d * 0.236, (0.041, 0.068, 0.092 + 0.032 * (i == 1)), ruby, 'head', PAINT, d, Y)
    eye = ch.eye_center(c)
    for s in (-1, 1):
        k = A([s, 1, 1])
        e = eye * k
        d = ch.eye_dir(c, c['eye_az']) * k
        disc(e + 0.038 * d, d, 0.112, 0.06, copper, 'head', METAL)
        ring(e + 0.073 * d, d, 0.097, 0.016, deep, 'head', PAINT)
        ring(e + 0.088 * d, d, 0.093, 0.007, gold, 'head')
        side = h + [0.235 * s, -0.055, -0.018]
        disc(side, X * s, 0.072, 0.037, copper, 'head', METAL)
        disc(side + s * 0.024 * X, X * s, 0.056, 0.024, teal, 'head')
        ball(side + s * 0.037 * X, 0.025, gold, 'head', METAL)
    ch.eyes(m, c, eye + 0.028 * ch.eye_dir(c, c['eye_az']))
    ch.beak(m, c)
    for s in (-1, 1):
        ball(h + [s * 0.029, 0.223, -0.149], (0.031, 0.04, 0.065), ruby, 'wattle')
    # A double bow key rises clear of both the head and the little tail.
    d = unit(Z - 0.28 * Y)
    back = unit(-Y - 0.28 * Z)
    p = A([0, -0.283, 0.79])
    lathe(
        p,
        d,
        [(-0.05, 0.117), (0.045, 0.132), (0.066, 0.13), (0.086, 0.081), (0.49, 0.048), (0.546, 0.09), (0.574, 0.084)],
        gold,
        'hips',
        METAL,
    )
    for i in range(5):
        disc(p + d * (0.135 + 0.067 * i), d, 0.081 - 0.006 * i, 0.024, brass if i % 2 else deep, 'hips', METAL)
    v = p + 0.655 * d
    for s in (-1, 1):
        ring(v + s * 0.12 * X, back, (0.129, 0.138), 0.037, bright, 'key', METAL, n=40, up=d)
    disc(v, back, 0.09, 0.086, brass, 'key', METAL)
    for s in (-1, 1):
        disc(v + s * 0.041 * back, s * back, 0.062, 0.023, deep, 'key', PAINT)
        ball(v + s * 0.051 * back, 0.037, mint, 'key', PAINT)
    for i in range(5):
        a = i - 2
        plume(
            [[0, -0.295, 0.579], [a * 0.124, -0.545, 0.56], [a * 0.119, -0.742 + 0.052 * abs(a), 0.887 - 0.087 * abs(a)]],
            0.081,
            (deep, teal if i % 2 == 0 else bright),
            'tail1',
            METAL,
            up=Z,
        )
    for sd, s in [('L', 1), ('R', -1)]:
        k = A([s, 1, 1])
        sh = c['sh'] * k
        wing = 'wing1' + sd
        # Alternating copper, brass and enamel scales on a pivoted wing.
        ball(sh + [s * 0.088, -0.029, 0], (0.15, 0.118, 0.08), deep, wing, METAL)
        for j in range(3):
            for i in range(4 - j):
                u = 0.07 + 0.07 * i
                a = 0.10 + 0.29 * i
                d = A([s * sin(a), -cos(a), 0])
                at = sh + A([s * u, -0.018, 0.018 + j * 0.033])
                L = 0.296 - 0.066 * j
                q = at + d * L
                ball(
                    at + d * L * 0.49,
                    (0.076, 0.027, L * 0.556),
                    [teal, gold, '#f29535'][j],
                    'wing2' + sd if i else wing,
                    METAL,
                    d,
                    Z,
                )
                ball(
                    q - 0.046 * d + 0.024 * Z, 0.013, bright if j != 1 else copper, 'wing2' + sd if i else wing, METAL, n=10
                )
        hub = sh + [s * 0.109, 0.002, 0.118]
        disc(hub, Z, 0.097, 0.063, copper, wing, METAL)
        ring(hub + 0.03 * Z, Z, 0.08, 0.013, gold, wing)
        disc(hub + 0.041 * Z, Z, 0.064, 0.024, deep, wing)
        ball(hub + 0.057 * Z, (0.034, 0.034, 0.021), bright, wing, METAL)
        H, K, T = [c['J'][key] * k for key in ('hip', 'ank', 'ft')]
        for a, q, b in [(H, K, 'thigh' + sd), (K, T, 'shin' + sd)]:
            tube([a, q], 0.037, deep, b, METAL)
            tube([a + (q - a) * v for v in (0.06, 0.1, 0.57, 0.62)], [0.04, 0.061, 0.054, 0.045], gold, b, METAL)
            ball(q, 0.057, copper, b, METAL)
            disc(q + s * 0.049 * X, X * s, 0.031, 0.023, bright, b, METAL)
        ball(T + 0.033 * Y, (0.085, 0.106, 0.053), teal, 'foot' + sd, METAL)
        for a in (-0.58, 0, 0.58, pi):
            d = A([sin(a), cos(a), 0])
            l = 0.12 if a == pi else 0.225 - 0.047 * abs(a)
            ball(T + d * l * 0.56 - 0.005 * Z, (0.033, 0.034, l * 0.52), bright, 'foot' + sd, METAL, d, Z)
            ring(T + d * l * 0.76 - 0.005 * Z, d, 0.031, 0.005, copper, 'foot' + sd, n=16)


def dottie():
    # Dapple the tips of individual feathers with natural, irregular markings.
    V = m.V[0]
    W = m.W[0]
    C = m.C[0]
    V[: m.body_end, :2] *= 1 - 0.035 * smooth(1.17, 0.97, V[: m.body_end, 2:3])
    # The airy fan now sits naturally in the rump plumage.
    fit_tail(B['tail1'][0].copy() + 0.02 * Z, 1.035, 'hips')
    rng = np.random.default_rng(67)
    faces = np.zeros(len(V), bool)
    faces[np.unique([i for j, f in zip(m.M, m.F) if j == FUR for i in f])] = True
    # Each feather has a 13-vertex blade, its point referenced in two triangles.
    tip = [f[2] for j, f in zip(m.M, m.F) if j == FUR and len(f) == 3]
    seen = set()
    for q in tip:
        if q in seen or q < 13 or not faces[q]:
            continue
        seen.add(q)
        if W[q, [m.bones.index(j) for j in ('lidL', 'lidR')]].sum() > 0.1:
            continue
        if rng.uniform() < 0.55:
            tint = lin('#fff9eb' if rng.uniform() < 0.61 else '#343951')
            C[q - 3 : q + 1] = mix(C[q - 3 : q + 1], tint, 0.89)
    h = c['hc']
    # Half-rim red spectacles.
    for s in (-1, 1):
        n = unit([s * 0.42, 1, 0.09])
        eye = ch.eye_center(c) * [s, 1, 1]
        p = eye + n * 0.127 + 0.014 * Z + 0.009 * X * s
        ring(p, n, (0.111, 0.097), 0.012, '#951631', 'head', PAINT)
        u, v, z = frame(n)
        arm = p + s * 0.11 * u
        ball(arm, 0.017, gold, 'head', METAL)
        ribbon([arm, arm - 0.108 * Y + 0.025 * s * X, h + [s * 0.229, -0.095, -0.025]], 0.01, '#951631', 'head', PAINT)
        if s == 1:
            bridge = p - 0.112 * u
    ribbon([bridge, [0, bridge[1] + 0.035, bridge[2] + 0.045], bridge * [-1, 1, 1]], 0.01, '#951631', 'head', PAINT)
    # Cover the shoulder joints with two short rows of wing feathers.
    for s in (-1, 1):
        joint = c['sh'] * [s, 1, 1]
        bone = 'wing1' + ('L' if s == 1 else 'R')
        ball(joint + [0.012 * s, -0.012, -0.012], (0.068, 0.072, 0.054), '#8f9aac', bone, FUR)
        for j in range(2):
            for i in range(5 - j):
                a = 1.31 * (i - (4 - j) * 0.5) / 2
                n = Z * cos(a) + Y * sin(a)
                start = joint + s * 0.003 * X + n * 0.039
                middle = joint + s * (0.096 - 0.03 * j) * X + n * (0.118 + 0.012 * j)
                end = joint + s * (0.226 - 0.059 * j - 0.033 * abs(a)) * X + n * (0.062 + 0.021 * j) + 0.027 * Y * sin(a)
                plume(
                    [start, middle, end],
                    0.048,
                    ('#737f93', ['#adb6c4', '#eeede5', '#758398'][(i + 2 * j) % 3]),
                    bone,
                    FUR,
                    n,
                )
    # Every longitudinal strip, including both edges and the reflective
    # centre, wraps from its last cross-section back to the first.
    trim = '#153147'
    dye = '#ffce10'
    reflective = '#fff9e7'
    orange = '#ff5918'
    loop_strip([(-0.086, 0), (-0.055, 0), (0, 0), (0.055, 0), (0.086, 0)], dye)
    for side in (-1, 1):
        w = side * 0.086
        # Turn the underside in behind the piping. Keep this concealed
        # seam separate from the visible edges in the motion checks.
        loop_strip([(w, -0.002), (w, -0.046)], trim, flip=side > 0)
        welt(w, 0, 0.009, trim)
    for side in (-1, 1):
        welt(side * 0.066, 0.001, 0.004, orange)
    for width, d, col in [(0.029, 0.002, '#879890'), (0.023, 0.0045, reflective)]:
        loop_strip([(-width, d), (0, d), (width, d)], col, mat=PAINT)
    # A short loop clipped to the reflective strip instead of a lanyard.
    clip = strap_point(5.3, 0.01)
    disc(clip, Y, 0.032, 0.026, trim)
    disc(clip + 0.015 * Y, Y, 0.02, 0.012, gold, 'chest', METAL)
    p = clip + [-0.014, 0.031, -0.112]
    loop = p + 0.054 * Z
    for s in [-1, 1]:
        ribbon([clip + 0.018 * Y, clip + 0.048 * Y - 0.043 * Z + s * 0.034 * X, loop + 0.006 * Z], 0.008, orange)
    ring(p + 0.04 * Z, Y, 0.027, 0.008, gold)
    disc(p, X, 0.045, 0.066, '#b0c4d6', 'chest', METAL)
    for s in (-1, 1):
        disc(p + s * 0.035 * X, X, 0.029, 0.009, trim)
    d = unit([-0.79, 0.46, -0.52])
    tube([p, p + 0.066 * d, p + 0.113 * d], [(0.034, 0.029), (0.034, 0.024), (0.03, 0.019)], '#a9bbd4', mat=METAL, n=10)
    tube([p + 0.095 * d, p + 0.118 * d], [(0.034, 0.021), (0.034, 0.021)], navy, mat=PAINT, n=10)
    # Red enamel crossing badge on a raised pin through the centre tape.
    n = strap_frame(7.32)[2]
    center = strap_point(7.32, 0.017)
    disc(center - 0.012 * n, n, 0.059, 0.024, trim, 'chest', METAL)
    right, up, _ = frame(n)
    for depth, r, col in [(0, 0.112, '#722036'), (0.006, 0.104, '#fff8e8'), (0.010, 0.093, '#c61223')]:
        pts = [(r * cos(a), r * sin(a)) for a in np.linspace(pi / 8, tau + pi / 8, 8, endpoint=False)]
        badge(center + n * depth, n, pts, 0.012, col, mat=PAINT)
    lettering(center + 0.017 * n, n, 'STOP', 0.154, '#fff9e9', font='ariblk.ttf', depth=0.002)
    for k in (-1, 1):
        ball(center + 0.016 * n + k * 0.069 * up, 0.0065, '#ffcdaa', mat=METAL, n=10)


# One circuit from the low flank across the chest, over the shoulder,
# over the back in front of the tail fan, and below the opposite wing.
GUIDE = A(
    [
        [-0.414, 0.000, 0.598],
        [-0.399, 0.160, 0.590],
        [-0.353, 0.283, 0.586],
        [-0.298, 0.364, 0.588],
        [-0.198, 0.455, 0.613],
        [-0.102, 0.5, 0.664],
        [0, 0.514, 0.735],
        [0.099, 0.487, 0.81],
        [0.187, 0.429, 0.877],
        [0.252, 0.345, 0.931],
        [0.283, 0.247, 0.966],
        [0.296, 0.136, 0.985],
        [0.294, 0.008, 0.988],
        [0.278, -0.111, 0.986],
        [0.223, -0.208, 1.011],
        [0.126, -0.274, 1.052],
        [0, -0.310, 1.071],
        [-0.126, -0.337, 1.04],
        [-0.235, -0.348, 0.976],
        [-0.322, -0.332, 0.897],
        [-0.376, -0.299, 0.816],
        [-0.406, -0.236, 0.718],
        [-0.421, -0.132, 0.636],
    ]
)


def strap_frame(t):
    # Periodic Catmull-Rom with a surface-relative frame so the strap
    # follows the body without a twist or a visible join in the piping.
    i = np.floor(t).astype(int)
    u = np.asarray(t - i)[..., None]
    a, b, c, d = [GUIDE[(i + k) % len(GUIDE)] for k in [-1, 0, 1, 2]]
    j = 0.5 * (c - a)
    k = 0.5 * (2 * a - 5 * b + 4 * c - d)
    l = 0.5 * (3 * b - a - 3 * c + d)
    center = b + u * (j + u * (k + u * l))
    tangent = unit(j + u * (2 * k + 3 * u * l))
    outward = (center - [0, 0, 0.69]) / [0.435**2, 0.52**2, 0.393**2]
    cross = unit(np.cross(tangent, outward))
    return center, cross, unit(np.cross(cross, tangent))


def strap_point(t, d):
    c, _, n = strap_frame(t)
    return c + n * d


CROSS_SECTIONS = len(GUIDE) * 9
CENTERS, WIDTHS, NORMALS = strap_frame(np.arange(CROSS_SECTIONS) / 9)


def strip_path(w, d):
    return CENTERS + WIDTHS * w + NORMALS * (d - 1.07 * w * w)


def loop_strip(profile, color, mat=CLOTH, flip=False):
    verts = np.vstack([strip_path(w, d) for w, d in profile])
    count = CROSS_SECTIONS
    faces = []
    for layer in range(len(profile) - 1):
        for j in range(count):
            a = layer * count + j
            b = layer * count + (j + 1) % count
            q = (a, a + count, b + count, b)
            faces.append(q[::-1] if flip else q)
    geo(verts, faces, color, mat=mat)


def welt(w, d, r, color):
    path = strip_path(w, d)
    angles = np.arange(10) * tau / 10
    normals = np.cos(angles)[None, :, None] * NORMALS[:, None] + np.sin(angles)[None, :, None] * WIDTHS[:, None]
    verts = path[:, None] + r * normals
    faces = [
        (10 * j + i, 10 * j + (i + 1) % 10, 10 * ((j + 1) % len(path)) + (i + 1) % 10, 10 * ((j + 1) % len(path)) + i)
        for j in range(len(path))
        for i in range(10)
    ]
    geo(verts.reshape(-1, 3), faces, color, mat=CLOTH, n=normals.reshape(-1, 3))


def fit_sash(v, bind):
    # Comb down the hidden feathers along the entire path. The cross
    # section and the nearby plumage follow the same bone as the band.
    from mathutils.kdtree import KDTree

    tree = KDTree(len(CENTERS))
    for i, c in enumerate(CENTERS):
        tree.insert(Vector(c), i)
    tree.balance()
    idx = np.array([tree.find(Vector(p))[1] for p in v])
    offset = v - CENTERS[idx]
    w = np.sum(offset * WIDTHS[idx], axis=1)
    out = np.sum(offset * NORMALS[idx], axis=1) + 1.07 * w * w
    rear = smooth(-0.14, -0.32, v[:, 1])
    local = (
        smooth(0.18 + 0.024 * rear, 0.12 + 0.014 * rear, abs(w)) * smooth(0.235, 0.146, out) * smooth(-0.21, -0.126, out)
    )
    depth = np.maximum(out + 0.063 + 0.009 * rear, 0)
    v -= ((depth - depth / (1 + depth / 0.051)) * local)[:, None] * NORMALS[idx]
    # The long back feathers can span a seam in a single triangle. Carry
    # their full length with the sash before blending back into the hips.
    bind(
        'chest',
        smooth(0.19 + 0.094 * rear, 0.134 + 0.071 * rear, abs(w)) * smooth(0.23, 0.146, out) * smooth(-0.21, -0.126, out),
    )


def shirt_front(x, z):
    # Shared by the shirt, the facing, the bow and the covered plumage.
    return 0.425 - 1.71 * x * x - 1.29 * (z - 0.76) ** 2 - 0.022 * smooth(0.826, 0.962, z) - 0.03 * smooth(0.62, 0.49, z)


def houdini():
    h = c['hc']
    plum = '#5f319d'
    rose = '#e11469'
    ink = '#171630'
    aqua = '#32d4d5'
    white = '#fff9ee'
    cape(True)

    # Curved dress front with a turned-under edge on all four sides.
    def bib(u, t):
        x = (0.169 - 0.106 * t) * u
        z = 0.902 - 0.383 * t + 0.053 * t**4 * abs(u) + 0.045 * u * u * (1 - t)
        return A([x, shirt_front(x, z), z])

    us = np.linspace(-1, 1, 25)
    ts = np.linspace(0, 1, 30)
    patch(bib, us, ts, white)
    # The return gives the shirt a real join to the breast even from below.
    for t in (0, 1):
        patch(lambda u, k: bib(u, t) - k * Y, us, [0, 0.092], plum, flip=bool(t))
    tube([bib(u, 1) for u in us], 0.011, '#9470cd', mat=CLOTH)
    for s in (-1, 1):
        # Satin facing folds down into the breast feathers, with fine
        # piping all the way around the pointed shirt front.
        def facing(t, k):
            x, y, z = bib(s, t)
            x += s * (0.057 - 0.038 * t) * k
            z += 0.017 * k * (1 - t) - 0.025 * t**4 * k
            return A([x, shirt_front(x, z) - 0.076 * k**6, z])

        patch(facing, ts, np.linspace(0, 1, 11), '#4c2786', flip=s > 0)
        patch(lambda k, f: facing(1, k) - f * Y, np.linspace(0, 1, 11), [0, 0.068], '#41206f', flip=s < 0)
        patch(lambda t, k: bib(s, t) - k * Y, ts, [0, 0.092], plum, flip=s > 0)
        tube([bib(s, t) for t in ts], 0.011, '#9470cd', mat=CLOTH)
        ball(bib(s, 1), 0.011, '#9470cd', mat=CLOTH)
    for i in range(3):
        pos = bib(0, 0.503 + 0.151 * i)
        n = unit(Y + (pos[2] - 0.76) * 2.95 * Z)
        ball(pos + 0.002 * n, (0.021, 0.021, 0.014), ink, 'chest', PAINT, n)

    # Wrapped velvet collar joins the cape at the nape. The pink lapels
    # run from its raised corners down into the knot of the bow.
    def band(a, t):
        return A([(0.241 - 0.01 * t) * sin(a), 0.169 + (0.223 - 0.012 * t) * cos(a), 0.901 + 0.084 * t - 0.053 * cos(a)])

    arc = np.linspace(0, tau, 81)
    patch(band, arc, np.linspace(0, 1, 7), plum, flip=True)
    patch(lambda a, k: band(a, 1) - k * A([sin(a), cos(a), 0.23]), arc, [0, 0.059], '#402171', flip=True)
    for t, r, col in [(0, 0.012, '#402171'), (1, 0.015, rose)]:
        tube([band(a, t) for a in arc], r, col, mat=CLOTH, n=12, closed=True)
    for s in (-1, 1):

        def lapel(u, t):
            x = 0.06 + (0.113 + 0.077 * u) * t
            z = 0.795 + (0.159 + 0.037 * u) * t
            y = shirt_front(x, z) + 0.008 + 0.027 * t * t - 0.048 * u * t**3
            return A([s * x, y, z])

        patch(lapel, np.linspace(0, 1, 12), ts, rose, flip=s > 0)
        tube([lapel(1, t) for t in ts], 0.009, gold, mat=METAL)
        tube([lapel(u, 1) for u in np.linspace(0, 1, 15)], 0.009, gold, mat=METAL)

    def tie(x):
        z = 0.796 + 0.19 * abs(x)
        return A([x, shirt_front(x, z) + 0.021, z])

    for s in (-1, 1):
        tube(
            [tie(s * u) for u in (0.014, 0.066, 0.117, 0.142, 0.154)],
            [(0.024, 0.032), (0.033, 0.05), (0.038, 0.07), (0.037, 0.07), (0.021, 0.054)],
            rose,
            mat=CLOTH,
            n=20,
        )
        ribbon(
            [tie(s * 0.036) + 0.029 * Y, tie(s * 0.092) + 0.045 * Y - 0.012 * Z, tie(s * 0.129) + 0.032 * Y],
            0.004,
            '#ac1555',
        )
    p = tie(0)
    ball(p, (0.053, 0.04, 0.051), '#be115d', 'chest', CLOTH)
    disc(p + 0.018 * Y, Y, 0.053, 0.047, gold, 'chest', METAL)
    ball(p + 0.043 * Y, (0.038, 0.023, 0.04), aqua, 'chest', EYE)
    # Asymmetric crest, laid out in layers under the tilted hat brim.
    z = unit([0.30, -0.13, 1])
    for s in (-1, 1):
        for i in range(9):
            a = i * 0.26 + 0.48
            n = A([s * sin(a), cos(a), 0])
            base = h + n * 0.105 + 0.13 * Z
            mid = h + n * (0.265 + 0.025 * sin(i * 2)) + 0.246 * Z
            end = h + n * (0.243 + 0.038 * sin(i * 1.6)) + (0.063 - 0.062 * sin(i * 1.65) ** 2 - 0.07 * i / 8) * Z
            end[1] -= 0.098
            if i < 2:
                end += Z * 0.111
            col = ['#6d4fc8', '#3396bb', '#7760ce', '#2d67aa', '#5f4eaf'][i % 5]
            plume([base, mid, end], 0.052, ('#162255', col), 'head', FUR, up=n)
            eye = ch.eye_center(c) * [s, 1, 1]
            diff = m.V[-1] - eye
            m.V[-1] += unit(diff) * np.maximum(0.106 - np.linalg.norm(diff, axis=1), 0)[:, None]
            m.V[-1] -= np.maximum(0, (m.V[-1] - h) @ z - 0.139)[:, None] * z
    # Curved top hat with raised piping, satin ribbon and a pair of playing cards.
    z = unit([0.30, -0.13, 1])
    x, y, z = frame(z, -Y)
    y = -y
    foot = h + [-0.024, -0.031, 0.188]
    ball(foot - 0.049 * z, (0.207, 0.2, 0.079), '#252042', 'head', FUR, z, Y)
    lathe(
        foot, z, [(-0.018, 0.285), (-0.01, 0.311), (0.003, 0.316), (0.02, 0.311), (0.028, 0.285)], ink, 'head', CLOTH, n=56
    )
    ring(foot + 0.008 * z, z, 0.311, 0.007, '#b982ea', 'head', PAINT)
    lathe(
        foot,
        z,
        [
            (0.021, 0.21),
            (0.043, 0.213),
            (0.118, 0.199),
            (0.205, 0.198),
            (0.31, 0.224),
            (0.337, 0.235),
            (0.35, 0.235),
            (0.354, 0.21),
        ],
        ink,
        'head',
        CLOTH,
        n=52,
    )
    ring(foot + 0.339 * z, z, 0.234, 0.009, plum, 'head', CLOTH)
    lathe(foot, z, [(0.04, 0.218), (0.048, 0.225), (0.103, 0.217), (0.12, 0.209)], rose, 'head', CLOTH, n=52)
    for u, r in [(0.042, 0.222), (0.118, 0.21)]:
        ring(foot + z * u, z, r, 0.005, gold, 'head')
    k = foot + y * 0.224 + z * 0.084
    star(k, y, 0.08, gold, 'head', up=z)
    ball(k + 0.011 * y, 0.026, aqua, 'head', EYE)
    for j in range(2):
        n = unit(-0.831 * x + 0.56 * y)
        up = unit(z + 0.34 * (j - 0.5) * unit(np.cross(n, z)))
        centre = foot + 0.223 * n + 0.165 * z + 0.05 * (j - 0.5) * unit(np.cross(n, z)) + 0.01 * n * j
        badge(
            centre, n, [(-0.046, -0.077), (0.046, -0.077), (0.046, 0.077), (-0.046, 0.077)], 0.01, white, 'head', CLOTH, up
        )
        q = centre + 0.009 * n + 0.02 * up
        if j == 0:
            star(q, n, 0.031, ink, 'head', 4, up)
        else:
            for s in (-1, 1):
                ball(q + unit(np.cross(n, up)) * s * 0.012 + 0.007 * up, 0.015, red, 'head')
            badge(q, n, [(-0.026, 0.006), (0, -0.028), (0.026, 0.006)], 0.006, red, 'head', PAINT, up)
    # The white primaries move with the original wing skeleton. The costume
    # ends at the shoulders so the wings can open fully when he flaps.


def portrait(P, t):
    ch.clip_idle(P, t)
    a = tau * t
    if name == 'lucky':
        P.wing('L', 57 + 3 * sin(a), 45, 5, 10, 15)
        P.wing('R', 54 + 2 * sin(a), 43, 5, 10, 15)
        P.leg('L', 0.205, 0.115, 0.045, 0, 0, yaw=19)
        P.leg('R', 0.182, -0.053, 0.045, 0, 0, yaw=13)
        P.set('neck', 5, 3)
        P.set('head', -4 + sin(a), 4 + 3 * sin(a), -5)
    if name == 'tock':
        # A brief wind-up, held still for most of the portrait loop.
        P.q['key'] = ch.Quaternion(Vector((0, 0.28, 1)).normalized(), tau * ch.sm(0.2, 0.78, t))
        for sd in 'LR':
            P.wing(sd, 66 + 3 * sin(2 * a), 43, 6, 5, 9)
        P.set('neck', -3, -3)
        P.set('head', 4, -6 + 6 * sin(a), -8)
    if name == 'dottie':
        P.wing('L', 64 + 2 * sin(a), 55, 6, 9, 14)
        P.wing('R', 64 + 2 * sin(a), 55, 6, 9, 14)
        P.set('neck', 1, 4)
        P.set('head', 2, 4 + 3 * sin(a), 4)
    if name == 'houdini':
        P.wing('R', 45 + 4 * sin(a), 39, 6, 8, 10)
        P.wing('L', 58 + 2 * sin(a), 50, 6, 9, 13)
        P.set('neck', -6, 1)
        P.set('head', 3 + 2 * sin(a), -5 + 4 * sin(a), 3)
        P.leg('R', 0.165, 0.117, 0.045, 0, 0, yaw=22)
        P.leg('L', 0.168, -0.042, 0.045, 0, 0, yaw=15)


def make(bird):
    global m, c, B, name
    name = bird
    c = ch.bird_config(spec[name])
    size_for_costume()
    B = ch.skeleton(c)
    if name == 'tock':
        center = A([0, -0.283, 0.79])
        B['key'] = (center, center + unit(Z - 0.28 * Y) * 0.65, 'hips')
        m = Mesh(list(B))
        tock()
        m.ao(0.52, 0.13, 10)
    else:
        m, B = ch.model(c)
        {'lucky': lucky, 'dottie': dottie, 'houdini': houdini}[name]()
        undercoat()
    mats = ch.materials(c) + [
        material('metal', 0.31, 0.69, coat=0.18),
        material('enamel', 0.35, 0.08, coat=0.2),
        material('ember', 0.38, emit=1.5),
    ]
    arm = ch.rig(name, B)
    ob = m.build('hi', mats, arm)

    # Simplify the finished costume in bind pose so both LODs share the same fit and rig.
    lo = ob.copy()
    lo.data = ob.data.copy()
    lo.name = 'lo'
    bpy.context.collection.objects.link(lo)
    bpy.context.view_layer.objects.active = lo
    lo.modifiers.clear()
    dec = lo.modifiers.new('Distance', 'DECIMATE')
    dec.ratio = 0.30
    bpy.ops.object.modifier_apply(modifier=dec.name)
    lo.modifiers.new('Armature', 'ARMATURE').object = arm
    ch.animate(
        c,
        B,
        arm,
        {
            key: (dressed_clip(fn, key), duration)
            for key, (fn, duration) in {'portrait': (portrait, 90), **ch.CLIPS}.items()
        },
    )
    return c, arm, ob, lo
