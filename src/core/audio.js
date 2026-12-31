import { retry, url } from '../render/assets.js';

const LIMIT = -2, HARD = 20, KNEE = 0.85, CEIL = 0.98; // limiter threshold (dB) and ratio, then where the soft ceiling starts and ends

/** The way out: glue the mix together, catch sudden peaks, and never let anything past the ceiling. */
export function output(c) {
  const mix = c.createDynamicsCompressor(); mix.threshold.value = -10; mix.ratio.value = 6; mix.release.value = 0.16;
  const lim = c.createDynamicsCompressor(); lim.threshold.value = LIMIT; lim.knee.value = 0; lim.ratio.value = HARD; lim.attack.value = 0.001; lim.release.value = 0.08;
  // browsers turn a compressor's output up by a set amount; undo that so quiet sounds stay as they were. The half is for the curve, which spans -2 to 2.
  const trim = c.createGain(); trim.gain.value = 0.5 * 10 ** ((0.6 * LIMIT * (1 - 1 / HARD)) / 20);
  const ceiling = c.createWaveShaper(), room = CEIL - KNEE;
  ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 1024 - 2, a = Math.abs(x); return a < KNEE ? x : Math.sign(x) * (KNEE + room * Math.tanh((a - KNEE) / room)); });
  const master = c.createGain(); master.gain.value = 0.5; // -6 dB after compression, preserving the music/effects balance
  mix.connect(lim).connect(trim).connect(ceiling).connect(master).connect(c.destination);
  return { mix, master };
}

/** Music that loops without a seam and effects cut from one sprite sheet, placed around the listener. */
export class Sound {
  constructor(settings) { this.settings = settings; this.buf = {}; this.last = {}; this.beds = {}; this.live = 0; }

  async load() {
    this.ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
    const c = this.ctx, { mix, master } = output(c); this.master = master; // the last thing before the speakers
    this.mus = c.createGain(); this.duckG = c.createGain(); this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000; this.mus.connect(this.duckG).connect(this.filter).connect(mix); this.fx = c.createGain(); this.fx.connect(mix); this.volume();
    this.index = await retry(() => fetch(url('audio/index.json')).then((r) => r.json())); await this.get('sfx');
  }

  volume() { if (!this.ctx) return; this.mus.gain.value = (this.settings.music / 10) ** 1.5 * 1.25; this.fx.gain.value = (this.settings.sfx / 10) ** 1.5 * 0.95; }
  unlock() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }
  get running() { return this.ctx?.state === 'running'; }

  get(name) { return (this.buf[name] ??= retry(() => fetch(url(`audio/${name}.mp3`)).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); })).then((b) => this.ctx.decodeAudioData(b)).then((b) => (this.buf[name].ready = b)).catch((e) => { delete this.buf[name]; throw e; })); } // so it can be asked for again

  async music(name, { fade = 0.5, rate = 1 } = {}) {
    if (!this.ctx || this.now?.name === name) return;
    const old = this.now, me = (this.now = { name }), c = this.ctx;
    if (old?.g) { old.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); old.s.stop(c.currentTime + fade * 2); }
    if (!name) { this.now = null; return; }
    const b = await this.get(name).catch(() => null); if (this.now !== me) return;
    if (!b) { this.now = null; return; } // the connection dropped: the next screen asks again
    const s = c.createBufferSource(), g = c.createGain(), L = this.index.loops[name]; s.buffer = b; s.playbackRate.value = rate;
    if (L) { s.loop = true; s.loopStart = this.index.pad; s.loopEnd = this.index.pad + L; }
    g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, old ? fade / 3 : 0.01); s.connect(g).connect(this.mus); s.start(0, L ? this.index.pad : 0); Object.assign(me, { s, g, t0: c.currentTime });
  }

  /** Seconds since the current tune began, for cutting pictures to it. */
  get clock() { return this.now?.t0 !== undefined && this.running ? this.ctx.currentTime - this.now.t0 : null; }
  hurry(rate) { if (this.now?.s) this.now.s.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.3); }
  duck(k = 0.35, t = 0.8) { if (!this.ctx) return; const g = this.duckG.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(k, n, 0.04); g.setTargetAtTime(1, n + t, 0.35); }
  muffle(on) { if (this.ctx) this.filter.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, 0.08); }

  /** A short tune over the top of everything. */
  async jingle(name) { if (!this.ctx) return; const b = await this.get(name).catch(() => null); if (!b) return; const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.fx); s.start(); }

  /** The background sounds a scene wants, such as { crowd: 0.3 }. Every other one fades out. */
  ambience(want = {}) { for (const name of new Set([...Object.keys(this.beds), ...Object.keys(want)])) this.bed(name, want[name] ?? 0); }

  bed(name, v = 0) { // crowds, crickets
    if (!this.ctx) return;
    let b = this.beds[name];
    if (!b) { if (!v) return; b = this.beds[name] = { g: this.ctx.createGain() }; b.g.gain.value = 0; b.g.connect(this.fx); this.get(name).then((buf) => { b.s = this.ctx.createBufferSource(); b.s.buffer = buf; b.s.loop = true; b.s.loopStart = this.index.pad; b.s.loopEnd = this.index.pad + this.index.loops[name]; b.s.connect(b.g); b.s.start(0, this.index.pad); }).catch(() => setTimeout(() => { b.g.disconnect(); delete this.beds[name]; }, 10000)); }
    if (b.v !== v) { b.v = v; b.g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.4); }
  }

  play(name, { v = 1, rate = 1, pan = 0 } = {}) {
    const b = this.buf.sfx?.ready, m = this.index?.sfx[name]; if (!b || !m || v < 0.02 || !this.running) return;
    const c = this.ctx, n = c.currentTime; if (this.live > 40 || n - (this.last[name] ?? -1) < 0.035) return; this.last[name] = n;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; let e = s.connect(g);
    if (pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); e = e.connect(p); }
    e.connect(this.fx); s.start(n, m[0], m[1] + 0.05); this.live++; s.onended = () => this.live--;
  }

  /** Play at a spot in the world, heard by whichever player is closest. */
  at(name, o, cams, { v = 0.8, rate = 1 } = {}) {
    let best = 1e9, pan = 0;
    for (const c of cams) { const dx = o.x - c.r.x, dz = o.z - c.r.z, d = Math.hypot(dx, dz, (o.y - c.r.y) * 1.5); if (d < best) { best = d; const y = c.r.dir ?? 0; pan = cams.length > 1 || d < 0.1 ? 0 : (-(dx * Math.cos(y) - dz * Math.sin(y)) / (d + 5)) * 0.8; } }
    this.play(name, { v: v / (1 + (best / 11) ** 2), rate, pan });
  }
}
