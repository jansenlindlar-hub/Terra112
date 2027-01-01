// Qualitätsstufen. 'low' zeichnet direkt und schlicht; ab 'medium' läuft die Kino-Pipeline (HDR, Bloom, Schatten, PBR-Materialien, Himmelsspiegelung),
// 'high' ergänzt Verdeckung und mehr Sichtweite.
//
// TERRA schätzt das Gerät beim Start ein und regelt danach laufend nach, damit die Bewegung flüssig bleibt. Fehlt Leistung, gibt zuerst nach, was man kaum
// sieht oder was weit weg steht (ZUERST), dann die Auflösung. Eingabe, Figur und ihr Schatten stehen nicht zur Wahl. Im Spiel regelt GENESIS (evolve/steer.js
// über core/knobs.js) nach derselben Reihenfolge; schläft es oder ist es abgeschaltet, tut es der ResolutionGovernor hier.

export const TIERS = {
  low: {
    id: 'low', pixelRatio: 1.25, minPixelRatio: 0.7, fullRing: 1, liteRing: 0,
    maskSize: 512, colorSize: 256, gridN: 48, farGrid: 64, farColor: 256,
    shadows: 0, maxTrees: 1200, anisotropy: 2, labels: 4,
    post: false, msaa: 0, ssao: false, ibl: false, pbr: false, cars: 12, people: 3, lamps: true, props: 0.6,   // seit Fassung 9 nicht mehr leer
    nearShadows: 0, facade: 0, clouds: null, light: 256,   // Lichtkarte (Fassung 10): eine Abfrage im Shader, dafür Straßenlicht und dunkle Gassen auch hier
  },
  medium: {
    id: 'medium', pixelRatio: 1.5, minPixelRatio: 0.75, fullRing: 1, liteRing: 1,
    maskSize: 1024, colorSize: 512, gridN: 64, farGrid: 96, farColor: 512,
    shadows: 1024, maxTrees: 2900, anisotropy: 4, labels: 6,
    post: true, msaa: 2, ssao: true, ibl: true, pbr: true, cars: 44, people: 7, lamps: true, props: 1.2,
    nearShadows: 1024, facade: 256, clouds: { scale: 0.30, steps: 26, light: 3 },
    light: 512, inner: 1.08, innerMin: 0.72, aoSamples: 6, ssr: 14,
  },
  high: {
    id: 'high', pixelRatio: 2, minPixelRatio: 1, fullRing: 2, liteRing: 1,
    maskSize: 1024, colorSize: 512, gridN: 64, farGrid: 128, farColor: 512,
    shadows: 2048, maxTrees: 4400, anisotropy: 8, labels: 8,
    post: true, msaa: 4, ssao: true, ibl: true, pbr: true, cars: 110, people: 16, lamps: true, props: 1.7,
    nearShadows: 2048, facade: 512, clouds: { scale: 0.42, steps: 44, light: 5 },
    light: 512, inner: 1.6, innerMin: 0.9, aoSamples: 10, ssr: 22,
  },
};

/** Sichtweite des Bewuchses je Stufe (Anteil), an Land und unter Wasser */
export const BEWUCHS = { low: 0.6, medium: 1, high: 1.35 };

/**
 * Was zuerst nachgibt: je Schraube (core/knobs.js) der Anteil ihrer Spanne, bis zu dem sie fällt, bevor die Auflösung an die Reihe kommt. 0: sieht man kaum –
 * wie oft die weite Schattenkarte neu entsteht, Abtastpunkte von Wolkenlicht, Spiegelung und Kontaktschatten. Darüber: steht weit weg oder nur dabei.
 */
export const ZUERST = { 'shadow.every': 0, 'clouds.light': 0, ssr: 0, ao: 0, 'clouds.steps': 0.25, 'clouds.scale': 0.4, 'trees.near': 0.4, flora: 0.4, cars: 0.4, people: 0.4 };

/** Telefone und Tablets: wenig Grafikspeicher, das Gerät beendet die Seite ohne Vorwarnung. */
export const isTouchDevice = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches;

