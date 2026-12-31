// Im All trägt nichts den Schall. Zu hören ist nur, was der Anzug selbst macht: das Gebläse der Lebenserhaltung,
// der eigene Atem im Helm und die Steuerdüsen, deren Stöße über den Rucksack in den Anzug gehen.
// Alles hier ist erzeugt (gefiltertes Rauschen, ein Summton) – keine Aufnahme, keine Funksprüche.

export class HelmetSound {
  /** @param {AudioContext} ctx @param {AudioNode} out @param {AudioBuffer} noise Rauschpuffer der Klanglandschaft */
  constructor(ctx, out, noise) {
    this.ctx = ctx;
    this.bus = ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(out);
    const src = (rate) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random()); return s; };
    // Gebläse: schmales Rauschen und ein leiser Summton
    const fan = src(0.8), fb = ctx.createBiquadFilter(); fb.type = 'bandpass'; fb.frequency.value = 420; fb.Q.value = 0.9;
    const fg = ctx.createGain(); fg.gain.value = 0.05; fan.connect(fb); fb.connect(fg); fg.connect(this.bus);
    const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 118;
    const hg = ctx.createGain(); hg.gain.value = 0.012; hum.connect(hg); hg.connect(this.bus); hum.start();
    // Atem: Rauschen durch ein Bandfilter, im Atemtakt ein- und ausgeblendet
    const br = src(1.1); this.breathF = ctx.createBiquadFilter(); this.breathF.type = 'bandpass'; this.breathF.frequency.value = 900; this.breathF.Q.value = 0.7;
    this.breath = ctx.createGain(); this.breath.gain.value = 0; br.connect(this.breathF); this.breathF.connect(this.breath); this.breath.connect(this.bus);
    // Düsen: dumpfes Zischen – es kommt nur über den Anzug an
    const th = src(0.6), tf = ctx.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 520; tf.Q.value = 0.5;
    this.thrust = ctx.createGain(); this.thrust.gain.value = 0; th.connect(tf); tf.connect(this.thrust); this.thrust.connect(this.bus);
    this._phase = 0; this._on = 0; this._effort = 0;
    this.last = { on: 0, breath: 0, thrust: 0 };
  }

  /** @param {{thrust:number}|null} s null: nicht im Anzug  @param {number} dt */
  set(s, dt) {
    const now = this.ctx.currentTime, on = s ? 1 : 0;
    if (on !== this._on) { this._on = on; this.bus.gain.setTargetAtTime(on, now, on ? 1.2 : 0.4); }
    if (!s) { this.last.on = 0; return; }
    const thrust = Math.min(1, Math.max(0, s.thrust || 0));
    this._effort += (thrust - this._effort) * Math.min(1, dt * 0.25);        // Anstrengung klingt nach
    this._phase = (this._phase + dt * (0.21 + 0.16 * this._effort)) % 1;     // Atemzüge je Sekunde
    // Einatmen (kürzer, heller) – Pause – Ausatmen (länger, dunkler)
    const p = this._phase, inh = p < 0.36 ? Math.sin((p / 0.36) * Math.PI) : 0, exh = p > 0.44 && p < 0.92 ? Math.sin(((p - 0.44) / 0.48) * Math.PI) : 0;
    const level = (inh * 0.05 + exh * 0.07) * (0.8 + 0.5 * this._effort);
    this.breath.gain.setTargetAtTime(level, now, 0.05);
    this.breathF.frequency.setTargetAtTime(inh > 0 ? 1250 : 720, now, 0.08);
    this.thrust.gain.setTargetAtTime(thrust * 0.22, now, 0.06);
    this.last = { on: 1, breath: +level.toFixed(3), thrust: +(thrust * 0.22).toFixed(3) };
  }
}
