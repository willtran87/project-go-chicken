import * as THREE from 'three';
import { shared } from './assets.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; return first > 0.5 ? min(c, vec3(24.0)) : c; }
void main(){
  vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2));
  vec3 j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
  gl_FragColor = vec4(e*.125 + (a+c+g+i)*.03125 + (b+d+f+h)*.0625 + (j+k+l+m)*.125, 1.0);
}`;
const UP = `varying vec2 vUv; uniform sampler2D t, base; uniform vec2 px; uniform float mixUp;
void main(){
  vec3 c = texture2D(t, vUv).rgb * 4.0;
  c += (texture2D(t, vUv+vec2(px.x,0)).rgb + texture2D(t, vUv-vec2(px.x,0)).rgb + texture2D(t, vUv+vec2(0,px.y)).rgb + texture2D(t, vUv-vec2(0,px.y)).rgb) * 2.0;
  c += texture2D(t, vUv+px).rgb + texture2D(t, vUv-px).rgb + texture2D(t, vUv+vec2(px.x,-px.y)).rgb + texture2D(t, vUv+vec2(-px.x,px.y)).rgb;
  gl_FragColor = vec4(mix(texture2D(base, vUv).rgb, c / 16.0, mixUp), 1.0);
}`;
const RAYS = `varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float k;
void main(){
  // Sample the middle of each interval. Random offsets leave speckles against the sun.
  vec2 d = (sun - vUv) / 22.0 * 0.85; vec2 p = vUv + d * 0.5;
  vec3 c = vec3(0.0); float w = 1.0;
  for (int i = 0; i < 22; i++) { vec3 s = texture2D(t, clamp(p, 0.0, 1.0)).rgb; c += max(s - 1.1, 0.0) * w; w *= 0.93; p += d; }
  gl_FragColor = vec4(min(c / 22.0, vec3(3.0)) * k, 1.0);
}`;
const FINAL = `varying vec2 vUv;
uniform sampler2D tScene, tBloom, tBlur1, tBlur2, tRays, tDepth;
uniform vec2 res; uniform float bloom, rays, exposure, boost, vig, flash, sat, near, far, dofOn, dofFocus, dofRange, tilt, fade, bars;
uniform vec3 lift, gain, flashCol, tint;
// Khronos PBR Neutral: keeps bright colours bright instead of washing them out
vec3 neutral(vec3 c){
  float s = 0.8 - 0.04, x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
  float p = max(c.r, max(c.g, c.b)); if (p < s) return c;
  float d = 1.0 - s, n = 1.0 - d * d / (p + d - s); c *= n / p;
  float g = 1.0 - 1.0 / (0.15 * (p - n) + 1.0); return mix(c, vec3(n), g);
}
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
void main(){
  vec2 uv = vUv, q = uv - 0.5;
  float r2 = dot(q, q);
  vec3 c;
  if (boost > 0.01) { // stretch the edges of the picture as you speed up
    vec3 a = vec3(0.0);
    float amt = boost * 0.11 * smoothstep(0.02, 0.42, r2);
    for (int i = 0; i < 9; i++) { float f = (float(i) + 0.5) / 9.0; vec2 u = 0.5 + q * (1.0 - amt * f);
      float ca = amt * 0.10; a += vec3(texture2D(tScene, 0.5 + (u - 0.5) * (1.0 + ca)).r, texture2D(tScene, u).g, texture2D(tScene, 0.5 + (u - 0.5) * (1.0 - ca)).b); }
    c = a / 9.0;
  } else c = texture2D(tScene, uv).rgb;
  if (dofOn > 0.001) {
    float z = viewZ(uv), k = clamp((abs(z - dofFocus) - dofRange * 0.35) / dofRange, 0.0, 1.0) * dofOn;
    c = mix(c, texture2D(tBlur1, uv).rgb, smoothstep(0.0, 0.5, k)); c = mix(c, texture2D(tBlur2, uv).rgb, smoothstep(0.4, 1.0, k));
  }
  if (tilt > 0.001) { float k = smoothstep(0.20, 0.52, abs(uv.y - 0.47)) * tilt; c = mix(c, texture2D(tBlur1, uv).rgb, k); }
  c = mix(c, texture2D(tBloom, uv).rgb, bloom);
  c += texture2D(tRays, uv).rgb * rays;
  c *= exposure * tint;
  c = neutral(c);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c = c * gain + lift * (1.0 - c);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, sat);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  c *= 1.0 - vig * smoothstep(0.12, 0.72, r2 * 1.35);
  c += flashCol * flash;
  c *= fade;
  if (abs(q.y) > 0.5 - bars) c = vec3(0.0);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Draws one or more views. Each view gets the full film treatment at its own size. */
