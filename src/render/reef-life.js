import * as T from 'three';
import { group, sides, ink, cream, PI } from './tour-kit.js';

// Two continuous curved fins. The leading edge rises first. Both roots stay
// inside the body throughout the stroke and the trailing edge follows in a wave.
function fins(body) {
  const positions = [], colors = [], indices = [], flex = [];
  const span = 15, chord = 10, tone = new T.Color(), tip = new T.Color('#5844ac');
  for (const side of sides) {
    for (let j = 0; j <= span; j++) {
      const u = j/span;
      const leading = -3.65 + 5.5*u**1.7;
      const width = 7.25*(1-u)**0.83 + 0.05;
      for (let i = 0; i <= chord; i++) {
        const v = i/chord, index = positions.length/3;
        const ridge = 0.43*Math.sin(v*PI)*(1-u);
        positions.push(side*(1.2 + 8.9*u), ridge, leading + v*width);
        flex.push([ridge, 2.95*u**1.38, 1.4*u + 1.2*v]);
        const edge = i === 0 || j === span || i === chord;
        tone.set(edge ? '#97fff7' : i === 2 ? '#32bfd4' : '#2363a0').lerp(tip, 0.51*u);
        tone.toArray(colors, colors.length);
        if (!i || !j) continue;
        const prev = index - chord - 1;
        indices.push(prev-1, prev, index, prev-1, index, index-1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(positions, 3);
  pos.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 12);
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }));
  mesh.name = 'Manta fins';
  body.add(mesh);
  return phase => {
    for (let i=0; i<flex.length; i++) {
      const [rest, amplitude, lag] = flex[i];
      pos.setY(i, rest + amplitude*Math.sin(phase-lag));
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

export function mantaRay(frame, K, offset) {
  const ray = group(frame);
  const back = '#19588b', belly = '#c6f9ff';
  K.ball(ray, back, 0, 0, 0, 3.4, 1.08, 4.5);
  K.ball(ray, belly, 0,-0.47,0, 3.37,0.73,4.44);
  K.ball(ray, ink, 0,-0.24,-4.21, 1.33,0.27,0.35);
  K.cone(ray, back, 0,1.07,2.48,0.28,1.82,0.95,0.38);
  for (const d of sides) {
    // Curled feeding lobes, eyes, markings and paired gill slits.
    K.ball(ray, back, 1.71*d, 0,-3.95,0.6,0.52,1.68,0.19,-0.15*d);
    K.ball(ray, belly, 1.69*d,-0.24,-4.05,0.58,0.32,1.64,0.19,-0.15*d);
    K.ball(ray, '#3db7cf', 2.32*d,0.27,-2.74,0.76,0.76,0.78);
    K.ball(ray, ink, 2.38*d,0.26,-3.17,0.57,0.6,0.53);
    K.ball(ray, cream, 2.38*d-0.14,0.47,-3.66,0.14);
    for (let i=0; i<5; i++) {
      const z = -2 + 0.73*i;
      K.ball(ray, '#3384a1', d*1.05, -1.12+0.023*z*z,z,0.61,0.061,0.105,0,d*0.22,-d*0.085);
      K.bead(ray, '+#6df4eb', d*(1.8-i*0.21), 0.77+i*0.044,z,0.21,0.12,0.29);
    }
  }
  const tail = [];
  let joint = group(ray,0,0,3.2);
  for (let i=0; i<9; i++) {
    const radius = 0.29 - 0.023*i;
    K.ball(joint, i===8 ? '+#66ffff' : back, 0,0,0.62, radius,radius,0.85);
    tail.push(joint);
    joint = group(joint, 0,0,1.24);
  }
  const pose = K.rig(ray, 'Reef manta');
  const stroke = fins(ray);
  const update = t => {
    const u = t*0.49+offset, phase = 2.04*t+offset;
    ray.position.set(3.7*Math.sin(u), 0.76*Math.cos(phase-0.8), 3.5*Math.sin(u*0.65));
    ray.rotation.set(0.08*Math.sin(phase), -0.31*Math.cos(u), 0.12*Math.sin(u));
    for (let i=0; i<tail.length; i++) {
      tail[i].rotation.set(-0.025 + 0.055*Math.sin(phase-i*0.5),0.085*Math.cos(phase-i*0.53),0);
    }
    stroke(phase);
    pose();
  };
  update(0);
  return update;
}
