"""Builds the tiling ground textures (colour + normal) into public/textures."""
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'textures')
N = 1024
R = np.random.default_rng(12)


def fbm(beta=2.0, lo=1, hi=256, ax=1.0, ay=1.0):
    """Tileable noise, 0..1. ax/ay stretch it along one axis."""
    f = np.fft.fft2(R.normal(size=(N, N)))
    y, x = np.meshgrid(np.fft.fftfreq(N) * N * ay, np.fft.fftfreq(N) * N * ax, indexing='ij')
    k = np.hypot(x, y)
    k[0, 0] = 1
    f *= np.where((k >= lo) & (k <= hi), k ** (-beta / 2 - .5), 0)
    n = np.real(np.fft.ifft2(f))
    a, b = np.percentile(n, [1, 99])
    return np.clip((n - a) / (b - a), 0, 1)


def cells(n, jitter=1.0, grid=None):
    """Tileable Worley noise: nearest, second nearest, id."""
    if grid:
        gx, gy = grid
        P = np.array([((i + .5 + R.uniform(-.5, .5) * jitter) / gx, (j + .5 + R.uniform(-.5, .5) * jitter) / gy) for i in range(gx) for j in range(gy)])
    else:
        P = R.uniform(size=(n, 2))
    from scipy.spatial import cKDTree
    Q = np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    u = (np.arange(N) + .5) / N
    G = np.stack(np.meshgrid(u, u), -1).reshape(-1, 2)
    d, i = cKDTree(Q).query(G, k=2)
    return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % len(P)).reshape(N, N)


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def ramp(t, *stops):
    xs = np.linspace(0, 1, len(stops))
    C = np.array([rgb(s) for s in stops])
    return np.stack([np.interp(t, xs, C[:, k]) for k in range(3)], -1)


def st(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, col, h, k=3.0, size=1024):
    im = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), quality=86, method=6)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k * N / 256
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * N / 256
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name + '_n.webp'), quality=88, method=6)


def strokes(n, L, W, ang, spread, shade):
    """Wrapped soft strokes, drawn as grass blades or straw."""
    im = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = R.uniform(0, N, 2)
        a = ang + R.normal(0, spread)
        l = L * R.uniform(.5, 1.4)
        c = int(R.uniform(*shade))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                X, Y = x + ox, y + oy
                if -l < X < N + l and -l < Y < N + l:
                    d.line((X, Y, X + l * np.cos(a), Y + l * np.sin(a)), fill=c, width=int(W))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), float) / 255


def dirt():
    a, b, c = fbm(2.2, 2), fbm(1.0, 24, 400), fbm(2, 1, 200, ax=5, ay=.5)
    d, _, i = cells(420)
    big = R.uniform(size=420)[i]
    peb = st(.013, .006, d) * (big > .62)
    h = .5 * a + .22 * b + .3 * c + .5 * peb
    col = ramp(np.clip(.55 * a + .25 * b + .3 * c - .06, 0, 1), '#8a5a34', '#b57c47', '#cf9a5d', '#e2b678')
    col = col * (1 - .5 * peb[..., None]) + peb[..., None] * .5 * ramp(big, '#b9a48e', '#e8d9c2')
    save('dirt', col, h * .5, 2.2)


def grass():
    a = fbm(2.4, 2)
    s = strokes(15000, 26, 3, -1.57, .5, (60, 255))
    s2 = strokes(9000, 20, 2, -1.2, .9, (90, 255))
    v = np.maximum(s, s2 * .9)
    save('grass', ramp(np.clip(.5 * a + .55 * v - .04, 0, 1), '#3c6a24', '#5d9130', '#86b23c', '#b9cf5a'), v * .5, 1.6)


