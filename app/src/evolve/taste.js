// Geschmack der Touren: Meditationsflüge passen sich langsam an einen Menschen an – klein, vorsichtig, umkehrbar.
//
// Je Art von Tour gibt es ein paar Gene in handverlesenen Grenzen. Gelernt wird aus zwei Dingen: ob jemand eine Tour in
// Ruhe beendet hat, und – wichtiger – aus einer freiwilligen Bewertung. NICHT gelernt wird aus Nutzungsdauer, Häufigkeit
// oder Wiederkehr; diese Zahlen nimmt learn() gar nicht erst entgegen. Eine Meditations-App soll nicht festhalten.
//
// Rechnung: Der Nutzen einer Abweichung von der Mitte wird als Gerade mit Gauß-Unsicherheit gelernt; vor jeder Tour wird
// daraus eine mögliche Meinung gezogen (Thompson) und gegen ein festes Gewicht zur Mitte abgewogen. Ohne Belege bleibt
// alles nahe der Mitte, und altes Wissen verblasst dorthin zurück.

/** Name: [Mitte, kleinster, größter Wert] – Faktoren, wo nichts anderes steht */
export const GENES = {
  tempo: [1, 0.72, 1.2],         // Fluggeschwindigkeit
  height: [1, 0.75, 1.35],       // Flughöhe
  sway: [0.25, 0, 0.55],         // Wiegen der Kamera, 0…1; die Obergrenze schützt vor Übelkeit
  closeness: [0.45, 0.15, 0.8],  // Nähe zu Dingen, 0…1
  density: [1, 0.6, 1.25],       // Leben und Ausstattung am Weg
  bright: [1, 0.86, 1.1],        // Helligkeit
  pause: [1, 0.7, 1.5],          // Verweilen an Aussichten
  sound: [1, 0.6, 1.1],          // Lautstärke der Umgebung
};
const NAMES = Object.keys(GENES), D = NAMES.length, KINDS = 16, PULL = 0.9, NOISE = 0.55, PRIOR = 0.16;
const num = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);

export class TourTaste {
  constructor(random = Math.random, j = null) { this.random = random; this.kinds = new Map(); this.open = new Map(); this.clock = 0; this.load(j); }
  _new() { return { m: new Array(D).fill(0), v: new Array(D).fill(PRIOR), n: 0, liked: 0, done: 0, used: 0 }; }
  _get(kind) {
    const k = String(kind ?? 'tour').slice(0, 40); let q = this.kinds.get(k);
    if (!q) { if (this.kinds.size >= KINDS) { let old = null; for (const [n, x] of this.kinds) if (!old || x.used < old[1].used) old = [n, x]; this.kinds.delete(old[0]); } this.kinds.set(k, q = this._new()); }
    q.used = ++this.clock;
    return [k, q];
  }

  /** Gene für die nächste Tour dieser Art, immer innerhalb der Grenzen. */
  genes(kind) {
    const [k, q] = this._get(kind), z = [], out = {};
    for (let i = 0; i < D; i++) { const g = Math.sqrt(-2 * Math.log(1 - this.random() * 0.999999)) * Math.cos(6.283185 * this.random()), b = q.m[i] + Math.sqrt(q.v[i]) * g; z[i] = Math.min(1, Math.max(-1, b / PULL)) || 0; }
    NAMES.forEach((n, i) => { const [mid, lo, hi] = GENES[n]; out[n] = Number((z[i] >= 0 ? mid + z[i] * (hi - mid) : mid + z[i] * (mid - lo)).toFixed(4)); });
    this.open.set(k, z); if (this.open.size > KINDS) this.open.delete(this.open.keys().next().value);
    return out;
  }

  /** Nach einer Tour. done: beendeter Anteil 0…1 · rating: −1, 0, 1 oder null · skipped: bewusst übersprungen */
  learn(kind, { done = 0, rating = null, skipped = false } = {}) {
    const [k, q] = this._get(kind), z = this.open.get(k); if (!z) return false;
    this.open.delete(k);
    const d = num(done, 0, 1, 0), r = rating === null || rating === undefined ? null : Math.sign(num(Number(rating), -1, 1, 0));
    if (r === null && d < 0.06) return false;                                              // gleich wieder zu: meist ein Versehen, kein Urteil
    // Bewertung zählt voll; Beenden nur schwach, Abbrechen noch schwächer (es klingelt eben manchmal)
    const y = r !== null ? r : d > 0.92 ? 0.3 : skipped ? -0.25 : (d - 0.6) * 0.3, noise = r !== null ? NOISE : NOISE * 2;
    q.n++; if (r === 1) q.liked++; if (d > 0.92) q.done++;
    let pred = 0, s = noise * noise; for (let i = 0; i < D; i++) { q.m[i] *= 0.985; q.v[i] = Math.min(PRIOR, q.v[i] + (PRIOR - q.v[i]) * 0.02); pred += q.m[i] * z[i]; s += q.v[i] * z[i] * z[i]; }
    const e = y - 0.15 - pred;                                                              // 0,15: eine gewöhnliche Tour gefällt ein wenig
    for (let i = 0; i < D; i++) { const g = (q.v[i] * z[i]) / s; q.m[i] = num(q.m[i] + g * e, -1, 1, 0); q.v[i] = Math.max(0.004, q.v[i] * (1 - g * z[i])); }
    return true;
  }

  /** Was gelernt wurde, für die Oberfläche: Richtung je Gen, wo sie deutlich ist */
  summary() { return [...this.kinds].map(([kind, q]) => ({ kind, tours: q.n, done: q.done, liked: q.liked, leans: NAMES.map((n, i) => [n, q.m[i], Math.abs(q.m[i]) / Math.sqrt(q.v[i])]).filter((x) => x[2] > 1.1).sort((a, b) => b[2] - a[2]).map((x) => [x[0], Math.sign(x[1])]) })); }
  toJSON() { return Object.fromEntries([...this.kinds].map(([k, q]) => [k, { m: q.m.map((x) => +x.toFixed(4)), v: q.v.map((x) => +x.toFixed(4)), n: q.n, liked: q.liked, done: q.done }])); }
  load(j) { this.kinds.clear(); if (!j || typeof j !== 'object') return; for (const k of Object.keys(j).slice(0, KINDS)) { const s = j[k]; if (!s || typeof s !== 'object') continue; const q = this._new(); for (let i = 0; i < D; i++) { q.m[i] = num(s.m?.[i], -1, 1, 0); q.v[i] = num(s.v?.[i], 0.004, PRIOR, PRIOR); } q.n = num(s.n, 0, 1e6, 0) | 0; q.liked = num(s.liked, 0, 1e6, 0) | 0; q.done = num(s.done, 0, 1e6, 0) | 0; this.kinds.set(k.slice(0, 40), q); } }
}
