import * as THREE from 'three';

const CELLS = { puff: 0, feather: 1, spark: 2, ring: 3, flame: 4, shard: 5, star: 6, drop: 7 };

/** Every bit of dust, fluff and fire, in one draw call that faces whichever camera is looking. */
export class Particles {
  constructor(scene, max = 2600) {
    this.max = max; this.n = 0; this.P = [];
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4);
    this.at = [['iPos', this.a], ['iCol', this.b], ['iMisc', this.c]].map(([k, x]) => { const t = new THREE.InstancedBufferAttribute(x, 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); return t; });
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: atlas() } },
      vertexShader: `attribute vec4 iPos, iCol, iMisc; varying vec2 vUv; varying vec4 vC; varying float vAdd;
        void main(){ float c = cos(iMisc.x), s = sin(iMisc.x); vec2 p = position.xy; if (iMisc.w > 0.5) p.y *= abs(cos(iMisc.x * 1.7)) * 0.8 + 0.2; p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * iPos.w;
          vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
          // Ease feathers and impact bursts away as they cross this camera.
          // Use their size too so a large puff never fills a player's window.
          float depth = -mv.z;
          float fade = smoothstep(1.8, 5.8, depth) * smoothstep(1.3, 4.0, depth / max(0.01, iPos.w));
          mv.xy += p;
          gl_Position = projectionMatrix * mv;
          float i = iMisc.y;
          // Dust is round, not a flat card: bring it forward by its radius so the ground doesn't slice it off.
          if (i < 0.5) { vec4 near = projectionMatrix * vec4(mv.xy, mv.z + min(iPos.w * 0.5, depth * 0.5), 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }
          vUv = (uv + vec2(mod(i, 4.0), 1.0 - floor(i / 4.0))) * vec2(0.25, 0.5);
          vC = vec4(iCol.rgb, iCol.a * fade);
          vAdd = iMisc.z;
        }`,
      fragmentShader: 'varying vec2 vUv; varying vec4 vC; varying float vAdd; uniform sampler2D t; void main(){ vec4 x = texture2D(t, vUv); float a = x.a * vC.a; gl_FragColor = vec4(x.rgb * vC.rgb * a, a * (1.0 - vAdd)); }',
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh); this.geo = g;
  }

  /** o: cell, x y z, vx vy vz, size, grow, life, color [r g b], alpha, add, drag, grav, rot, spin, floor */
  emit(o) {
    if (this.P.length >= this.max) this.P.shift();
    this.P.push({ cell: 'puff', vx: 0, vy: 0, vz: 0, size: 1, grow: 0, life: 1, t: 0, color: [1, 1, 1], alpha: 1, add: 0, drag: 1, grav: 0, rot: Math.random() * 6.28, spin: 0, floor: null, flut: 0, ...o });
  }

  burst(n, fn) { for (let i = 0; i < n; i++) this.emit(fn(i, Math.random)); }

  update(dt) {
    let j = 0;
    const { a, b, c } = this;
    this.P = this.P.filter((p) => (p.t += dt) < p.life);
    for (const p of this.P) {
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k;
      if (p.flut) { p.vx += Math.sin(p.t * 5 + p.rot) * p.flut * dt; p.vz += Math.cos(p.t * 4.1 + p.rot) * p.flut * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.floor !== null && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; }
      const t = p.t / p.life, i = j * 4, fade = p.cell === 'puff' ? Math.min(1, t * 9) * (1 - t) ** 1.3 : Math.min(1, (1 - t) * 3);
      a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.size + p.grow * p.t; b[i] = p.color[0]; b[i + 1] = p.color[1]; b[i + 2] = p.color[2]; b[i + 3] = p.alpha * fade; c[i] = p.rot; c[i + 1] = CELLS[p.cell]; c[i + 2] = p.add; c[i + 3] = p.cell === 'feather' ? 1 : 0;
      j++;
    }
    this.geo.instanceCount = j;
    for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, j * 4); t.needsUpdate = true; }
  }
}

let tex;
function atlas() {
  if (tex) return tex;
  const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const g = c.getContext('2d');
  const at = (i, f) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); f(); g.restore(); };
  const rad = (r, stops) => { const x = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [k, v] of stops) x.addColorStop(k, v); g.fillStyle = x; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  at(0, () => { rad(60, [[0, 'rgba(255,255,255,.34)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 5 + Math.sqrt(i) * 7.4; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); rad(20 - i * 0.35, [[0, 'rgba(255,255,255,.2)'], [0.6, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']]); g.restore(); } });
  at(1, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-34, 30, -30, -30, 4, -56); g.bezierCurveTo(32, -26, 26, 32, 0, 56); g.fill(); g.strokeStyle = 'rgba(120,110,120,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(-4, 0, 3, -48); g.stroke(); g.lineWidth = 1.4; for (let i = -3; i < 5; i++) { g.beginPath(); g.moveTo(0, i * 10); g.lineTo(-20, i * 10 - 12); g.moveTo(0, i * 10); g.lineTo(20, i * 10 - 12); g.stroke(); } });
  at(2, () => { rad(30, [[0, '#fff'], [0.3, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]); g.fillStyle = '#fff'; for (const r of [0, Math.PI / 2]) { g.save(); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 56, 3.4, 0, 0, 7); g.fill(); g.restore(); } });
  at(3, () => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke(); });
  at(4, () => { g.globalCompositeOperation = 'lighter'; for (const [x, y, w, h, r, o] of [[0, 8, 26, 50, 0, 0.5], [-13, 14, 15, 36, 0.35, 0.4], [14, 12, 14, 38, -0.32, 0.4], [3, 20, 24, 28, 0, 0.55], [-4, -14, 9, 34, 0.12, 0.35]]) { g.save(); g.translate(x, y); g.rotate(r); g.scale(w / 50, h / 50); rad(50, [[0, `rgba(255,255,255,${o})`], [0.45, `rgba(255,255,255,${o * 0.6})`], [1, 'rgba(255,255,255,0)']]); g.restore(); } });
  at(5, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-30, 24); g.lineTo(-10, -34); g.lineTo(34, -8); g.lineTo(14, 32); g.closePath(); g.fill(); g.fillStyle = 'rgba(190,150,110,.45)'; g.beginPath(); g.moveTo(-30, 24); g.lineTo(-22, 10); g.lineTo(18, 20); g.lineTo(14, 32); g.fill(); });
  at(6, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 23 : 54, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  at(7, () => { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(0, -48); g.bezierCurveTo(34, 0, 34, 44, 0, 46); g.bezierCurveTo(-34, 44, -34, 0, 0, -48); g.fill(); });
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true;
  return tex;
}
