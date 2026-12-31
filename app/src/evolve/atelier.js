// Das Atelier: GENESIS erfindet Gestalten, die man selbst annehmen kann, und Kleider, die ihnen passen.
//
// Woraus es schöpft, ist der Baukasten der Wesen (avatar/bauplan.js): ein Plan aus gut hundert Zahlen, aus dem Netz, Bewegung
// und Haut entstehen. Alles, was sich daraus ergibt, kann laufen, schwimmen und fliegen – aber nicht alles möchte man sein.
//
// SORTEN   Es gibt keinen Sieger. Jede Sorte (Kraken, Quallen, Vögel, Falter, Gleiter, Wandler, Läufer, Schlangen, Schweber;
//          bei Kleidern die zehn Arten) hat eigene Plätze. So bleibt die Auswahl bunt, auch wenn dem Auge Kraken am besten gefallen.
// URTEIL   Wie schön etwas ist, sagt ein gelernter Sinn (atelier_sinn.js) – mit einer Angabe, wie sicher er ist. Unsicheres und
//          Neuartiges bekommt einen Vorsprung, sonst lernte er nichts dazu.
// RAT      Was in die Sammlung kommt und was dafür weicht, beschließt die Familie (rat.js, Sachen „gestalt“ und „kleid“).
// MENSCH   Ein Herz oder was man wirklich trägt, wiegt mehr als alle Beispiele: Der Sinn verschiebt sich, das Stück bekommt
//          Nachkommen – und bleibt für immer in der Garderobe. Nichts, was jemand mochte, verschwindet wieder.

import { Lerner } from './dunkel.js';
import { KLEIDER, KLEID_MASSE, MASSE, WESEN, aendere, farbklang, mische, pruefe, pruefeKleid, wuerfle } from '../avatar/bauplan.js';
import { KLEID_AHNUNG, KLEID_MERKMALE, WESEN_AHNUNG, WESEN_MERKMALE, kleidMerkmale, tsh, wesenMerkmale } from './atelier_sinn.js';
import START from './atelier_start.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, wort = (s, n = 32) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n), runde = (x, n = 3) => Number(x.toFixed(n)), kreis = (a, b) => { const d = Math.abs(a - b) % 1; return d > 0.5 ? 1 - d : d; };
export const SORTEN = ['krake', 'qualle', 'vogel', 'falter', 'gleiter', 'wandler', 'laeufer', 'schlange', 'schweber'], ARTEN = KLEID_MASSE.art.aus;
/** So viele Plätze hat jede Sorte und jede Art; dazu kommt, was der Mensch behalten hat (höchstens so viele) */
export const JE_SORTE = 5, JE_ART = 5, GARDEROBE = 60;
/** Unter dieser Note kommt nichts in die Sammlung */
const MINDEST = { gestalt: 6.2, kleid: 6 };
/** Wie viel zählt es, dass man sich über etwas noch unsicher ist? */
const NEUGIER = 0.25;

/** Zu welcher Sorte gehört ein Plan? */
export function sorte(p) { const g = p.glieder, bein = g.filter((x) => x.rolle === 'bein'); return p.rumpf.glocke >= 0.5 ? 'qualle' : bein.some((x) => x.ordnung === 'kranz') ? 'krake' : g.some((x) => x.rolle === 'fluegel') ? (!bein.length ? 'gleiter' : bein.reduce((n, x) => n + x.zahl, 0) > 2 ? 'falter' : 'vogel') : !bein.length ? 'schweber' : p.rumpf.auf > 0.6 ? 'wandler' : 1 / p.rumpf.dick >= 13 ? 'schlange' : 'laeufer'; }