// "Hoch" auf Telefonen: mehr Schärfe, Schatten und Leben, aber die Texturgrößen von "Ausgewogen".
// Die Kennung bleibt 'medium', weil alle Bibliotheken ihre Größen danach wählen.
// props: eigener Schalter für die Ausstattung des Nahbereichs (Faktor auf die Sichtweiten 14/48/150 m, 0 = aus) –
// sie ist schon in der mobilen Grundstufe 'medium' voll da und hängt nicht am Schreibtisch-Profil.
// Seit Fassung 7 dazu: Kontaktschatten (Umgebungsverdeckung in halber Auflösung), die enge Schattenkarte in voller
// Größe und die Fassadenbilder in 512 Punkten. nearShadows: Kantenlänge der engen Schattenkarte um die Figur (0 = aus);
// facade: Kantenlänge der Fenster- und Türbilder (0 = der Shader zeichnet sie selbst).
// inner, innerMin (Fassung 10): so viele Bildpunkte je CSS-Punkt werden wirklich gezeichnet (Regelbereich); das fertige Bild
// hat pixelRatio Punkte und entsteht daraus über die Zeit (render/post.js, „Je ruhiger, desto schärfer“).
// light: Kantenlänge der Lichtkarte je Kachel (data/build/lightmap.js; 0 = einzelne Lichtflecken wie früher).
// aoSamples, ssr: Abtastpunkte der Kontaktschatten, Schritte der Spiegelung (0 = aus).
// clouds (Fassung 10): Wolken mit Volumen – Anteil der Bildbreite, Schritte je Strahl, Schritte zum Licht (null = gemalt).
//
// Seit Fassung 0.24 ist das die Stufe für das volle Bild: pixelRatio 3 heißt, jeder Punkt des Bildschirms bekommt seinen eigenen Wert. ged: so fein ist das
// Gedächtnis des Bildes (render/post.js), daraus entsteht das fertige mit Kantenerkennung. inner: so viele Punkte zeichnet TERRA höchstens wirklich, früher 1,25.
// innerMin: darunter geht es nie; reicht die Grafikkarte dann nicht, kommen lieber 30 scharfe Bilder je Sekunde als 60 weiche (evolve/steer.js).
export const TOUCH_HIGH = { ...TIERS.medium, pixelRatio: 3, ged: 2.25, inner: 2, innerMin: 1.1, innerStart: 1.4, shadows: 2048, nearShadows: 2048, facade: 512, ssao: true, maxTrees: 3600, anisotropy: 8, labels: 8, cars: 64, people: 10, props: 1.4, clouds: { scale: 0.32, steps: 30, light: 4 }, aoSamples: 8, ssr: 18, lieber30: 0.3 };

/**
 * „Höchste“: das schönste Bild, das dieses Gerät noch gleichmäßig zeigen kann. Auf Telefonen ist auch das Bildgedächtnis so fein wie der Bildschirm, gezeichnet wird
 * nie weniger als 1,7 Punkte je CSS-Punkt, und Bewuchs, Wolken und Kontaktschatten sind reicher. Schafft die Grafikkarte das nicht 60-mal je Sekunde, kommen 30
 * gleichmäßige Bilder (lieber30, evolve/steer.js), statt dass es unscharf wird.
 */
export const TOUCH_MAX = { ...TOUCH_HIGH, ged: 3, inner: 2.6, innerMin: 1.7, innerStart: 1.9, clouds: { scale: 0.34, steps: 38, light: 5 }, aoSamples: 10, ssr: 22, maxTrees: 4400, cars: 80, people: 14, props: 1.7, lieber30: 0.8 };
export const MAX = { ...TIERS.high, pixelRatio: 3, ged: 2.5, inner: 2.2, innerMin: 1.2, innerStart: 1.8, aoSamples: 12, ssr: 26, lieber30: 0.5 };

/**
 * Telefone ab etwa 2020 mit Apple-Grafikchip (iPhone 12 und neuer: 390 Punkte Breite oder mehr bei dreifacher Dichte).
 * Safari nennt das Gerät nicht; Bildschirmmaß und Dichte sind der einzige Hinweis. Trifft die Schätzung nicht zu,
 * greifen wie immer Auflösungsregelung und Lastwächter (core/guard.js).
 */
export function isStrongPhone(gpu = '') {
  const s = globalThis.screen, dpr = globalThis.devicePixelRatio || 1;
  if (!s) return false;
  return /apple/.test(gpu) && dpr >= 3 && Math.min(s.width, s.height) >= 390;
}

