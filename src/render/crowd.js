import * as T from 'three';
import { shadowTexture } from './assets.js';

// The bodies and contact shadows use the same per-seat jump. Each spectator
// stays over one spot, with a little anticipation and a softer landing.
const motion = `
  vec2 origin = instanceMatrix[3].xz;
  float phase = dot(origin, vec2(3.1, 1.7));
  float seed = fract(phase * 0.713);
  float nearFan = 0.;
  for (int i = 0; i < 4; ++i) {
    vec2 d = origin - uRunners[i];
    nearFan = max(nearFan, 1. - smoothstep(120., 1024., dot(d, d)));
  }
  float energy = min(1., uCheer + 0.48 * nearFan);
  float t = uCrowdTime * (2.8 + 1.3 * seed) + phase;
  // A wave travels along the terraces. Off the main beat, individual fans
  // still flap and occasionally hop as their section gets excited.
  float wave = max(0., sin(uCrowdTime * 4.3 - dot(origin, vec2(0.18, 0.12)) + seed * 0.65));
  float cycle = mix(sin(t), wave * 2. - 1., smoothstep(0.35, 0.95, energy) * 0.74);
  float cheer = smoothstep(-0.25, 0.96, cycle) * min(1., energy * (1.08 + seed * 0.57));
  float jump = max(0., cycle - 0.18) * smoothstep(0.32, 0.85, energy) * (0.48 + 0.45 * seed);
`;

// The atlas holds twelve original spectators in four poses and five
// views. Choose the viewing angle per camera, including in split screen.
export function spectators(world, spots, { parent = world.scene, overhead = false, rnd = world.rnd } = {}) {
  const geometry = new T.PlaneGeometry(2.15, 2.15).translate(0, 0.989, 0);
  const mat = new T.MeshLambertMaterial({ map: world.crowdMap, alphaTest: 0.36 });
  // Each player's camera can be at a different height over the moving barge.
  if (overhead) mat.defines = { LANDING_CREW: 1 };
  const runners = Array.from({ length: 4 }, () => new T.Vector2(1e4, 1e4));
  const time = { value: 0 };
  const cheer = world.cheer ??= { value: 0.25 };
  const update = (dt) => {
    time.value += dt;
    if (overhead || !world.race) return;
    for (const r of world.race.racers) {
      if (r.human === null) continue;
      if (r.done || !r.lap) runners[r.human].set(1e4, 1e4);
      else {
        // Pinball stores lane and accumulated distance in x and z. The ball
        // has already been placed on the banked circuit by the view.
        const position = world.race.platinum?.pin ? r.view.root.position : r;
        runners[r.human].set(position.x, position.z);
      }
    }
  };
  function animate(shader, pose) {
    shader.uniforms.uCrowdTime = time;
    shader.uniforms.uCheer = cheer;
    shader.uniforms.uRunners = { value: runners };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uCrowdTime, uCheer; uniform vec2 uRunners[4];')
      .replace('#include <begin_vertex>', motion + pose);
  }
  mat.onBeforeCompile = (s) => {
    // The lighting baked into the atlas is stable as each card turns.
    s.vertexShader = 'attribute float fan;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);');
    animate(s, `
      vec2 eye = cameraPosition.xz - modelMatrix[3].xz - origin;
      vec2 view = normalize(vec2(dot(eye, instanceMatrix[0].xz), dot(eye, instanceMatrix[2].xz)) + vec2(0., 0.0001));
      float x = position.x + position.y * sin(t * 0.5) * 0.046;
      float dip = 0.055 * max(0., 1. - abs(cycle) * 4.) * energy;
      float height = position.y * (1. - dip);
      float depth = 0.;
      #ifdef LANDING_CREW
        // Pivot at the feet. Stand upright again as the chute descends.
        float elevation = cameraPosition.y - modelMatrix[3].y - instanceMatrix[3].y;
        float tilt = 0.82 * smoothstep(0.25, 1.4, atan(elevation, max(0.001, length(eye))));
        depth = -height * sin(tilt);
        height *= cos(tilt);
      #endif
      vec3 transformed = vec3(view.y * x + view.x * depth, height + jump, -view.x * x + view.y * depth);
      float col = floor(0.5 + acos(clamp(view.y, -1., 1.)) * (4. / PI));
      float pose = floor(0.5 + 3. * cheer);
      vec2 cell = vec2(view.x < 0. ? 1. - uv.x : uv.x, uv.y);
      vMapUv = (vec2(col + 5. * pose, fan) + cell) / vec2(20., 12.);
    `);
  };
  const cells = new Map(), o = new T.Object3D();
  const tints = ['#fff9f4', '#ffdfc6', '#ffd5dc', '#dfd7ff', '#ccedff', '#fff2b9', '#fffcf0', '#fdf6ff'].map(c => new T.Color(c));
  // Seats arrive in row order. Keep a short history across cell boundaries
  // so the same fan never occupies consecutive seats or the next few along.
  const recent = [];
  for (const [x, y, z, yaw] of spots) {
    const cell = spots.length < 200 ? 0 : Math.floor(x / 60) + ',' + Math.floor(z / 60);
    if (!cells.has(cell)) cells.set(cell, []);
    o.position.set(x, y, z);
    o.rotation.y = yaw + (rnd() - 0.5) * 0.7;
    o.scale.setScalar(0.9 + rnd() * 0.17);
    o.updateMatrix();
    let fan = Math.floor(12 * T.MathUtils.euclideanModulo(3.1 * x + 1.7 * z, 1));
    while (recent.includes(fan)) fan = (fan + 5) % 12;
    recent.push(fan);
    if (recent.length > 5) recent.shift();
    cells.get(cell).push({ matrix: o.matrix.clone(), fan });
  }
  const shade = new T.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.46, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  shade.onBeforeCompile = (s) => {
    animate(s, `
      vec3 transformed = vec3(position.x * (1. - 0.45 * jump), position.y, position.z * (1. - 0.45 * jump));
      vShade = 1. - 0.85 * jump;
    `);
    s.vertexShader = 'varying float vShade;\n' + s.vertexShader;
    s.fragmentShader = 'varying float vShade;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= vShade;\n#include <opaque_fragment>');
  };
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1.6, 1.3).rotateX(-Math.PI / 2).translate(0, 0.036, 0), shade, spots.length);
  shadows.name = 'crowd shade';
  shadows.userData.procedural = true;
  let index = 0;
  for (const list of cells.values()) {
    const batch = geometry.clone();
    batch.setAttribute('fan', new T.InstancedBufferAttribute(new Float32Array(list.map((entry) => entry.fan)), 1));
    const mesh = new T.InstancedMesh(batch, mat, list.length);
    list.forEach(({ matrix: m }, i) => {
      shadows.setMatrixAt(index++, m);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tints[Math.floor(rnd() * tints.length)]);
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 2; // Allow for the full cheer at the finish.
    mesh.receiveShadow = true;
    mesh.name = 'crowd';
    parent.add(mesh);
  }
  parent.add(shadows);
  return update;
}
