import * as THREE from 'three';
import { PALETTE } from '../ui/palette.js';
import { shared } from './assets.js';

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += w * vn(p); p = p * 2.03 + 17.1; w *= 0.5; } return a; }`;

/**
 * Road and verge in one material. aEdge is how far a point is outside the road (negative = on it),
 * so the join can be ragged like worn dirt or crisp like cloth, whatever the mesh looks like.
 */
export function groundMaterial({ a, an, b, bn, scaleA = 9, scaleB = 9, rag = 1.8, sharp = 0.5, rough = 0.92, roughB = 0.95, bump = 0.8, lines = null, trim = null, wear = 0.16, tintB = '#ffffff', tintA = '#ffffff' }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tA: { value: a }, tAn: { value: an }, tB: { value: b }, tBn: { value: bn }, uS: { value: new THREE.Vector4(1 / scaleA, 1 / scaleB, rag, sharp) }, uR: { value: new THREE.Vector4(rough, roughB, bump, wear) },
      uLine: { value: new THREE.Color(lines ?? '#000') }, uTrim: { value: new THREE.Color(trim ?? '#000') }, uOn: { value: new THREE.Vector2(lines ? 1 : 0, trim ? 1 : 0) }, uTB: { value: new THREE.Color(tintB) }, uTA: { value: new THREE.Color(tintA) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEdge, aCut; attribute vec2 aRoad; varying float vCut; varying float vEdge; varying vec2 vRoad; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge; vCut = aCut; vRoad = aRoad; vW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vEdge, vCut; varying vec2 vRoad; varying vec3 vW; uniform sampler2D tA, tAn, tB, tBn; uniform vec4 uS, uR; uniform vec3 uLine, uTrim, uTB, uTA; uniform vec2 uOn; float gMix; ${NOISE}`)
      .replace('#include <map_fragment>', `
      if (vCut > 0.001) discard;
      vec2 uA = vRoad * uS.x, uB = vW.xz * uS.y; float n1 = fbm(vW.xz * 0.35), n2 = fbm(vW.xz * 0.035 + 7.0);
      gMix = smoothstep(-uS.w, uS.w, vEdge + (n1 - 0.47) * uS.z * 2.0);
      vec3 cA = texture2D(tA, uA).rgb * uTA, cB = mix(texture2D(tB, uB).rgb, texture2D(tB, uB * 0.31 + 0.4).rgb, 0.4) * uTB;
      cA *= 0.90 + 0.22 * n2; cB *= 0.74 + 0.55 * n2;
      float ad = abs(vRoad.x);
      cA *= 1.0 + uR.w * (smoothstep(1.6, 0.2, abs(ad - 2.6)) - 0.35);
      cB *= 1.0 - 0.30 * smoothstep(1.4, 0.0, vEdge) * (1.0 - uOn.y);
      if (uOn.x > 0.5) { float e = -vEdge, w = 0.035 + fwidth(vRoad.x); float l = smoothstep(0.16 + w, 0.16, abs(e - 0.75)); l = max(l, smoothstep(0.08 + w, 0.08, abs(ad - (ad + e) * 0.3333))); cA = mix(cA, uLine, l * (0.55 + 0.45 * n1)); }
      if (uOn.y > 0.5) { float e = -vEdge; cA = mix(cA, uTrim, smoothstep(0.86, 0.80, e)); cA = mix(cA, vec3(1.0, 0.95, 0.85), smoothstep(0.10, 0.07, abs(e - 0.82))); cB *= 1.0 - 0.45 * smoothstep(0.9, 0.0, vEdge); }
      diffuseColor.rgb *= mix(cA, cB, gMix);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(uR.x, uR.y, gMix);')
      .replace('#include <normal_fragment_maps>', `
      vec3 nA = texture2D(tAn, uA).xyz * 2.0 - 1.0, nB = texture2D(tBn, uB).xyz * 2.0 - 1.0; vec3 nT = mix(nA, nB, gMix);
      float fade = 1.0 / (1.0 + dot(vViewPosition, vViewPosition) * 0.00012);
      normal = normalize(normal + (viewMatrix * vec4(nT.x, 0.0, -nT.y, 0.0)).xyz * uR.z * fade);`);
  };
  return m;
}

/** Sky dome: gradient, sun or moon, drifting painted clouds and stars. */
export function skyMaterial(o) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(o.top) }, uMid: { value: new THREE.Color(o.mid) }, uLow: { value: new THREE.Color(o.low) }, uGround: { value: new THREE.Color(o.ground ?? o.low) }, uSun: { value: o.sun.clone().normalize() }, uSunC: { value: new THREE.Color(o.sunColor) },
      uP: { value: new THREE.Vector4(o.sunSize ?? 0.03, o.glow ?? 1, o.clouds ?? 0.5, o.stars ?? 0) }, uCloudA: { value: new THREE.Color(o.cloudLight ?? '#fff') }, uCloudB: { value: new THREE.Color(o.cloudDark ?? '#a9b') }, uTime: shared.time, uSunPow: { value: o.sunPower ?? 14 }, uMoon: { value: o.moon ? 1 : 0 },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uLow, uGround, uSun, uSunC, uCloudA, uCloudB; uniform vec4 uP; uniform float uTime, uSunPow, uMoon; ${NOISE}
    void main(){
      vec3 d = normalize(vD); float y = d.y;
      vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.22, y)); c = mix(c, uTop, smoothstep(0.16, 0.75, y)); c = mix(c, uGround, smoothstep(0.0, -0.25, y));
      float a = max(dot(d, uSun), 0.0), ang = acos(min(a, 1.0));
      c += uSunC * (pow(a, 6.0) * 0.28 + pow(a, 60.0) * 0.45) * uP.y;
      if (uP.w > 0.0 && y > 0.0) { vec2 q = d.xz / (0.35 + y) * 46.0; vec2 i = floor(q); float r = h21(i); vec2 f = fract(q) - 0.5 - (vec2(h21(i + 3.1), h21(i + 7.7)) - 0.5) * 0.7; c += vec3(0.9, 0.95, 1.0) * step(0.86, r) * smoothstep(0.09 * r, 0.0, length(f)) * uP.w * (0.6 + 0.4 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.0, 0.3, y); }
      float disc = smoothstep(uP.x, uP.x * 0.9, ang);
      vec3 sc = uSunC * uSunPow;
      if (uMoon > 0.5) { vec2 m = (d.xz - uSun.xz) / uP.x; sc *= 0.72 + 0.4 * fbm(m * 1.9 + 4.0); }
      c = mix(c, sc, disc);
      if (uP.z > 0.0 && y > 0.01) {
        vec2 p = d.xz / (y + 0.16) * 1.15 + vec2(uTime * 0.006, 0.0);
        float n = fbm(p * 1.5 + fbm(p * 2.1) * 0.7), cov = mix(0.72, 0.36, uP.z), k = smoothstep(cov, cov + 0.16, n) * smoothstep(0.01, 0.16, y);
        float lit = smoothstep(cov + 0.30, cov, fbm(p * 1.5 + uSun.xz * 0.16 + fbm(p * 2.1) * 0.7));
        vec3 cc = mix(uCloudB, uCloudA, lit) + uSunC * pow(a, 10.0) * 0.6;
        c = mix(c, cc, k * 0.92);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
  });
}

/** Glowing chevrons that race along a boost pad. */
export const padMaterial = (c1 = PALETTE.yolk, c2 = '#ff4a1c') => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uTime: shared.time, a: { value: new THREE.Color(c1) }, b: { value: new THREE.Color(c2) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 a, b; void main(){
    vec2 p = vUv; float x = abs(p.x - 0.5) * 2.0; float e = smoothstep(1.0, 0.92, x) * smoothstep(0.0, 0.05, p.y) * smoothstep(1.0, 0.95, p.y);
    float v = fract(p.y * 2.6 + x * 0.55 - uTime * 2.6); float k = smoothstep(0.0, 0.08, v) * smoothstep(0.56, 0.48, v);
    float rim = smoothstep(0.80, 0.86, x);
    vec3 c = mix(b * 0.55, a * 3.6, k); c = mix(c, a * 2.2, rim); gl_FragColor = vec4(c, e * (0.62 + 0.38 * max(k, rim)));
  }`,
});

