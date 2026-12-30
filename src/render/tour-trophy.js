import * as T from 'three';
import { makeProp } from './assets.js';

/** Podium prizes are cached with the yard. Keep the original cup's shared
 * vertex colours intact when switching between championships. */
export function trophyFor(cup) {
  if (cup === 'egg') return makeProp('trophy');
  const g = new T.Group(),
    platinum = cup === 'platinum', silver = cup === 'silver' || platinum;
  const metal = new T.MeshStandardMaterial({ color: platinum ? '#dbdeff' : silver ? '#e1f3ff' : '#ffb931', metalness: 0.68, roughness: 0.24 });
  const trim = new T.MeshStandardMaterial({ color: platinum ? '#753bbc' : silver ? '#1b8c9d' : '#902f40', roughness: 0.36 });
  const add = (geo, mat, y) => {
    const m = new T.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(new T.CylinderGeometry(1.25, 1.55, 0.74, 12), trim, 0.37);
  add(new T.CylinderGeometry(1.3, 1.35, 0.2, 12), metal, 0.78);
  const profile = [
    [1.04, 0.85],
    [0.93, 1.13],
    [0.32, 1.55],
    [0.3, 2],
    [1.48, 2.45],
    [1.64, 2.73],
    [0, 2.75],
  ];
  add(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    ),
    metal,
    0,
  );
  for (const s of [-1, 1]) {
    const handle = add(new T.TorusGeometry(0.75, 0.13, 10, 30), metal, 2.22);
    handle.position.x = s * 1.42;
    handle.scale.y = 0.78;
  }
  if (silver) {
    const geo = new T.SphereGeometry(1.34, 32, 24),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        k = 1 - y * 0.14;
      p.setXYZ(i, p.getX(i) * k, y * 1.36, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    add(geo, metal, 4.24);
    if (platinum) {
      metal.emissive.set('#525570');
      const bulbs = new T.MeshStandardMaterial({ color: '#7afffe', emissive: '#18cdee' });
      const orbit = new T.Group();
      orbit.position.y = 4.32;
      g.add(orbit);
      const rim = new T.Mesh(new T.TorusGeometry(2.21, 0.067, 10, 48), bulbs);
      rim.rotation.x = Math.PI / 2; orbit.add(rim);
      for (let i = 0; i < 3; i++) {
        const moon = new T.Mesh(new T.SphereGeometry(0.29 + i * 0.05, 20, 14), i === 1 ? bulbs : trim);
        moon.position.set(2.21 * Math.sin(i * 2.094), 0, 2.21 * Math.cos(i * 2.094));
        orbit.add(moon);
      }
      const handle = add(new T.CylinderGeometry(0.52, 0.48, 0.25, 24), trim, 6.54);
      add(new T.CylinderGeometry(0.13, 0.13, 0.68), metal, 6.16);
      g.userData.animate = (t) => {
        orbit.rotation.set(0.34, t * 1.8, 0.26);
        handle.position.y = 6.54 - Math.pow(Math.max(0, Math.sin(t * 3)), 6) * 0.26;
      };
    }
  } else {
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(-1.3, 0.7, -1.7, 2.5, 0, 4.1);
    shape.bezierCurveTo(0.75, 3.45, 1.06, 2.92, 1.07, 2.15);
    shape.lineTo(0.52, 1.45);
    shape.lineTo(1.04, 1.73);
    shape.quadraticCurveTo(0.95, 0.87, 0, 0);
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.21, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 4 });
    add(geo, metal, 2.61).rotation.z = -0.17;
    const shaft = add(new T.CylinderGeometry(0.05, 0.15, 3.68, 12), metal, 4.3);
    shaft.position.set(0.3, 4.3, 0.33);
    shaft.rotation.z = -0.17;
  }
  return g;
}
