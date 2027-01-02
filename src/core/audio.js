import audioIndex from '../../public/audio/index.json' with { type: 'json' };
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

// Approximate an equal-power crossfade with two ramps. If the player backs
// out halfway through, take the next ramp from the level we actually reached.
function fadeMusic(gain, target, t, duration) {
  const from = gain.value;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(from, t);
  const middle = target ? from + (1 - from) * Math.SQRT1_2 : from * Math.SQRT1_2;
  gain.linearRampToValueAtTime(middle, t + duration / 2);
  gain.linearRampToValueAtTime(target, t + duration);
}

/** Music that loops without a seam and effects cut from one sprite sheet, placed around the listener. */
export class Sound {
  constructor(settings) { this.settings = settings; this.buf = {}; this.last = {}; this.beds = {}; this.live = 0; this.recentMenus = []; }

  async load() {
    this.ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
    const c = this.ctx, { mix, master } = output(c); this.master = master; // the last thing before the speakers
    this.mus = c.createGain(); this.duckG = c.createGain(); this.mus.connect(this.duckG).connect(mix); this.fx = c.createGain(); this.fx.connect(mix); this.volume();
    // Ship loop points in the versioned game bundle. A separately cached
    // index from an earlier release can turn a whole course into a one-shot.
    this.index = audioIndex;
    await this.get('sfx');
  }

  volume() { if (!this.ctx) return; this.mus.gain.value = (this.settings.music / 10) ** 1.5 * 1.25; this.fx.gain.value = (this.settings.sfx / 10) ** 1.5 * 0.95; }
  unlock() { if (this.ctx?.state === 'suspended' || this.ctx?.state === 'interrupted') this.ctx.resume(); }
  get running() { return this.ctx?.state === 'running'; }

  get(name) {
    if (this.buf[name]) return this.buf[name];
    let attempt = 0;
    const job = retry(async () => {
      // A successful HTTP response can still be unreadable or end mid-loop.
      // Decode inside the retry and don't reuse a bad cached response.
      const r = await fetch(url(`audio/${name}.mp3`), { cache: attempt++ ? 'reload' : 'default' });
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      const buffer = await this.ctx.decodeAudioData(await r.arrayBuffer());
      const length = this.index.loops[name];
      if (length && buffer.duration < this.index.pad + length) throw new Error('Incomplete audio loop');
      return buffer;
    }).then((b) => (job.ready = b))
      .catch((e) => { if (this.buf[name] === job) delete this.buf[name]; throw e; });
    return this.buf[name] = job;
  }

  menuMusic(name, paused = false) { return this.music(name, { menu: true, paused }); }

  musicSource(name, buffer, output, when, elapsed = 0) {
    const s = this.ctx.createBufferSource(), level = this.ctx.createGain();
    s.buffer = buffer;
    // Only the film ends. Every other score has a copy of the opposite
    // end at each edge, so the decoded duration also gives us a fallback.
    const { pad, loops } = this.index;
    const length = name === 'opening' ? 0 : loops[name] ?? buffer.duration - 2 * pad;
    if (length > 0) {
      s.loop = true; s.loopStart = pad; s.loopEnd = pad + length;
      s.onended = () => {
        // Fades and lap changes retire the old source before it ends.
        // Only recover a source that still owns the active or paused mix.
        const track = this.now?.s === s ? this.now : this.parked;
        if (track?.s !== s || this.ctx.state === 'closed') return;
        const origin = track.finalAt ?? track.t0, t = Math.max(origin, this.ctx.currentTime);
        const next = this.musicSource(name, buffer, output, t, t - origin);
        next.level.gain.value = 0;
        fadeMusic(next.level.gain, 1, t, .025);
        Object.assign(track, next);
      };
    }
    s.connect(level).connect(output);
    s.start(when, s.loop ? s.loopStart + elapsed % length : 0);
    return { s, level };
  }

  startMusic(name, buffer, t, menu) {
    const g = this.ctx.createGain();
    // Three beats of the title fit two menu beats. Keep a common origin
    // even after several loops or a trip back through the menus.
    const t0 = menu && this.now?.menu ? this.now.t0 : t;
    g.gain.value = 0;
    g.connect(this.mus);
    return { name, g, t0, menu, ...this.musicSource(name, buffer, g, t, t - t0) };
  }

