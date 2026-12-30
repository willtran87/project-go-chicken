import * as T from 'three';

export const TAU = Math.PI * 2,
  PI = Math.PI;
export const ink = '#22203e',
  cream = '#fff1cf',
  red = '#ff494b',
  gold = '#ffbb22',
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
// keeps this independent for each player's camera in split screen.
export function softenCloseup(material, source = material) {
  // Three's clone omits shader hooks. Keep the prop's original emissive
  // colours and wind effect when adding the camera fade to a moving copy.
  const compile = source.onBeforeCompile, key = source.customProgramCacheKey();
  material.transparent = true;
  material.customProgramCacheKey = () => 'closeup:' + key;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float visibility = smoothstep(2.6, 7.3, 1.0 / gl_FragCoord.w);
      if (visibility < 0.01) discard;
      diffuseColor.a *= visibility;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function kit(actors = false) {
  const shapes = {
    box: new T.BoxGeometry(),
    bulb: new T.IcosahedronGeometry(1, 1),
    ball: actors ? new T.SphereGeometry(1, 20, 14) : new T.SphereGeometry(1, 14, 10),
    tube: new T.CylinderGeometry(1, 1, 1, 16),
    cone: new T.ConeGeometry(1, 1, 12),
    rock: new T.DodecahedronGeometry(1),
    ring: new T.TorusGeometry(1, 0.09, 7, 36),
    tire: new T.TorusGeometry(1, 0.23, 9, 28),
  };
  const solid = new T.MeshStandardMaterial({ roughness: 0.67 });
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
  const box = part('box'),
    bulb = part('bulb'),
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
      const { key, c } = o.userData,
        light = c.startsWith('+');
      // Separate the depths of the winding reef for visibility culling.
      const cell = cells === 'volume' ? [12, 13, 14].map(i => Math.floor(m.elements[i] / 80)).join(',') :
        cells ? Math.floor(m.elements[12] / 105) + ',' + Math.floor(m.elements[14] / 105) : '';
      const id = key + light + cell;
      if (!bins.has(id)) bins.set(id, { key, light, list: [] });
      bins.get(id).list.push([m, new T.Color(light ? c.slice(1) : c).multiplyScalar(light ? 2.5 : 1), o]);
    }
    for (const child of root.children) add(child, new T.Matrix4());
    root.clear();
    for (const { key, light, list } of bins.values()) {
      const o = new T.InstancedMesh(shapes[key], light ? lit : solid, list.length);
      list.forEach(([m, c], i) => {
        o.setMatrixAt(i, m);
        o.setColorAt(i, c);
      });
      o.castShadow = o.receiveShadow = !light;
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
  return { bulb, box, ball, tube, cone, ring, tire, rock, pole, batch, rig };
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
  ctx.fillStyle = cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '88px "Bowlby One"';
  ctx.fillText(text, 384, 84, 691);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(width, (width * 160) / 768), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z);
  g.add(m);
}