def moss():
    a = fbm(2.3, 2)
    s = strokes(9000, 18, 3, 0, 3.1, (40, 255))
    d, _, i = cells(260)
    leaf = st(.02, .012, d) * (R.uniform(size=260)[i] > .72)
    col = ramp(np.clip(.6 * a + .4 * s, 0, 1), '#1d2f3a', '#2d4a48', '#416a55', '#6a8f62')
    col = col * (1 - leaf[..., None] * .7) + leaf[..., None] * .7 * ramp(R.uniform(size=260)[i], '#7a4a3a', '#b5763f')
    save('moss', col, a * .4 + s * .3 + leaf * .2, 1.8)


def soil():
    a, b = fbm(2.2, 2), fbm(1.2, 16, 400)
    c = fbm(2, 1, 200, ax=4, ay=.6)
    d, _, i = cells(300)
    q = R.uniform(size=300)[i]
    leaf = st(.021, .015, d) * (q > .7)
    col = ramp(np.clip(.5 * a + .25 * b + .3 * c, 0, 1), '#3a2b3d', '#574055', '#74566a', '#957389')
    col = col * (1 - leaf[..., None] * .75) + leaf[..., None] * .75 * ramp((q * 7) % 1, '#8d4a35', '#c98540', '#6d7a4a')
    save('soil', col, .5 * a + .3 * b + .3 * c + .25 * leaf, 1.6)


def wood():
    k = 6
    u = np.arange(N) / N
    X, Y = np.meshgrid(u, u)
    p = np.floor(X * k).astype(int)
    off = R.uniform(size=k)
    grain = fbm(1.7, 2, 400, ax=.12, ay=5).T
    grain = fbm(1.7, 2, 480, ax=5 / 5, ay=8)
    rings = .5 + .5 * np.sin((X * 46 + 5 * fbm(2.6, 1, 12, ax=1, ay=6) + off[p] * 9) * 6.283 * .5)
    e = np.abs((X * k) % 1 - .5) * 2
    gap = st(.965, .995, e)
    t = np.clip(.38 + .3 * grain + .22 * rings + (off[p] - .5) * .34, 0, 1)
    col = ramp(t, '#8f5529', '#b87538', '#d3944f', '#e9b676') * (1 - .72 * gap[..., None])
    save('wood', col, .22 * grain + .12 * rings - gap * .8, 1.3)


def cloth():
    u = np.arange(N) / N
    X, Y = np.meshgrid(u, u)
    k = 4
    a, b = (np.floor(X * 2 * k) % 2), (np.floor(Y * 2 * k) % 2)
    w = .5 + .25 * np.sin(X * 6.283 * 128) + .25 * np.sin(Y * 6.283 * 128)
    n = fbm(1.8, 2, 200)
    t = (a + b) / 2
    col = ramp(t, '#fff4e2', '#ee7d6b', '#d2352c') * (.86 + .12 * w + .08 * n)[..., None]
    save('cloth', col, w * .25 + n * .15, 1.0)


def clay():
    a, b = fbm(2.2, 2), fbm(1.0, 30, 420)
    X = np.arange(N) / N
    rake = np.tile(.5 + .5 * np.sin(X * 6.283 * 56), (N, 1)) * (.5 + .5 * fbm(2, 1, 40, ax=3, ay=.6))
    col = ramp(np.clip(.45 * a + .25 * b + .32 * rake, 0, 1), '#9c4f33', '#c26a42', '#dc8a57', '#f0ae7b')
    save('clay', col, .35 * a + .22 * b + .4 * rake, 1.3)


def stone():
    d1, d2, i = cells(0, .5, (7, 7))
    q = R.uniform(size=49)[i]
    e = st(.006, .022, d2 - d1)
    a, b = fbm(2.0, 2), fbm(1.2, 20, 400)
    col = ramp(np.clip(.25 + .4 * q + .25 * a + .15 * b, 0, 1), '#4d4370', '#75689c', '#9a8bbf', '#c4b6dc') * (.42 + .58 * e)[..., None]
    save('stone', col, e * .6 + a * .16 + b * .1 + q * .1, 1.5)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    globals()[sys.argv[1]]()
    print('ok', sys.argv[1])
