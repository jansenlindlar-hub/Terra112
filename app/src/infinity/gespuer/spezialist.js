// Der Spezialist für Immersion: Er kennt eine Handvoll Wirkungen, probiert sie einzeln und zusammen, fragt nach dem Urteil und behält, was geholfen hat.
//
//   Gelernt wird nur aus echten Antworten: „diese Fassung“, „kein Unterschied“, „beide unangenehm“. Wie schnell jemand tippt oder wie lange er spielt, zählt nie als Zustimmung
//   Er hat für jede Umgebung (trocken, nass, ganz glatt) eine eigene Vorliebe, die von der gemeinsamen ausgeht. Die feste Fassung hat nur eine für alles
//   Vor jeder Prüfung wird eingefroren. Nichts wird von selbst stärker: Was nicht bestätigt ist, bleibt bei der milden Vorgabe oder aus
import { STOFFE, relief, wuerfel } from './stoffe.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

/**
 * Die Wirkungen, je 0 (aus) bis 1. vorgabe: mild. von: wer sie vorgeschlagen hat. kosten: Rechenzeit je Bild [ms] und Klangknoten, im Selbsttest auf dem Gerät nachgemessen
 */
export const WIRKUNGEN = {
  haptik: { n: ['Zähigkeit', 'Stickiness'], text: ['Die Hand bleibt an Kanten einen Augenblick hängen und löst sich dann.', 'The hand catches on edges for a moment, then lets go.'], vorgabe: 0.3, von: 'Auftrag', gruppe: 'haptik', stoert: 'Auf glattem Grund wirkt es wie ein Fehler, bei schnellen Strichen wie Trägheit.' },
  raum: { n: ['Raumklang', 'Spatial sound'], text: ['Das Geräusch sitzt an der Kontaktstelle und der Raum antwortet.', 'The sound sits at the point of contact and the room answers.'], vorgabe: 0.55, von: 'Auftrag', gruppe: 'klang', stoert: 'Über den Telefonlautsprecher bleibt davon wenig übrig.' },
  groesse: { n: ['Größenklang', 'Sound of scale'], text: ['Beim Schrumpfen sinken die Klänge der großen Welt, die Rillen behalten ihre Tonverhältnisse.', 'As you shrink, the sounds of the big world sink while the grooves keep their intervals.'], vorgabe: 0.6, von: 'Auftrag', gruppe: 'klang', stoert: 'Zu stark wirkt die Umgebung dumpf statt groß.' },
  erwartung: { n: ['Vorahnung', 'Foreboding'], text: ['Hinter der Biegung ist leise zu hören, welcher Boden dort liegt.', 'Behind the bend you faintly hear what ground lies there.'], vorgabe: 0.4, von: 'Auftrag', gruppe: 'klang', stoert: 'Wo mehrere Böden zugleich klingen, verwirrt es.' },
  koerper: { n: ['Körperschall', 'Bone sound'], text: ['Was ich selbst berühre, höre ich zusätzlich dumpf im Arm. Fremde Geräusche nicht.', 'What I touch myself I also hear, muffled, in my arm. Nothing else gets that.'], vorgabe: 0.4, von: 'Claude, GENESIS stellt ein', gruppe: 'klang', stoert: 'Kleine Lautsprecher geben die tiefen Töne nicht wieder.' },
  echo: { n: ['Echo der eigenen Hand', 'Echo of my own hand'], text: ['In der Rille zieht der eigene Strich noch einmal riesig über einen hinweg, im selben Takt.', 'Inside the groove my own stroke passes over me once more, gigantic, in the same rhythm.'], vorgabe: 0.5, von: 'Claude, GENESIS stellt ein', gruppe: 'bild', stoert: 'Wer Ruhe sucht, erschrickt vielleicht. Im ruhigen Profil bleibt es aus.' },
  neigung: { n: ['Bildbewegung', 'Image motion'], text: ['Der Blick gibt an Kanten ein klein wenig nach.', 'The view gives a tiny bit at edges.'], vorgabe: 0.15, von: 'Auftrag', gruppe: 'bild', stoert: 'Bei empfindlichem Magen besser aus.' },
};
export const NAMEN = Object.keys(WIRKUNGEN), AUS = Object.fromEntries(NAMEN.map((k) => [k, 0])), VORGABE = Object.fromEntries(NAMEN.map((k) => [k, WIRKUNGEN[k].vorgabe]));
/** Was man schon beim Streichen merkt. Der Rest zeigt sich erst beim Schrumpfen und in der Rille: Ein Vergleich, in dem nur gestrichen wird, darf darüber nichts behaupten */
export const BEIM_STREICHEN = new Set(['haptik', 'raum', 'koerper', 'neigung']);
/** Beide Seiten gleich machen, wo die Szene keinen Unterschied zeigen kann */
export function angleichen(p, szene) { if (szene === 'reise') return p; const b = { ...p.b }; for (const k of NAMEN) if (!BEIM_STREICHEN.has(k)) b[k] = p.a[k]; return { ...p, b }; }
/** In welcher Szene lässt sich dieses Paar unterscheiden? */
export const szeneFuer = (p, nr) => { const D = NAMEN.filter((k) => Math.abs(p.a[k] - p.b[k]) > 0.02), drin = D.some((k) => !BEIM_STREICHEN.has(k)); return !drin ? 'strich' : D.some((k) => BEIM_STREICHEN.has(k)) ? (nr % 3 === 0 ? 'reise' : 'strich') : 'reise'; };
/** Ruhe: nur Bestätigtes und nichts, das sich bewegt oder überrascht */
export const RUHIG = new Set(['raum', 'koerper', 'groesse']);