/** Wählt eine Stufe anhand dessen, was der Browser über das Gerät verrät. */
export function detectTier(renderer) {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const touch = matchMedia?.('(pointer: coarse)').matches;
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  } catch { /* unbekannt */ }
  if (/swiftshader|llvmpipe|software/.test(gpu)) return 'low';
  if (touch) {
    // Aktuelle Telefone und Tablets: Apple-GPUs, Adreno 7xx/8xx, Mali-G7x und neuer
    const strong = /apple|adreno \(tm\) (7|8)|adreno (7|8)|mali-g(7[1-9]|[89]\d|\d{3})|immortalis|xclipse/.test(gpu);
    if (isStrongPhone(gpu)) return 'high';   // auf Touch-Geräten wird daraus TOUCH_HIGH (siehe engine.setQuality)
    if (strong) return 'medium'; // Safari nennt weder Kernzahl noch Speicher verlässlich
    // Die Kino-Pipeline ist der Normalfall; nur klar schwache Geräte bekommen die einfache Darstellung.
    return cores >= 6 || mem >= 4 ? 'medium' : 'low';
  }
  if (cores >= 8 && mem >= 8 && !/intel(?!.*(arc|iris xe))/.test(gpu)) return 'high';
  return 'medium';
}

/** Hält die Bildzeit nahe am Ziel: erst Fernes und Unscheinbares (fern 1…0, angewandt von render/engine.js), dann die Auflösung; zurück geht es umgekehrt. */
export class ResolutionGovernor {
  constructor(tier) { this.setTier(tier); this.avg = 16; this.cooldown = 0; }

  /** @param {boolean} temporal  true: geregelt wird die Zahl der gezeichneten Punkte (tier.inner), nicht die des fertigen Bildes */
  setTier(tier, temporal = false) {
    this.temporal = temporal;
    this.out = Math.min(tier.pixelRatio, globalThis.devicePixelRatio || 1);          // Punkte des fertigen Bildes je CSS-Punkt
    this.ged = temporal ? Math.min(tier.ged || this.out, this.out) : this.out;       // Punkte des Bildgedächtnisses
    this.max = temporal ? Math.min(tier.inner || 1.2, this.ged) : this.out;
    this.min = Math.min(temporal ? tier.innerMin || 0.75 : tier.minPixelRatio, this.max);
    this.ratio = temporal && tier.innerStart ? Math.min(this.max, tier.innerStart) : this.max; this.nach = 0;
  }
  /** Wie viel Fernes und Unscheinbares noch gezeichnet wird: 1 alles … 0 das Mindeste, in drei Schritten */
  get fern() { return 1 - this.nach / 3; }

  /**
   * Der Bildschirm gibt den Takt vor: Kürzer als ein Takt (16,7 ms bei 60 Hz) kann kein Bild dauern. „Rechtzeitig“ heißt darum
   * knapp darüber, nicht darunter. Im Stromsparmodus zeigt ein iPhone nur 30 Bilder je Sekunde – dann hilft es nichts, immer
   * gröber zu zeichnen: Bleibt die Bildzeit auf der kleinsten Einstellung genau bei 33 ms stehen, gilt dieser Takt.
   * Wer nach dem Steigern gleich wieder zurückmuss, versucht es jedes Mal später erneut.
   * @returns {number|null} das Pixelverhältnis, wenn sich daran oder an fern etwas geändert hat
   */
  sample(dtMs) {
    if (dtMs > 250) return null; // Tab war im Hintergrund
    this.avg += (dtMs - this.avg) * 0.05; this.jitter = (this.jitter ?? 4) + (Math.abs(dtMs - this.avg) - (this.jitter ?? 4)) * 0.05;
    this.cooldown -= dtMs; this.wait = Math.max(0, (this.wait || 0) - dtMs); this.since = (this.since ?? 1e9) + dtMs;
    if (this.cooldown > 0) return null;
    if (this.avg < 25) this.slow = false; else if (this.ratio === this.min && this.nach === 3 && Math.abs(this.avg - 33.4) < 1.6 && this.jitter < 2.4) this.slow = true;
    const late = this.slow ? 37.5 : 24, good = this.slow ? 35.4 : this.temporal ? 18.2 : 17.7; let next = this.ratio, nach = this.nach;
    if (this.avg > late && (nach < 3 || this.ratio > this.min)) { if (nach < 3) nach++; else next = Math.max(this.min, this.ratio - (this.temporal ? 0.08 : 0.15)); if (this.since < 12000) this.hold = Math.min(120000, (this.hold || 6000) * 2); this.wait = this.hold || 6000; }
    else if (this.avg < good && this.wait === 0 && (nach || this.ratio < this.max)) { if (this.ratio < this.max) next = Math.min(this.max, this.ratio + (this.temporal ? 0.04 : 0.1)); else nach--; this.since = 0; }
    if (next === this.ratio && nach === this.nach) return null;
    this.ratio = next; this.nach = nach;
    this.cooldown = this.temporal ? 700 : 1400;    // ohne Umbau der Puffer darf öfter nachgestellt werden
    return next;
  }
}