/** Woran man ein Wesen wiedererkennt: Verhältnisse, Schmuck, Farben. Der Abstand zweier solcher Reihen sagt, wie eigenständig eines ist */
export function eigen(p) { const R = p.rumpf, r = R.lang * R.dick, K = p.kopf, g = p.glieder, H = p.haut, a = tsh(H.grund), b = tsh(H.zweit), f = (c) => [Math.cos(c[0] * 6.2832) * c[1] * 0.9, Math.sin(c[0] * 6.2832) * c[1] * 0.9, c[2] * 0.7]; return [Math.log(R.lang) * 0.8, Math.log(R.dick) * 0.9, R.auf * 0.8, R.bogen * 0.5, Math.log(Math.max(0.05, K.gross) / r) * 0.5 * (K.frei >= 0.5 ? 1 : 0), K.hals * 0.12, K.lang * 0.4, p.augen.zahl * 0.2, p.augen.gross * 1.6, p.ohren.zahl * Math.min(1.2, p.ohren.lang * 0.4), p.hoerner.zahl * 0.12 * p.hoerner.lang * 0.6, p.fuehler.zahl * 0.12, p.kamm.hoch * 0.6, g.reduce((s, x) => s + x.zahl, 0) * 0.07, Math.max(0, ...g.map((x) => x.lang)) / R.lang * 0.25, g.some((x) => x.rolle === 'fluegel') ? 0.6 : 0, H.streifen * 0.5, H.schuppen * 0.4, H.fell * 0.4, H.linien * 0.3, ...f(a), ...f(b).map((x) => x * 0.6)]; }
const eigenKleid = (k) => { const a = tsh(k.farbe), b = tsh(k.zweit); return [ARTEN.indexOf(k.art) * 2, k.lang * 0.8, k.weit * 0.8, k.saum * 0.5, k.zahl * 0.08, Math.cos(a[0] * 6.2832) * a[1], Math.sin(a[0] * 6.2832) * a[1], a[2] * 0.8, b[2] * 0.4, Math.cos(b[0] * 6.2832) * b[1] * 0.5, Math.sin(b[0] * 6.2832) * b[1] * 0.5, k.metall * 0.5, k.durch * 0.3, KLEID_MASSE.muster.aus.indexOf(k.muster) * 0.12]; };
const fern = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };

// ─────────────────────────────────────────────────────────────────────────────── Farben ──

const hsv = (h, s, v) => { h = ((h % 1) + 1) % 1; return [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) ** 2.2; }); };
/** Ein Klang aus einem gedämpften Grund, einer tiefen Nachbarfarbe und einem Licht, das ihm antwortet – ruhiger als farbklang() */
export function tiefenklang(rnd, h = rnd()) { const d = (0.05 + 0.13 * rnd()) * (rnd() < 0.5 ? -1 : 1), s = 0.35 + 0.45 * rnd(), v = 0.42 + 0.45 * rnd(); return { grund: hsv(h, s, v), zweit: hsv(h + d, Math.min(1, s + 0.2), v * (0.32 + 0.3 * rnd())), bauch: hsv(h - d * 0.6, s * 0.4, Math.min(1, v * 0.5 + 0.5)), licht: hsv(h + (rnd() < 0.6 ? 0.45 + 0.12 * rnd() : -d * 1.5), 0.3 + 0.4 * rnd(), 1) }; }
/** Zehn Fächer: acht im Farbkreis, eines für alles Blasse, eines für fast Schwarzes */
const farbfach = (c) => { const [h, s, v] = tsh(c); return s < 0.24 ? 8 : v < 0.3 ? 9 : Math.floor(((h + 0.04) % 1) * 8); };
const klang = (rnd) => (rnd() < 0.55 ? tiefenklang(rnd) : farbklang(rnd));

// ──────────────────────────────────────────────────────────────────────────────── Namen ──

