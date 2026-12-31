import * as T from 'three';
import { group, kit, gold, cream, ink, PI, TAU, sides } from '../render/tour-kit.js';
import { smooth } from '../race/path.js';

// After the standings the live actors can leave their race coordinates.
// Reuse their rigs, equipment, lights and particle system for one last shot.
export function handoff(session, champion) {
  const { view, world, game } = session,
    { scene, id } = world;
  const orbit = id === 'orbit',
    fall = id === 'fall',
    reef = id === 'reef',
    finale = id === 'multibawk';
  const K = kit(),
    stage = group(scene, 0, 800, 0),
    set = group(stage);
  const cam = (session.free = new T.PerspectiveCamera(45, 1, 0.1, 1050));
  session.freeFx = { bars: 0.078 };
  const birds = [...view.birds].sort((a, b) => Number(b.spec.id === champion) - Number(a.spec.id === champion));
  const caption = {
    orbit: 'Who pressed the green button?',
    fall: 'One bird too many…',
    reef: 'Something inside is ticking.',
    multibawk: 'Back into orbit!',
  }[id];
  const cue = { orbit: 'whoosh', fall: 'splash', reef: 'crack', multibawk: 'boing' }[id];
  let arms, button, plunger;
  for (const b of birds) {
    stage.add(b.root);
    if (b.gear.canopy) b.gear.canopy.visible = b.gear.sail.visible = false;
    if (b.buoy) b.buoy.visible = false;
    b.pose = null;
  }
  if (orbit || fall) {
    arms = sides.map((k) => {
      const panel = group(stage, k * 6, 0, 0);
      K.box(panel, orbit ? '#667597' : '#b96e37', -3 * k, -0.33, 0, 6, 0.6, 7.7);
      if (orbit) {
        for (let j = 0; j < 6; j++) K.box(panel, j % 2 ? ink : gold, -k * 0.44, 0, j * 1.16 - 2.9, 0.82, 0.07, 1.15);
        K.box(panel, '+#46d8ff', -5.82 * k, 0, 0, 0.1, 0.06, 7.65);
      } else
        for (let j = 0; j < 28; j++) {
          const a = ((j + 0.5) * PI) / 28;
          K.box(
            panel,
            j % 2 ? '#ffe38a' : '#d99129',
            k * (4.45 * Math.sin(a) - 6),
            0.22,
            3.19 * Math.cos(a),
            0.42,
            0.78,
            1,
            0,
            a * k,
            0.38,
          );
        }
      K.batch(panel, 'trapdoor');
      return panel;
    });
    if (orbit) {
      K.box(set, '#60658b', 0, 3, -4, 15, 8, 0.42);
      for (const k of sides) {
        K.box(set, ink, k * 4, 2.6, -3.81, 5, 3.2, 0.42);
        K.box(set, '+#42acea', k * 4, 2.6, -3.51, 4.6, 2.89, 0.4);
        for (let i = 0; i < 6; i++) K.box(set, i % 2 ? gold : '#ff3959', k * 4 - 2 + i * 0.79, 0.57, -3.54, 0.52, 0.3, 0.22);
      }
      K.tube(set, ink, 0, 0.41, 2, 0.68, 0.8);
      button = group(stage, 0, 0.95, 2);
      K.tube(button, '+#52fe40', 0, 0, 0, 0.5, 0.37);
      K.batch(button, 'eject');
      for (let j = 0; j < 18; j++) K.ball(set, '#b6daff', Math.sin(j) * 14, -23 + Math.cos(j * 3) * 3, -5 + (j % 7), 7, 4, 6);
    } else {
      for (const k of sides) {
        K.box(set, '#e34532', k * 6.6, -0.72, 0, 1.2, 1.44, 9);
        K.tube(set, cream, k * 6.6, 1, -3.5, 0.12, 4);
        K.box(set, '#ff3946', k * 7.74, 2.5, -3.5, 2.18, 1.14, 0.09);
      }
      K.box(set, '#17bbd4', 0, -2.74, 0, 200, 0.6, 200);
      for (let i = 0; i < 90; i++) K.ball(set, cream, 22 * Math.sin(i * 2), -2.42, 23 * Math.cos(i * 7), 0.9, 0.048, 0.2);
    }
  } else if (reef) {
    scene.background.set('#0f1647');
    scene.fog.color.copy(scene.background);
    arms = sides.map((k) => {
      const piece = group(stage, 0, 2, -2.8);
      const shell = new T.Mesh(
        new T.SphereGeometry(4.7, 40, 26, k > 0 ? PI / 2 : -PI / 2, PI),
        new T.MeshStandardMaterial({ color: '#ffe0ab', side: T.DoubleSide }),
      );
      shell.scale.y = 1.25;
      piece.add(shell);
      return piece;
    });
    K.ball(set, '+#ff7a29', 0, 2, -3, 4);
    for (let j = 0; j < 28; j++)
      K.ball(set, j % 2 ? '+#f63483' : '+#ffdb48', 4.23 * Math.sin((j * TAU) / 28), 2 + 4.23 * Math.cos((j * TAU) / 28), -1, 0.34);
  } else {
    plunger = group(stage);
    K.tube(plunger, cream, 0, -5, 0, 0.33, 9);
    K.tube(plunger, '#e73851', 0, -0.13, 0, 1.52, 0.47);
    for (let i = 0; i < 9; i++) K.ring(plunger, '#ffdb63', 0, -1 - i * 0.49, 0, 0.82, 0.82, 1.7, PI / 2);
    K.batch(plunger, 'plunger');
    K.ball(set, '#957bd4', 6, 19, -25, 8.5);
    K.ring(set, '+#ffc12a', 6, 19, -25, 13, 13, 2, 0.37, 0, 0.42);
    K.ball(set, '#28bebf', -14, 10, -18, 6);
    for (let j = 0; j < 74; j++) K.ball(set, '+#ffe7bd', Math.sin(j * 4) * 14, Math.cos(j * 7) * 21, -16 - (j % 12), 0.04 + (j % 4) * 0.03);
  }
  K.batch(set, 'handoff');
  let fired = false,
    t = 0;
  const step = (dt) => {
    t += dt;
    const open = smooth(1, 1.63, t),
      drop = smooth(1.19, 3.55, t);
    const down = orbit ? -13 * drop : fall ? -2.2 * drop : 0;
    if (t > (fall ? 1.83 : 1) && !fired) {
      fired = true;
      game.audio.play(cue, { v: 0.96 });
      if (fall || reef)
        view.fx.burst(180, (i, rand) => ({
          x: (rand() - 0.5) * 7,
          y: 800 + (reef ? rand() * 4 : -1.7),
          z: rand() * 3,
          vx: rand() * 10 - 5,
          vy: 6 + rand() * 7,
          vz: rand() * 4,
          grav: fall ? 13 : 0,
          life: 1.96,
          cell: fall ? 'drop' : 'shard',
          size: 0.46,
          spin: 7,
          color: fall ? [0.6, 1, 2] : [2, 1.3, 0.3],
        }));
    }
    if (button) button.position.y = 0.95 - Math.sin(PI * smooth(0.75, 1.34, t)) * 0.22;
    arms?.forEach((arm, i) => {
      if (reef) {
        arm.position.x = sides[i] * 5.56 * open;
        arm.rotation.z = -sides[i] * open * 0.32;
      } else arm.rotation.z = sides[i] * open * 1.61;
    });
    const lift = -0.83 * smooth(0, 0.99, t) + 0.83 * open + drop * 19;
    if (plunger) plunger.position.y = Math.min(lift, 0.37);
    birds.forEach((b, i) => {
      const x = ((i % 4) - 1.5) * 1.85,
        row = Math.floor(i / 4),
        z = 1 - row * 2.06;
      const u = smooth(1.21 + i * 0.067, 2.8 + i * 0.067, t);
      const y = orbit || fall ? down - 2 * u + 0.09 * Math.sin(i + t * 4) : 0;
      const root = b.root;
      if (finale) {
        if (i === 0) {
          root.position.set(0, lift + 0.23, 0);
          root.rotation.set(0, drop * PI * 2, 0.32 * Math.sin(t * 6) * open);
        } else {
          // Each spectator gets a place in the arc behind the plunger.
          const mid = birds.length / 2, a = (i - mid) * (2.73 / (birds.length - 1));
          root.position.set(6.2 * Math.sin(a), (i === mid ? 1.62 : -1) + 0.16 * Math.sin(4 * t + i), -6.2 * Math.cos(a));
          root.rotation.set(0, -a, 0);
        }
      } else if (reef) {
        // Swim through the opening in two rows. Send the row nearest the
        // shell first so the slower birds never pass through their neighbours.
        const dive = smooth(1.26 + (row ? 0 : 0.42) + (i % 4) * 0.07, 2.82 + (row ? 0 : 0.46), t);
        const level = 1.32 + row * 2.02;
        root.position.set(x, level + 0.19 * Math.sin(t * 3 + i), 4 + z - dive * 9);
        root.rotation.set(0.72, PI + 0.06 * x, 0);
      } else {
        root.position.set(x, y, z);
        if (orbit && i === 2) {
          const press = Math.sin(PI * smooth(0.39, 1.58, t));
          root.position.set(x * (1 - press), y + press * (1.49 - 0.7 * press), z + press);
        }
        root.rotation.set(u * PI * 1.3, 0.2 * Math.sin(t + i), u * Math.sin(i * 7));
      }
      b.update(Math.min(dt, 1 / 30), { grounded: finale || (t < 1.14 && !reef), speed: 0, state: 'run', flap: t > 1 || reef, gawp: open });
    });
    view.fx.update(dt);
    if (finale) cam.position.set(0.8 * (1 - drop), 802.8 + lift, 10);
    else if (reef) cam.position.set(4 * (1 - drop), 804.1, 16 - 8 * drop);
    else cam.position.set(-2 + 4 * drop, 805 + down, 11.4);
    cam.lookAt(0, 800 + (finale ? lift + 1 : reef ? 2 : down + 0.79), reef ? -2 : 0);
    session.freeFx.flash = smooth(3.1, 3.6, t);
    return t > 3.55 || (t > 0.52 && game.input.anyP);
  };
  step(0);
  return { caption, step };
}