/**
 * One of each kind of shadow in a scene. three.js shares a single shadow material and only looks for the right
 * version of it when an object differs enough from the one before, so each kind follows a stand-in that does.
 */
function shadeKinds(scene) {
  const g = new THREE.Group(), kinds = new Map(), dot = new THREE.PlaneGeometry(0.01, 0.01), plain = new THREE.MeshBasicMaterial(), mine = [];
  const add = (geo, mat, many, tint) => { const m = many ? new THREE.InstancedMesh(geo, mat, 1) : new THREE.Mesh(geo, mat); if (many) { mine.push(m); if (tint) m.setColorAt(0, new THREE.Color()); } m.castShadow = true; g.add(m); };
  scene.traverse((o) => { if (o.isMesh && o.castShadow && !o.isSkinnedMesh && !Array.isArray(o.material)) { const m = o.material; kinds.set([!!o.isInstancedMesh, !!o.instanceColor, m.shadowSide ?? m.side, !!m.map, m.alphaTest > 0].join(), o); } });
  for (const o of kinds.values()) { add(dot, plain, !o.isInstancedMesh); add(o.geometry, o.material, o.isInstancedMesh, !!o.instanceColor); }
  g.userData.done = () => { mine.forEach((m) => m.dispose()); dot.dispose(); plain.dispose(); };
  return g;
}