  async music(name, { fade = 0.5, menu = false, paused = false, restart = false, final = false } = {}) {
    const c = this.ctx;
    if (!c || !this.index) return;
    // Back can cancel a slow download even when the right tune is already playing.
    const request = this.request = { name };
    const old = this.now;
    if (!restart && old?.name === name) {
      request.track = old;
      if (final) return this.finalLap(name);
      return;
    }
    const resume = !restart && this.parked?.name === name;
    const finale = name + '-final', hasFinale = !!this.index.loops[finale];
    const key = final && hasFinale && !resume ? finale : name;
    let buffer;
    if (name && !resume) {
      const job = this.get(key);
      try { buffer = await job; }
      catch (e) {
        console.warn('Music unavailable:', key, e.message);
        // Fade out the last course even if this one couldn't start.
        if (!hasFinale) return;
      }
      // A cancelled download should not keep a whole decoded track in memory.
      if (this.request !== request) {
        if (this.request.name !== name && name !== 'title' && name !== 'opening' && this.buf[key] === job) delete this.buf[key];
        return;
      }
      // A decoded stereo menu costs about 13 MB. Keep the title and the last few pages.
      if (menu && name !== 'title') {
        this.recentMenus = [name, ...this.recentMenus.filter((k) => k !== name)];
        if (this.recentMenus.length > 3) delete this.buf[this.recentMenus.pop()];
      } else if (!menu && name !== 'opening') {
        // Keep the current race for pause and retry. The fading source holds
        // its own buffer until playback stops, even after cache eviction.
        if (this.lastRace && this.lastRace !== name) {
          delete this.buf[this.lastRace];
          delete this.buf[this.lastRace + '-final'];
        }
        this.lastRace = name;
        // Preload only this course's finale without holding up the starting grid.
        if (hasFinale && key !== finale) this.get(finale).catch(() => {});
      }
    }

    const t = c.currentTime;
    // Keep the whole race mix running silently under Pause and its submenus.
    if (paused && old && !old.menu) this.parked = old;
    if (old) {
      fadeMusic(old.g.gain, 0, t, fade);
      if (old !== this.parked) old.s.stop(t + fade);
    }
    if (resume) this.now = this.parked;
    else this.now = buffer ? this.startMusic(key, buffer, t, menu) : null;
    if (this.now && key === finale) Object.assign(this.now, { name, final: key, finalAt: t });
    request.track = this.now;
    if (!paused && this.parked) {
      if (!resume) this.parked.s.stop();
      this.parked = null;
    }
    if (this.now) fadeMusic(this.now.g.gain, 1, t, old ? fade : 0.025);
    if (resume && final) return this.finalLap(name);
  }

  /** Seconds since the current tune began, for cutting pictures to it. */
  get clock() { return this.now?.t0 !== undefined && this.running ? this.ctx.currentTime - this.now.t0 : null; }
  /** Cue a new downbeat under the end of the lap call. Track fades sit
   * inside the race gain so Pause and Results can interrupt at any time. */
  async finalLap(name) {
    if (this.request?.name !== name) return;
    const race = this.request.track, key = name + '-final', length = this.index.loops[key];
    if (!length) return;
    // A failed or stalled opener must not swallow the only lap event. Replace
    // its request so a late decode can't take the music back to lap one.
    if (!race) return this.music(name, { final: true, restart: true });
    if (race.final || race.pending) return;
    race.pending = true;
    const cue = this.ctx.currentTime + .7;
    let buffer;
    try { buffer = await this.get(key); }
    catch (e) { console.warn('Music unavailable:', key, e.message); return; }
    finally { race.pending = false; }
    if (race !== this.now && race !== this.parked) return;
    const beat = length / (32 * 4);
    const earliest = Math.max(cue, this.ctx.currentTime + .06);
    const at = race.t0 + Math.ceil((earliest - race.t0) / beat) * beat;
    const next = this.musicSource(key, buffer, race.g, at);
    next.level.gain.value = 0;
    fadeMusic(race.level.gain, 0, at - .05, .18);
    fadeMusic(next.level.gain, 1, at, .13);
    race.s.stop(at + .13);
    Object.assign(race, next, { final: key, finalAt: at });
  }
  duck(k = 0.35, t = 0.8) { if (!this.ctx) return; const g = this.duckG.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(k, n, 0.04); g.setTargetAtTime(1, n + t, 0.35); }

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