const N_FARBE = [[0.02, 'Glut', 'Ember'], [0.06, 'Kupfer', 'Copper'], [0.11, 'Bernstein', 'Amber'], [0.16, 'Honig', 'Honey'], [0.27, 'Moos', 'Moss'], [0.36, 'Farn', 'Fern'], [0.46, 'Jade', 'Jade'], [0.52, 'Gischt', 'Spray'], [0.58, 'Lagunen', 'Lagoon'], [0.64, 'Tinten', 'Ink'], [0.7, 'Nacht', 'Night'], [0.76, 'Veilchen', 'Violet'], [0.83, 'Flieder', 'Lilac'], [0.9, 'Fuchsien', 'Fuchsia'], [0.96, 'Rosen', 'Rose']], N_BLASS = [['Nebel', 'Mist'], ['Mond', 'Moon'], ['Perl', 'Pearl'], ['Rauch', 'Smoke'], ['Kiesel', 'Pebble'], ['Schleier', 'Veil']], N_DUNKEL = [['Schatten', 'Shadow'], ['Neumond', 'New Moon'], ['Abgrund', 'Abyss'], ['Dämmer', 'Dusk']];
const N_ART = { krake: [['krake', 'Octopus'], ['kalmar', 'Squid'], ['tänzer', 'Dancer']], qualle: [['qualle', 'Jelly'], ['glocke', 'Bell'], ['schirm', 'Drifter']], vogel: [['vogel', 'Bird'], ['reiher', 'Heron'], ['schwinge', 'Wing']], falter: [['falter', 'Moth'], ['libelle', 'Dragonfly'], ['flügler', 'Flutterer']], gleiter: [['rochen', 'Ray'], ['segler', 'Glider'], ['gleiter', 'Soarer']], wandler: [['wanderer', 'Wanderer'], ['bote', 'Herald'], ['hüter', 'Keeper']], laeufer: [['hirsch', 'Stag'], ['läufer', 'Runner'], ['reh', 'Fawn']], schlange: [['drache', 'Dragon'], ['schlange', 'Serpent'], ['wurm', 'Wyrm']], schweber: [['schweber', 'Floater'], ['samen', 'Seed']] };
const N_KLEID = { umhang: [['umhang', 'Cloak'], ['mantel', 'Mantle']], rock: [['rock', 'Skirt'], ['saum', 'Hem']], schal: [['schal', 'Scarf'], ['tuch', 'Shawl']], baender: [['bänder', 'Ribbons'], ['schleier', 'Streamers']], kragen: [['kragen', 'Collar'], ['blüte', 'Ruff']], krone: [['krone', 'Crown'], ['kranz', 'Circlet']], hut: [['hut', 'Hat'], ['spitze', 'Peak']], maske: [['maske', 'Mask'], ['gesicht', 'Visage']], platten: [['panzer', 'Mail'], ['schuppen', 'Plates']], reifen: [['reifen', 'Bangles'], ['ringe', 'Rings']] };
/** Ein Name, der zu dem passt, was man sieht. @returns {{ de, en }} */
export function taufe(rnd, farbe, arten) { const [h, s, v] = tsh(farbe), pick = (L) => L[Math.floor(rnd() * L.length)], F = s < 0.28 ? pick(N_BLASS) : v < 0.36 ? pick(N_DUNKEL) : N_FARBE.reduce((b, x) => (kreis(x[0], h) < kreis(b[0], h) ? x : b)).slice(1), A = pick(arten); return { de: F[0] + A[0], en: `${F[1]} ${A[1]}` }; }

/** Was welchem Körper steht (anprobiert und angesehen): Einem Rochen sitzt keine Krone, einer Seepferdgestalt schleift der Umhang */
const STEHT = {
  krake: { kragen: 1, hut: 0.8, krone: 0.6, reifen: 0.5, rock: 0.4 }, qualle: { kragen: 1, krone: 0.7, hut: 0.6 }, vogel: { schal: 1, kragen: 0.8, hut: 0.8, krone: 0.6 }, falter: { schal: 1, hut: 0.7, krone: 0.6, kragen: 0.6 }, gleiter: { schal: 1, platten: 0.8 },
  wandler: { umhang: 1, rock: 0.9, schal: 0.9, hut: 0.7, kragen: 0.7, krone: 0.6, baender: 0.5, reifen: 0.4 }, laeufer: { schal: 1, platten: 0.8, reifen: 0.7, kragen: 0.6, krone: 0.5, hut: 0.5, umhang: 0.4 }, schlange: { schal: 1, platten: 0.9, krone: 0.7, hut: 0.6 }, schweber: { schal: 0.9, kragen: 0.9, hut: 0.9, krone: 0.7, reifen: 0.5 },
}, KOPF = new Set(['krone', 'hut', 'maske']), HALS = new Set(['schal', 'kragen', 'umhang', 'baender']);

// ────────────────────────────────────────────────────────────────────────────── Atelier ──

