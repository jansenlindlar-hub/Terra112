// Triebwerksklang des Jetpacks – vollständig erzeugt (WebAudio), keine Aufnahme.
// Vier Schichten, alle nach Schub geregelt:
//   Grollen   – tiefes Rauschen (Verbrennung), trägt die Lautstärke
//   Fauchen   – helles Rauschen (Abgasstrahl), kommt erst mit viel Schub dazu
//   Turbine   – zwei leicht verstimmte Töne, deren Höhe mit der Drehzahl steigt
//   Wummern   – langsame Schwebung im Grollen, damit der Klang nicht steht
// Der Klang hängt am Hauptregler der Klanglandschaft und schweigt mit ihr.

export class JetSound {
  /**
   * @param {AudioContext} ctx
   * @param {AudioNode} out   Ziel (Hauptregler)
   * @param {AudioBuffer} noise  Rauschpuffer der Klanglandschaft (wird geteilt)
   */
  constructor(ctx, out, noise) {
    this.ctx = ctx;
    this.level = 0;
    const g = (v = 0) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const filter = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    this.master = g(0);
    // sanfter Begrenzer: der Klang soll tragen, nicht drücken
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.3;
    this.master.connect(comp); comp.connect(out);

    const src = (rate) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 1.5); return s; };
    // Grollen
    this.roarF = filter('bandpass', 180, 0.55);
    this.roarG = g(0);
    src(0.8).connect(this.roarF); this.roarF.connect(this.roarG); this.roarG.connect(this.master);
    // Wummern: langsame Lautstärke-Schwebung auf dem Grollen
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11; const lfoG = g(0.0);
    lfo.connect(lfoG); lfoG.connect(this.roarG.gain); lfo.start();
    this.lfo = lfo; this.lfoG = lfoG;
    // Fauchen
    this.hissF = filter('highpass', 2400, 0.4);
    this.hissG = g(0);
    const hissLP = filter('lowpass', 7200, 0.3);
    src(1.7).connect(this.hissF); this.hissF.connect(hissLP); hissLP.connect(this.hissG); this.hissG.connect(this.master);
    // Turbine
    this.whine = [1, 1.507].map((ratio, i) => {
      const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 300 * ratio;
      const og = g(0); o.connect(og); og.connect(this.master); o.start();
      return { o, g: og, ratio };
    });
  }

  /**
   * @param {number} thrust 0…1
   * @param {number} far    0…1: Kamera weit weg (hoch oben) – der Klang tritt zurück
   */
  set(thrust, far = 0) {
    const now = this.ctx.currentTime, t = Math.max(0, Math.min(1, thrust));
    const on = t > 0.01 ? 1 : 0;
    const near = 1 - 0.55 * far;
    this.level = t;
    this.master.gain.setTargetAtTime(on * near, now, on ? 0.08 : 0.35);
    this.roarG.gain.setTargetAtTime(0.05 + 0.2 * Math.pow(t, 1.3), now, 0.12);
    this.roarF.frequency.setTargetAtTime(120 + 300 * t, now, 0.15);
    this.lfoG.gain.setTargetAtTime(0.012 + 0.03 * t, now, 0.2);
    this.lfo.frequency.setTargetAtTime(8 + 9 * t, now, 0.3);
    this.hissG.gain.setTargetAtTime(0.012 * t + 0.05 * Math.pow(t, 2.4), now, 0.1);
    this.hissF.frequency.setTargetAtTime(1900 + 1700 * t, now, 0.2);
    for (const w of this.whine) {
      w.o.frequency.setTargetAtTime((250 + 520 * Math.pow(t, 0.7)) * w.ratio, now, 0.25);   // die Turbine dreht träge hoch
      w.g.gain.setTargetAtTime((0.004 + 0.009 * t) * (w.ratio > 1 ? 0.5 : 1), now, 0.2);
    }
  }

  /** Kurzer Stoß beim Zünden. */
  ignite(noise, out) {
    const c = this.ctx, now = c.currentTime;
    const s = c.createBufferSource(); s.buffer = noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(180, now); f.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(now, Math.random(), 0.6);
  }
}
