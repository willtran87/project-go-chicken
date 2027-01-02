import * as T from 'three';
import { group, kit, sides, PI, TAU, ink } from './tour-kit.js';

// Body radius, head radius, trim, insignia and pack fittings for each rig, then how far to squeeze it sideways.
const fits = {
  ace: [0.35, 0.222, '#ffb625', 'wings', 2],
  marigold: [0.37, 0.222, '#ffe784', 'flower', 1],
  scorch: [0.38, 0.222, '#ff5532', 'flame', 2],
  pip: [0.3, 0.268, '#20c8d2', 'dots', 1],
  disco: [0.36, 0.222, '#ffdc48', 'star', 2],
  bertha: [0.45, 0.21, '#aec9ef', 'bars', 3],
  cotton: [0.39, 0.215, '#fff7ff', 'cloud', 2],
  squeaks: [0.24, 0.15, '#fa4040', 'ring', 1],
  stilts: [0.21, 0.175, '#9fe8ff', 'ring', 1],
  clomp: [0.38, 0.2, '#ff9423', 'bars', 3],
  duchess: [0.31, 0.215, '#ffc53a', 'star', 2],
  vane: [0.31, 0.2, '#d8a24a', 'wings', 2, 0.5],
  lucky: [0.32, 0.219, '#ffbf38', 'flame', 2],
  tock: [0.345, 0.229, '#ffc043', 'ring', 2],
  dottie: [0.427, 0.23, '#fa3939', 'bars', 3],
  houdini: [0.305, 0.208, '#ffdb72', 'star', 2],
};

export function glass(parent, x, y, z, radius, color) {
  const lens = new T.Mesh(
    new T.SphereGeometry(radius, 32, 22),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: new T.Color(color) } },
      vertexShader: `varying vec3 n, v;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz;
        n=normalMatrix*normal; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 tint; varying vec3 n,v;
      void main(){ vec3 N=normalize(n); float f=pow(1.-max(dot(N,normalize(v)),0.),2.);
      float shine=smoothstep(.968,.993,dot(N,normalize(vec3(-.52,.64,.57))));
      gl_FragColor=vec4(mix(tint,vec3(1.6),shine+f*.49),.08+f*.88+shine*.65); }`,
    }),
  );
  lens.position.set(x, y, z);
  lens.renderOrder = 3;
  parent.add(lens);
  return lens;
}