export class Atelier {
  /** @param {object} o { rnd, oben: Familie der Oberwelt oder null, start: mitgelieferte Sammlung oder null, je: Plätze je Sorte und Art, keime: weitere Urbilder (beides fürs Labor) } */
  constructor({ rnd, oben = null, start = START, je = null, keime = [] }) {
    this.rnd = rnd; this.oben = oben; this.keime = [...Object.values(WESEN), ...keime]; this.je = je || [JE_SORTE, JE_ART]; this.G = Object.fromEntries(SORTEN.map((k) => [k, []])); this.K = Object.fromEntries(ARTEN.map((k) => [k, []])); this.schritte = 0; this.nr = 1; this.gesehen = 0; this.sicht = null; this.neu = []; this.leer = {}; this.frueher = { gestalt: [], kleid: [] };
    this.L = { gestalt: new Lerner(WESEN_AHNUNG, { steif: 12, rausch: 1.4 }), kleid: new Lerner(KLEID_AHNUNG, { steif: 12, rausch: 1.4 }) }; if (start) this._beginne(start);
  }
  _beginne(S) { for (const x of S.figuren || []) this._stell('gestalt', { id: x.id, p: pruefe(x.plan), n: { ...x.name }, von: x.von || 'GENESIS', e: 0, kleider: x.kleider || [] }); for (const x of S.kleider || []) this._stell('kleid', { id: x.id, p: pruefeKleid(x.plan), n: { ...x.name }, von: x.von || 'GENESIS', e: 0 }); }
  _fach(art, x) { return art === 'gestalt' ? this.G[x.s || (x.s = sorte(x.p))] : this.K[x.p.art]; }
  _stell(art, x) { x.f ||= art === 'gestalt' ? wesenMerkmale(x.p) : kleidMerkmale(x.p); x.g ||= art === 'gestalt' ? eigen(x.p) : eigenKleid(x.p); x.herz ||= 0; x.zeit ||= 0; this._fach(art, x).push(x); this.sicht = null; return x; }
  alle(art) { return Object.values(art === 'gestalt' ? this.G : this.K).flat(); }
  /** @returns {[object, string]|null} das Stück und was es ist */
  finde(id) { for (const art of ['gestalt', 'kleid']) { const x = this.alle(art).find((q) => q.id === id); if (x) return [x, art]; } return null; }

  // ───────────────────────────────────────────────────────────────────────── Urteilen ──

  /** Was ist ein Stück wert? Die gelernte Note; was der Mensch davon hält, zählt mit */
  wert(art, x) { return this.L[art].sieh(x.f)[0] + 1.5 * x.herz + Math.min(1.5, x.zeit * 0.3); }
  /** Was lange da ist und niemand mochte, macht irgendwann Neuem Platz. Die mitgelieferten Stücke sind von Hand ausgelesen und
      dürfen länger bleiben, als ihre gelernte Note allein es zuließe */
  _reiz(art, x) { return this.wert(art, x) + (x.a ? 0 : 1) - Math.min(2, (this.schritte - (x.a || 0)) / 500); }
  /** Bleibt für immer: ein Herz, oder es wurde getragen */
  _bleibt(x) { return x.herz > 0 || x.zeit > 0; }
  /** Wie sehr liegt ein Stück einem Geist? Seine Lieblingsfarbe, und seine Neigung: schön, unheimlich oder sinnlich */
  _mein(g, farbe, licht) { const [h, s, v] = tsh(farbe), f = 1 - 4 * kreis(h, (((g.farbe || 0) / 6.2832) % 1 + 1) % 1), n = g.neigung === 1 ? 1.2 - 2 * v : g.neigung === 2 ? 1 - 4 * kreis(h, 0.95) : 0.4 + 0.4 * licht; return klemm(0.45 * f * s + 0.55 * n, -1, 1); }
  /** Der Rat entscheidet; ohne Familie (im Labor) genügt das eigene Urteil */
  antrag(art, x, e) { const F = this.oben, R = F?.rat; if (!R || !F.list?.length) return x.gut > 0; const b = R.frage({ art, ...x }, e, { still: true }); R.eintrag(b, b.ja ? x.ref : null); return b.ja; }
  /** Hat sich ein Beschluss bewährt? Für die Nachprüfung im Rat: +1 getragen oder geliebt, −1 abgelehnt oder schon wieder verdrängt */
  bewaehrt(ref) { const q = this.finde(String(ref)); return !q ? -1 : this._bleibt(q[0]) ? 1 : q[0].herz < 0 ? -1 : 0; }
  _wer() { const L = this.oben?.list; return L?.length ? L[Math.floor(this.rnd() ** 1.4 * L.length)] : null; }

  // ───────────────────────────────────────────────────────────────────────── Entwerfen ──