/** Puddles of mud, oil, syrup and milk. */
export function puddleMaterial(color, rough = 0.12, opacity = 0.92, edge = 0.82, pow = 2) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, transparent: true, opacity, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false, envMapIntensity: rough > 0.3 ? 0.6 : 1.4 });
  m.customProgramCacheKey = () => `puddle${edge}|${pow}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv * 2.0 - 1.0; vW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP; varying vec3 vW; ${NOISE}`)
      .replace('#include <map_fragment>', `float r = pow(pow(abs(vP.x), ${pow.toFixed(1)}) + pow(abs(vP.y), ${pow.toFixed(1)}), ${(1 / pow).toFixed(4)}) + (fbm(vW.xz * 0.6) - 0.5) * 0.45; diffuseColor.a *= smoothstep(${edge.toFixed(2)}, ${(edge - 0.07).toFixed(2)}, r); diffuseColor.rgb *= 0.75 + 0.5 * fbm(vW.xz * 1.3);`)
      .replace('#include <normal_fragment_maps>', `vec2 e = vec2(0.05, 0.0); float h0 = fbm(vW.xz * 0.9), hx = fbm((vW.xz + e.xy) * 0.9), hz = fbm((vW.xz + e.yx) * 0.9); float lip = smoothstep(${(edge - 0.18).toFixed(2)}, ${edge.toFixed(2)}, r);
        normal = normalize(normal + (viewMatrix * vec4((h0 - hx) * 6.0 + vP.x * lip * 0.7, 0.0, (h0 - hz) * 6.0 + vP.y * lip * 0.7, 0.0)).xyz * 0.5);`);
  };
  return m;
}

