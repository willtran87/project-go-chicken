import * as T from 'three';
import { shared } from './assets.js';
import { PALETTE } from '../ui/palette.js';

export const TAU = Math.PI * 2,
  PI = Math.PI;
export const { ink, cream } = PALETTE,
  red = '#ff494b',
  gold = PALETTE.yolk,
  mint = '#28d5c1';
export const sides = [-1, 1];
export function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  parent.add(g);
  return g;
}

// Draw a finish once per world. All copies share the texture and material.
export function paint(width, height, draw, { unlit = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return unlit ? new T.MeshBasicMaterial({ map }) : new T.MeshLambertMaterial({ map });
}

// Build scenery in local coordinates, then instance identical shapes and
// materials in spatial batches. Animated assemblies have their own pivot.
// When a runner is flattened the chase camera can pass through the obstacle.
// Fade only the geometry between the lens and the runner. Using view depth
// keeps this independent for each player's camera in split screen. It goes in
// fine dots: see-through parts would cut holes in the ones behind them.
export function softenCloseup(material, source = material) {
  // Three's clone omits shader hooks. Keep the prop's original emissive
  // colours and wind effect when adding the camera fade to a moving copy.
  const compile = source.onBeforeCompile, key = source.customProgramCacheKey();
  material.alphaToCoverage = true; // lets a pixel be part covered, so the dots are finer than the picture
  material.customProgramCacheKey = () => 'closeup:' + key;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.samples = shared.samples;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float samples;').replace('#include <opaque_fragment>', `
      float visibility = smoothstep(2.6, 7.3, 1.0 / gl_FragCoord.w);
      float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float covered = samples > 0.5 ? floor(visibility * samples + dots) / samples : step(dots, visibility - 0.001);
      if (covered < 0.01) discard;
      diffuseColor.a = covered;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function kit(actors = false) {
  const shapes = {
    box: new T.BoxGeometry(),
    panel: new T.PlaneGeometry(),
    ball: actors ? new T.SphereGeometry(1, 20, 14) : new T.SphereGeometry(1, 14, 10),
    tube: new T.CylinderGeometry(1, 1, 1, 16),
    cone: new T.ConeGeometry(1, 1, 12),
    rock: new T.DodecahedronGeometry(1),
    ring: new T.TorusGeometry(1, 0.09, 7, 36),
    tire: new T.TorusGeometry(1, 0.23, 9, 28),
    bulb: new T.IcosahedronGeometry(1, 1),
    bead: new T.SphereGeometry(1, 8, 6),
    collar: new T.TorusGeometry(1, 0.23, 5, 14),
    rod: new T.CylinderGeometry(1, 1, 1, 8),
  };
  // Paint a cool shadow into the lower edges of the scenery once, without
  // affecting cut-outs, bulbs, animated obstacles or the riders.
  if (!actors) {
    for (const [name, shape] of Object.entries(shapes)) {
      if (name === 'panel') continue;
      const p = shape.attributes.position, colors = new Float32Array(p.count * 3);
      const height = ['box', 'tube', 'rod', 'cone'].includes(name) ? 1 : 2;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, 0.5 - p.getY(i) / height);
        colors.set([1 - 0.27 * t, 1 - 0.3 * t, 1 - 0.16 * t], i * 3);
      }
      shape.setAttribute('color', new T.BufferAttribute(colors, 3));
    }
  }
  const solid = new T.MeshStandardMaterial({ roughness: 0.67, vertexColors: !actors });
  const lit = new T.MeshBasicMaterial({ toneMapped: false });
  if (actors) {
    softenCloseup(solid);
    softenCloseup(lit);
  }
  const part =
    (key) =>
    (g, c, x, y, z, w, h = w, d = w, pitch = 0, yaw = 0, roll = 0) => {
      const o = new T.Object3D();
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(pitch, yaw, roll, 'YXZ');
      o.userData = { key, c };
      g.add(o);
      return o;
    };
  const panel = part('panel'),
    bulb = part('bulb'),
    bead = part('bead'),
    box = part('box'),
    ball = part('ball'),
    tube = part('tube'),
    cone = part('cone');
  const ring = part('ring'),
    tire = part('tire'),
    rock = part('rock');
  const pole = (g, c, a, b, r) => {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      p = A.clone().lerp(B, 0.5);
    const o = tube(g, c, p.x, p.y, p.z, r, A.distanceTo(B), r);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
    return o;
  };
  const batch = (root, name, cells = false, buffers = null) => {
    root.updateMatrix();
    const bins = new Map();
    function add(o, matrix) {
      o.updateMatrix();
      const m = matrix.clone().multiply(o.matrix);
      if (!o.userData.key) {
        for (const child of o.children) add(child, m);
        return;
      }
      const { c } = o.userData;
      let { key } = o.userData;
      const light = !c.isMaterial && c.startsWith('+');
      const material = c.isMaterial ? c : light ? lit : solid;
      // Reserve the full silhouette for big props. Small round fittings and
      // bulbs dominate the instance count, especially at the fairground.
      if (!actors && (cells || !buffers)) {
        if (key === 'ball' && m.getMaxScaleOnAxis() < (cells ? 3 : 1.3)) key = light ? 'bulb' : 'bead';
        if (key === 'tire' && m.getMaxScaleOnAxis() < 2) key = 'collar';
        if (key === 'tube') {
          const e = m.elements;
          if (Math.hypot(e[0], e[1], e[2]) < 0.8 && Math.hypot(e[8], e[9], e[10]) < 0.8) key = 'rod';
        }
      }
      // Only decals need cut-outs. Opaque painted walls, roofs and towers
      // can use early depth rejection and the regular solid shadow pass.
      if (key === 'panel' && c.isMaterial) material.alphaTest = 0.4;
      const stride = ['rod', 'box', 'bulb', 'bead'].includes(key) ? 160 : 105;
      // The reef doubles back below itself. Give each depth its own bounds
      // so the camera can cull scenery beyond the water's visibility limit.
      const cell = cells === 'volume' ? [12, 13, 14].map(i => Math.floor(m.elements[i] / 80)).join(',') :
        cells && !c.isMaterial ? Math.floor(m.elements[12] / stride) + ',' + Math.floor(m.elements[14] / stride) : '';
      const id = key + ':' + material.id + ':' + cell;
      if (!bins.has(id)) bins.set(id, { key, material, list: [] });
      const tint = c.isMaterial ? null : new T.Color(light ? c.slice(1) : c).multiplyScalar(light ? 2.5 : 1);
      bins.get(id).list.push([m, tint, o]);
    }
    for (const child of root.children) add(child, new T.Matrix4());
    root.clear();
    for (const { key, material, list } of bins.values()) {
      const o = new T.InstancedMesh(shapes[key], material, list.length);
      list.forEach(([m, c], i) => {
        o.setMatrixAt(i, m);
        if (c) o.setColorAt(i, c);
      });
      o.receiveShadow = !material.isMeshBasicMaterial;
      o.castShadow = material !== lit && key !== 'panel' && key !== 'bead';
      // The parent moves the assembly. Local motion only changes the instance buffer.
      o.matrixAutoUpdate = false;
      o.name = name;
      o.userData.procedural = true;
      o.computeBoundingSphere();
      if (buffers) {
        o.instanceMatrix.setUsage(T.DynamicDrawUsage);
        // Include the entire swing, even if the bind pose is off camera.
        o.boundingSphere.radius += 24;
        buffers.push({ mesh: o, nodes: list.map((entry) => entry[2]) });
      }
      root.add(o);
    }
    return root;
  };
  // Keep a lightweight transform hierarchy for articulated actors. Each
  // shape still costs one draw call, including all the toes, scales or eyes.
  const rig = (root, name) => {
    const bones = new T.Group();
    const buffers = [];
    bones.add(...root.children.slice());
    root.add(bones);
    batch(root, name, false, buffers);
    return () => {
      bones.updateMatrixWorld(true);
      for (const { mesh, nodes } of buffers) {
        for (let i = 0; i < nodes.length; i++) mesh.setMatrixAt(i, nodes[i].matrixWorld);
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
  };
  return { panel, bulb, bead, box, ball, tube, cone, ring, tire, rock, pole, batch, rig };
}

// A local stage looking back up the track. +x is screen right.
export function stage(parent, path, s, d = 0, dy = 0) {
  const q = path.pos(path.wrap(s), d);
  return group(parent, q.x, q.y + dy, q.z, q.yaw + PI);
}

export function board(g, text, color, width, y, x = 0, z = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 768, 160);
  ctx.fillStyle = color;
  ctx.fillRect(6, 6, 756, 148);
  ctx.strokeStyle = cream;
  ctx.lineWidth = 4;
  ctx.strokeRect(15, 15, 738, 130);
  const enamel = ctx.createLinearGradient(0, 14, 0, 145);
  enamel.addColorStop(0, '#ffffff45');
  enamel.addColorStop(0.48, '#ffffff0d');
  enamel.addColorStop(0.51, '#240d330b');
  enamel.addColorStop(1, '#190e3466');
  ctx.fillStyle = enamel;
  ctx.fillRect(17, 17, 734, 126);
  for (const x of [32, 736]) for (const y of [32, 128]) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(x, y + 2, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '88px "Bowlby One"';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#25172be0';
  ctx.lineWidth = 10;
  ctx.strokeText(text, 384, 85, 662);
  ctx.fillText(text, 384, 81, 662);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(width, (width * 160) / 768), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z);
  g.add(m);
}
