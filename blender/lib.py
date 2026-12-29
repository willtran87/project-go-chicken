"""Shared modelling toolkit for Go Chicken!

Everything in the game is modelled by script so the whole art set can be rebuilt with one
command. Shapes are authored in (x, f, u) space: x = the chicken's left, f = forward, u = up.
Blender space is (x, -f, u), which the glTF exporter turns into three.js +Z forward.
"""
import math
import numpy as np
import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

rng = np.random.default_rng(7)
DETAIL = dict(d=1.0)  # lower for the distant versions of each model


# ---------------------------------------------------------------- colour
def lin(c):
    """'#rrggbb' (or an sRGB triple) to linear RGB."""
    if isinstance(c, str):
        c = c.lstrip('#')
        c = c if len(c) == 6 else ''.join(x * 2 for x in c)
        c = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.asarray(t, float)
    if t.ndim == 1:
        t = t[:, None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ---------------------------------------------------------------- signed distance shapes
def ell(p, c, r, pitch=0.0, roll=0.0):
    q = p - np.asarray(c, float)
    if pitch:  # tilt nose up about x
        cs, sn = math.cos(pitch), math.sin(pitch)
        q = np.stack([q[:, 0], q[:, 1] * cs + q[:, 2] * sn, -q[:, 1] * sn + q[:, 2] * cs], 1)
    if roll:
        cs, sn = math.cos(roll), math.sin(roll)
        q = np.stack([q[:, 0] * cs + q[:, 2] * sn, q[:, 1], -q[:, 0] * sn + q[:, 2] * cs], 1)
    r = np.asarray(r, float) * np.ones(3)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    a, b = np.asarray(a, float), np.asarray(b, float)
    ab = b - a
    h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)