  /** Von früher, aus der Bibliothek (erinnerung.js): Gestalten und Kleider, die einmal Platz machen mussten, als weitere Urbilder. @returns {number} */
  erinnere(E) { const L = (k, f) => (Array.isArray(E?.[k]) ? E[k].slice(0, 12) : []).filter((x) => x?.plan && typeof x.plan === 'object').map((x) => f(x.plan)); this.frueher = { gestalt: L('wesen', pruefe), kleid: L('kleid', pruefeKleid) }; return this.frueher.gestalt.length + this.frueher.kleid.length; }
  /** Ein neuer Plan: Kind, Verwandlung oder Einfall. S: Sorte, für die gerade gesucht wird */
  _entwurf(S) {
    const { rnd } = this, P = this.G[S], U = [...this.keime, ...this.frueher.gestalt].filter((p) => sorte(p) === S), pool = [...P.map((x) => x.p), ...U], lieb = this.alle('gestalt').filter((x) => x.herz > 0), pick = () => { if (lieb.length && rnd() < 0.25) return lieb[Math.floor(rnd() * lieb.length)].p; return pool.length ? pool[Math.floor(rnd() ** 1.3 * pool.length)] : wuerfle(rnd); }, q = rnd(); let p = q < 0.5 ? aendere(rnd, pick(), 0.05 + 0.24 * rnd()) : q < 0.74 ? mische(rnd, pick(), rnd() < 0.7 ? pick() : wuerfle(rnd)) : q < 0.84 ? aendere(rnd, mische(rnd, pick(), pick()), 0.1) : wuerfle(rnd);
    if (rnd() < 0.5) p = { ...p, haut: { ...p.haut, ...klang(rnd) } }; if (rnd() < 0.3) { const c = klang(rnd).licht; p = { ...p, augen: { ...p.augen, farbe: c.map((x) => x * 0.75), sterne: rnd() } }; } if (rnd() < 0.25) p = { ...p, haut: { ...p.haut, streifen: rnd() < 0.4 ? rnd() : 0, punkte: rnd(), linien: rnd(), schiller: rnd(), leucht: 0.3 + 0.7 * rnd() } }; return pruefe(p);
  }
  _entwurfKleid(A) {
    const { rnd } = this, P = this.K[A], U = [...Object.values(KLEIDER), ...this.frueher.kleid].filter((k) => k.art === A), pool = [...P.map((x) => x.p), ...U], pick = () => (pool.length ? pool[Math.floor(rnd() ** 1.3 * pool.length)] : wuerfle(rnd, true)), q = rnd(); let k = q < 0.5 ? aendere(rnd, pick(), 0.08 + 0.3 * rnd(), true) : q < 0.72 ? mische(rnd, pick(), rnd() < 0.6 ? pick() : wuerfle(rnd, true), true) : wuerfle(rnd, true);
    k = { ...k, art: A }; if (rnd() < 0.5) { const f = klang(rnd), gold = rnd() < 0.35; k.farbe = rnd() < 0.55 ? f.grund : f.zweit; k.zweit = gold ? hsv(0.1 + 0.03 * rnd(), 0.6, 0.95) : rnd() < 0.5 ? f.bauch : f.licht; k.licht = f.licht; } if (rnd() < 0.3) k.muster = KLEID_MASSE.muster.aus[Math.floor(rnd() * KLEID_MASSE.muster.aus.length)]; return pruefeKleid(k);
  }
  /** Wie voll ist es in dieser Ecke des Farbkreises schon? Sonst würde am Ende alles blau, weil Blau dem Auge gefällt */
  _farbvoll(L, farbe) { const i = farbfach(farbe); let n = 0; for (const c of L) if (farbfach(c) === i) n++; return Math.max(0, n / Math.max(8, L.length) - 0.12) * 7; }
  /** Sucht unter vielen Entwürfen den, der am meisten verspricht: Note, Neugier, Eigenständigkeit */
  *_suche(mach, merk, wer, farbe, L, hat, bunt, ende, uhr, mindest) { let best = null; for (let i = 0; i < mindest || uhr() < ende; i++) { const p = mach(), f = merk(p); if (f.some((v) => !Number.isFinite(v))) continue; const [m, u] = L.sieh(f), g = wer(p); let neu = 3; for (const q of hat) neu = Math.min(neu, fern(g, q)); const v = m + NEUGIER * u - 2.4 * Math.max(0, 0.95 - neu) - this._farbvoll(bunt, farbe(p)); if (!best || v > best.v) best = { p, f, g, m, u, neu, v }; this.gesehen++; yield 0; if (i > 600) break; } return best; }

  /**
   * Eine Epoche im Atelier, in Scheiben. ms: Rechenzeit. Abwechselnd eine Gestalt und ein Kleid.
   * @returns {Array} was geschah: { art: 'gestalt' | 'kleid' | 'abgelehnt', name: {de, en}, von, id, statt }
   */
  *schritt(e, ms = 200, uhr = () => performance.now()) { const k = this.schritte++, r = k % 2 ? yield* this._einKleid(e, uhr() + ms, uhr) : yield* this._eineGestalt(e, uhr() + ms, uhr); return r ? [r] : []; }