/** Worin sich Orte unterscheiden, soweit es für die Hand zählt */
export function umgebung(F) { const r = relief(F), nass = F.zonen.some(([, , s]) => STOFFE[s].nass) ? 1 : 0, zaeh = F.zonen.reduce((a, [z0, z1, s]) => a + (STOFFE[s].zaeh * (z1 - z0)) / F.tiefe, 0); return { relief: Number(r.toFixed(2)), nass, zaeh: Number(zaeh.toFixed(2)), art: r < 0.05 ? 'glatt' : nass ? 'nass' : 'trocken' }; }

// ── Vorlieben aus Paarvergleichen: Nutzen = w · φ(Einstellung), φ aus Stärke und Quadrat je Wirkung. Dadurch ist ein mittleres Optimum möglich, ohne dass es jemand vorgibt
const phi = (W) => NAMEN.flatMap((k) => [W[k], W[k] * W[k]]), N = NAMEN.length * 2;
/** Vorwissen: mild ist besser als aus und besser als voll. Mehr wird nicht angenommen */
const VORHER = NAMEN.flatMap((k) => { const o = Math.max(0.15, WIRKUNGEN[k].vorgabe), a = 0.35 / o; return [2 * a * 0.5 * 2, -a / o]; });
const mal = (w, f) => { let s = 0; for (let i = 0; i < N; i++) s += w[i] * f[i]; return s; };
/** Newton-Schritte für eine logistische Regression mit Vorwissen. V: [{ d: φA − φB, y: 0 … 1, g: Gewicht }] */
function passe(V, vorher, streu) {
  let w = vorher.slice(), H = null; for (let it = 0; it < 14; it++) { const g = w.map((x, i) => (vorher[i] - x) / streu), A = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? 1 / streu : 0))); for (const { d, y, g: G } of V) { const p = 1 / (1 + Math.exp(-mal(w, d))), e = G * (y - p), q = G * p * (1 - p); for (let i = 0; i < N; i++) { g[i] += e * d[i]; if (d[i]) for (let j = 0; j < N; j++) A[i][j] += q * d[i] * d[j]; } } const s = loese(A, g); H = A; let m = 0; w = w.map((x, i) => { m = Math.max(m, Math.abs(s[i])); return x + klemm(s[i], -3, 3); }); if (m < 1e-5) break; } return { w, H };
}
function loese(A0, b0) { const n = b0.length, A = A0.map((r, i) => [...r, b0[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i] || 1e-12; for (let k = i + 1; k < n; k++) { const f = A[k][i] / d; if (f) for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } } const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / (A[i][i] || 1e-12); } return x; }
/** Bestes je Wirkung: das Optimum der Parabel, auf 0 … 1 begrenzt. Nichts geht über das hinaus, was schon ausprobiert wurde (grenze) */
export function gipfel(w, grenze = null) { return Object.fromEntries(NAMEN.map((k, i) => { const a = w[2 * i], b = w[2 * i + 1], x = b < -1e-6 ? -a / (2 * b) : a + b > 0 ? 1 : 0, m = grenze?.[k] ?? 1; return [k, Number(klemm(x, 0, m).toFixed(3))]; })); }

