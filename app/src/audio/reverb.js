// Raumklang: Jeder Ort antwortet anders. In der Gasse schlägt der Schritt von beiden Wänden zurück, auf dem Platz
// kommt der Hall spät und lang, im Wald schluckt das Laub die Höhen, im Tal antwortet der Hang.
//
// Die Raumantworten sind ERRECHNET (abklingendes Rauschen mit frühen Rückwürfen), keine Messungen echter Räume.
// Welche gilt, bestimmt eine Abtastung der Umgebung (probeSurroundings): zwölf Strahlen auf Ohrhöhe gegen die Häuser
// der Karte, dazu Untergrund und Relief. Das ist an jedem Ort der Erde dieselbe Rechnung.

/** Kennwerte je Umgebung: Nachhall (s), Vorlauf (s), frühe Rückwürfe [Zeit s, Pegel], Höhendämpfung, spätes Echo. */
const ROOMS = {
  open: { rt: 0.32, pre: 0.004, early: [[0.007, 0.5], [0.019, 0.2]], bright: 0.7, wet: 0.07 },
  street: { rt: 1.05, pre: 0.012, early: [[0.021, 0.7], [0.038, 0.55], [0.063, 0.4], [0.097, 0.25]], bright: 0.55, wet: 0.3 },
  alley: { rt: 0.75, pre: 0.004, early: [[0.006, 0.85], [0.011, 0.7], [0.018, 0.62], [0.024, 0.5], [0.031, 0.42], [0.043, 0.3]], flutter: 0.0125, bright: 0.6, wet: 0.42 },
  square: { rt: 1.75, pre: 0.045, early: [[0.062, 0.5], [0.094, 0.42], [0.141, 0.3], [0.2, 0.2]], bright: 0.45, wet: 0.27 },
  forest: { rt: 0.55, pre: 0.01, early: [[0.024, 0.2], [0.041, 0.16]], bright: 0.18, wet: 0.22 },
  // Unter der Erde (features/genesis/unten): enger Stollen, weite Höhle
  stollen: { rt: 1.5, pre: 0.006, early: [[0.009, 0.7], [0.017, 0.6], [0.029, 0.45], [0.046, 0.35], [0.071, 0.25]], flutter: 0.019, bright: 0.42, wet: 0.5 },
  hoehle: { rt: 4.2, pre: 0.034, early: [[0.052, 0.45], [0.088, 0.4], [0.137, 0.32], [0.21, 0.24]], echo: [0.62, 0.24], bright: 0.26, wet: 0.6 },
  valley: { rt: 2.3, pre: 0.02, early: [[0.05, 0.2]], echo: [0.74, 0.34], bright: 0.3, wet: 0.2 },
};
export const ROOM_KINDS = Object.keys(ROOMS);

/** Errechnete Raumantwort als Stereo-Puffer. */
export function makeImpulse(ctx, kind, seed = 1) {
  const R = ROOMS[kind] || ROOMS.open, sr = ctx.sampleRate;
  const len = Math.ceil(sr * (R.rt * 1.15 + R.pre + (R.echo ? R.echo[0] + 0.5 : 0)));
  const buf = ctx.createBuffer(2, len, sr);
  let s = (seed * 2654435761) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), pre = Math.floor(R.pre * sr);
    // Nachhall: Rauschen, das abklingt und dabei die Höhen verliert (ein Tiefpass, der sich mit der Zeit schließt)
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const a = 0.04 + 0.9 * R.bright * Math.exp(-t / (R.rt * 0.45));
      lp += a * (rnd() - lp);
      // dünner Anfang, dichtes Ende: der Hall baut sich über die ersten 30 ms auf
      d[i] = lp * Math.exp(-6.91 * t / R.rt) * Math.min(1, t / 0.03) * 0.5;
    }
    // frühe Rückwürfe: links und rechts leicht versetzt (die Wände stehen nie gleich weit)
    for (const [t, g] of R.early) {
      const i = Math.floor((t * (ch ? 1.13 : 1) + R.pre) * sr);
      if (i < len - 2) { d[i] += g * (ch ? 0.9 : 1); d[i + 1] -= g * 0.3; }
    }
    // Flatterecho zwischen zwei nahen Wänden
    if (R.flutter) for (let k = 1; k < 26; k++) { const i = Math.floor(k * R.flutter * (ch ? 1.04 : 1) * sr); if (i < len) d[i] += 0.5 * Math.pow(0.8, k) * (k % 2 ? 1 : -1); }
    // spätes Echo vom Gegenhang: die ganze Antwort noch einmal, leiser und dumpfer
    if (R.echo) {
      const off = Math.floor(R.echo[0] * (ch ? 1.06 : 1) * sr);
      let e = 0;
      for (let i = len - 1; i >= off; i--) { e += 0.25 * (d[i - off] - e); d[i] += e * R.echo[1]; }
    }
  }
  return buf;
}