export function outfit(bird, id) {
  const { id: name, color } = bird.spec,
    [w, head, trim, mark, cans, thin = 1] = fits[name];
  const dressed = ['lucky', 'tock', 'dottie', 'houdini'].includes(name);
  const { batch, ball, box, tire, ring, pole, tube, cone } = kit();
  const white = '#f3f7ff',
    sea = id === 'reef',
    eva = id === 'orbit',
    sky = id === 'fall';
  const mount = (bone) => {
    const g = group(bird.bones[bone]);
    g.quaternion.copy(bird.rest[bone][1]);
    return g;
  };
  const mountFoot = (side) => {
    const bone = side > 0 ? 'footR' : 'footL', g = mount(bone);
    if (name === 'clomp') {
      // Big feet need big boots, lifted so the soles still meet the ground.
      g.scale.setScalar(1.7);
      g.position.set(0, 0.045, 0.03).applyQuaternion(bird.rest[bone][1]);
    }
    return g;
  };
  const body = mount('hips'),
    face = mount('head');
  body.scale.x = thin;
  const badge = (g, y, z, size) => {
    const o = group(g, 0, y, z);
    o.scale.setScalar(size);
    if (mark === 'bars' || mark === 'wings') {
      for (const k of [-1, 1])
        for (let i = 0; i < 3; i++)
          box(o, trim, k * 0.4, 0.36 - i * 0.37, 0, 0.92 - i * 0.12, 0.19, 0.09, 0, 0, k * (mark === 'wings' ? 0.46 : 0));
    } else if (mark === 'ring') tire(o, trim, 0, 0, 0, 0.67);
    else if (mark === 'star' || mark === 'flame') {
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5;
        cone(o, trim, -0.42 * Math.sin(a), 0.42 * Math.cos(a), 0, 0.35, 1.1, 0.11, 0, 0, a);
      }
    } else {
      const count = mark === 'flower' ? 6 : 3;
      for (let i = 0; i < count; i++)
        ball(o, trim, 0.52 * Math.sin((i * TAU) / count), 0.48 * Math.cos((i * TAU) / count), 0, mark === 'cloud' ? 0.55 : 0.31);
      if (mark === 'flower') ball(o, '#ff9423', 0, 0, -0.1, 0.32);
    }
  };
  if (id === 'multibawk') {
    // Keep every sphere the same size. Only the tyres roll around the runner.
    bird.root.scale.setScalar(1);
    bird.tilt.scale.setScalar(name === 'houdini' ? 0.88 : Math.min(1, bird.spec.scale));
    bird.tuck = { duchess: 0.58, vane: 0.8 }[name]; // long tails stay inside the glass
    const shell = group(bird.root, 0, 1, 0);
    glass(shell, 0, 0, 0, 1.13, '#adf5ff');
    const rim = group(shell);
    for (const k of sides) {
      // A clear centre keeps the feet visible through an entire revolution.
      ring(rim, color, k * 0.8, 0, 0, 0.77, 0.77, 0.67, 0, PI / 2);
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6;
        ball(rim, j % 2 ? white : trim, k * 0.8, 0.81 * Math.cos(a), 0.81 * Math.sin(a), 0.058, 0.054, 0.115, a);
      }
      const shoe = mountFoot(k);
      ball(shoe, color, 0, 0.024, 0.056, 0.13, 0.095, 0.19);
      ball(shoe, white, 0, -0.034, 0.075, 0.135, 0.05, 0.208);
      box(shoe, trim, 0, 0.038, -0.12, 0.16, 0.074, 0.045);
      batch(shoe, 'running shoe');
    }
    batch(rim, 'roller tracks');
    if (dressed) return { shell, rim }; // Keep the helmet, goggles, spectacles and hat in the roller.
    ball(face, color, 0, head * 1.24, 0, head * 1.29, head * 0.73, head * 1.39);
    box(face, trim, 0, head * 1.82, 0, 0.09, 0.084, head * 2);
    for (const k of sides) ball(face, trim, k * head, head * 0.62, 0, head * 0.39);
    badge(body, 0.08, w * 1.56, 0.13);
    batch(face, 'crash cap');
    batch(body, 'racing patch');
    return { shell, rim };
  }
  for (const side of sides) {
    const foot = mountFoot(side);
    ball(foot, sea ? trim : color, 0, 0.025, 0.084, 0.146, 0.092, 0.204);
    tube(foot, eva ? white : ink, 0, 0.094, -0.01, 0.1, 0.129);
    if (!sea) ball(foot, ink, 0, -0.018, 0.081, 0.147, 0.048, 0.209);
    if (sea) {
      box(foot, trim, 0, 0, 0.285, 0.21, 0.075, 0.52, -0.12);
      for (const k of sides) box(foot, color, k * 0.111, 0, 0.285, 0.055, 0.082, 0.56, -0.12, k * 0.15);
      ball(foot, trim, 0, 0.032, 0.555, 0.177, 0.04, 0.093);
    }
    if (dressed && !sea) {
      tube(foot, trim, 0, 0.056, -0.15, 0.081, 0.18);
      ball(foot, eva ? '+#48e8ff' : color, 0, -0.035, -0.15, 0.07, 0.04, 0.07);
    }
    batch(foot, sea ? 'fin' : 'boot');
    if (!dressed) pole(body, color, [side * w * 0.89, 0, 0.28], [side * w * 0.56, 0.38, -0.32], 0.055);
  }
  if (dressed) {
    // Clear visors leave the existing eyewear visible. The magician's brim seals his visor.
    if (eva || sea) glass(face, 0, 0.02, 0.04, head * 1.69, sea ? '#87e6ff' : '#b3fcff');
  } else if (eva) {
    const lens = group(face);
    ball(lens, white, 0, 0.09, -head * 0.85, head * 1.54, head * 1.69, head);
    tube(lens, color, 0, -0.093, 0, head * 1.85, 0.099);
    for (const k of sides) {
      ball(lens, color, k * head * 1.8, 0.104, 0, 0.086, 0.154, 0.154);
      ball(lens, trim, k * (head * 1.8 + 0.046), 0.104, 0, 0.061, 0.092, 0.092);
    }
    batch(lens, 'helmet');
    glass(face, 0, 0.11, 0.047, Math.max(0.35, head * 2.07), name === 'disco' ? '#ffbd26' : '#b3fcff');
  } else {
    const mask = group(face, 0, head * 0.58, head * 0.85);
    for (const k of sides) {
      tire(mask, sea ? color : trim, k * head * 0.62, 0, 0, head * 0.64, head * 0.59, 0.17);
      glass(face, k * head * 0.62, head * 0.58, head * 0.91, head * 0.6, name === 'disco' ? '#ffc425' : '#9dfcff').scale.z = 0.65;
    }
    box(mask, ink, 0, 0.012, 0, head * 0.34, 0.054, 0.06);
    tube(mask, ink, 0, 0.035, -head * 0.93, head * 1.14, 0.07);
    if (sea) {
      ball(mask, ink, 0, -head * 0.69, head * 0.97, 0.114, 0.105, 0.099);
      ball(mask, trim, 0, -head * 0.69, head * 1.3, 0.082);
      const hose = [
        [0, -0.15, 0.21],
        [0.21, -0.23, 0.18],
        [w * 1.28, -0.19, -0.06],
        [w * 1.16, -0.09, -0.44],
        [0.12, -0.18, -0.73],
      ];
      for (let i = 1; i < hose.length; i++) pole(mask, ink, hose[i - 1], hose[i], 0.038);
      if (name === 'squeaks')
        for (let i = 0; i < 8; i++)
          box(body, '#7886a2', 0.304 * Math.sin((i * PI) / 4), -0.076, 0.37 * Math.cos((i * PI) / 4), 0.16, 0.14, 0.12, 0, (i * PI) / 4);
    }
    batch(mask, 'goggles');
  }
  // Keep the capes, sash and winding key clear by moving the jets onto the boots.
  if (!dressed) {
    const suit = eva ? white : sea ? '#203055' : color;
    const depth = w * 1.6;
    const belly = new T.Mesh(new T.SphereGeometry(1, 28, 19), new T.MeshStandardMaterial({ color: suit, roughness: 0.53 }));
    belly.scale.set(w * 1.24, w * 1.14, depth);
    belly.position.set(0, 0.051, 0.057);
    if (eva || sky) {
      const plate = group(body, 0, 0.071, depth + 0.047);
      box(plate, ink, 0, 0, 0, w * 1.03, 0.235, 0.088);
      box(plate, color, 0, 0, 0.044, w * 0.95, 0.193, 0.036);
      badge(plate, 0, 0.074, 0.086);
    }
    tube(body, color, 0, -0.087, 0.061, w * 1.24, 0.088, depth);
    tube(body, ink, 0, -0.127, 0.061, w * 1.23, 0.026, depth - 0.004);
    const back = -w * 1.42;
    box(body, sky ? color : ink, 0, 0.16, back, w * 1.61, 0.54, 0.32);
    if (sky) {
      ball(body, color, 0, 0.19, back - 0.05, w, 0.37, 0.265);
      for (const k of sides) box(body, trim, k * w * 0.57, 0.18, back - 0.25, 0.075, 0.49, 0.065);
      badge(body, 0.19, back - 0.324, 0.162);
    } else {
      for (let i = 0; i < cans; i++) {
        const x = (i - (cans - 1) * 0.5) * w * 0.89,
          radius = w * (cans === 1 ? 0.56 : 0.4);
        tube(body, sea ? trim : white, x, 0.16, back - 0.11, radius, 0.53);
        ball(body, sea ? trim : white, x, 0.426, back - 0.11, radius);
        for (const y of [-0.048, 0.33]) tube(body, color, x, y, back - 0.11, radius * 1.05, 0.065);
        tube(body, ink, x, -0.129, back - 0.11, radius * 0.93, 0.09);
        if (eva) ball(body, '+#48e8ff', x, -0.181, back - 0.11, radius * 0.76, 0.046, radius * 0.76);
      }
      box(body, ink, 0, 0.155, back - 0.11 - w * 0.45, 0.224, 0.208, 0.091);
      badge(body, 0.16, back - 0.159 - w * 0.45, 0.098);
    }
    batch(body, 'flight suit');
    body.add(belly);
  }
  if (!sky) return {};
  const tall = name === 'stilts' ? 0.5 : 0; // fly from the body, not the knees
  const canopy = group(bird.root, 0, 1.1 + tall, 0);
  for (let i = -4; i <= 4; i++) {
    const y = 2.56 - 0.044 * i * i;
    ball(
      canopy,
      i % 2 ? (name === 'disco' ? trim : white) : color,
      i * 0.454,
      y,
      0,
      0.37,
      name === 'cotton' ? 0.61 : 0.38,
      1.23,
      0,
      0,
      -i * 0.18,
    );
    if (!(i % 2)) for (const k of sides) pole(canopy, ink, [0.24 * Math.sign(i), -0.21, k * 0.09], [i * 0.454, y, k * 0.83], 0.015);
  }
  batch(canopy, 'parachute');
  canopy.visible = false;
  // Tapered, slightly cambered fabric joining the outstretched wings to the boots.
  const sail = group(bird.root, 0, 0.79 + tall, -0.06);
  const points = [],
    colors = [];
  for (const k of sides) {
    const section = (u, front) => [k * (0.12 + 1.45 * u), front ? 0.38 - 0.23 * u : -0.82 + 0.91 * u, -0.11 * Math.sin(PI * u)];
    for (let j = 0; j < 8; j++) {
      const a = j / 8,
        b = (j + 1) / 8;
      const shade = new T.Color(j === 5 || j === 7 ? white : j === 6 ? trim : color);
      for (const pt of [section(a, 0), section(a, 1), section(b, 1), section(a, 0), section(b, 1), section(b, 0)]) {
        points.push(...pt);
        colors.push(shade.r, shade.g, shade.b);
      }
    }
    pole(sail, trim, section(0, 1), section(1, 1), 0.049);
    pole(sail, ink, section(0, 0), section(1, 0), 0.032);
    ball(sail, trim, k * 1.57, 0.1, 0, 0.09);
  }
  batch(sail, 'wingsuit');
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  sail.add(new T.Mesh(cloth, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  return { canopy, sail };
}