export class Spezialist {
  /** @param {object} o { stand: aufgehobener Stand, saat, persoenlich: eigene Vorliebe je Umgebung (sonst eine für alles) } */
  constructor({ stand = null, saat = 1, persoenlich = true } = {}) { this.persoenlich = persoenlich; this.r = wuerfel(saat); this.V = stand?.V || []; this.fest = stand?.fest || null; this.nr = stand?.nr || 0; }
  /** Ein Urteil. wahl: 'a' | 'b' | 'gleich' | 'unangenehm'. a, b: Einstellungen, u: Umgebung (umgebung().art) */
  lerne({ a, b, wahl, u, zeit = Date.now(), ort = '', echt = true }) { if (this.fest) throw new Error('Eingefroren: Während einer Prüfung wird nicht gelernt'); this.V.push({ a: { ...a }, b: { ...b }, wahl, u, zeit, ort, echt }); this.nr++; return this; }
  _paare(u) {
    const L = []; for (const q of this.V) { const g = !u || q.u === u ? 1 : this.persoenlich ? 0.35 : 1, fa = phi(q.a), fb = phi(q.b), null0 = phi(AUS), d = (x, y) => x.map((v, i) => v - y[i]); if (q.wahl === 'a' || q.wahl === 'b') L.push({ d: d(fa, fb), y: q.wahl === 'a' ? 1 : 0, g }); else if (q.wahl === 'gleich') L.push({ d: d(fa, fb), y: 0.5, g: g * 0.8 }); else for (const f of [fa, fb]) L.push({ d: d(f, null0), y: 0, g }); } return L;
  }
  /** So weit hinauf hat er je Wirkung überhaupt schon probiert (und die milde Vorgabe) */
  _grenze() { const G = { ...VORGABE }; for (const q of this.V) for (const k of NAMEN) G[k] = Math.max(G[k], q.a[k], q.b[k]); return G; }
  modell(u = null) { return passe(this._paare(this.persoenlich ? u : null), VORHER, 2.2); }
  /** Die Einstellung für eine Umgebung. Eingefroren gilt der eingefrorene Stand */
  einstellung(F, { profil = null, bestaetigt = null } = {}) {
    const U = umgebung(F); let W = this.fest ? { ...(this.fest[this.persoenlich ? U.art : '*'] || this.fest['*']) } : gipfel(this.modell(U.art).w, this._grenze()); const weg = []; // Bewusst weglassen: Wo es nichts zu spüren gibt, wäre jede Zähigkeit gelogen
    if (U.relief < 0.05) for (const k of ['haptik', 'neigung', 'erwartung']) if (W[k] > 0) { W = { ...W, [k]: 0 }; weg.push([k, 'Hier gibt es keine Kanten.']); } if (profil === 'ruhig') for (const k of NAMEN) if (W[k] > 0 && (!RUHIG.has(k) || !bestaetigt?.has(k))) { W = { ...W, [k]: 0 }; weg.push([k, RUHIG.has(k) ? 'Noch nicht von dir bestätigt.' : 'Gehört nicht in die Ruhe.']); } return { W, U, weg };
  }
  /** Nächstes Paar: der jetzige Favorit gegen einen, der es ebenso sein könnte. In den ersten Runden wird je eine Wirkung einzeln verändert, danach werden sie kombiniert */
  naechstes(F) {
    const U = umgebung(F), { w, H } = this.modell(U.art), best = gipfel(w, this._grenze()), i = this.nr; if (i < NAMEN.length) { const k = NAMEN[(i * 3) % NAMEN.length], a = { ...VORGABE }, b = { ...VORGABE, [k]: i % 2 ? 0 : Math.min(1, VORGABE[k] + 0.35) }; return this._misch(a, b, `Nur ${WIRKUNGEN[k].n[0]} ist verschieden`); }
    for (let n = 0; n < 30; n++) { const z = Array.from({ length: N }, () => Math.sqrt(-2 * Math.log(1 - this.r())) * Math.cos(6.2832 * this.r())), s = loese(H, z.map((v, j) => v * Math.sqrt(H[j][j]))), G = this._grenze(), c = gipfel(w.map((v, j) => v + s[j]), Object.fromEntries(NAMEN.map((k) => [k, Math.min(1, G[k] + 0.2)]))); if (NAMEN.reduce((a, k) => a + Math.abs(c[k] - best[k]), 0) > 0.35) return this._misch(best, c, 'Der Favorit gegen einen Herausforderer'); } return this._misch(best, { ...best, haptik: klemm(best.haptik + (this.r() < 0.5 ? -0.3 : 0.3), 0, 1) }, 'Der Favorit gegen einen Nachbarn');
  }
  _misch(a, b, warum) { return this.r() < 0.5 ? { a, b, warum } : { a: b, b: a, warum }; }
  /** Vor einer Prüfung: die Einstellungen für alle Umgebungen festschreiben */
  friere(arten = ['trocken', 'nass', 'glatt']) { const G = this._grenze(), L = { '*': gipfel(passe(this._paare(null), VORHER, 2.2).w, G) }; if (this.persoenlich) for (const u of arten) L[u] = gipfel(this.modell(u).w, G); this.fest = L; return L; }
  taue() { this.fest = null; }
  /** Wie wahrscheinlich gefällt a besser als b? Festgehalten, bevor jemand urteilt */
  vorhersage(a, b, u) { return 1 / (1 + Math.exp(-mal(this.modell(u).w, phi(a).map((v, i) => v - phi(b)[i])))); }
  /** Welche Wirkung hat sich bewährt? Aus echten Urteilen: Gewinn gegenüber „aus“, mit Unsicherheit */
  befund(u = null) { const { w, H } = this.modell(u), W = gipfel(w, this._grenze()); return NAMEN.map((k, i) => { const f = new Array(N).fill(0); f[2 * i] = W[k]; f[2 * i + 1] = W[k] ** 2; const nutzen = mal(w, f), s = Math.sqrt(Math.max(0, mal(loese(H, f), f))), n = this.V.filter((q) => q.echt && Math.abs(q.a[k] - q.b[k]) > 0.05).length; return { k, stufe: W[k], nutzen, streu: s, n, sicher: n >= 2 && nutzen > 1.3 * s, dagegen: n >= 2 && nutzen < -1.3 * s }; }); }
  stand() { return { v: 1, V: this.V, fest: this.fest, nr: this.nr }; }
}