export function waterMaterial(color, { deep = '#0b3a4a', rough = 0.08, scale = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.1, envMapIntensity: 1.6, transparent: true, opacity: 0.94 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time; s.uniforms.uDeep = { value: new THREE.Color(deep) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; uniform vec3 uDeep; ${NOISE}
      float wv(vec2 p){ return fbm(p + vec2(uTime * 0.35, uTime * 0.22)) + 0.6 * fbm(p * 1.9 - vec2(uTime * 0.42, -uTime * 0.3)); }`)
      .replace('#include <map_fragment>', `vec2 wp = vW.xz * ${(0.32 * scale).toFixed(3)}; float w0 = wv(wp); diffuseColor.rgb = mix(uDeep, diffuseColor.rgb, smoothstep(0.45, 1.05, w0));`)
      .replace('#include <normal_fragment_maps>', 'float wx = wv(wp + vec2(0.06, 0.0)), wz = wv(wp + vec2(0.0, 0.06)); normal = normalize(normal + (viewMatrix * vec4((w0 - wx) * 2.6, 0.0, (w0 - wz) * 2.6, 0.0)).xyz);');
  };
  return m;
}

/** Tufts of grass drawn in one go, bending in the wind and away from nothing in particular. */
export function grassMaterial(root, tip) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time; s.uniforms.uWind = shared.wind; s.uniforms.uRoot = { value: new THREE.Color(root) }; s.uniforms.uTip = { value: new THREE.Color(tip) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uWind; varying float vH; varying float vR; ${NOISE}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vH = position.y; vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vR = fbm(ip.xz * 0.06);
        float g = vn(ip.xz * 0.05 + uTime * 0.7), a = uTime * 2.2 + ip.x * 0.3 + ip.z * 0.23; float b = vH * vH * uWind * (0.16 + 0.55 * g);
        transformed.x += b * (0.7 + 0.3 * sin(a)); transformed.z += b * 0.5 * cos(a * 0.9); transformed.y -= b * b * 0.35;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying float vR; uniform vec3 uRoot, uTip;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = mix(uRoot, uTip, smoothstep(0.0, 1.0, vH)) * (0.72 + 0.6 * vR);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

/** Fire, used for jets, burners and braziers. It fades towards its edges, so it has no hard rim, and close to the camera, so it is never a wall of light across the picture. */
export const flameMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, uniforms: { uTime: shared.time, k: { value: 1 } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = v.xyz; gl_Position = projectionMatrix * v; }',
  fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform float uTime, k; ${NOISE} void main(){
    float h = vUv.y / max(k, 0.01), round = abs(vUv.x - 0.5) * 16.0; // mirrored, so there is no seam up the back
    float n = fbm(vec2(round, vUv.y * 4.0 - uTime * 3.6)), lick = fbm(vec2(round * 0.45 + 9.0, vUv.y * 1.5 - uTime * 2.1));
    float heat = n * 0.75 + lick * 0.75 + 0.42 - h * 1.05;
    float a = smoothstep(0.42, 0.78, heat) * smoothstep(1.05, 0.6, h) * smoothstep(0.0, 0.07, vUv.y) * step(0.01, k);
    a *= smoothstep(0.05, 0.6, abs(dot(normalize(vN), normalize(vV)))) * smoothstep(2.0, 7.5, length(vV));
    vec3 c = mix(vec3(1.5, 0.16, 0.03), vec3(1.7, 0.62, 0.05), smoothstep(0.5, 0.85, heat)); c = mix(c, vec3(1.9, 1.25, 0.35), smoothstep(0.85, 1.2, heat));
    gl_FragColor = vec4(c * a, a * 0.8); }`,
});

/** A slow sea of cloud, far below. */
export const cloudSeaMaterial = (light, dark, far) => new THREE.ShaderMaterial({
  fog: false, uniforms: { uTime: shared.time, a: { value: new THREE.Color(light) }, b: { value: new THREE.Color(dark) }, c: { value: new THREE.Color(far) } },
  vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
  fragmentShader: `varying vec3 w; uniform float uTime; uniform vec3 a, b, c; ${NOISE} void main(){
    vec2 p = w.xz * 0.011 + uTime * 0.008; float n = fbm(p + fbm(p * 2.0 + 3.0) * 0.8), l = fbm(p + vec2(0.10, -0.07) + fbm(p * 2.0 + 3.0) * 0.8);
    vec3 k = mix(b, a, clamp(smoothstep(0.32, 0.72, n) * 0.75 + (n - l) * 3.0, 0.0, 1.0)); float d = length(w.xz - cameraPosition.xz);
    gl_FragColor = vec4(mix(k, c, smoothstep(140.0, 760.0, d)), 1.0); }`,
});
