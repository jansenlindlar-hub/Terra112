// Was der Finger findet: Tastfelder in Millimetern. Jedes Feld kennt an jeder Stelle seine Höhe und seinen Stoff und weiß genau, wann ein Strich eine Kante überquert.
// Klang, sichtbare Hand, Film und Prüfung fragen dieselben Zahlen; deshalb passen Bild und Ton zusammen, auch beim erneuten Abspielen. Rein aus Zahlen (läuft auch in Node).
import { MASS, form, rausch } from '../muschel.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
/** Reproduzierbarer Zufall */
export const wuerfel = (s) => { let a = (s >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * Stoffe. rauh: wie viel es schabt, hell: Mitte des Schabens [Hz], breite: Güte des Bands, eigen: Eigentöne des Körpers [Hz], daempf: wie rasch sie vergehen [s], zaeh: wie sehr es die Hand hält (0 … 1), nass
 * Die Zahlen sind von Hand gewählt und am Klang verglichen, keine Messwerte von echtem Material.
 */
export const STOFFE = {
  glatt: { n: ['glattes Treibholz', 'smooth driftwood'], rauh: 0.16, hell: 1500, breite: 0.5, eigen: [310, 720, 1290], daempf: 0.05, zaeh: 0.04 },
  rau: { n: ['raues Brett', 'rough board'], rauh: 0.78, hell: 2500, breite: 0.35, eigen: [260, 610, 1120], daempf: 0.045, zaeh: 0.4 },
  tuch: { n: ['Tuch', 'cloth'], rauh: 0.3, hell: 900, breite: 0.4, eigen: [90, 160, 240], daempf: 0.02, zaeh: 0.22 },
  muschel: { n: ['Muschelschale', 'shell'], rauh: 0.5, hell: 4200, breite: 0.45, eigen: [1180, 2360, 3900], daempf: 0.032, zaeh: 0.24 },
  perlmutt: { n: ['Perlmutt in der Kerbe', 'mother-of-pearl in the notch'], rauh: 0.12, hell: 3600, breite: 0.8, eigen: [980, 2100, 3300], daempf: 0.045, zaeh: 0.08 },
  nassholz: { n: ['nasses Holz', 'wet wood'], rauh: 0.42, hell: 900, breite: 0.5, eigen: [190, 430, 780], daempf: 0.03, zaeh: 0.58, nass: 1 },
  algen: { n: ['Algen', 'algae'], rauh: 0.2, hell: 520, breite: 0.4, eigen: [120, 210, 330], daempf: 0.02, zaeh: 0.5, nass: 1 },
  pocken: { n: ['Seepocken', 'barnacles'], rauh: 0.9, hell: 2900, breite: 0.35, eigen: [900, 1700, 2900], daempf: 0.022, zaeh: 0.7, nass: 1 },
  stein: { n: ['Kalkstein', 'limestone'], rauh: 0.6, hell: 3100, breite: 0.4, eigen: [1500, 2900, 4300], daempf: 0.012, zaeh: 0.3 },
  metall: { n: ['Metall', 'metal'], rauh: 0.2, hell: 3600, breite: 0.6, eigen: [640, 1710, 3320], daempf: 0.17, zaeh: 0.06 },
  glas: { n: ['Glas', 'glass'], rauh: 0.05, hell: 5200, breite: 0.8, eigen: [1900, 4080, 6900], daempf: 0.12, zaeh: 0.03 },
  lack: { n: ['lackierte Fläche', 'painted surface'], rauh: 0.09, hell: 1900, breite: 0.6, eigen: [230, 510, 910], daempf: 0.035, zaeh: 0.05 },
};
/** Die drei Rillen im Grund der Kerbe: [z, Breite, Tiefe] in mm. Ungleiche Abstände, ungleiche Breiten: daran erkennt man sie wieder, groß wie klein */
export const RILLEN = [[-7.4, 0.46, 0.2], [-4.6, 0.7, 0.26], [0.9, 0.36, 0.17]];
/** Ton einer Rille beim Überstreichen [Hz]: breite klingen tiefer. In der Schlucht klingen dieselben Verhältnisse drei Oktaven tiefer */
export const rillenton = ([, w]) => 860 * (0.46 / w) ** 0.9;
/** Drei andere Rillen, die man mit den eigenen verwechseln könnte: für die Probe mit geschlossenen Augen. nah: 0 leicht … 1 schwer zu unterscheiden */
export function fremdeRillen(saat, nah = 0.4) { const r = wuerfel(saat); for (let i = 0; i < 200; i++) { const a = 1.8 + 6 * r(), b = 1.8 + 6 * r(), w = [0, 1, 2].map(() => 0.3 + 0.5 * r()), d0 = 2.8, d1 = 5.5, ab = Math.abs(Math.log(a / b / (d0 / d1))) + 0.5 * w.reduce((s, x, k) => s + Math.abs(Math.log(x / RILLEN[k][1])), 0); if (Math.abs(ab - (1.7 - 1.1 * nah)) > 0.25) continue; const z = -(a + b) / 2 - 1; return [[z, w[0], 0.2], [z + a, w[1], 0.22], [z + a + b, w[2], 0.18]].map((q) => q.map((v) => Math.round(v * 100) / 100)); } return [[-6, 0.7, 0.2], [-1.2, 0.4, 0.2], [1.4, 0.6, 0.2]]; }

/** Die Muschel am Steg: dieselbe Schale wie bei der Fischerin, ohne Riss und gemalte Linien, dafür mit den drei wirklichen Rillen */
export const STEGMUSCHEL = form({ name: 'steg', riss: null, rillen: RILLEN, linien: [], marken: [], faeden: [{ z: 5.6, r: 0.11, h: -0.1, l: 4.4 }], tropfen: [{ x: 1.1, z: 7.6, r: 0.9, w: 0.45 }, { x: 5.4, z: -11, r: 0.9, w: 0.5 }] });

/**
 * Relief aus Fotos (tools/gespuer/platten.py): Höhen von 0 bis 255, 128 ist eben. Bild, Licht und Klang fragen dieselben Zahlen, darum hört man, was man sieht.
 * schwelle: ab diesem Höhenunterschied auf 0,7 mm gibt es einen Anschlag; kraft: wie deutlich er wird
 */
export const KANTE = { glatt: [34, 0.32], rau: [24, 0.95], tuch: [30, 0.3], nassholz: [30, 0.85], pocken: [34, 0.5], algen: [60, 0.16], stein: [30, 0.75], schale: [26, 0.62] };
/** Fotoausschnitt je Zone: 1024 × 780 Bildpunkte sind 250 × 190,4 mm, oben links beginnt die Zone */
export const FOTO = { b: 250, h: 190.4 };
const RELIEF = {};
/** Ein gelesenes Relief anmelden: { b, h, D: Uint8Array } */
export function nimmRelief(name, R) { RELIEF[name] = R; }
export const relief0 = (name) => RELIEF[name] || null;
const probeR = (R, u, v) => { const x = klemm(u * R.b - 0.5, 0, R.b - 1.001), y = klemm(v * R.h - 0.5, 0, R.h - 1.001), i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * R.b + i, D = R.D; return (D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + R.b] * (1 - f) + D[k + R.b + 1] * f) * g; };
const linienlager = (saat, von, bis, ab, auf, tief) => { const r = wuerfel(saat), L = []; for (let z = von + 2 + 3 * r(); z < bis - 1.5; z += ab + (auf - ab) * r() ** 1.6) L.push([Math.round(z * 100) / 100, tief[0] + (tief[1] - tief[0]) * r() ** 2]); return L; };
/**
 * Ein Tastfeld: x nach rechts, z zu dir hin, y nach oben, alles in mm um die Mitte der Platte.
 * zonen: [z von, z bis, Stoff]  linien: Kanten quer zur Streichrichtung [z, Tiefe]  muschel: { F, at: [x, y, z] } liegt obenauf
 */
export class Tastfeld {
  constructor({ id, breite, tiefe, zonen, linien = [], muschel = null, rillen = null, poren = null }) { Object.assign(this, { id, breite, tiefe, zonen, linien: linien.slice().sort((a, b) => a[0] - b[0]), muschel, rillen: rillen || muschel?.F.RILLEN || [], rillenZ: muschel ? muschel.at[2] : rillen ? rillen.z || 0 : 0, poren }); }
  /** Stelle auf der Muschel in ihren eigenen Koordinaten, oder null */
  aufMuschel(x, z) { const M = this.muschel; if (!M) return null; const u = x - M.at[0], v = z - M.at[2]; return M.F.rand(u, v) > 0.035 ? [u, v] : null; }
  inKerbe(x, z) { const q = this.aufMuschel(x, z), M = this.muschel; return !!q && Math.abs(q[1]) < 16.5 && Math.abs(q[0] - M.F.mitte(q[1])) < 3.4; }
  /** Höhe, auf der eine Fingerkuppe liegt: Schmales überbrückt sie */
  hoehe(x, z) { let y = 0; const q = this.aufMuschel(x, z); if (q) { const F = this.muschel.F; y = -99; for (const [a, b] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) y = Math.max(y, F.boden(q[0] + a, q[1] + b) - 0.12 * Math.hypot(a, b)); y = Math.max(0, y + this.muschel.at[1]); } return y; }
  stoff(x, z) { if (this.aufMuschel(x, z)) return this.inKerbe(x, z) ? 'perlmutt' : 'muschel'; for (const [a, b, s] of this.zonen) if (z >= a && z < b) return s; return this.zonen.at(-1)[2]; }
  drauf(x, z) { return Math.abs(x) <= this.breite / 2 && Math.abs(z) <= this.tiefe / 2; }
  /** Höhe des Reliefs an dieser Stelle (0 … 255), oder null, wo es keins gibt. name: aus welchem Foto */
  _relief(x, z) { const q = this.aufMuschel(x, z); if (q) { const R = RELIEF.schale; return R ? { h: probeR(R, 0.5 + (0.485 * q[0]) / MASS.a, 0.5 + (0.485 * (q[1] + 6)) / MASS.b), n: 'schale' } : null; } for (const [a, b, s] of this.zonen) if (z >= a && z < b) { const R = RELIEF[s]; return R ? { h: probeR(R, 0.5 + x / FOTO.b, (((z - a) / FOTO.h) % 1)), n: s } : null; } return null; }
  /** Steigung längs einer Richtung an einer Gitterlinie */
  _stufe(x, z, dx, dz) { const a = this._relief(x - dx * 0.35, z - dz * 0.35), b = this._relief(x + dx * 0.35, z + dz * 0.35); return a && b && a.n === b.n ? { d: b.h - a.h, n: a.n } : null; }
  /** Kanten aus dem Foto: An jeder halben Millimeterlinie, die der Weg kreuzt, wird die Steigung quer dazu gelesen. Das Ergebnis hängt nicht davon ab, in wie viele Stücke der Weg zerfällt */
  _fotokanten(ax, az, bx, bz, L) {
    const dx = bx - ax, dz = bz - az; for (const quer of [0, 1]) { const a = quer ? ax : az, d = quer ? dx : dz; if (Math.abs(d) < 1e-9) continue; const s = Math.sign(d), k0 = s > 0 ? Math.floor(a / 0.5) + 1 : Math.ceil(a / 0.5) - 1, k1 = s > 0 ? Math.floor((a + d) / 0.5) : Math.ceil((a + d) / 0.5); let n = 0; for (let k = k0; s > 0 ? k <= k1 : k >= k1; k += s) { if (n++ > 1500) break; const p = k * 0.5, u = klemm((p - a) / d, 0, 1), x = quer ? p : ax + dx * u, z = quer ? az + dz * u : p, st = (o) => this._stufe(x + (quer ? o * 0.5 : 0), z + (quer ? 0 : o * 0.5), quer ? s : 0, quer ? 0 : s), q = st(0); if (!q || q.d > 0) continue; const [T, K] = KANTE[q.n] || [40, 0.3], t = -q.d; if (t < T || this.inKerbe(x, z)) continue; const v = st(-s), w = st(s); if ((v && -v.d > t) || (w && -w.d >= t)) continue; /* nur die steilste Stelle einer Kante zählt */ L.push({ u, art: t > 150 ? 'fuge' : q.n === 'schale' ? 'ring' : 'faser', kraft: klemm(0.14 + (t - T) / 110, 0.1, 1) * K, ton: null, rille: -1 }); } }
  }
  /** Gibt es für alles, worüber man hier streicht, ein Relief aus dem Foto? */
  get fotografiert() { return this.zonen.every(([, , s]) => s === 'perlmutt' || RELIEF[s]) && (!this.muschel || !!RELIEF.schale); }
  /** Oberflächenrichtung für die Hand */
  neigung(x, z) { const e = 6, a = (this.hoehe(x + e, z) - this.hoehe(x - e, z)) / (2 * e), b = (this.hoehe(x, z + e) - this.hoehe(x, z - e)) / (2 * e), l = Math.hypot(a, 1, b); return [-a / l, 1 / l, -b / l]; }
  /**
   * Alle Kanten auf dem Weg von a nach b, in der Reihenfolge des Wegs. u: Anteil des Wegs (0 … 1), kraft 0 … 1, ton [Hz] oder null, rille: Nummer oder -1
   */
  ereignisse(ax, az, bx, bz) {
    const L = [], dz = bz - az, weg = Math.hypot(bx - ax, dz); if (weg < 1e-6) return L; const schnitt = (z, f) => { if ((az - z) * (bz - z) < 0 || (bz === z && az !== z)) { const u = (z - az) / dz, x = ax + (bx - ax) * u; if (Math.abs(x) <= this.breite / 2) f(klemm(u, 0, 1), x); } };
    const foto = this.fotografiert && this.id !== 'scheibe'; if (foto) this._fotokanten(ax, az, bx, bz, L);
    for (const [z, t] of this.linien) { if (foto && t < 1.4) continue; /* nur die Fugen zwischen den Zonen bleiben */ if (z < Math.min(az, bz) || z > Math.max(az, bz)) continue; schnitt(z, (u, x) => { if (!this.aufMuschel(x, z)) L.push({ u, art: t > 1.4 ? 'fuge' : 'faser', kraft: klemm(0.12 + 0.55 * t * (0.7 + 0.5 * rausch(x * 0.06, z)), 0, 1), ton: null, rille: -1 }); }); }
    if (this.rillen.length) this.rillen.forEach(([z0, w, t], i) => { for (const s of [-1, 1]) { const z = this.rillenZ + z0 + (s * w) / 2; schnitt(z, (u, x) => { if (this.muschel ? this.inKerbe(x, z) : true) L.push({ u, art: 'rille', kraft: klemm(0.5 + 1.6 * t, 0, 1) * (s * dz > 0 ? 1 : 0.55), ton: rillenton([z0, w]), rille: i, hinaus: s * dz > 0 }); }); } });
    // Auf der Schale: Jahresringe und Rippen. Beide Netze sind stetige Zahlen; gezählt wird, wann sie eine ganze Zahl überschreiten
    const M = this.muschel; if (M) { const n = klemm(Math.ceil(weg / 0.5), 1, 90), ring = (u, v) => (Math.hypot(u, v + 128) + 1.6 * rausch(u * 0.09, v * 0.09)) / 2.6, rippe = (u, v) => (Math.atan2(u, v + 128) * 38) / Math.PI; let p = this.aufMuschel(ax, az), r0 = p && ring(...p), q0 = p && rippe(...p); for (let k = 1; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + (dz * k) / n, q = this.aufMuschel(x, z); if (!q) { if (p) L.push({ u: (k - 0.5) / n, art: 'rand', kraft: 0.4, ton: null, rille: -1 }); p = null; continue; } const r1 = ring(...q), q1 = rippe(...q); if (p) { if (!foto && !this.inKerbe(x, z)) { if (Math.floor(r1) !== Math.floor(r0)) { const g = Math.max(Math.floor(r1), Math.floor(r0)); L.push({ u: (k - 1 + klemm((g - r0) / (r1 - r0), 0, 1)) / n, art: 'ring', kraft: 0.2 + 0.1 * Math.sin(g * 2.4), ton: null, rille: -1 }); } if (Math.floor(q1) !== Math.floor(q0)) { const g = Math.max(Math.floor(q1), Math.floor(q0)), l = Math.hypot(q[0], q[1] + 128); L.push({ u: (k - 1 + klemm((g - q0) / (q1 - q0), 0, 1)) / n, art: 'rippe', kraft: 0.62 * glatt(24, 90, l), ton: null, rille: -1 }); } } } else L.push({ u: (k - 0.5) / n, art: 'rand', kraft: 0.55, ton: null, rille: -1 }); p = q; r0 = r1; q0 = q1; } }
    // Seepocken: harte Hügel in einem unregelmäßigen Netz
    if (this.poren) { const { z0, z1, weit } = this.poren, n = klemm(Math.ceil(weg / (weit * 0.34)), 1, 80); let v = null; for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + (dz * k) / n, i = z >= z0 && z <= z1 ? Math.floor(x / weit) * 7919 + Math.floor(z / weit) * 104729 : null; if (k && i !== null && i !== v && wuerfel(i + 5)() < 0.7) L.push({ u: k / n, art: 'pocke', kraft: 0.35 + 0.5 * wuerfel(i + 9)(), ton: null, rille: -1 }); v = i; } }
    return L.sort((a, b) => a.u - b.u);
  }
}
/** Am Steg: vorn glatt, dann rau, dahinter die Muschel auf einem Tuch */
export const steg = () => new Tastfeld({ id: 'steg', breite: 250, tiefe: 600, zonen: [[-300, -60, 'tuch'], [-60, 120, 'rau'], [120, 300, 'glatt']], linien: [[-60, 1.6], [120, 1.8], ...linienlager(17, -60, 120, 1.6, 7.5, [0.1, 1.1]), [171, 0.12], [203, 0.2], [266, 0.1]], muschel: { F: STEGMUSCHEL, at: [0, 57.6, -165] } });
/** Unter Wasser am Pfosten: Algen, Seepocken, dazwischen ein Brett mit denselben drei Rillen (zwanzigfach vergrößert, wie in Holz geschnitzt) */
export const pfosten = () => new Tastfeld({ id: 'pfosten', breite: 240, tiefe: 600, zonen: [[-300, -90, 'nassholz'], [-90, 110, 'pocken'], [110, 300, 'algen']], linien: [[-90, 1.7], [110, 1.5], ...linienlager(31, -300, -92, 9, 26, [0.08, 0.4])], rillen: Object.assign(RILLEN.map(([z, w, t]) => [(z + 3.4) * 9, w * 9, t]), { z: -195 }), poren: { z0: -88, z1: 108, weit: 15 } });
/** In der Dunkelküste: ein nasses Geländer aus altem Holz, tiefe Fasern, eine Kerbe von einem Tau */
export const gelaender = () => new Tastfeld({ id: 'gelaender', breite: 230, tiefe: 600, zonen: [[-300, -40, 'nassholz'], [-40, 60, 'algen'], [60, 300, 'nassholz']], linien: [[-40, 1.5], [60, 1.5], ...linienlager(53, -300, -42, 3, 12, [0.2, 1.2]), ...linienlager(59, 62, 300, 3, 14, [0.2, 1.1])], rillen: Object.assign([[-34, 7, 0.24], [-2, 3.6, 0.18], [23, 9, 0.26]], { z: 190 }) });
/** Eine Bank in der Oberwelt aus Kalkstein und Holz: der unbekannte Ort für einen späteren Tag */
export const bank = () => new Tastfeld({ id: 'bank', breite: 240, tiefe: 600, zonen: [[-300, -20, 'stein'], [-20, 300, 'rau']], linien: [[-20, 1.9], ...linienlager(71, -300, -22, 5, 24, [0.1, 0.8]), ...linienlager(73, -18, 300, 2, 9, [0.1, 1])] });
/** Glas: Hier gibt es nichts zu spüren. Der Gegenfall, bei dem GENESIS die Regel weglässt */
export const scheibe = () => new Tastfeld({ id: 'scheibe', breite: 240, tiefe: 600, zonen: [[-300, 300, 'perlmutt']], linien: [] });
/** Ein einzelner Stoff ohne Ort: für das Anfassen im Labor. Der Weg wird gespiegelt weitergeführt, damit er nie abreißt */
export function stofffeld(stoff) { const F = new Tastfeld({ id: 'probe', breite: FOTO.b, tiefe: FOTO.h, zonen: [[-FOTO.h / 2, FOTO.h / 2 + 1, stoff]] }), falte = (v, w) => { const q = (((v / w + 0.5) % 2) + 2) % 2; return (q < 1 ? q - 0.5 : 1.5 - q) * w; }; return { stoff, kanten: (ax, az, bx, bz) => F.ereignisse(falte(ax, FOTO.b * 0.98), falte(az, FOTO.h * 0.98), falte(bx, FOTO.b * 0.98), falte(bz, FOTO.h * 0.98)) }; }
export const FELDER = { steg, pfosten, gelaender, bank, scheibe };
/** Wie viel Relief spürt man auf einem Feld? 0: nichts, 1: sehr viel. Danach entscheidet die Fachtafel, ob eine Regel überhaupt passt */
export function relief(F) { let n = 0, k = 0; for (const x of [-60, -20, 20, 60]) { const E = F.ereignisse(x, F.tiefe / 2 - 4, x, -F.tiefe / 2 + 4); n += E.length; k += E.reduce((a, e) => a + e.kraft, 0); } return klemm(k / 4 / 28, 0, 1) * (n ? 1 : 0); }
