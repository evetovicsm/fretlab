/* Audio engine: synthesized backing band, plucked guitar notes, and a look-ahead clock. */
(function (GS) {
  'use strict';

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  class Engine {
    constructor() {
      this.ctx = null;
      this.tempo = 90;
      this.style = 'rock';
      this.playing = false;
      this.mix = { drums: 0.8, bass: 0.8, chords: 0.6, guide: 0.7, click: 0 };
      this.listeners = [];
      this.pluckCache = new Map();
      this.progression = [];
      this.guideSeq = [];
      this.guideRate = 2; // notes per beat
    }

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);

      this.bus = {};
      for (const k of Object.keys(this.mix)) {
        const g = ctx.createGain();
        g.gain.value = this.mix[k];
        g.connect(this.master);
        this.bus[k] = g;
      }
      // Small room reverb for chords and guide notes.
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.impulse(1.6);
      const rvGain = ctx.createGain();
      rvGain.gain.value = 0.22;
      this.reverb.connect(rvGain).connect(this.master);

      // Shared noise buffer for drums.
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      // iOS: playing an <audio> element puts the page in "playback" mode so Web Audio
      // is heard even with the ring/silent switch on.
      try {
        const sr = 8000, n = 800;
        const buf = new ArrayBuffer(44 + n * 2);
        const v = new DataView(buf);
        const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
        v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true);
        v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
        const a = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
        a.play().catch(() => {});
      } catch (e) { /* not critical */ }
    }

    impulse(seconds) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const ch = buf.getChannelData(c);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      return buf;
    }

    setMix(k, v) {
      this.mix[k] = v;
      if (this.bus) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    }

    on(fn) { this.listeners.push(fn); }
    emit(ev) { for (const fn of this.listeners) fn(ev); }

    /* ---------- instruments ---------- */

    kick(t) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(this.bus.drums);
      o.start(t); o.stop(t + 0.4);
    }

    snare(t, vel = 1) {
      const ctx = this.ctx;
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      n.connect(hp).connect(g).connect(this.bus.drums);
      n.start(t); n.stop(t + 0.2);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.4 * vel, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(og).connect(this.bus.drums);
      o.start(t); o.stop(t + 0.12);
    }

    hat(t, vel = 1, open = false) {
      const ctx = this.ctx;
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 7000;
      const g = ctx.createGain();
      const dur = open ? 0.25 : 0.05;
      g.gain.setValueAtTime(0.22 * vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp).connect(g).connect(this.bus.drums);
      n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
    }

    click(t, accent) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.frequency.value = accent ? 1600 : 1100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      o.connect(g).connect(this.bus.click);
      o.start(t); o.stop(t + 0.05);
    }

    bass(t, midi, dur) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(midi);
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = mtof(midi);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2;
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(260, t + 0.2);
      const g = ctx.createGain();
      const end = t + dur;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.008);
      g.gain.setTargetAtTime(0.25, t + 0.02, 0.15);
      g.gain.setTargetAtTime(0.0001, end - 0.03, 0.02);
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g).connect(this.bus.bass);
      o.start(t); o2.start(t);
      o.stop(end + 0.15); o2.stop(end + 0.15);
    }

    // Electric-piano-ish keys: sine + soft triangle with bell attack.
    keys(t, notes, dur, vel = 1) {
      const ctx = this.ctx;
      const g = ctx.createGain();
      const end = t + dur;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16 * vel, t + 0.01);
      g.gain.setTargetAtTime(0.09 * vel, t + 0.02, 0.4);
      g.gain.setTargetAtTime(0.0001, end, 0.08);
      g.connect(this.bus.chords);
      g.connect(this.reverb);
      for (const m of notes) {
        const f = mtof(m);
        const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = f;
        const b = ctx.createOscillator(); b.type = 'triangle'; b.frequency.value = f * 2; b.detune.value = 4;
        const bg = ctx.createGain(); bg.gain.value = 0.25;
        a.connect(g); b.connect(bg).connect(g);
        a.start(t); b.start(t); a.stop(end + 0.6); b.stop(end + 0.6);
      }
    }

    // Warm sustained pad for ballads and drones.
    pad(t, notes, dur) {
      const ctx = this.ctx;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1400;
      const g = ctx.createGain();
      const end = t + dur;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.35);
      g.gain.setValueAtTime(0.07, end - 0.1);
      g.gain.linearRampToValueAtTime(0.0001, end + 0.4);
      lp.connect(g);
      g.connect(this.bus.chords);
      g.connect(this.reverb);
      for (const m of notes) {
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
          o.connect(lp); o.start(t); o.stop(end + 0.5);
        }
      }
    }

    // Karplus–Strong plucked string, rendered once per note and cached.
    pluckBuffer(midi) {
      if (this.pluckCache.has(midi)) return this.pluckCache.get(midi);
      const ctx = this.ctx;
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 1.6);
      const buf = ctx.createBuffer(1, len, sr);
      const out = buf.getChannelData(0);
      const period = sr / mtof(midi);
      const N = Math.max(2, Math.floor(period));
      const frac = period - N;
      const line = new Float32Array(N + 1);
      for (let i = 0; i <= N; i++) line[i] = Math.random() * 2 - 1;
      // Soften the initial burst (pick position / brightness).
      for (let i = 1; i <= N; i++) line[i] = 0.5 * (line[i] + line[i - 1]);
      let idx = 0;
      let prev = 0;
      const decay = 0.996 - Math.max(0, midi - 60) * 0.0004;
      for (let i = 0; i < len; i++) {
        const cur = line[idx];
        const nextI = (idx + 1) % (N + 1);
        const v = (cur * (1 - frac) + line[nextI] * frac);
        const filtered = decay * 0.5 * (v + prev);
        prev = v;
        line[idx] = filtered;
        out[i] = cur;
        idx = nextI;
      }
      this.pluckCache.set(midi, buf);
      return buf;
    }

    pluck(midi, t, vel = 1, dest) {
      this.ensure();
      const ctx = this.ctx;
      t = t || ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.pluckBuffer(midi);
      const g = ctx.createGain();
      g.gain.value = 0.55 * vel;
      src.connect(g);
      g.connect(dest || this.bus.guide);
      g.connect(this.reverb);
      src.start(t);
    }

    /** Tap-to-hear on the fretboard, independent of the guide volume. */
    preview(midi) {
      this.ensure();
      this.pluck(midi, 0, 1, this.master);
    }

    /* ---------- transport ---------- */

    setProgression(chords) { this.progression = chords; }
    setGuide(seq, rate) { this.guideSeq = seq; this.guideRate = rate; this.guideIndex = 0; }

    totalBars() {
      return this.progression.reduce((a, c) => a + c.bars, 0) || 1;
    }

    chordAtBar(bar) {
      const total = this.totalBars();
      let b = ((bar % total) + total) % total;
      for (let i = 0; i < this.progression.length; i++) {
        const c = this.progression[i];
        if (b < c.bars) return { chord: c, index: i, barInChord: b };
        b -= c.bars;
      }
      return { chord: this.progression[0], index: 0, barInChord: 0 };
    }

    start(countIn = true) {
      this.ensure();
      if (this.playing) return;
      this.playing = true;
      this.step = countIn ? -16 : 0; // 16th-note step counter; negative = count-in bar
      this.guideIndex = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.schedule(), 25);
      this.schedule();
      this.emit({ type: 'start' });
    }

    stop() {
      if (!this.playing) return;
      this.playing = false;
      clearInterval(this.timer);
      this.emit({ type: 'stop' });
    }

    stepDur() {
      return 60 / this.tempo / 4;
    }

    schedule() {
      const ahead = 0.12;
      while (this.nextTime < this.ctx.currentTime + ahead) {
        this.playStep(this.step, this.nextTime);
        let dur = this.stepDur();
        // Shuffle: lengthen on-beat 8th, shorten off-beat 8th (triplet feel).
        if (this.style === 'shuffle') {
          const pos = ((this.step % 4) + 4) % 4;
          if (pos === 0 || pos === 1) dur *= 4 / 3;
          else dur *= 2 / 3;
        }
        this.nextTime += dur;
        this.step++;
      }
    }

    playStep(step, t) {
      const s16 = ((step % 16) + 16) % 16; // position in bar
      const beat = Math.floor(s16 / 4);
      const sub = s16 % 4;
      const delay = Math.max(0, (t - this.ctx.currentTime) * 1000);

      if (step < 0) {
        // Count-in: four clicks.
        if (sub === 0) {
          this.click(t, beat === 0);
          this.hat(t, 0.8);
          setTimeout(() => this.emit({ type: 'countin', beat: 4 - beat }), delay);
        }
        return;
      }

      const bar = Math.floor(step / 16);
      const { chord, index, barInChord } = this.chordAtBar(bar);
      if (!chord) return;

      if (sub === 0) {
        if (this.mix.click > 0) this.click(t, beat === 0);
        setTimeout(() => this.emit({ type: 'beat', bar, beat, chordIndex: index, barInChord }), delay);
      }

      this.drums(s16, t);
      this.bassLine(s16, t, chord, barInChord);
      this.comp(s16, t, chord, barInChord);
      this.guideStep(step, s16, t, delay);
    }

    drums(s, t) {
      const st = this.style;
      if (st === 'rock') {
        if (s % 2 === 0) this.hat(t, s % 4 === 0 ? 1 : 0.6);
        if (s === 0 || s === 8 || s === 10) this.kick(t);
        if (s === 4 || s === 12) this.snare(t);
      } else if (st === 'shuffle') {
        // In shuffle, steps 0 and 2 of each beat land on the triplet grid.
        if (s % 4 === 0 || s % 4 === 2) this.hat(t, s % 4 === 0 ? 1 : 0.55);
        if (s === 0 || s === 8) this.kick(t);
        if (s === 4 || s === 12) this.snare(t);
      } else if (st === 'ballad') {
        if (s % 4 === 0) this.hat(t, 0.6);
        if (s === 0 || s === 6) this.kick(t);
        if (s === 8) this.snare(t, 0.9);
      } else if (st === 'funk') {
        this.hat(t, s % 4 === 0 ? 0.9 : s % 2 === 0 ? 0.6 : 0.35, s === 14);
        if (s === 0 || s === 3 || s === 10) this.kick(t);
        if (s === 4 || s === 12) this.snare(t);
        if (s === 7 || s === 9) this.snare(t, 0.25);
      }
      // 'none' = no drums
    }

    bassLine(s, t, chord, barInChord) {
      const root = chord.bass;
      const sd = this.stepDur();
      const st = this.style;
      if (st === 'rock') {
        if (s % 2 === 0) this.bass(t, root, sd * 1.8);
      } else if (st === 'shuffle') {
        // Boogie: 1 3 5 6 b7 6 5 3 on 8ths.
        const third = chord.minor ? 3 : 4;
        const line = [0, third, 7, 9, 10, 9, 7, third];
        if (s % 2 === 0) this.bass(t, root + line[s / 2], sd * 2.4);
      } else if (st === 'ballad') {
        if (s === 0) this.bass(t, root, sd * 11);
        if (s === 12) this.bass(t, root + 7, sd * 3.5);
      } else if (st === 'funk') {
        const pat = { 0: 0, 3: 12, 6: 0, 10: 7, 11: 10, 14: 12 };
        if (s in pat) this.bass(t, root + pat[s], sd * 1.2);
      } else if (st === 'none') {
        if (s === 0 && barInChord === 0) this.bass(t, root, sd * 16 * chord.bars - 0.05);
      }
    }

    comp(s, t, chord, barInChord) {
      const sd = this.stepDur();
      const v = chord.voicing;
      const st = this.style;
      if (st === 'rock') {
        if (s === 0) this.keys(t, v, sd * 5);
        if (s === 6) this.keys(t, v, sd * 3, 0.7);
        if (s === 8) this.keys(t, v, sd * 5, 0.85);
        if (s === 14) this.keys(t, v, sd * 2, 0.6);
      } else if (st === 'shuffle') {
        if (s === 4 || s === 12) this.keys(t, v, sd * 2.5);
        if (s === 6 || s === 14) this.keys(t, v, sd * 1.5, 0.6);
      } else if (st === 'ballad') {
        if (s === 0 && barInChord === 0) this.pad(t, v, sd * 16 * chord.bars - 0.05);
        if (s % 4 === 0) this.keys(t, v, sd * 3, 0.45);
      } else if (st === 'funk') {
        if ([2, 6, 7, 11, 14].includes(s)) this.keys(t, v.map((m) => m + 12), sd * 0.7, 0.8);
      } else if (st === 'none') {
        if (s === 0 && barInChord === 0) this.pad(t, v, sd * 16 * chord.bars - 0.05);
      }
    }

    guideStep(step, s16, t, delay) {
      if (!this.guideSeq.length) return;
      const every = 4 / this.guideRate; // 16th steps per guide note
      if (s16 % every !== 0) return;
      const i = this.guideIndex % this.guideSeq.length;
      const note = this.guideSeq[i];
      this.guideIndex++;
      if (this.mix.guide > 0) this.pluck(note.midi, t, 0.9);
      setTimeout(() => this.emit({ type: 'guide', index: i, note }), delay);
    }
  }

  GS.audio = new Engine();
})(window.GS = window.GS || {});