  /** Für welches Fach wird gearbeitet? Das mit den meisten freien Plätzen oder dem schwächsten Stück; geliebte Fächer öfter,
      und eines, in dem zuletzt nichts gelang, erst später wieder */
  _dran(F, art, je) { let b = null, bv = -1e9; for (const [k, P] of Object.entries(F)) { const frei = P.filter((x) => !this._bleibt(x)), schw = frei.length ? Math.min(...frei.map((x) => this._reiz(art, x))) : 5, v = (je - Math.min(je, frei.length)) * 0.7 - schw * 0.35 + P.reduce((s, x) => s + Math.max(0, x.herz), 0) * 0.25 - 0.9 * Math.min(6, this.leer[k] || 0) + this.rnd() * 2.6; if (v > bv) { bv = v; b = k; } } return b; }
  *_eineGestalt(e, ende, uhr) { const S = this._dran(this.G, 'gestalt', this.je[0]), b = yield* this._suche(() => this._entwurf(S), wesenMerkmale, eigen, (p) => p.haut.grund, this.L.gestalt, this.alle('gestalt').map((x) => x.g), this.alle('gestalt').map((x) => x.p.haut.grund), ende, uhr, 10); return this._gelang(S, b && this._nimm('gestalt', b, this.G[sorte(b.p)], this.je[0], b.p.haut.grund, b.p.haut.leucht, N_ART[sorte(b.p)], e)); }
  *_einKleid(e, ende, uhr) { const A = this._dran(this.K, 'kleid', this.je[1]), b = yield* this._suche(() => this._entwurfKleid(A), kleidMerkmale, eigenKleid, (k) => k.farbe, this.L.kleid, this.alle('kleid').map((x) => x.g), this.alle('kleid').map((x) => x.p.farbe), Math.min(ende, uhr() + 40), uhr, 120); return this._gelang(A, b && this._nimm('kleid', b, this.K[A], this.je[1], b.p.farbe, b.p.leucht, N_KLEID[A], e)); }
  _gelang(k, r) { this.leer[k] = r ? 0 : (this.leer[k] || 0) + 1; return r; }