/** Hallweg: zwei Faltungen, zwischen denen beim Wechsel der Umgebung übergeblendet wird. */
export class ReverbBus {
  /** @param {AudioContext} ctx @param {AudioNode} out */
  constructor(ctx, out) {
    this.ctx = ctx;
    this.input = ctx.createGain(); this.input.gain.value = 1;
    this.ok = typeof ctx.createConvolver === 'function';
    this.kind = null; this.wet = 0; this._buffers = new Map(); this._slot = 0;
    this.slots = [];
    if (!this.ok) return;
    for (let i = 0; i < 2; i++) {
      const conv = ctx.createConvolver(), g = ctx.createGain();
      g.gain.value = 0;
      conv.connect(g); g.connect(out);
      this.slots.push({ conv, g, kind: null, linked: false });
    }
  }

  _buffer(kind) {
    if (!this._buffers.has(kind)) this._buffers.set(kind, makeImpulse(this.ctx, kind, ROOM_KINDS.indexOf(kind) + 3));
    return this._buffers.get(kind);
  }

  /** Umgebung und Hallanteil setzen (weich). */
  set(kind, wet = ROOMS[kind]?.wet ?? 0.1) {
    if (!this.ok) return;
    const now = this.ctx.currentTime;
    if (kind !== this.kind) {
      const old = this.slots[this._slot];
      this._slot = 1 - this._slot;
      const cur = this.slots[this._slot];
      if (cur.kind !== kind) { cur.conv.buffer = this._buffer(kind); cur.kind = kind; }
      if (!cur.linked) { this.input.connect(cur.conv); cur.linked = true; }
      old.g.gain.setTargetAtTime(0, now, 0.35);
      // die alte Faltung nach dem Ausklingen abklemmen – sie rechnet sonst weiter
      clearTimeout(this._unlink);
      this._unlink = setTimeout(() => { if (old.linked && this.slots[this._slot] !== old) { try { this.input.disconnect(old.conv); } catch { /* schon fort */ } old.linked = false; } }, 3500);
      this.kind = kind;
    }
    this.wet = wet;
    this.slots[this._slot].g.gain.setTargetAtTime(wet, now, 0.4);
  }
}

const DIRS = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), -Math.cos((i / 12) * Math.PI * 2)]);
const STEPS = [3, 6, 10, 16, 24, 36, 54];

/**
 * Tastet die Umgebung des Hörers ab.
 * @param {object} world World (collision, tiles, ground)  @param {object} L { x, y, z } Ohr  @param {number} agl Höhe über Grund
 * @returns {{ kind, wet, blocked, free, green, forest, hard, relief }}
 */
export function probeSurroundings(world, L, agl) {
  const col = world.collision, tiles = world.tiles;
  let blocked = 0, free = 0, tight = 0;
  const dist = [];
  for (const [dx, dz] of DIRS) {
    let hit = 54;
    for (const s of STEPS) if (col.insideBuilding(L.x + dx * s, L.z + dz * s, L.y)) { hit = s; break; }
    dist.push(hit);
    if (hit < 54) blocked++;
    free += hit;
  }
  // Gasse: Wände nah auf zwei gegenüberliegenden Seiten
  for (let i = 0; i < 6; i++) if (dist[i] <= 6 && dist[i + 6] <= 6) tight++;
  blocked /= 12; free /= 12;
  // Untergrund ringsum: Anteil Grün, Wald, Befestigtes
  let green = 0, forest = 0, hard = 0, n = 0;
  for (const r of [14, 40]) for (let i = 0; i < 12; i += 2) {
    const k = tiles.surfaceAt?.(L.x + DIRS[i][0] * r, L.z + DIRS[i][1] * r);
    if (!k) continue;
    n++;
    if (k === 'forest') { forest++; green++; } else if (k === 'grass') green++; else if (k === 'hard' || k === 'path') hard++;
  }
  if (n) { green /= n; forest /= n; hard /= n; }
  // Relief: steht ringsum Gelände deutlich höher, antwortet der Hang
  let relief = 0;
  const here = world.ground(L.x, L.z);
  for (let i = 0; i < 12; i += 3) relief = Math.max(relief, world.collision.ground(L.x + DIRS[i][0] * 600, L.z + DIRS[i][1] * 600) - here || 0);
  let kind = 'open';
  if (agl > 45) kind = relief > 250 ? 'valley' : 'open';
  else if (tight >= 1 && blocked > 0.45) kind = 'alley';
  else if (blocked >= 0.5) kind = free < 24 ? 'street' : 'square';
  else if (forest > 0.55) kind = 'forest';
  else if (blocked >= 0.25) kind = 'street';
  else if (relief > 140) kind = 'valley';
  let wet = ROOMS[kind].wet;
  if (agl > 45) wet *= Math.max(0.15, 1 - (agl - 45) / 250);
  return { kind, wet, blocked, free, green, forest, hard, relief };
}