def box(p, c, half, r=0.02):
    q = np.abs(p - np.asarray(c, float)) - (np.asarray(half, float) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def torus(p, c, R, r, squash=1.0):
    q = p - np.asarray(c, float)
    return np.sqrt((np.hypot(q[:, 0], q[:, 1]) - R) ** 2 + (q[:, 2] / squash) ** 2) - r


def su(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def sub(a, b, k):
    return -su(-a, b, k)


def grad(f, p, e=1e-3):
    g = np.zeros_like(p)
    for i in range(3):
        d = np.zeros(3)
        d[i] = e
        g[:, i] = f(p + d) - f(p - d)
    return unit(g)


def surface_nets(f, lo, hi, cell, fixed=None):
    """Turn a signed distance function into an even quad mesh with exact normals."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    if fixed is None:
        cell = cell / DETAIL['d'] ** .8
    n = np.maximum(np.ceil((hi - lo) / cell).astype(int) + 1, 3)
    ax = [lo[i] + np.arange(n[i]) * cell for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    flat = G.reshape(-1, 3)
    V = np.concatenate([f(c) for c in np.array_split(flat, max(1, len(flat) // 200000))]).reshape(n)
    C = tuple(n - 1)
    acc, cnt = np.zeros(C + (3,)), np.zeros(C)
    corner = [np.array(o) for o in np.ndindex(2, 2, 2)]

    def at(o):
        return V[o[0]:o[0] + C[0], o[1]:o[1] + C[1], o[2]:o[2] + C[2]]

    for o in corner:
        for a in range(3):
            if o[a]:
                continue
            o2 = o.copy()
            o2[a] = 1
            v0, v1 = at(o), at(o2)
            x = (v0 < 0) != (v1 < 0)
            t = np.where(x, v0 / np.where(x, v0 - v1, 1), 0)
            for k in range(3):
                acc[..., k] += np.where(x, o[k] + (t if k == a else 0), 0)
            cnt += x
    act = cnt > 0
    idx = -np.ones(C, int)
    idx[act] = np.arange(act.sum())
    cells = np.argwhere(act)
    P = lo + (cells + acc[act] / cnt[act][:, None]) * cell
    faces = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[a], s1[a] = slice(0, -1), slice(1, None)
        v0, v1 = V[tuple(s0)], V[tuple(s1)]
        e = np.argwhere((v0 < 0) != (v1 < 0))
        e = e[(e[:, b] > 0) & (e[:, c] > 0) & (e[:, b] < n[b] - 1) & (e[:, c] < n[c] - 1)]
        inside = v0[tuple(e.T)] < 0
        db, dc = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[c]
        q = [idx[tuple((e - i * db - j * dc).T)] for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
        q = np.stack(q, 1)
        q[~inside] = q[~inside][:, ::-1]
        faces.append(q)
    F = np.concatenate(faces)
    for _ in range(3):
        P = P - grad(f, P) * f(P)[:, None] * 0.9
    return P, F, grad(f, P)


# ---------------------------------------------------------------- mesh builder
class Mesh:
    """Collects vertices, colours, normals and bone weights, then makes one Blender object."""

    def __init__(self, bones=()):
        self.bones = list(bones)
        self.V, self.N, self.C, self.W, self.F, self.M = [], [], [], [], [], []
        self.n = 0

    def add(self, V, F, N=None, C=(1, 1, 1), W=None, mat=0):
        """F: list/array of polygons. N None = work out smooth normals. W: dict bone -> weight."""
        V = np.asarray(V, float).reshape(-1, 3)
        F = [tuple(int(i) for i in f) for f in F]
        if N is None:
            N = smooth_normals(V, F)
        else:  # make every polygon wind the way its normals point
            N = np.asarray(N, float)
            for i, f in enumerate(F):
                g = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
                if g @ (N[f[0]] + N[f[1]] + N[f[2]]) < 0:
                    F[i] = f[::-1]
        C = np.broadcast_to(np.asarray(C, float), V.shape).copy()
        w = np.zeros((len(V), max(1, len(self.bones))))
        for b, x in (W or {}).items():
            w[:, self.bones.index(b)] = x
        self.V.append(V)
        self.N.append(np.asarray(N, float))
        self.C.append(C)
        self.W.append(w)
        self.F += [tuple(i + self.n for i in f) for f in F]
        self.M += [mat] * len(F)
        self.n += len(V)
        return self

    def arrays(self):
        return (np.concatenate(self.V), np.concatenate(self.N), np.concatenate(self.C),
                np.concatenate(self.W))

    def ao(self, strength=0.75, dist=0.5, rays=28, ground=None, bias=0.012, tint=(0.55, 0.42, 0.62)):
        """Bake ambient occlusion straight into the vertex colours."""
        V, N, C, W = self.arrays()
        tree = BVHTree.FromPolygons(V.tolist(), self.F)
        i = np.arange(rays) + 0.5
        ph, th = np.arccos(np.sqrt(1 - i / rays)), math.pi * (1 + 5 ** 0.5) * i
        H = np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)], 1)
        up = np.where(np.abs(N[:, 2:3]) > 0.95, [[1.0, 0, 0]], [[0, 0, 1.0]])
        T = unit(np.cross(up, N))
        B = np.cross(N, T)
        occ = np.zeros(len(V))
        for k, (v, n, t, b) in enumerate(zip(V, N, T, B)):
            o = Vector(v + n * bias)
            for h in H:
                d = t * h[0] + b * h[1] + n * h[2]
                hit = tree.ray_cast(o, Vector(d), dist)
                if hit[0] is not None:
                    occ[k] += 1 - hit[3] / dist
                elif ground is not None and d[2] < -1e-3:
                    g = (ground - o.z) / d[2]
                    if 0 <= g < dist:
                        occ[k] += 1 - g / dist
        a = np.clip(occ / rays * 1.6, 0, 1) * strength
        self.V, self.N, self.W = [V], [N], [W]
        self.C = [C * (1 - a[:, None]) + C * np.asarray(tint) * 0.35 * a[:, None]]
        return self

    def build(self, name, mats, arm=None):
        V, N, C, W = self.arrays()
        B = V * [1, -1, 1]
        BN = N * [1, -1, 1]
        me = bpy.data.meshes.new(name)
        # mirroring f flips the winding, so reverse every polygon
        me.from_pydata(B.tolist(), [], [f[::-1] for f in self.F])
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.M)
        me.polygons.foreach_set('use_smooth', [True] * len(self.F))
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.concatenate([np.clip(C, 0, 1), np.ones((len(C), 1))], 1).ravel())
        me.color_attributes.active_color = a
        me.validate()
        me.normals_split_custom_set_from_vertices(unit(BN).tolist())
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if self.bones:
            W = np.where(W < 0.01, 0, W)
            W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
            for j, b in enumerate(self.bones):
                ids = np.nonzero(W[:, j] > 0)[0]
                if len(ids) == 0:
                    continue
                vg = ob.vertex_groups.new(name=b)
                for i in ids:
                    vg.add([int(i)], float(W[i, j]), 'REPLACE')
        if arm:
            ob.parent = arm
            ob.modifiers.new('Armature', 'ARMATURE').object = arm
        return ob


def smooth_normals(V, F):
    N = np.zeros_like(V)
    for f in F:
        p = V[list(f)]
        n = np.zeros(3)
        for i in range(1, len(p) - 1):
            n += np.cross(p[i] - p[0], p[i + 1] - p[0])
        N[list(f)] += n
    return unit(N)


def split_flat(V, F):
    """Give every polygon its own vertices so it shades flat."""
    V = np.asarray(V, float)
    nv, nf = [], []
    for f in F:
        nf.append(tuple(range(len(nv), len(nv) + len(f))))
        nv += [V[i] for i in f]
    return np.array(nv), nf


# ---------------------------------------------------------------- parts
def loft(C, R, segs=12, up=(0, 0, 1), cap_ends=True, twist=0.0):
    """Tube through centres C with radii R (scalar or (side, up) per ring)."""
    C = np.asarray(C, float)
    segs = max(4, round(segs * DETAIL['d']))
    if np.isscalar(R):
        R = [R] * len(C)
    R = np.array([np.broadcast_to(np.asarray(r, float), 2) for r in R])
    T = unit(np.gradient(C, axis=0))
    side = np.cross(T, np.asarray(up, float))
    bad = np.linalg.norm(side, axis=1) < 1e-3
    side[bad] = [1, 0, 0]
    S = unit(side)
    U = np.cross(S, T)
    a = np.linspace(0, 2 * math.pi, segs, endpoint=False) + twist
    V = (C[:, None] + S[:, None] * (R[:, None, 0:1] * np.cos(a)[None, :, None])
         + U[:, None] * (R[:, None, 1:2] * np.sin(a)[None, :, None])).reshape(-1, 3)
    F = []
    for i in range(len(C) - 1):
        for j in range(segs):
            k = (j + 1) % segs
            F.append((i * segs + j, i * segs + k, (i + 1) * segs + k, (i + 1) * segs + j))
    if cap_ends:
        n = len(V)
        V = np.vstack([V, C[:1], C[-1:]])
        for j in range(segs):
            k = (j + 1) % segs
            F.append((n, k, j))
            F.append((n + 1, (len(C) - 1) * segs + j, (len(C) - 1) * segs + k))
    # make sure polygons wind outwards
    f = F[0]
    nrm = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
    if nrm @ (V[f[0]] - C[0]) < 0:
        F = [q[::-1] for q in F]
    return V, F


def blades(P, N, D, L, W, lift=0.12, curl=0.2, droop=0.14, sink=0.02, rows=(0, .34, .66, .88), wf=(.55, 1, .94, .58), fit=None):
    """Many feathers at once. Returns verts, faces, softened normals, along (0..1), across (-1..1)."""
    P, N, D = (np.asarray(a, float).reshape(-1, 3) for a in (P, N, D))
    n = len(P)
    L, W, lift, curl = (np.broadcast_to(np.asarray(a, float), n)[:, None] for a in (L, W, lift, curl))
    D = unit(D - N * (D * N).sum(1, keepdims=True))
    S = np.cross(N, D)
    vs, al, ac = [], [], []
    for v, w in zip(rows, wf):
        for c in (-1, 0, 1):
            vs.append(P + D * L * v + N * (lift * L * v + curl * L * v * v - sink * (1 - v))
                      + S * W * w * c - N * W * droop * abs(c) * w)
            al.append(v)
            ac.append(c)
    vs.append(P + D * L + N * (lift + curl) * L * 0.92)
    al.append(1)
    ac.append(0)
    k = len(vs)
    V = np.stack(vs, 1).reshape(-1, 3)
    if fit is not None:  # keep feathers above the skin where the body curves inwards
        want = np.tile(np.array(al) * .030 + .001, n)
        for _ in range(2):
            V = V + grad(fit, V) * np.maximum(0, want - fit(V))[:, None]
    m = len(rows)
    f = []
    for r in range(m - 1):
        for c in range(2):
            a = r * 3 + c
            f.append((a, a + 1, a + 4, a + 3))
    t = (m - 1) * 3
    f += [(t, t + 1, k - 1), (t + 1, t + 2, k - 1)]
    F = [tuple(i + j * k for i in q) for j in range(n) for q in f]
    # check winding against the surface normal
    q = F[0]
    if np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]) @ N[0] < 0:
        F = [q[::-1] for q in F]
    al = np.tile(al, n)
    ac = np.tile(ac, n).astype(float)
    NN = np.repeat(N, k, 0)
    SS = np.repeat(S, k, 0)
    DD = np.repeat(D, k, 0)
    nrm = unit(NN + SS * ac[:, None] * 0.26 + DD * (al[:, None] - 0.35) * 0.34)
    return V, F, nrm, al, ac, k


def scatter(V, N, radius_fn, tries=1, seed=3):
    """Pick an even, Poisson-like subset of surface vertices."""
    r = np.random.default_rng(seed)
    order = r.permutation(len(V))
    R = radius_fn(V)
    keep = []
    cell = {}
    g = float(np.nanmax(R[np.isfinite(R)])) if np.isfinite(R).any() else 1
    for i in order:
        if not np.isfinite(R[i]):
            continue
        key = tuple(np.floor(V[i] / g).astype(int))
        ok = True
        for o in np.ndindex(3, 3, 3):
            for j in cell.get((key[0] + o[0] - 1, key[1] + o[1] - 1, key[2] + o[2] - 1), ()):
                if np.sum((V[i] - V[j]) ** 2) < R[i] ** 2:
                    ok = False
                    break
            if not ok:
                break
        if ok:
            keep.append(i)
            cell.setdefault(key, []).append(i)
    return np.array(keep, int)


def dome(c, d, up, r, a0, a1, rings=5, segs=20, flat=1.0, squash=(1, 1)):
    """Part of a sphere around direction d, from polar angle a0 to a1."""
    segs, rings = max(6, round(segs * DETAIL['d'])), max(2, round(rings * DETAIL['d']))
    d = unit(np.asarray(d, float))
    s = unit(np.cross(np.asarray(up, float), d))
    u = np.cross(d, s)
    V, F = [], []
    A = np.linspace(a0, a1, rings)
    for a in A:
        for j in range(segs):
            t = 2 * math.pi * j / segs
            V.append(np.asarray(c) + r * (d * math.cos(a) * flat
                     + (s * math.cos(t) * squash[0] + u * math.sin(t) * squash[1]) * math.sin(a)))
    for i in range(rings - 1):
        for j in range(segs):
            k = (j + 1) % segs
            F.append((i * segs + j, (i + 1) * segs + j, (i + 1) * segs + k, i * segs + k))
    V = np.array(V)
    return V, F, unit((V - np.asarray(c)))


# ---------------------------------------------------------------- blender housekeeping
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 30
    if s.world is None:
        s.world = bpy.data.worlds.new('World')


def material(name, rough=0.8, metal=0.0, emit=0.0, coat=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    if hasattr(m, 'use_nodes'):
        m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    if emit:
        nt.links.new(a.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = emit
    m.use_backface_culling = False
    return m


def export(path, objects, anim=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
              export_apply=False, export_normals=True, export_tangents=False, export_texcoords=False,
              export_materials='EXPORT', export_vertex_color='MATERIAL', export_animations=anim,
              export_skins=anim, export_morph=False, export_cameras=False, export_lights=False)
    if anim:
        kw.update(export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                  export_optimize_animation_size=True, export_def_bones=False,
                  export_anim_single_armature=True, export_reset_pose_bones=True)
    bpy.ops.export_scene.gltf(**kw)


def render(path, cam=(2.6, 3.4, 1.9), look=(0, 0, 0.7), res=(1200, 800), lens=60, samples=48, bg='#8fb7d8'):
    """Quick Cycles still for checking the art. cam/look are in (x, f, u)."""
    s = bpy.context.scene
    for o in [o for o in s.objects if o.type in ('LIGHT', 'CAMERA')]:
        bpy.data.objects.remove(o)
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(c)
    p, l = Vector((cam[0], -cam[1], cam[2])), Vector((look[0], -look[1], look[2]))
    c.location = p
    c.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens
    s.camera = c
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.6
    sun.data.angle = 0.1
    sun.data.color = (1, 0.93, 0.82)
    sun.rotation_euler = (math.radians(48), math.radians(12), math.radians(35))
    s.collection.objects.link(sun)
    s.world.use_nodes = True
    b = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value = (*lin(bg), 1)
    b.inputs[1].default_value = 0.9
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'OPTIX'
        pr.get_devices()
        for d in pr.devices:
            d.use = True
        s.cycles.device = 'GPU'
    except Exception as e:  # CPU still works, just slower
        print('gpu unavailable', e)
    s.render.resolution_x, s.render.resolution_y = res
    s.render.filepath = path
    s.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True)
