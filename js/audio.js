// Tiny WebAudio synth: every sound is generated, no audio files.
// Soft, cute, never harsh: low volumes, gentle envelopes, lowpassed.

export class Audio {
  constructor() {
    this.ctx = null;
    this.volume = 0.45;
    this._chVol = 0.55; // fix1201 r2: cheese loop level (file is −23 LUFS; sits just under topping/correct cues)
    this.muted = false;
    this.musicOn = true;
    this._musicTimer = null;
    this._fire = null;
    this._last = {};
  }

  get ready() { return !!this.ctx && this.ctx.state === "running"; }

  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
      const c = this.ctx;
      this.master = c.createGain();
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -18; this.comp.ratio.value = 3;
      this.soft = c.createBiquadFilter();
      this.soft.type = "lowpass"; this.soft.frequency.value = 6500;
      this.master.connect(this.soft); this.soft.connect(this.comp); this.comp.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.connect(this.master);
      // fix1201: music gets its own path (same volume/mute via musMaster) instead of going through the SFX compressor
      // (threshold −18 dB) and the 6.5 kHz lowpass, which pumped the music down on every SFX and dulled it
      this.musMaster = c.createGain(); this.musMaster.connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = 0.42; this.mus.connect(this.musMaster);
      // white-noise buffer reused by all noisy sounds
      const len = c.sampleRate;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // iOS: play a silent buffer inside the gesture
      const s = c.createBufferSource();
      s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
      this.applyVolume();
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      });
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    if (this.musicOn) this.startMusic();
    this._loadCheese();
  }

  applyVolume() {
    if (!this.ctx) return;
    const v = this.muted ? 0 : this.volume * 0.9;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
    if (this.musMaster) this.musMaster.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }
  setVolume(v) { this.volume = v; this.applyVolume(); }
  setMuted(m) { this.muted = m; this.applyVolume(); }
  setMusic(on) { this.musicOn = on; if (on) this.startMusic(); else this.stopMusic(); }

  _ok(name, gap = 0) {
    if (!this.ctx || this.muted) return false;
    if (gap) {
      const now = performance.now();
      if (this._last[name] && now - this._last[name] < gap) return false;
      this._last[name] = now;
    }
    return true;
  }

  _tone({ type = "sine", f0 = 440, f1 = null, dur = 0.2, vol = 0.3, attack = 0.005, delay = 0, bus = null, curve = "exp" }) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    if (curve === "exp") g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    else g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  _noise({ dur = 0.2, vol = 0.2, type = "bandpass", f0 = 1000, f1 = null, q = 1, delay = 0, attack = 0.01 }) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // ── v5c SFX set A (Nadda 30 Nov): ported from mockups/effects/sfx/make-sfx.py as live WebAudio synthesis ──
  _var(k) { return 1 + (Math.random() * 2 - 1) * k; }
  _bell(f, t, d, v) {
    const c = this.ctx, out = c.createGain(); out.connect(this.sfx);
    [[1, 1, 5], [2, 0.35, 9], [3.01, 0.12, 14]].forEach(([m, a, dec]) => {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(d, 5 / dec + 0.05));
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    });
  }
  /** fix1201 r2: cheese = Nadda's pick C (t88u): a real grater recording (Freesound #515330 "Carrot on grater", freakmanson, CC0),
   *  softened, as a seamless 2.62 s loop that plays while the finger drags and fades out ~0.16 s after the last move.
   *  Same call sites as before (down + every move). Falls back to the old synth stroke until the file is decoded. */
  async _loadCheese() {
    if (this._cheeseBuf || this._cheeseLoading || !this.ctx) return;
    this._cheeseLoading = true;
    try { const r = await fetch("assets/sfx/cheese-C-loop.mp3"); const ab = await r.arrayBuffer(); this._cheeseBuf = await new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)); }
    catch (e) { this._cheeseBuf = null; }
    this._cheeseLoading = false;
  }
  cheeseA() {
    if (!this.ctx) return;
    const buf = this._cheeseBuf;
    if (!buf) { this._loadCheese(); return this._cheeseSynth(); }
    const c = this.ctx, t = c.currentTime;
    if (!this._chSrc) {
      const LOOP = 2.619138, ch = buf.getChannelData(0), lim = Math.min(ch.length, Math.round(0.08 * buf.sampleRate));
      let lead = 0; while (lead < lim && Math.abs(ch[lead]) < 1e-4) lead++;
      const ls = lead >= lim ? 0 : lead / buf.sampleRate;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      if (buf.duration >= ls + LOOP - 0.002) { src.loopStart = ls; src.loopEnd = ls + LOOP; }
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(this._chVol, t + 0.04);
      src.connect(g); g.connect(this.sfx);
      // start at a random spot in the loop so repeated drags don't always begin on the same stroke
      src.start(t, ls + Math.random() * LOOP);
      this._chSrc = src; this._chGain = g;
    }
    clearTimeout(this._chStop);
    this._chStop = setTimeout(() => this._cheeseStop(), 160);
  }
  _cheeseStop() {
    const src = this._chSrc, g = this._chGain; this._chSrc = null; this._chGain = null;
    if (!src || !this.ctx) return;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.12);
    try { src.stop(t + 0.15); } catch (e) {}
  }
  /** old cheese-A synth stroke, kept only as the fallback while the recording loads */
  _cheeseSynth() {
    if (!this._ok("cheeseA", 90)) return;
    const c = this.ctx, t = c.currentTime, r = this._var(0.04), d = 0.15;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.9 + Math.random() * 0.2;
    const am = c.createGain(); am.gain.value = 0.55;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 136 * r; lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2100 * r; bp.Q.value = 1.3;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4000;
    const env = c.createGain(); env.gain.setValueAtTime(0.0001, t);
    const curve = new Float32Array(16); for (let i = 0; i < 16; i++) curve[i] = 0.0001 + 0.5 * Math.pow(Math.sin(Math.PI * i / 15), 1.5);
    env.gain.setValueCurveAtTime(curve, t, d);
    s.connect(am); am.connect(bp); bp.connect(lp); lp.connect(env); env.connect(this.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); lfo.start(t); lfo.stop(t + d + 0.02);
    for (let i = 0; i < 2; i++) { const f = 2000 + Math.random() * 900; this._tone({ f0: f * r, f1: f * 0.92 * r, dur: 0.05, vol: 0.035, delay: 0.03 + i * 0.05 + Math.random() * 0.02 }); }
  }
  /** topping-A: round soft "pup" 520→300 Hz + tiny felt thump; ±6 % pitch + small rise per piece in a row. ≥40 ms. */
  toppingA(p = 1) {
    if (!this._ok("toppingA", 40)) return;
    const now = performance.now(); this._row = now - (this._rowT || 0) < 1500 ? Math.min(8, (this._row || 0) + 1) : 0; this._rowT = now;
    const k = p * this._var(0.06) * (1 + this._row * 0.01);
    this._tone({ f0: 520 * k, f1: 300 * k, dur: 0.09, vol: 0.32, attack: 0.004 });
    this._noise({ dur: 0.03, vol: 0.09, type: "lowpass", f0: 900, attack: 0.001 });
  }
  /** sauce-A: liquid blop rising 260→620 Hz, low-passed. ≥120 ms while dragging. */
  sauceA() {
    if (!this._ok("sauceA", 120)) return;
    const c = this.ctx, t = c.currentTime, k = this._var(0.06);
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2000;
    o.frequency.setValueAtTime(260 * k, t); o.frequency.exponentialRampToValueAtTime(620 * k, t + 0.11);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(lp); lp.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.15);
  }
  /** correct-A: music-box E6 → A6. ≥150 ms. */
  correctA(step = 0) {
    if (!this._ok("correctA", 150)) return;
    const t = this.ctx.currentTime, k = this._var(0.03) * Math.pow(2, (Math.min(step, 6) * 2) / 12 * 0.25);
    this._bell(1319 * k, t, 0.45, 0.07); this._bell(1760 * k, t + 0.08, 0.6, 0.056);
  }
  /** wrong-A: soft 2-note "boo-op" (triangle, low-passed). Never a buzzer. ≥250 ms. */
  wrongA() {
    if (!this._ok("wrongA", 250)) return;
    const c = this.ctx, t = c.currentTime, k = this._var(0.03), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500; lp.connect(this.sfx);
    [[392, 370, 0, 0.12], [330, 300, 0.13, 0.16]].forEach(([a, b, dl, d]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = "triangle";
      o.frequency.setValueAtTime(a * k, t + dl); o.frequency.exponentialRampToValueAtTime(b * k, t + dl + d);
      g.gain.setValueAtTime(0.0001, t + dl); g.gain.linearRampToValueAtTime(0.16, t + dl + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dl + d);
      o.connect(g); g.connect(lp); o.start(t + dl); o.stop(t + dl + d + 0.05);
    });
  }
  /** soft stamp thunk + tiny chime (level-clear stamp) */
  stamp() { if (!this._ok("stamp", 200)) return; this._tone({ f0: 180, f1: 80, dur: 0.18, vol: 0.32 }); this._noise({ dur: 0.08, vol: 0.08, type: "lowpass", f0: 600 }); this._bell(1568, this.ctx.currentTime + 0.12, 0.5, 0.05); }
  /** music-box arpeggio up (page colour fill) */
  arp() { if (!this._ok("arp", 300)) return; const t = this.ctx.currentTime; [1047, 1319, 1568].forEach((f, i) => this._bell(f, t + i * 0.12, 0.6, 0.06)); }

  // ── SFX ──
  tap() { if (!this._ok("tap", 40)) return; this._tone({ type: "sine", f0: 880, f1: 660, dur: 0.07, vol: 0.18 }); }
  pop(p = 1) {
    if (!this._ok("pop", 25)) return;
    this._tone({ type: "sine", f0: 620 * p, f1: 200 * p, dur: 0.11, vol: 0.32 });
    this._tone({ type: "triangle", f0: 1300 * p, f1: 900 * p, dur: 0.05, vol: 0.06 });
  }
  plink(p = 1) {
    if (!this._ok("plink", 30)) return;
    this._tone({ type: "triangle", f0: 1250 * p, f1: 1180 * p, dur: 0.22, vol: 0.16 });
    this._tone({ type: "sine", f0: 2500 * p, dur: 0.12, vol: 0.05 });
  }
  /** loop r2: crisp cue — a rising two-note plink, clearly not the single green plink (synth only) */
  plinkCrisp() {
    if (!this._ok("plinkC", 120)) return;
    this._tone({ type: "triangle", f0: 1568, f1: 1520, dur: 0.12, vol: 0.15 });
    this._tone({ type: "triangle", f0: 2093, f1: 2040, dur: 0.2, vol: 0.15, delay: 0.09 });
    this._tone({ type: "sine", f0: 4186, dur: 0.1, vol: 0.035, delay: 0.09 });
  }
  /** loop r2: short dry warning tick (needle past the green / nearly burnt) */
  warnTick(n = 1) {
    if (!this._ok("warnTick", 150)) return;
    for (let i = 0; i < n; i++) { this._tone({ type: "square", f0: 520, f1: 480, dur: 0.035, vol: 0.07, delay: i * 0.1 }); this._noise({ dur: 0.02, vol: 0.05, type: "highpass", f0: 3000, delay: i * 0.1 }); }
  }
  squish(p = 1) {
    if (!this._ok("squish", 70)) return;
    this._tone({ type: "sine", f0: 210 * p, f1: 130 * p, dur: 0.14, vol: 0.28, attack: 0.02 });
    this._noise({ dur: 0.1, vol: 0.05, type: "lowpass", f0: 700 });
  }
  swish() {
    if (!this._ok("swish", 110)) return;
    this._noise({ dur: 0.2, vol: 0.12, type: "bandpass", f0: 700, f1: 1500, q: 1.4, attack: 0.05 });
  }
  sprinkle() {
    if (!this._ok("sprinkle", 60)) return;
    for (let i = 0; i < 3; i++)
      this._tone({ type: "sine", f0: 2200 + Math.random() * 1400, dur: 0.05, vol: 0.035, delay: i * 0.018 });
  }
  whoosh() { if (!this._ok("whoosh", 150)) return; this._noise({ dur: 0.4, vol: 0.18, f0: 300, f1: 1400, q: 0.9, attack: 0.08 }); }
  thud() { if (!this._ok("thud", 80)) return; this._tone({ type: "sine", f0: 160, f1: 70, dur: 0.2, vol: 0.35 }); }
  chop() {
    if (!this._ok("chop", 80)) return;
    this._noise({ dur: 0.08, vol: 0.18, type: "highpass", f0: 2500 });
    this._tone({ type: "sine", f0: 240, f1: 90, dur: 0.12, vol: 0.25 });
  }
  crackle() {
    if (!this._ok("crackle", 30)) return;
    this._noise({ dur: 0.025 + Math.random() * 0.03, vol: 0.05 + Math.random() * 0.06, type: "highpass", f0: 1800 + Math.random() * 2000, attack: 0.002 });
  }
  ding() {
    if (!this._ok("ding", 100)) return;
    this._tone({ type: "sine", f0: 1318.5, dur: 1.3, vol: 0.22 });
    this._tone({ type: "sine", f0: 1975.5, dur: 0.9, vol: 0.09, delay: 0.002 });
    this._tone({ type: "sine", f0: 2637, dur: 0.5, vol: 0.04 });
  }
  // fix1201: one "tink" per coin as it lands, pitch rising a whole tone per coin (called at landing time, no delay)
  coin(i = 0) {
    if (!this._ok("coin", 40)) return;
    const p = Math.pow(2, Math.min(i, 9) * 2 / 12);
    this._tone({ type: "triangle", f0: 988 * p, dur: 0.07, vol: 0.11 });
    this._tone({ type: "triangle", f0: 1319 * p, dur: 0.2, vol: 0.11, delay: 0.06 });
  }
  star(i = 0) {
    if (!this._ok("star" + i)) return;
    const notes = [1047, 1319, 1568]; // fix1201: C6 E6 G6 (rising per star)
    this._tone({ type: "triangle", f0: notes[i % 3], dur: 0.35, vol: 0.16 });
    this._tone({ type: "sine", f0: notes[i % 3] * 2, dur: 0.25, vol: 0.05 });
  }
  fanfare(good = true) {
    if (!this._ok("fanfare", 500)) return;
    const seq = good ? [523, 659, 784, 1047] : [523, 587, 659];
    seq.forEach((f, i) => {
      this._tone({ type: "triangle", f0: f, dur: 0.4, vol: 0.13, delay: i * 0.11 });
      this._tone({ type: "sine", f0: f / 2, dur: 0.4, vol: 0.06, delay: i * 0.11 });
    });
  }
  error() { if (!this._ok("err", 120)) return; this._tone({ type: "triangle", f0: 330, f1: 260, dur: 0.18, vol: 0.12 }); }

  // Gentle formant "quack": soft sawtooth through two vowel formants + lowpass.
  quack(pitch = 1, happy = true) {
    if (!this._ok("quack", 160)) return;
    const n = happy ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const c = this.ctx, t = c.currentTime + k * 0.2;
      const o = c.createOscillator(); o.type = "sawtooth";
      const base = 300 * pitch * (k ? 1.08 : 1);
      o.frequency.setValueAtTime(base * 1.15, t);
      o.frequency.exponentialRampToValueAtTime(base * 0.82, t + 0.17);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2300;
      const f1 = c.createBiquadFilter(); f1.type = "bandpass"; f1.frequency.value = 850; f1.Q.value = 5;
      const f2 = c.createBiquadFilter(); f2.type = "bandpass"; f2.frequency.value = 1550; f2.Q.value = 6;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.55, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(lp); lp.connect(f1); lp.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.sfx);
      o.start(t); o.stop(t + 0.25);
    }
  }

  // Oven: low warm rumble while baking
  fireStart() {
    if (!this.ctx || this._fire) return;
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 320;
    const g = c.createGain(); g.gain.value = 0.0001;
    g.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.6);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
    this._fire = { s, g };
  }
  fireStop() {
    if (!this._fire || !this.ctx) return;
    const { s, g } = this._fire; const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.15);
    s.stop(t + 0.8); this._fire = null;
  }

  // BGM: "French Café Waltz" by DesiFreeMusic, Pixabay Content License (2 Dec 2026) — looped AudioBuffer
  async _loadMusic() {
    if (this._musicBuf) return this._musicBuf;
    if (this._musicLoading) return this._musicLoading;
    const tryLoad = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(r.status); const ab = await r.arrayBuffer(); return await new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)); };
    this._musicLoading = (async () => {
      // ogg first (gapless 32.000 s). ?v= busts the old synth bgm-C cache. mp3 is the fallback.
      try { this._musicBuf = await tryLoad("assets/music/bgm-C.ogg?v=20261202m"); }
      catch (e1) { try { this._musicBuf = await tryLoad("assets/music/bgm-C.mp3?v=20261202m"); } catch (e2) { this._musicBuf = null; } }
      this._musicLoading = null; return this._musicBuf;
    })();
    return this._musicLoading;
  }
  async startMusic() {
    if (!this.ctx || this._musicSrc || this._musicStarting) return;
    this._musicStarting = true;
    const buf = await this._loadMusic();
    this._musicStarting = false;
    if (!buf || !this.musicOn || this._musicSrc) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    // Loop the exact musical length (32 bars @ 180 bpm in 3/4 = 32.000 s). Some decoders (Safari) keep MP3
    // encoder delay/padding, which would hiccup at the seam; also trim trailing padding.
    const LOOP = 32, ch = buf.getChannelData(0), lim = Math.min(ch.length, Math.round(0.08 * buf.sampleRate));
    let lead = 0; while (lead < lim && Math.abs(ch[lead]) < 1e-4) lead++;
    let trail = 0; const n = ch.length; while (trail < lim && Math.abs(ch[n - 1 - trail]) < 1e-4) trail++;
    const ls = lead >= lim ? 0 : lead / buf.sampleRate;
    const le = (n - (trail >= lim ? 0 : trail)) / buf.sampleRate;
    if (le >= ls + LOOP - 0.002) { src.loopStart = ls; src.loopEnd = Math.min(le, ls + LOOP); }
    const g = this.ctx.createGain(); g.gain.value = 0.0001; src.connect(g); g.connect(this.mus);
    g.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.6);
    src.start(0, ls); this._musicSrc = src; this._musicGain = g;
  }
  stopMusic() {
    const src = this._musicSrc, g = this._musicGain; this._musicSrc = null; this._musicGain = null;
    if (!src || !this.ctx) return;
    g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25); try { src.stop(this.ctx.currentTime + 1.2); } catch (e) {}
  }
}
