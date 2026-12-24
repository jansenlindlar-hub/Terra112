// Qualitätsstufen. 'low' zeichnet direkt und schlicht; ab 'medium' läuft die Kino-Pipeline
// (HDR, Bloom, Schatten, PBR-Materialien, Himmelsspiegelung), 'high' ergänzt Verdeckung und mehr Sichtweite.
// Qualitätsstufen. TERRA schätzt das Gerät beim Start ein und regelt danach
// die Auflösung laufend nach, damit die Bewegung flüssig bleibt.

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
export const TOUCH_HIGH = { ...TIERS.medium, pixelRatio: 1.75, shadows: 2048, nearShadows: 2048, facade: 512, ssao: true, maxTrees: 3600, anisotropy: 8, labels: 8, cars: 64, people: 10, props: 1.4, clouds: { scale: 0.32, steps: 30, light: 4 }, pixelRatio: 2, inner: 1.25, innerMin: 0.8, aoSamples: 8, ssr: 18 };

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

/** Dynamische Auflösung: hält die Bildzeit nahe am Ziel. */
export class ResolutionGovernor {
  constructor(tier) { this.setTier(tier); this.avg = 16; this.cooldown = 0; }

  /** @param {boolean} temporal  true: geregelt wird die Zahl der gezeichneten Punkte (tier.inner), nicht die des fertigen Bildes */
  setTier(tier, temporal = false) {
    this.temporal = temporal;
    this.out = Math.min(tier.pixelRatio, globalThis.devicePixelRatio || 1);
    this.max = temporal ? Math.min(tier.inner || 1.2, this.out) : this.out;
    this.min = Math.min(temporal ? tier.innerMin || 0.75 : tier.minPixelRatio, this.max);
    this.ratio = this.max;
  }

  /**
   * Der Bildschirm gibt den Takt vor: Kürzer als ein Takt (16,7 ms bei 60 Hz) kann kein Bild dauern. „Rechtzeitig“ heißt darum
   * knapp darüber, nicht darunter. Im Stromsparmodus zeigt ein iPhone nur 30 Bilder je Sekunde – dann hilft es nichts, immer
   * gröber zu zeichnen: Bleibt die Bildzeit auf der kleinsten Einstellung genau bei 33 ms stehen, gilt dieser Takt.
   * Wer nach dem Steigern gleich wieder zurückmuss, versucht es jedes Mal später erneut.
   * @returns {number|null} neues Pixelverhältnis, wenn es sich ändern soll
   */
  sample(dtMs) {
    if (dtMs > 250) return null; // Tab war im Hintergrund
    this.avg += (dtMs - this.avg) * 0.05; this.jitter = (this.jitter ?? 4) + (Math.abs(dtMs - this.avg) - (this.jitter ?? 4)) * 0.05;
    this.cooldown -= dtMs; this.wait = Math.max(0, (this.wait || 0) - dtMs); this.since = (this.since ?? 1e9) + dtMs;
    if (this.cooldown > 0) return null;
    if (this.avg < 25) this.slow = false; else if (this.ratio === this.min && Math.abs(this.avg - 33.4) < 1.6 && this.jitter < 2.4) this.slow = true;
    const late = this.slow ? 37.5 : 24, good = this.slow ? 35.4 : this.temporal ? 18.2 : 17.7; let next = this.ratio;
    if (this.avg > late && this.ratio > this.min) { next = Math.max(this.min, this.ratio - (this.temporal ? 0.08 : 0.15)); if (this.since < 12000) this.hold = Math.min(120000, (this.hold || 6000) * 2); this.wait = this.hold || 6000; }
    else if (this.avg < good && this.wait === 0 && this.ratio < this.max) { next = Math.min(this.max, this.ratio + (this.temporal ? 0.04 : 0.1)); this.since = 0; }
    if (next === this.ratio) return null;
    this.ratio = next;
    this.cooldown = this.temporal ? 700 : 1400;    // ohne Umbau der Puffer darf öfter nachgestellt werden
    return next;
  }
}