  _nimm(art, b, P, je, farbe, licht, namen, e) {
    if (b.m < MINDEST[art] || b.neu < (art === 'gestalt' ? 0.62 : 0.4)) return null; const { rnd } = this, wer = this._wer(), frei = P.filter((x) => !this._bleibt(x)), schw = frei.length >= je ? frei.slice().sort((x, y) => this._reiz(art, x) - this._reiz(art, y))[0] : null, sw = schw ? this._reiz(art, schw) : 0; if (schw && b.m + 0.5 * NEUGIER * b.u < sw + 0.3) return null;
    let n = taufe(rnd, farbe, namen); const da = new Set(this.alle(art).map((x) => x.n.de)); for (let i = 0; i < 20 && da.has(n.de); i++) n = taufe(rnd, i < 10 ? farbe : art === 'gestalt' ? b.p.haut.zweit : b.p.zweit, namen); if (da.has(n.de)) { const z = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'].find((q) => !da.has(`${n.de} ${q}`)) || 'X'; n = { de: `${n.de} ${z}`, en: `${n.en} ${z}` }; }
    const id = `gen-${art === 'gestalt' ? 'g' : 'k'}${Math.floor(rnd() * 2 ** 31).toString(36)}${(this.nr++).toString(36)}`, ok = this.antrag(art, { was: n.de, von: wer, gut: klemm((b.m - MINDEST[art]) * 0.9, -3, 3), neu: Math.min(2, b.neu * 0.9), fehlt: 1 - Math.min(1, frei.length / je), last: 0.15, weicht: schw ? klemm((sw - MINDEST[art]) * 0.8, -3, 3) : -1, mein: (g) => (g === wer ? 0.8 : this._mein(g, farbe, licht)), ref: id }, e);
    if (!ok) return { art: 'abgelehnt', was: art, name: n, von: wer?.name || 'GENESIS' }; if (schw) P.splice(P.indexOf(schw), 1); const p = art === 'gestalt' ? pruefe({ ...b.p, name: n.de }) : pruefeKleid({ ...b.p, name: n.de }), x = this._stell(art, { id, p, n, von: wer?.name || 'GENESIS', e, a: this.schritte, f: b.f, g: b.g }); if (art === 'gestalt') x.kleider = this.passend(x).map((k) => k.id); this.neu.push(id); if (this.neu.length > 12) this.neu.shift(); return { art, id, name: n, von: x.von, statt: schw?.n || null };
  }

  /** Was steht diesem Wesen? Farben, die einander tragen, und Arten, die zu seinem Körper passen. @returns {object[]} höchstens zwei Kleider */
  passend(x, zahl = 2) {
    const S = x.s || sorte(x.p), [h, , v] = tsh(x.p.haut.grund), [hl] = tsh(x.p.haut.licht), gut = STEHT[S] || {}, horn = x.p.hoerner.zahl >= 2 ? 0.35 : 0, oft = {}; for (const y of this.alle('gestalt')) if (y !== x) for (const id of y.kleider || []) oft[id] = (oft[id] || 0) + 1;
    const farbe = (a, s) => { const d = kreis(a, h); return Math.max(Math.exp(-((d - 0.08) ** 2) / 0.006), Math.exp(-(kreis(a, hl) ** 2) / 0.004), 0.8 * Math.exp(-((d - 0.5) ** 2) / 0.006), 1 - 1.6 * s); }, note = (k) => { const [a, s, w] = tsh(k.p.farbe); return gut[k.p.art] - (KOPF.has(k.p.art) ? horn : 0) + 0.9 * farbe(a, s) + 0.8 * Math.abs(w - v) + 0.12 * (this.wert('kleid', k) - 6) - 0.3 * Math.min(3, oft[k.id] || 0); };
    const L = this.alle('kleid').filter((k) => gut[k.p.art]).map((k) => [note(k), k]).sort((a, b) => b[0] - a[0]), aus = []; for (const [, k] of L) { if (aus.length >= zahl) break; if (!aus.some((q) => q.p.art === k.p.art || (KOPF.has(q.p.art) && KOPF.has(k.p.art)) || (HALS.has(q.p.art) && HALS.has(k.p.art)))) aus.push(k); } return aus;
  }

  // ─────────────────────────────────────────────────────────────────────────── Der Mensch ──

  /** Gelernt wird im Vergleich: Was hat dieses Stück, das die übrige Sammlung nicht hat? Lernte man die Note selbst, stiege mit
      jedem Herzen nur das Ganze. y: um wie viele Noten es über (oder unter) dem Mittel der Sammlung liegt */
  _lerne(art, x, y, w) { const L = this.alle(art), d = Float64Array.from(x.f); for (const q of L) for (let i = 0; i < d.length; i++) d[i] -= q.f[i] / L.length; this.L[art].lerne(d, y, w); }
  /** Ein Herz (+1) oder eine Ablehnung (−1). Geliebtes bleibt für immer, Abgelehntes geht – außer man trägt es */
  herz(id, v) { const q = this.finde(id); if (!q || !v) return false; const [x, art] = q, s = Math.sign(v); x.herz = klemm(x.herz + s, -2, 2); this._lerne(art, x, s > 0 ? 3 : -3, 1.6); if (x.herz < 0 && !x.zeit) { const P = this._fach(art, x); P.splice(P.indexOf(x), 1); } this._raeume(art); this.sicht = null; return true; }
  /** Was der Mensch getan hat, gesammelt. L: [{ id, r }] mit r: 0 gleich wieder abgelegt … 1 eine Weile getragen … 1,5 lange, oder [{ id, h: ±1 }] für ein Herz */
  reaktion(L) { let n = 0; for (const y of Array.isArray(L) ? L.slice(0, 60) : []) { if (y?.h) { if (this.herz(String(y.id), Number(y.h))) n++; continue; } const r = num(y?.r, 0, 1.5, NaN), q = Number.isFinite(r) && this.finde(String(y?.id)); if (!q) continue; const [x, art] = q; if (r > 0.3) x.zeit = runde(Math.min(99, x.zeit + r)); this._lerne(art, x, 2.4 * r - 0.4, 0.5 + r * 0.6); n++; } if (n) this.sicht = null; return n; }
  /** Die Garderobe ist groß, aber nicht endlos: Zuletzt gehen die am längsten nicht getragenen ohne Herz */
  _raeume(art) { const F = this.alle(art).filter((x) => this._bleibt(x)); if (F.length > GARDEROBE) for (const x of F.sort((a, b) => a.herz - b.herz || a.zeit - b.zeit).slice(0, F.length - GARDEROBE)) { const P = this._fach(art, x); P.splice(P.indexOf(x), 1); } }

  /** Alles, was das Menü braucht: für avatars.erfinde(), dazu Namen in beiden Sprachen, wer es entwarf und was neu ist */
  fuerApp() { return (this.sicht ||= { figuren: this.alle('gestalt').sort((a, b) => this.wert('gestalt', b) - this.wert('gestalt', a)).map((x) => ({ id: x.id, plan: kurz(x.p), name: x.n, von: x.von, e: x.e, herz: x.herz, bleibt: this._bleibt(x), kleider: x.kleider || [] })), kleider: this.alle('kleid').sort((a, b) => this.wert('kleid', b) - this.wert('kleid', a)).map((x) => ({ id: x.id, plan: kurz(x.p), name: x.n, von: x.von, e: x.e, herz: x.herz, bleibt: this._bleibt(x) })), neu: this.neu.slice(), gesehen: this.gesehen, gelernt: [this.L.gestalt.zahl, this.L.kleid.zahl].map((x) => Math.round(x)) }); }

  // ───────────────────────────────────────────────────────────────────────── Aufheben ──

  toJSON() { const z = (x) => ({ id: x.id, p: kurz(x.p), n: x.n, von: x.von, e: x.e, a: x.a || undefined, h: x.herz || undefined, z: x.zeit || undefined, k: x.kleider?.length ? x.kleider : undefined }); return { v: 1, s: this.schritte, nr: this.nr, gesehen: this.gesehen, G: this.alle('gestalt').map(z), K: this.alle('kleid').map(z), neu: this.neu, L: { gestalt: this.L.gestalt.toJSON(), kleid: this.L.kleid.toJSON() } }; }
  /** Liest einen Stand; Ungültiges entfällt einzeln. Was in einer neueren Fassung mitgeliefert wird, kommt dazu, wo Platz ist */
  load(j) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.G) || !Array.isArray(j.K)) return false; for (const k of ['gestalt', 'kleid']) this.L[k].load(j.L?.[k]); const lies = (L, art, max) => { const da = new Set(), aus = []; for (const y of L.slice(0, max)) { if (!y?.p || typeof y.p !== 'object' || !/^gen-[a-z0-9-]{1,20}$/.test(y.id) || da.has(y.id)) continue; da.add(y.id); const p = art === 'gestalt' ? pruefe(y.p) : pruefeKleid(y.p); aus.push({ id: y.id, p, n: { de: wort(y.n?.de) || p.name, en: wort(y.n?.en) || p.name }, von: wort(y.von, 24), e: num(y.e, 0, 1e6, 0) | 0, a: num(y.a, 0, 1e9, 0) | 0, herz: num(y.h, -2, 2, 0) | 0, zeit: num(y.z, 0, 99, 0), kleider: (Array.isArray(y.k) ? y.k.slice(0, 5) : []).map((q) => wort(q, 24)) }); } return aus; };
    const G = lies(j.G, 'gestalt', 200), K = lies(j.K, 'kleid', 200); if (!G.length || !K.length) return false; for (const k of SORTEN) this.G[k] = []; for (const k of ARTEN) this.K[k] = []; for (const x of G) this._stell('gestalt', x); for (const x of K) this._stell('kleid', x);
    for (const [art, F, max] of [['gestalt', this.G, this.je[0]], ['kleid', this.K, this.je[1]]]) for (const P of Object.values(F)) while (P.filter((x) => !this._bleibt(x)).length > max) { const w = P.filter((x) => !this._bleibt(x)).sort((a, b) => this.wert(art, a) - this.wert(art, b))[0]; P.splice(P.indexOf(w), 1); }
    this.schritte = num(j.s, 0, 1e9, 0) | 0; this.nr = Math.max(1, num(j.nr, 1, 1e9, 1) | 0); this.gesehen = num(j.gesehen, 0, 1e12, 0); this.neu = (Array.isArray(j.neu) ? j.neu.slice(-12) : []).map((x) => wort(x, 24)); this.sicht = null; return true;
  }
}
/** Kürzt die Zahlen eines Plans: drei Stellen genügen, um ihn wiederzuerkennen */
export const kurz = (p) => JSON.parse(JSON.stringify(p, (k, v) => (typeof v === 'number' ? runde(v) : v)));
export { KLEID_MERKMALE, MASSE, WESEN_MERKMALE };
