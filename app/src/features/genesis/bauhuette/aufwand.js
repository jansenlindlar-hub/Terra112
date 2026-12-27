// Was weiß man über einen Bauauftrag, bevor man ihn ausführt? Die Übersetzung zwischen der Bauhütte und den Regeln des Kerns (kern/einsatz.js).
//
//   sichtbare Fläche   Bildpunkte, die das Bauwerk gerade einnimmt, in Tausend
//   Fehler             wie weit eine Stufe im Mittel von der feinsten abweicht, in Helligkeitsstufen von 255. Gemessen an zehn Bauwerken in elf
//                      Abständen (tools/kern/stufen.py); „nichts“ ist die leere Wiese an der Stelle des Bauwerks
//   Dauer              Millisekunden, bis man das Ergebnis sieht: die Rechenzeit (anfangs geschätzt, danach das laufende Mittel dessen, was dieses
//                      Gerät wirklich brauchte), mindestens aber ein halbes Bild, denn je Bild werden höchstens zwei Aufträge vergeben

/** Bildpunkte je Meter und der Fehler jeder Stufe dort */
export const FEHLER = { dichte: [1.01, 1.46, 2.1, 2.76, 3.74, 5.24, 7.49, 10.92, 16.38, 26.2, 43.67], nichts: [48.7, 57.5, 63.8, 69.5, 73.8, 78.0, 80.6, 81.6, 80.2, 77.4, 75.3], weit: [9.4, 10.7, 11.2, 13.0, 14.2, 15.3, 16.5, 17.5, 18.7, 20.1, 21.4], fern: [2.6, 3.1, 3.2, 3.8, 4.3, 4.8, 5.4, 6.0, 6.9, 8.2, 9.5] };
const DAUER = { weit: 12, fern: 86, nah: 311 }, JE = { burg: 1.97, haus: 0.59, turm: 0.59, kirche: 1.01, muehle: 1.57, tor: 0.33, leuchtturm: 0.55, tempel: 0.84, palast: 1.97, dorf: 1.2 };
/** Fehler einer Stufe bei so vielen Bildpunkten je Meter, zwischen den Messpunkten geradlinig */
export function stufenfehler(stufe, q) { const X = FEHLER.dichte, Y = FEHLER[stufe]; if (!Y) return 0; if (q <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (q <= X[i]) return Y[i - 1] + ((Y[i] - Y[i - 1]) * (q - X[i - 1])) / (X[i] - X[i - 1]); return Y[Y.length - 1]; }
const masse = (engine) => { const c = engine.camera; return { H: engine.renderer.domElement.height || 800, t: Math.tan(((c.fov || 60) * Math.PI) / 360) }; };

export class Aufwand {
  constructor() { this.mittel = new Map(); this.V = [0, 0, 0, 0, 0]; this.bild = 17; this.zuletzt = 0; }
  /** Einmal je Bild: Wie lange dauert hier gerade eines? */
  takt() { const t = performance.now(), d = t - this.zuletzt; this.zuletzt = t; if (d > 2 && d < 1500) this.bild += 0.2 * (d - this.bild); }
  dauer(b, art) { return this.mittel.get(`${b.was}|${art}`) ?? (this.mittel.get(`*|${art}`) ?? DAUER[art]) * (JE[b.was] ?? 1); }
  /** Nach getaner Arbeit: So lange hat der Rechenfaden gebraucht. „*“ ist das Mittel über alle Bauarten, auf ein gewöhnliches Bauwerk umgerechnet */
  gemessen(b, art, ms) { for (const [k, x] of [[`${b.was}|${art}`, ms], [`*|${art}`, ms / (JE[b.was] ?? 1)]]) { const m = this.mittel.get(k); this.mittel.set(k, m === undefined ? x : m + 0.3 * (x - m)); } }
  /** Merkmale von „bauhuette.reihenfolge“. d: Abstand bis zum Rand */
  merkmale(engine, b, R, art, d) { const { H, t } = masse(engine), w = Math.max(1, d + b.R), p = (b.R / w / t) * H, q = H / (2 * t * w), V = this.V; V[0] = (p * p) / 1000; V[1] = stufenfehler(R?.fern ? 'fern' : R?.weit ? 'weit' : 'nichts', q); V[2] = stufenfehler(art, q); V[3] = Math.max(this.dauer(b, art), this.bild / 2); V[4] = d; return V; }
  /** Merkmale von „bauhuette.nahstufe“. Steht die feine Stufe schon, zählt sie wie bisher erst beim 1,3-fachen Abstand als überflüssig */
  static dichte(engine, b, R, d) { const { H, t } = masse(engine), F = R.fern || R.weit; return [(H / (2 * t * Math.max(1, d))) * (R.nah ? 1.3 : 1), b.R, F.dreiecke / 1000, F.hoehe]; }
}