export class Pipeline {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }));
    r.toneMapping = THREE.NoToneMapping; r.debug.checkShaderErrors = !!import.meta.env?.DEV; // checking stalls the first frame of every new effect
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.info.autoReset = false;
    this.quality = 'high'; this.scale = 1; this.sets = new Map(); this.time = 0;
    this.look = { bloom: 0.07, rays: 0.6, exposure: 1, vig: 0.42, sat: 1.08, lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), tint: new THREE.Vector3(1, 1, 1), tilt: 0 };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.down = pass(DOWN, u({ t: null, px: new THREE.Vector2(), first: 0 }));
    this.up = pass(UP, u({ t: null, base: null, px: new THREE.Vector2(), mixUp: 0.6 }));
    this.rayPass = pass(RAYS, u({ t: null, sun: new THREE.Vector2(), k: 1 }));
    this.final = pass(FINAL, u({ tScene: null, tBloom: null, tBlur1: null, tBlur2: null, tRays: null, tDepth: null, res: new THREE.Vector2(), bloom: 0, rays: 0, exposure: 1, boost: 0, vig: 0, flash: 0, sat: 1, near: 0.1, far: 1000, dofOn: 0, dofFocus: 10, dofRange: 20, tilt: 0, fade: 1, bars: 0, lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), flashCol: new THREE.Vector3(1, 1, 1), tint: new THREE.Vector3(1, 1, 1) }));
    this.v = new THREE.Vector3(); this.shadowKey = '';
    this.resize();
  }

  setQuality(q) {
    this.quality = q; shared.samples.value = q === 'low' ? 0 : 4;
    for (const s of this.sets.values()) this.dispose(s);
    this.sets.clear(); this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight, cap = { low: 1, medium: 1.25, high: 1.75 }[this.quality];
    this.dpr = Math.min(window.devicePixelRatio || 1, cap) * (this.quality === 'low' ? 0.8 : 1);
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.w = Math.floor(w * this.dpr); this.h = Math.floor(h * this.dpr);
  }

  dispose(s) { [s.scene, s.rays, ...s.down, ...s.up].forEach((t) => t.dispose()); s.scene.depthTexture?.dispose(); }

  set(w, h) {
    const key = `${w}x${h}`;
    let s = this.sets.get(key);
    if (s) { s.used = this.time; return s; }
    for (const [k, o] of this.sets) if (this.time - o.used > 2) { this.dispose(o); this.sets.delete(k); }
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    s = { w, h, used: this.time, scene: new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, depthTexture, samples: shared.samples.value }), down: [], up: [] };
    let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); s.down.push(new THREE.WebGLRenderTarget(a, b, o)); s.up.push(new THREE.WebGLRenderTarget(a, b, o)); }
    s.rays = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
    this.sets.set(key, s);
    return s;
  }

  blit(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.cam); }

  /** Compile everything a scene needs, all at once and off the main thread. Programs differ by render target, so aim at ours first. */
  warm(scene, camera) { const R = this.renderer; R.setRenderTarget(this.set(this.w, this.h).scene); const p = R.compileAsync(scene, camera); R.setRenderTarget(null); return p.catch(() => {}); }

  /** Draw a whole scene once, even what is hidden or out of view. Shapes, pictures and effects are slowest the first time, so that belongs under a loading screen. */
  meet(v) {
    const was = [], shades = shadeKinds(v.scene); v.scene.add(shades);
    this.render([{ ...v, before: (w) => {
      v.before?.(w);
      v.scene.traverse((o) => { if (!o.isLight && (!o.visible || o.frustumCulled)) { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } });
    } }], 0.001);
    for (const [o, visible, culled] of was) { o.visible = visible; o.frustumCulled = culled; }
    v.scene.remove(shades); shades.userData.done();
  }

  /** Resolves once the graphics card has drawn everything it was sent. */
  async settle() {
    const gl = this.renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!sync) return; gl.flush(); // null if the graphics card has just been reset
    for (let i = 0; i < 500 && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise((r) => setTimeout(r, 8));
    gl.deleteSync(sync);
  }

  /** views: [{ scene, camera, rect: [x, y, w, h], fx, before }] with rect in 0..1, origin top left. */
  render(views, dt) {
    const R = this.renderer, L = this.look;
    this.time += dt;
    R.info.reset();
    if (views.length > 1 || this.wasSplit) { R.setRenderTarget(null); R.setScissorTest(false); R.setClearColor(0x0d0a14, 1); R.clear(); }
    this.wasSplit = views.length > 1;
    for (const v of views) {
      const [x, y, w, h] = v.rect ?? [0, 0, 1, 1], gap = views.length > 1 ? 2 : 0;
      const W = Math.max(8, Math.floor(w * this.w) - gap), H = Math.max(8, Math.floor(h * this.h) - gap), s = this.set(W, H), fx = v.fx ?? {};
      v.camera.aspect = W / H; v.camera.updateProjectionMatrix();
      v.before?.(v);
      R.shadowMap.needsUpdate = true;
      R.setRenderTarget(s.scene); R.setClearColor(0x000000, 1); R.clear();
      R.render(v.scene, v.camera);
      let src = s.scene.texture, sw = W, sh = H;
      s.down.forEach((t, i) => { const u = this.down.uniforms; u.t.value = src; u.px.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; this.blit(this.down, t); src = t.texture; sw = t.width; sh = t.height; });
      for (let i = s.down.length - 2; i >= 0; i--) { const u = this.up.uniforms, from = i === s.down.length - 2 ? s.down[i + 1] : s.up[i + 1]; u.t.value = from.texture; u.base.value = s.down[i].texture; u.px.value.set(1 / from.width, 1 / from.height); u.mixUp.value = 0.62; this.blit(this.up, s.up[i]); }
      const f = this.final.uniforms;
      f.rays.value = 0;
      if (this.quality !== 'low' && v.sun && L.rays > 0) {
        const p = this.v.copy(v.sun).multiplyScalar(800).add(v.camera.position).project(v.camera);
        const k = p.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(p.x, p.y) - 0.7) / 0.9) : 0;
        // Use the softer eighth-size image to smooth edges between ray samples.
        if (k > 0) { const u = this.rayPass.uniforms; u.t.value = s.down[2].texture; u.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); u.k.value = k; this.blit(this.rayPass, s.rays); f.rays.value = L.rays; }
      }
      f.tScene.value = s.scene.texture; f.tBloom.value = s.up[0].texture; f.tBlur1.value = s.down[0].texture; f.tBlur2.value = s.up[1].texture; f.tRays.value = s.rays.texture; f.tDepth.value = s.scene.depthTexture;
      f.res.value.set(W, H); f.near.value = v.camera.near; f.far.value = v.camera.far;
      f.bloom.value = L.bloom; f.exposure.value = L.exposure * (fx.exposure ?? 1); f.vig.value = L.vig; f.sat.value = L.sat * (fx.sat ?? 1); f.tilt.value = L.tilt * (fx.tilt ?? 1);
      f.lift.value.copy(L.lift); f.gain.value.copy(L.gain); f.tint.value.copy(L.tint);
      f.boost.value = fx.boost ?? 0; f.flash.value = fx.flash ?? 0; f.flashCol.value.set(...(fx.flashCol ?? [1, 0.96, 0.85]));
      f.dofOn.value = this.quality === 'low' ? 0 : fx.dof ?? 0; f.dofFocus.value = fx.focus ?? 10; f.dofRange.value = fx.range ?? 20; f.fade.value = fx.fade ?? 1; f.bars.value = fx.bars ?? 0;
      this.quad.material = this.final;
      R.setRenderTarget(null);
      const px = (x * this.w + gap / 2) / this.dpr, py = ((1 - y - h) * this.h + gap / 2) / this.dpr;
      R.setViewport(px, py, W / this.dpr, H / this.dpr); R.setScissor(px, py, W / this.dpr, H / this.dpr); R.setScissorTest(true);
      R.render(this.qs, this.cam);
      R.setScissorTest(false);
    }
  }
}
