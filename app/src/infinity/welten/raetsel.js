// Kleine Welten mit Gesetzen: Tore im Takt, Schlüssel, Schalter, Kisten auf Platten, Fähren, Strömung, Glocken. Darin sucht eine GENESIS einen Weg vom Start zum Ziel.
//
// Jede Welt ist nur ein Bauplan (Zahlen) und ein Zustand. Eine Tochterwelt ist derselbe Bauplan mit einer Änderung und eigenem Zustand; gemeinsames liegt nur einmal im Speicher.
// Gezählt wird jeder gerechnete Schritt, in welcher Tiefe auch immer. Rein aus Zahlen: läuft im Spiel, in der Nachtschicht und in der Prüfung (tools/kern16/haupt).

export const wuerfel = (s) => { let x = s | 0 || 1; return () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const FREI = 0, WAND = 1, WASSER = 2;
/** Taten: warten, Nord, Süd, Ost, West */
export const TATEN = 5;
const DX = [0, 0, 0, 1, -1], DZ = [0, -1, 1, 0, 0];

/**
 * Bauplan. b × h Felder; feld: Uint8Array; start, ziel: Feldnummern; dauer: so viele Schritte darf ein Verlauf haben
 * tore [{ c, p, o, f }] offen, solange (t + f) mod p < o · tueren [{ c, art: 'schluessel' | 'platte' | 'schalter', q }] q: Feld des Schlüssels, der Platte oder des Schalters
 * kisten [c] · faehren [{ L: Felder, d: Schritte je Halt }] · strom [{ c, a, k }] schiebt jedes k-te Mal · glocken [c] in dieser Reihenfolge
 */
export class Plan {
  constructor(o) {
    Object.assign(this, { tore: [], tueren: [], kisten: [], faehren: [], strom: [], glocken: [], gesetz: {} }, o); const n = this.b * this.h; this.torAn = new Int8Array(n).fill(-1); this.tore.forEach((g, i) => { this.torAn[g.c] = i; }); this.tuerAn = new Int8Array(n).fill(-1); this.tueren.forEach((g, i) => { this.tuerAn[g.c] = i; }); this.hebelAn = new Int8Array(n).fill(-1); this.tueren.forEach((g, i) => { this.hebelAn[g.q] = i; }); this.stromAn = new Int8Array(n).fill(-1); this.strom.forEach((g, i) => { this.stromAn[g.c] = i; }); this.glockeAn = new Int8Array(n).fill(-1); this.glocken.forEach((c, i) => { this.glockeAn[c] = i; });
  }
  /** Derselbe Plan mit einer Änderung: Tochterwelt. Felder werden nur kopiert, wenn sie sich ändern */
  mit(o) { return new Plan({ b: this.b, h: this.h, feld: this.feld, start: this.start, ziel: this.ziel, dauer: this.dauer, tore: this.tore, tueren: this.tueren, kisten: this.kisten, faehren: this.faehren, strom: this.strom, glocken: this.glocken, gesetz: this.gesetz, ...o }); }
  zustand() { return { p: this.start, t: 0, auf: 0, gl: 0, k: this.kisten.length ? Int16Array.from(this.kisten) : null, fertig: this.start === this.ziel && !this.glocken.length }; }
  torOffen(i, t) { if (this.gesetz.toreAuf) return true; const g = this.tore[i]; return (((t + g.f) % g.p) + g.p) % g.p < g.o; }
  /** Wo steht die Fähre i zur Zeit t? Sie fährt hin und zurück */
  faehre(i, t) { const f = this.faehren[i], n = f.L.length, z = Math.floor(t / f.d) % Math.max(1, 2 * n - 2); return f.L[z < n ? z : 2 * n - 2 - z]; }
  tuerOffen(i, S) { const g = this.tueren[i]; if (this.gesetz.tuerenAuf) return true; if (g.art === 'platte') { if (S.p === g.q) return true; if (S.k) for (const c of S.k) if (c === g.q) return true; return false; } return !!(S.auf & (1 << i)); }
  /** Kann man dort im nächsten Augenblick stehen? */
  frei(c, S, t) { const a = this.feld[c]; if (a === WAND) return false; if (a === WASSER && !this.gesetz.wasserTraegt) { let da = false; for (let i = 0; i < this.faehren.length; i++) if (this.faehre(i, t) === c) da = true; if (!da) return false; } const g = this.torAn[c]; if (g >= 0 && !this.torOffen(g, t)) return false; const d = this.tuerAn[c]; if (d >= 0 && !this.tuerOffen(d, S)) return false; return true; }
  kisteAuf(c, S) { if (S.k) for (let i = 0; i < S.k.length; i++) if (S.k[i] === c) return i; return -1; }
  /** Ist die Tat jetzt möglich? */
  darf(S, a) { if (!a) return true; const x = S.p % this.b, z = (S.p / this.b) | 0, X = x + DX[a], Z = z + DZ[a]; if (X < 0 || Z < 0 || X >= this.b || Z >= this.h) return false; const c = Z * this.b + X; if (!this.frei(c, S, S.t + 1)) return false; const k = this.kisteAuf(c, S); if (k < 0) return true; const X2 = X + DX[a], Z2 = Z + DZ[a]; if (X2 < 0 || Z2 < 0 || X2 >= this.b || Z2 >= this.h) return false; const c2 = Z2 * this.b + X2; return this.feld[c2] === FREI && this.kisteAuf(c2, S) < 0 && this.tuerAn[c2] < 0 && this.torAn[c2] < 0; }
  /** Ein Schritt. Ändert S. Wer auf einer Fähre steht, fährt mit; wen das Wasser oder ein schließendes Tor überrascht, der ist gescheitert */
  tu(S, a) {
    const vor = S.p; S.t++; if (a) { const c = ((S.p / this.b) | 0) * this.b + (S.p % this.b) + DX[a] + DZ[a] * this.b, k = this.kisteAuf(c, S); if (k >= 0) S.k[k] = c + DX[a] + DZ[a] * this.b; S.p = c; }
    if (!a && this.feld[vor] === WASSER && !this.gesetz.wasserTraegt) for (let i = 0; i < this.faehren.length; i++) if (this.faehre(i, S.t - 1) === vor) { S.p = this.faehre(i, S.t); break; }
    const s = this.stromAn[S.p]; if (s >= 0 && !this.gesetz.stromRuht) { const g = this.strom[s]; if (S.t % g.k === 0) { const x = (S.p % this.b) + DX[g.a], z = ((S.p / this.b) | 0) + DZ[g.a], c = z * this.b + x; if (x >= 0 && z >= 0 && x < this.b && z < this.h && this.frei(c, S, S.t) && this.kisteAuf(c, S) < 0) S.p = c; } }
    const h = this.hebelAn[S.p]; if (h >= 0) { const g = this.tueren[h]; if (g.art === 'schluessel') S.auf |= 1 << h; else if (g.art === 'schalter' && S.p !== vor) S.auf ^= 1 << h; } const g = this.glockeAn[S.p]; if (g >= 0 && g === S.gl) S.gl++; if (!this.frei(S.p, S, S.t)) S.tot = true; if (S.p === this.ziel && S.gl >= this.glocken.length && !S.tot) S.fertig = true; return S;
  }
  /** Weglängen zu einem Feld, als wären alle Tore offen (für die Bewertung unfertiger Verläufe; allen Verfahren gemeinsam) */
  wege(z) { this._W ||= new Map(); let D = this._W.get(z); if (D) return D; D = new Int16Array(this.b * this.h).fill(999); D[z] = 0; const Q = [z]; for (let i = 0; i < Q.length; i++) { const c = Q[i], x = c % this.b, y = (c / this.b) | 0; for (let a = 1; a < 5; a++) { const X = x + DX[a], Y = y + DZ[a]; if (X < 0 || Y < 0 || X >= this.b || Y >= this.h) continue; const n = Y * this.b + X; if (D[n] !== 999 || this.feld[n] === WAND || (this.feld[n] === WASSER && !this.faehren.some((f) => f.L.includes(n)))) continue; D[n] = D[c] + 1; Q.push(n); } } this._W.set(z, D); return D; }
  /** Wie weit ist ein Verlauf gekommen? Gelöst: 1000 und mehr, je früher, desto höher */
  wert(S) { if (S.fertig) return 1000 + this.dauer - S.t; const naechst = S.gl < this.glocken.length ? this.glocken[S.gl] : this.ziel; let teil = 40 * S.gl; for (let i = 0; i < this.tueren.length; i++) if (this.tueren[i].art !== 'platte' && S.auf & (1 << i)) teil += 14; else if (this.tueren[i].art === 'platte' && S.k && S.k.includes(this.tueren[i].q)) teil += 22; return teil - Math.min(120, this.wege(naechst)[S.p]) - (S.tot ? 25 : 0); }
  /** So groß ist eine Beschreibung dieser Welt [Zahlen] */
  get zahlen() { return this.b * this.h + 4 * (this.tore.length + this.strom.length) + 3 * this.tueren.length + this.kisten.length + this.glocken.length + this.faehren.reduce((s, f) => s + f.L.length + 1, 0) + 5; }
}

// ───────────────────────────────────────────────────────────────────────────── Generatoren ──
/** Ein Feld mit Räumen: Querwände mit je einer Lücke. @returns { b, h, feld, luecken } */
function raeume(r, b, h, waende, rauh = 0.06) { const feld = new Uint8Array(b * h), L = []; for (let x = 0; x < b; x++) feld[x] = feld[(h - 1) * b + x] = WAND; for (let z = 0; z < h; z++) feld[z * b] = feld[z * b + b - 1] = WAND; for (let i = 0; i < waende; i++) { const z = Math.round(((i + 1) * (h - 1)) / (waende + 1)); for (let x = 1; x < b - 1; x++) feld[z * b + x] = WAND; const x = 1 + Math.floor(r() * (b - 2)); feld[z * b + x] = FREI; L.push(z * b + x); } for (let c = 0; c < feld.length; c++) if (feld[c] === FREI && r() < rauh && !L.some((l) => Math.abs(l - c) <= 1 || Math.abs(l - c) === b)) feld[c] = WAND; return { b, h, feld, L }; }
const leeres = (r, F, z0, z1, belegt) => { for (let k = 0; k < 400; k++) { const x = 1 + Math.floor(r() * (F.b - 2)), z = z0 + Math.floor(r() * (z1 - z0 + 1)), c = z * F.b + x; if (F.feld[c] === FREI && !belegt.has(c) && !F.L.includes(c)) { belegt.add(c); return c; } } return -1; };
const zone = (F, i, n) => { const s = (F.h - 1) / (n + 1); return [Math.round(i * s) + 1, Math.round((i + 1) * s) - 1]; };

export const FAMILIEN = {
  /** Tore im Takt an jeder Lücke */
  tore(r, s) { const n = 3 + s, F = raeume(r, 9 + s, 5 + 4 * n, n), B = new Set(), tore = F.L.map((c) => { const p = 5 + Math.floor(r() * 6); return { c, p, o: 1 + Math.floor(r() * 2), f: Math.floor(r() * p) }; }); return { ...F, start: leeres(r, F, ...zone(F, 0, n), B), ziel: leeres(r, F, ...zone(F, n, n), B), tore, dauer: 46 + 22 * s }; },
  /** Türen, deren Schlüssel verstreut liegen, manche hinter der falschen Tür */
  schluessel(r, s) { const n = 2 + s, F = raeume(r, 9 + s, 5 + 4 * n, n), B = new Set(), tueren = F.L.map((c, i) => ({ c, art: r() < 0.3 && i ? 'schalter' : 'schluessel', q: leeres(r, F, ...zone(F, Math.floor(r() * (i + 1)), n), B) })); return { ...F, start: leeres(r, F, ...zone(F, 0, n), B), ziel: leeres(r, F, ...zone(F, n, n), B), tueren, dauer: 58 + 30 * s }; },
  /** Kisten auf Platten schieben, damit Türen offen bleiben */
  kisten(r, s) { const n = 1 + s, F = raeume(r, 9 + s, 6 + 5 * n, n, 0.02), B = new Set(), tueren = [], kisten = []; F.L.forEach((c, i) => { const [a, b] = zone(F, i, n); let q = -1, k = -1; for (let v = 0; v < 60 && (q < 0 || k < 0); v++) { const u = leeres(r, F, a, b, new Set(B)), w = leeres(r, F, a + 1, b - 1, new Set([...B, u])); if (u < 0 || w < 0) continue; const x = w % F.b, z = (w / F.b) | 0; if (x > 1 && x < F.b - 2 && z > a && z < b) { q = u; k = w; } } if (q >= 0 && k >= 0) { B.add(q); B.add(k); tueren.push({ c, art: 'platte', q }); kisten.push(k); } }); return { ...F, start: leeres(r, F, ...zone(F, 0, n), B), ziel: leeres(r, F, ...zone(F, n, n), B), tueren, kisten, dauer: 60 + 34 * s }; },
  /** Wasserstreifen, über die nur Fähren führen */
  faehren(r, s) { const n = 2 + s, b = 9 + s, h = 3 + 4 * n + 2, feld = new Uint8Array(b * h), L = [], faehren = []; for (let x = 0; x < b; x++) feld[x] = feld[(h - 1) * b + x] = WAND; for (let z = 0; z < h; z++) feld[z * b] = feld[z * b + b - 1] = WAND; for (let i = 0; i < n; i++) { const z = 3 + 4 * i; for (const q of [z, z + 1]) for (let x = 1; x < b - 1; x++) feld[q * b + x] = WASSER; const x = 1 + Math.floor(r() * (b - 2)), quer = r() < 0.5, Lf = quer ? [z * b + x, (z + 1) * b + x] : (() => { const a = 1 + Math.floor(r() * 3), W = []; for (let k = a; k < b - 1 && W.length < 4; k++) W.push(z * b + k); W.push((z + 1) * b + (W.at(-1) % b)); return W; })(); faehren.push({ L: Lf, d: 1 + Math.floor(r() * 3) }); } const F = { b, h, feld, L }, B = new Set(); return { ...F, start: leeres(r, F, 1, 2, B), ziel: leeres(r, F, h - 3, h - 2, B), faehren, dauer: 54 + 26 * s }; },
  /** Strömung schiebt in jedem Raum anders, dazu ein paar Tore */
  strom(r, s) { const n = 2 + s, F = raeume(r, 10 + s, 5 + 4 * n, n), B = new Set(), strom = []; for (let i = 0; i <= n; i++) { const [a, b] = zone(F, i, n), d = 1 + Math.floor(r() * 4), k = 2 + Math.floor(r() * 2); for (let z = a; z <= b; z++) for (let x = 1; x < F.b - 1; x++) if (F.feld[z * F.b + x] === FREI && r() < 0.7) strom.push({ c: z * F.b + x, a: d, k }); } const tore = F.L.map((c) => { const p = 4 + Math.floor(r() * 5); return { c, p, o: 1 + Math.floor(r() * 3), f: Math.floor(r() * p) }; }); return { ...F, start: leeres(r, F, ...zone(F, 0, n), B), ziel: leeres(r, F, ...zone(F, n, n), B), strom: strom.slice(0, 120), tore, dauer: 54 + 26 * s }; },
  /** Glocken in der richtigen Reihenfolge, dazwischen Tore */
  glocken(r, s) { const n = 2, F = raeume(r, 10 + s, 5 + 4 * n, n), B = new Set(), glocken = Array.from({ length: 2 + s }, () => leeres(r, F, 1, F.h - 2, B)).filter((c) => c >= 0), tore = F.L.map((c) => { const p = 4 + Math.floor(r() * 4); return { c, p, o: 1 + Math.floor(r() * 2), f: Math.floor(r() * p) }; }); return { ...F, start: leeres(r, F, ...zone(F, 0, n), B), ziel: leeres(r, F, ...zone(F, n, n), B), glocken, tore, dauer: 70 + 30 * s }; },
};
/** Eine Aufgabe aus einer Familie. stufe 0…3. Nur Welten, die ein ganzer, teurer Durchgang lösen kann (loesbar), kommen in Übung oder Prüfung */
export function welt(familie, saat, stufe = 1, quelle = FAMILIEN) { for (let v = 0; v < 60; v++) { const P = bauwelt(familie, saat, stufe, v, quelle); if (P && (P.kurz = loesbar(P))) return P; } return null; }
/** Dieselbe Welt noch einmal, wenn schon bekannt ist, der wievielte Entwurf lösbar war */
export function bauwelt(familie, saat, stufe, v, quelle = FAMILIEN) { const r = wuerfel(saat * 7919 + v * 104729 + familie.length * 31), o = quelle[familie](r, stufe); if (o.start < 0 || o.ziel < 0 || o.start === o.ziel || (o.tueren || []).some((t) => t.q < 0) || (o.kisten || []).some((c) => c < 0)) return null; const P = new Plan(o); P.familie = familie; P.v = v; return P; }
/** Bausteine für weitere Familien (tools/kern16/haupt/fremd.js) */
export const bauteile = { raeume: (...a) => raeume(...a), leeres: (...a) => leeres(...a), zone: (...a) => zone(...a) };

/** Breitensuche über den ganzen Zustand, samt Zeit im gemeinsamen Takt. Das ist der Prüfer: teuer, vollständig, den Lernenden unbekannt. @returns {number} kürzeste Dauer oder 0 */
export function loesbar(P, grenze = 260000) {
  const kgv = (a, b) => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return (a / x) * b; }; let T = 1; for (const g of P.tore) T = kgv(T, g.p); for (const f of P.faehren) T = kgv(T, f.d * Math.max(1, 2 * f.L.length - 2)); for (const s of P.strom) T = kgv(T, s.k); const S0 = P.zustand(), key = (S) => `${S.p},${S.t % T},${S.auf},${S.gl}${S.k ? `,${[...S.k].sort((a, b) => a - b)}` : ''}`, war = new Set([key(S0)]); let Q = [S0]; for (let t = 0; t < P.dauer && Q.length; t++) { const N = []; for (const S of Q) for (let a = 0; a < TATEN; a++) { if (!P.darf(S, a)) continue; const n = P.tu({ ...S, k: S.k ? S.k.slice() : null }, a); if (n.fertig) return n.t; if (n.tot) continue; const k = key(n); if (war.has(k)) continue; war.add(k); if (war.size > grenze) return 0; N.push(n); } Q = N; } return 0;
}
