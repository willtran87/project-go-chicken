"""Build the spectator models used only by tools/bake-crowd.mjs.

Run blender -b --python blender/fans.py. The race downloads just the atlas.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chickens as bird
from lib import dome, export, lin, loft, reset

# Body, breast, head, flights, accessory, feather pattern, headwear, tail.
FLOCK = [
    ('#ba5530', '#ffe0a1', '#ffcb7b', '#503345', '#0c789f', 'laced', 'cap', 'stub'),
    ('#6886ad', '#e6f5ff', '#354467', '#28395f', '#ffc02d', 'barred', 'flower', 'fan'),
    ('#f9dfbc', '#fff7e2', '#ad6339', '#8c4632', '#2cac99', None, 'phones', 'puff'),
    ('#432e4d', '#906790', '#f5c577', '#125858', '#f84e76', 'laced', 'tuft', 'sickle'),
    ('#f6ac82', '#fff8e6', '#fff6e7', '#eb7055', '#bc2843', None, 'beanie', 'fan'),
    ('#a25939', '#e3a04d', '#492838', '#272b49', '#f9bf42', 'barred', 'single', 'fan'),
    ('#729fa0', '#c5e4d9', '#faf2d2', '#3c5c78', '#fc7141', 'laced', 'cap', 'sickle'),
    ('#502f2c', '#996237', '#b34720', '#221e2c', '#f5e5bd', None, 'flower', 'puff'),
    ('#fff3d9', '#f4dba5', '#ffe4be', '#242139', '#8c55b6', 'barred', 'single', 'stub'),
    ('#ffb33b', '#ffdf77', '#cf3c2c', '#814339', '#13588e', 'laced', 'phones', 'fan'),
    ('#ad8066', '#efe1c4', '#edd4b4', '#442c33', '#358857', None, 'beanie', 'stub'),
    ('#a47897', '#ffd3c4', '#653b65', '#6c3856', '#12c3b1', 'barred', 'tuft', 'puff'),
]


def outfit(mesh, c, style, team):
    r, head = c['head_r'], c['hc']

    def patch(x, y, z, width, depth, height, color):
        v, f, n = dome(head + r * np.array([x, y, z]), (0, 1, 0), (0, 0, 1),
                       r, .001, math.pi - .001, 10, 20, flat=depth, squash=(width, height))
        mesh.add(v, f, n, lin(color), dict(head=1), bird.CLOTH)

    white = '#ffefc1'
    if style in ('cap', 'beanie'):
        patch(0, -.05, .85, 1.13, 1.14, .63, team)
        if style == 'cap':
            patch(0, .97, .64, 1.12, .9, .095, team)
            patch(0, 1.02, .97, .23, .06, .24, white)
            patch(0, -.05, 1.48, .15, .15, .1, white)
        else:
            patch(0, -.05, .74, 1.23, 1.23, .245, white)
            patch(0, -.12, 1.57, .42, .42, .42, team)
    if style == 'phones':
        points = [head + r * np.array([1.12 * math.cos(t), -.03, 1.17 * math.sin(t)])
                  for t in np.linspace(0, math.pi, 18)]
        v, f = loft(points, r * .105, up=(0, 1, 0))
        mesh.add(v, f, None, lin('#271633'), dict(head=1), bird.CLOTH)
        for s in [-1, 1]:
            patch(s * 1.06, 0, -.16, .33, .49, .56, '#271633')
            patch(s * 1.29, 0, -.16, .26, .43, .45, team)
            patch(s * 1.52, 0, -.16, .06, .19, .2, white)
    if style == 'flower':
        for i in range(6):
            a = math.pi * i / 3
            patch(.75 + .34 * math.cos(a), .46, .75 + .34 * math.sin(a), .24, .15, .25, team)
        patch(.75, .6, .75, .23, .16, .23, '#ff8046')


def cheer(p, t):
    # Progress from a watchful stance to a full cheer. Feet stay planted,
    # so the shader can add a separate jump of any height to any pose.
    bird.clip_idle(p, 0)
    p.set('chest', -3 * t)
    p.set('head', 7 - 18 * t, 12 - 19 * t, -9 + 15 * t)
    p.set('jaw', 31 * t)
    p.set('comb', -15 * t)
    p.set('wattle', 13 * t)
    for i in range(3):
        p.set(f'tail{i + 1}', t * 8)
    for side in 'LR':
        h = t if side == 'L' else t ** 1.5
        p.wing(side, 72 - 121 * h, 58 - 47 * h, 3 - 18 * h, 7 - 10 * h, 15)


def build(i, colors):
    reset()
    body, breast, head, wing, team, pattern, style, tail = colors
    size = i % 3
    config = bird.bird_config(dict(
        hip=[.48, .56, .62][size], neck=[.09, .14, .21][size], head_r=[.249, .235, .216][size],
        body=(.322 + .024 * size, .378 + .035 * size, .30 + .021 * size),
        beak_s=.73 + .075 * size, eye_r=.104 - .006 * size, iris='#633328',
        wing_len=.24 + .035 * size, fluff=.47 - .16 * size, lid=-18 + 4 * size, brow=-3,
        comb=style if style in ('tuft', 'single') else 'small' if style == 'flower' else None,
        comb_s=.76, wattle=.32 + .18 * size, tail=tail, pattern=pattern, edge=breast,
        scarf=[None, 'bow', 'bandana', 'ribbon'][i % 4],
        col=dict(body=body, belly=breast, head=head, hackle=head, wing=wing, tip=breast,
                 tail=wing, tail2=body, scarf=team, comb='#db3e39', beak='#ffb134', leg='#e99835')))
    mesh, bones = bird.model(config)
    outfit(mesh, config, style, team)
    arm = bird.rig('fan', bones)
    ob = mesh.build('hi', bird.materials(config), arm)
    bird.animate(config, bones, arm, {'cheer': (cheer, 3)})
    export(os.path.join(folder, f'fan{i}.glb'), [arm, ob], anim=True)


folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'crowd')
os.makedirs(folder, exist_ok=True)
for index, spec in enumerate(FLOCK):
    build(index, spec)
