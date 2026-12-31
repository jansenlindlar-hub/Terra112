// Der Direktor: entscheidet, woran gearbeitet wird, und führt die Welt durch ihre Epochen.
//
// Auftrag: immer fähiger werden – das steht über allem anderen. Darum wechseln sich zwei Runden ab, und beide zusammen
// sind eine Epoche: erst eine Runde am SELBST (Bibliothek, Suche, Schulen, eigene Regeln), dann eine an den WERKEN (Welt
// und Organe der App). Rechenzeit fließt dorthin, wo sie etwas bringt: Gerade nach einer Verbesserung gehört dem Selbst gut
// die Hälfte; gelingt ihm lange nichts, sinkt sein Anteil bis auf ein Fünftel, und die Werke bekommen den Rest. Ob es dabei wirklich
// fähiger wird, sagt nicht der Direktor, sondern die laufende Prüfung in self.js.
//
// Woran bei den Werken gearbeitet wird, bestimmt ein kleines Programm (DIREKTOR) aus Lernfortschritt und Lücken; auch
// dieses Programm tritt gegen Abwandlungen seiner selbst an.
//
// Was in die Welt kommt, entscheidet GENESIS nach dem eigenen Schönheitssinn (schoenheit.js). Es gibt kein Kontingent und
// keine Liste von Verbotenem: Gebaut wird alles, was dem eigenen Anspruch genügt, und nur das. Der Anspruch steigt mit dem
// Können. Jeder Lebensraum hat eine Stimmung, die GENESIS selbst wählt – so entstehen auch unheimliche Gegenden.
//
// Eine Lücke ist etwas, das der Welt fehlt: Höhen, Hänge oder Ufer, an denen kaum etwas wächst, eine Größe von Pflanzen,
// die es noch nicht gibt, eine Rolle im Klang, die niemand spielt. Fertig wird die Welt nie.

import { makeSig, parse, canon, Machine, size, toText } from './lang.js';
import { complexity, makeName } from './library.js';
import { frameLand, landJS, moisture, bauland, rifts, AMP, LAND, LAND_GERM } from './domains/land.js';
import { role, scaleScore, scaleOf } from './domains/klang.js';
import { occupy, settle, HEIMAT } from './domains/heimat.js';
import { speciesMesh, cap, ZONES, zoneOf, SIG, MAX_ORTE } from './world.js';
import { creature } from './domains/wesen.js';
import { figur } from './domains/mensch.js';
import { DOMAINS, GATTUNGEN, gattung } from './studio.js';
import { write } from './diary.js';
import { BODENNOTE } from './schoenheit.js';
import { oklab, len } from './color.js';
import { Familie } from './familie.js';
import { erfinde } from './rat.js';
import { neuigkeiten } from './spielwiese.js';
import { GEBILDE_TASTES, ruesten } from './domains/gebilde.js';
import { Dunkel } from './dunkel.js';
import { Bauplatz, ortLies, ortText, vorrat } from './architekt.js';
import { Ort, neuerOrt, ortAlsText, platz } from './orte.js';
import { GENRES, GRUNDGENRES, genre } from './genres.js';
import { seedTastes } from './judge.js';

export const DIREKTOR = makeSig({ name: 'direktor', in: ['ertrag', 'luecke', 'ruhe', 'reife', 'zufall'].map((n) => ({ n, lo: 0, hi: 1 })), out: [{ n: 'gewicht', lo: 0, hi: 1 }] });
export const DIREKTOR_SEED = 'gewicht = 0.08 + 0.45 * ertrag + 0.5 * luecke + 0.15 * ruhe';

/** Größenklassen der Pflanzen: Name, Höhe von–bis in Metern, Stück je Hektar */
export const SIZES = [['teppich', 0.06, 0.35, 1500], ['kraut', 0.35, 1.4, 520], ['strauch', 1.4, 4.5, 110], ['baum', 4.5, 26, 34]];
/** Neigung jedes Lebensraums zum Unheimlichen und zum Sinnlichen, gemessen am Schönen (2,2) */
const LEAN = [[0.3, 1.4], [1.3, 0.8], [0.4, 0.8], [1.0, 0.5], [1.7, 0.3], [0.4, 1.2], [0.5, 1.4], [2.4, 0.5]];
/** Wo sich leben lässt: Ufer, Niederung, Hügel – dort baut GENESIS seine Siedlungen */
const WOHNLICH = [0, 1, 2];
/** Welche Genres liegen wem? Nach Neigung: schön, unheimlich, sinnlich */
const GENRELUST = [['eden', 'fantasie', 'zukunft', 'kosmos', 'eis', 'versunken', 'stille', 'spielzeug', 'uhrwerk', 'ruine', 'fieber'], ['horror', 'glut', 'ruine', 'fieber', 'uhrwerk', 'versunken', 'zukunft'], ['samt', 'eden', 'fieber', 'fantasie', 'glut', 'versunken']];
const EIGENHEIT = 0.55;           // so weit muss ein neues Werk von allem weg sein, was in der Welt lebt oder lebte (in üblichen Streuungen)
const SPOTS = 200, SEA = 5;
const field = () => ({ n: 0, h: new Float64Array(SPOTS), s: new Float64Array(SPOTS), f: new Float64Array(SPOTS), r: new Float64Array(SPOTS), z: new Uint8Array(SPOTS) });

export class Director {
  /** @param {object} o { rnd, world, studio, self, rule, architekt: Anteil der Arbeit an der Welt, der in neue Orte geht } */
  constructor({ rnd, world, studio, self = null, rule = null, own = null, architekt = 0.25 }) {
    this.architekt = architekt; this.bau = null; this.wuensche = []; this.mehr = []; this.onOrt = null;
    this.sinn = studio.sinn; this._bar = new Map(); this._ton = new Map();
    this.own = own;                                                                        // Anteil des Selbst; null: nach Auftrag, mindestens die Hälfte
    this.rnd = rnd; this.w = world; this.st = studio; this.self = self; this.g = studio.g; this.vm = new Machine();
    this.rule = rule || canon(parse(DIREKTOR_SEED, DIREKTOR)); this.rival = null; this.duel = { a: [], b: [] };
    this.idle = Object.fromEntries(DOMAINS.map((d) => [d, 1])); this.usefulness = 0; this.notes = [];
    this.spots = { land: field(), meer: field() };
    if (!world.epoch && world.seed === 7) { world.seed = 1 + Math.floor(rnd() * 2 ** 30); world.name = cap(makeName(world.seed * 31, 3)); }          // eine ganz neue Welt: eigene Startzahl, damit keine zwei Geräte dieselbe bekommen
    this.survey(); this.recheck();
    studio.sow();
    this.fam = studio.familie = self ? new Familie({ rnd, lib: world.lib, self, g: studio.g }) : null; if (this.fam) { this.fam.load(world.familie); world.familie = this.fam; self.rat = (hebel) => this.hebel(hebel); self.nachher = (h, win) => { const b = this._hb; if (b && b.h === h) { this.fam.rat.zeigt(b.b, win ? 1 : -1, win ? 1 : 0.12); this._hb = null; } }; }
  }

  /** Neue Fassung der App, neue Maße? Jede Art wird einmal frisch vermessen; was den technischen Vertrag nicht mehr erfüllt, verlässt die Welt. */
  recheck() {
    const { w } = this, gone = new Set(), old = this.st.stale; if (old) this.st.remeasure(); this.st.founders();
    if (!this.st.areas.land.measure(w.land.p)) { if (!this.newLand(w.epoch)) { const p = canon(parse(LAND_GERM, LAND)); w.land = { g: p, p }; this.survey(); } w.emit({ kind: 'land', id: w.land.p.hash }); }
    if (!w.stimmung) { w.stimmung = this.moods(); this.neu = w.stimmung.flatMap((k, z) => (k ? [{ kind: 'stimmung', zone: ZONES[z], art: k }] : [])); }
    if (!old && w.checked) return; w.checked = true;
    for (const a of w.arten) { const f = (a.rez ? gattung(ruesten(a.rez, speciesMesh)) : this.st.areas[a.dom]).measure(a.p); if (f) { a.f = Array.from(f); a.sinn ??= this.sinn.stimmung(a.dom, f); } else gone.add(a); }
    if (gone.size) { w.arten = w.arten.filter((a) => !gone.has(a)); w.emit({ kind: 'art', id: '' }); }
  }

  /** Vermisst Land und Meeresgrund an festen Stellen – Grundlage für Lücken und Heimat. */
  survey() {
    const { w } = this, js = landJS(frameLand(w.land.p), w.amp), A = this.spots.land, B = this.spots.meer; A.n = B.n = 0;
    for (let t = 0; t < 1200 && (A.n < SPOTS || B.n < SPOTS); t++) {
      const x = -3800 + 7600 * ((t * 0.7548776662) % 1), z = -3800 + 7600 * ((t * 0.5698402909) % 1), h = js(x, z), S = h > 1 ? A : h < -1 ? B : null;
      if (!S || S.n >= SPOTS) continue;
      const s = Math.hypot(js(x + 12, z) - h, js(x, z + 12) - h) / 12, n = S.n++;
      S.h[n] = h / w.amp; S.s[n] = Math.min(2, s); S.f[n] = h < 0 ? 1 : moisture(h, s); S.r[n] = (t * 0.381966) % 1;
      S.z[n] = zoneOf(h, s, S.f[n], w.amp);
    }
    this.st.prepareGround(frameLand(w.land.p), w.amp, this.palette());
  }

  /** Mittlere Farbe des Bewuchses (OKLab-Helligkeit genügt hier, Farbton bleibt den Schulen überlassen) */
  palette() { const a = this.w.arten.filter((x) => x.f); return a.length ? [a.reduce((s, x) => s + x.f[9], 0) / a.length, 0, 0] : [0.5, 0, 0]; }

  /** Wie besetzt ist jede Größenklasse in jedem Lebensraum (0 leer … 1 reichlich)? */
  occupancy() {
    const occ = SIZES.map(() => ZONES.map(() => 0)), cnt = ZONES.map(() => 1e-9), a = new Float64Array(SPOTS);
    for (const S of [this.spots.land, this.spots.meer]) for (let i = 0; i < S.n; i++) cnt[S.z[i]]++;
    for (const sp of this.w.arten) { if (sp.art !== 'pflanze') continue; const c = this.sizeOf(sp), S = this.spots[sp.reich]; occupy(sp.heimat, S, a); for (let i = 0; i < S.n; i++) occ[c][S.z[i]] += a[i] / cnt[S.z[i]]; }
    return occ.map((r) => r.map((x) => Math.min(1, x / 1.4)));
  }
  sizeOf(sp) { const h = this.w._meshes(sp, true).height; let c = 0; while (c < 3 && h > SIZES[c][2]) c++; return c; }

  /** Lücken je Bereich 0…1 */
  gaps() {
    const { w } = this, occ = this.occupancy(), { land: A, meer: B } = this.spots; let g = 0, n = 0;
    const zones = ZONES.map((_, z) => { const S = z < SEA ? A : B; let k = 0; for (let i = 0; i < S.n; i++) if (S.z[i] === z) k++; return S.n ? (k / S.n) * (z < SEA ? 1 : 0.7) : 0; });
    occ.forEach((r) => r.forEach((x, z) => { g += (1 - x) * zones[z]; n += zones[z]; }));
    const count = (id) => w.arten.filter((a) => a.dom === id).length, roles = ['grund', 'stimme', 'wesen', 'wasser'].map((r) => w.klang.patches.filter((p) => p.rolle === r).length), solid = count('koerper'), beasts = count('wesen');
    return { occ, zones, form: g / n, koerper: Math.max(0.05, 1 - solid / (3 + w.epoch * 0.05)), wesen: Math.max(0.12, 1 - beasts / (5 + w.epoch * 0.12)), land: w.epoch < 6 ? 0.8 : 0.12, boden: w.epoch < 6 ? 0.8 : 0.15, bauwerk: Math.max(0.12, 1 - count('bauwerk') / (3 + w.epoch * 0.08)), mensch: count('bauwerk') ? Math.max(0.12, 1 - count('mensch') / (2 + w.epoch * 0.07)) : 0.3, gebilde: Math.max(0.2, 1 - count('gebilde') / (4 + w.epoch * 0.06)), klang: Math.max(0.08, 1 - roles.reduce((s, x) => s + Math.min(1, x / 2), 0) / 4) };
  }

  /** Wie viele Arten verträgt die Welt? Sie wächst mit den Epochen, aber langsamer als die Zeit. Die Darstellung zeigt höchstens 96 zugleich, sieben davon sind die Gestalten der Familie. */
  get room() { return Math.min(89, Math.round(14 + 7 * Math.sqrt(this.w.epoch))); }

  // ── Die Familie in der Welt: Jeder Geist hütet einen Lebensraum. Was dort neu entsteht, baut er – in seiner Stimmung und mit seiner Farbe.
  /** Lebensräume, die niemand hütet */
  herrenlos() { const z = this.gaps().zones; return z.map((x, i) => i).filter((i) => z[i] > 0.03 && !this.fam.list.some((g) => g.zone === i)); }
  /** Welcher freie Lebensraum passt zu einer Neigung? Unheimliches lieber oben an Land, wo man hinkommt */
  revier(k, frei) { let b = -1, bv = -1; for (const z of frei) { const v = (k ? LEAN[z][k - 1] : 1) * (z < SEA ? 1.5 : 1) * (0.5 + this.rnd()); if (v > bv) { bv = v; b = z; } } return b; }
  hueter(z) { return this.fam ? this.fam.list.find((g) => g.zone === z) || this.fam.kopf : null; }
  /** Ein Ereignis der Familie wirkt auf die Welt: Wer einzieht, bringt seine Stimmung mit; wer sich zur Ruhe setzt, bleibt als gewöhnlicher Bewohner */
  einzug(x) {
    const { w } = this; if ((x.art === 'kind' || x.art === 'neu') && x.zone >= 0) { const m = w.stimmung.slice(); m[x.zone] = x.neigung; if (this.beschluss({ art: 'stimmung', was: `${ZONES[x.zone]}:${x.neigung}`, von: this.fam.list.find((g) => g.name === x.name), ...this.launen(x.zone, x.neigung) }, w.epoch, x.zone)) w.stimmung = m; }
    if (x.art === 'ruhe') for (const a of w.arten) if (a.geist === x.id) { a.geist = 0; a.dichte = a.dom === 'mensch' ? 3 : 1; w.emit({ kind: 'art', id: a.id }); }
    w.emit({ kind: 'familie', id: x.name }); return { ...x, zone: x.zone >= 0 ? ZONES[x.zone] : null };
  }
  /** Ein Geist sucht sich eine Gestalt, in der man ihm begegnen kann: das Schönste, was in seiner Stimmung zu finden ist und noch niemand trägt */
  newGestalt(e) {
    const { w, rnd } = this, g = this.fam?.list.find((x) => !w.arten.some((a) => a.geist === x.id)); if (!g) return null;
    const x = rnd(), dom = g.neu ? (x < 0.6 ? 'wesen' : 'koerper') : x < 0.6 ? 'mensch' : 'wesen', k = dom === 'mensch' && g.neigung === 2 ? 0 : g.neigung, hit = this.scout(dom, k, (f) => (dom === 'wesen' ? (f[14] > 0.5 ? 0.8 : f[13] > 0.5 ? 0.2 : -0.6) : 0), g); if (!hit) return null;
    const { p } = hit, m = speciesMesh(p, dom, 7, 350), H = dom === 'mensch' ? m.height * (0.98 + 0.1 * rnd()) : dom === 'wesen' ? 1.1 + 1.3 * rnd() : 1.6 + 1.2 * rnd(), mass = H / m.height, gang = m.gang || { speed: 0.4, hop: 0, turn: 0.4 }, n = (parseInt(p.hash.slice(0, 7), 36) + e) >>> 0;
    const a = { id: `g${g.id}${p.hash.slice(0, 4)}`, name: g.name, geist: g.id, von: g.name, dom, art: 'wesen', sinn: k, ort: g.zone >= 0 && g.zone < SEA ? g.zone : null, g: hit.x.p, p, seed: 7, mass, dichte: 0.05, wind: 0, f: Array.from(hit.x.f), school: hit.s.name, born: e, changed: e, like: 0, reich: 'land', schwebt: m.rund ? [1.2, 2.2] : null, gang: { speed: Math.min(1.6, Math.max(0.4, gang.speed)), hop: gang.hop, turn: gang.turn } }; void n;
    this.home(a, null); w.arten.push(a); w.emit({ kind: 'art', id: a.id }); return { kind: 'familie', art: 'gestalt', name: g.name, als: dom, hoehe: H };
  }

  /** GENESIS gibt jedem Lebensraum eine Stimmung. Die meisten werden schön; wenigstens einer wird unheimlich und einer sinnlich. */
  moods() {
    const { rnd } = this, S = this.spots, big = ZONES.map((_, z) => { const f = z < SEA ? S.land : S.meer; let k = 0; for (let i = 0; i < f.n; i++) if (f.z[i] === z) k++; return k > 5; }), m = ZONES.map((_, z) => (big[z] ? this.mood(z) : 0));
    for (const k of [1, 2]) if (!m.includes(k)) { let b = -1, bv = 0; m.forEach((q, z) => { const v = big[z] && !q ? LEAN[z][k - 1] * (0.4 + rnd()) : 0; if (v > bv) { bv = v; b = z; } }); if (b >= 0) m[b] = k; }
    return m;
  }
  /** Was der Rat über eine andere Stimmung wissen muss: Wie gut gelingt sie, wie selten ist sie, wer mag sie? */
  launen(z, k) { const m = this.w.stimmung, n = m.filter((q) => q === k).length; return { gut: (this.bar('form', k) + this.bar('wesen', k)) / 2 - BODENNOTE[k] - 0.6, neu: n ? 0.6 : 1.4, fehlt: 1 - Math.min(1, n / 2.7), last: 0.2, mein: (g) => (g.neigung === k ? 1 : g.neigung === m[z] ? -0.7 : -0.15) + (g.zone === z ? 0.3 : 0) }; }

  /** Der Familienrat stimmt ab (rat.js). Ohne Familie gilt jeder Antrag. ref: woran man später erkennt, ob es gut war */
  beschluss(a, e, ref = null) { const R = this.fam?.rat; if (!R) return true; const b = R.frage(a, e, { still: true }); R.eintrag(b, b.ja ? ref : null); this.letzter = b; return b.ja; }
  /** Woran soll die Familie als Nächstes an ihrem eigenen Suchen forschen? Was gewinnt, entscheidet danach der Zweikampf. */
  hebel(L) {
    const all = Object.values(L).reduce((s, x) => s + x.n, 1), e = this.w.epoch, A = Object.entries(L).filter(([h]) => h !== 'gast').map(([h, x]) => ({ h, art: 'selbst', was: h, von: null, gut: (x.w + 0.3) / (x.n + 3) * 8 - 0.8, neu: Math.min(2, 1.6 * Math.sqrt(Math.log(all + 2) / (x.n + 1))), fehlt: 0.5, last: 0.2, mein: (g) => (((g.id * 7 + h.length * 3) % 5) - 2) * 0.2 })), r = this.fam.rat.wahl(A, e); if (!r) return null;
    r[1].an = r[1].ja = true; this.fam.rat.eintrag(r[1]); this._hb = { h: r[0].h, b: r[1] }; return r[0].h;
  }
  /** Was ist aus einem Beschluss geworden? 1 gut, −1 schlecht, 0 weder noch */
  bewaehrt(art, ref, e) {
    const { w } = this; if (art === 'gestalt' || art === 'kleid') return this.atelier?.bewaehrt(ref) ?? 0;
    if (art === 'art') { const L = w.arten.filter((x) => !x.geist && x.f).map((x) => [this.worth(x, e) + (e - x.born) * 0.004, x.id]).sort((p, q) => p[0] - q[0]), i = L.findIndex((x) => x[1] === ref); return i < 0 ? -1 : i > L.length * 0.5 ? 1 : i < L.length * 0.25 ? -1 : 0; }
    if (art === 'gattung') return w.arten.some((x) => x.gattung === ref) ? 1 : -1;
    if (art === 'ort') { const o = w.orte.find((x) => x.id === ref); return !o ? -1 : o.herz ? o.herz : o.besucht ? 1 : 0; }      // ob ein Ort gelungen ist, sagt, wer ihn besucht
    if (art === 'stimmung') { const z = Number(ref), L = w.arten.filter((x) => x.ort === z && x.f), n = (x) => this.sinn.rang(x.dom, x.f, x.sinn || 0), A = w.arten.filter((x) => x.f); if (!L.length || !A.length) return 0; const d = L.reduce((q, x) => q + n(x), 0) / L.length - A.reduce((q, x) => q + n(x), 0) / A.length; return d > 0.1 ? 1 : d < -0.25 ? -1 : 0; }
    if (art === 'befehl') return (w.lib.get(Number(ref))?.uses || 0) > 0 ? 1 : -1;
    if (art === 'kind') { const g = this.fam.geist(Number(ref)); if (!g) return -1; const v = g.r / Math.sqrt(g.v); return v > 0.4 ? 1 : v < -0.8 ? -1 : 0; }
    return 0;
  }
  mood(z) { const [u, s] = LEAN[z], x = this.rnd() * (2.2 + u + s); return x < 2.2 ? 0 : x < 2.2 + u ? 1 : 2; }

  /**
   * Eine Epoche: zwei Runden. units: Rechenaufwand in Millisekunden eines gewöhnlichen Rechners. Als Generator, damit sie
   * sich in Scheiben teilen lässt. organ(units): Arbeit an einem Organ der App, gehört zur zweiten Runde.
   */
  *epoch(units = 6000, organ = null) {
    const { w, st, rnd, g } = this, e = ++w.epoch, log = this.neu?.splice(0) || [], t = { evals: 0, neu: 0, plus: 0 }, clock = () => performance.now(), t0 = clock();
    // ── Runde 2e − 1: das Selbst
    this.onRound?.({ nr: e * 2 - 1, art: 'selbst' });
    const S = this.self, own = this.own ?? 0.2 + 0.35 * Math.exp(-(S?.since ?? 99) / 40);
    const lib = this.learnLibrary(e); if (lib) log.push(lib);
    log.push(...neuigkeiten(st, w.lib));                                                    // gewachsene Gehirne, eigene Funktionen
    yield 0;
    if (S) {
      for (const x of yield* S.work(Math.max(units * 0.15, units * own - (clock() - t0)), e)) log.push(x);
      for (const x of this.fam.leben(e, this.herrenlos(), (k, frei) => this.revier(k, frei))) log.push(this.einzug(x));
      g.mut = S.mut; g.core = S.core; g.setHunch(S.ahnung); g.setPlan(S.strategie); this.spread(S.mut);
      const k = S.koennen; if (k && e % 12 === 0) log.push({ kind: 'koennen', ...k, still: S.since });
    }
    // ── Runde 2e: die Werke
    this.onRound?.({ nr: e * 2, art: 'werk' });
    const bauen = this.fam && this.architekt > 0 ? (this.wuensche.length || this.bau?.wunsch ? 0.8 : this.architekt) : 0, left = units * (1 - own) * (organ ? 0.7 : 1) * (1 - bauen);
    const gaps = this.gaps(), rule = this.rival && e % 2 ? this.rival : this.rule, I = new Float64Array(5), O = new Float64Array(1), weight = {};
    this.vm.load(rule); let sum = 0;
    for (const id of DOMAINS) { const d = st.dom[id], cells = d.schools.reduce((s, x) => s + x.pop.size, 0) / (d.schools.length * 90 || 1); I[0] = d.y; I[1] = gaps[id]; I[2] = Math.min(1, this.idle[id] / 6); I[3] = Math.min(1, cells); I[4] = rnd(); this.vm.run(I, null, O); sum += weight[id] = 0.02 + O[0] * (id === 'form' ? 1.6 : 1); }
    for (const id of DOMAINS) {
      const share = weight[id] / sum;
      if (share < 0.05 && rnd() > 0.3) { this.idle[id]++; continue; }
      this.idle[id] = 0;
      const r = yield* st.work(id, left * share);
      t.evals += r.evals; t.neu += r.neu; t.plus += r.plus; if (r.fein) log.push({ kind: 'karte', bereich: id, schule: r.fein[0][0], an: r.fein[0][1], zahl: r.fein.length });
    }
    if (organ) yield* organ(units * (1 - own) * 0.3 * (1 - bauen * 0.5));
    if (bauen) for (const x of yield* this.bauen(units * (1 - own) * bauen, e)) log.push(x);
    const ertrag = ((t.neu * 1.5 + t.plus) / Math.max(1, t.evals)) * 1000;
    const verdict = this.judgeRule(e, ertrag); if (verdict) log.push(verdict);
    // ── 3. Die Schulen
    if (e % 3 === 0) { const id = DOMAINS[Math.floor(e / 3) % (DOMAINS.length - 1)], r = st.renew(rnd, id, e, g.mut); if (r) log.push({ kind: 'schule', bereich: id, ...r }); }
    yield 0;
    // ── 4. Die Welt, und was darunter liegt
    for (const x of this.shape(e, gaps)) { log.push(x); yield 0; }
    if (this.tief) for (const x of yield* this.tief.schritt(e, units * 0.07)) log.push({ kind: 'tief', ...x });
    if (this.atelier) for (const x of yield* this.atelier.schritt(e, units * 0.05)) log.push({ kind: 'atelier', ...x });
    // ── 5. Kennzahlen und Tagebuch
    w.wachstum.push(this.vitals(ertrag)); if (w.wachstum.length > 400) w.wachstum.splice(1, 1);
    for (const line of write(log, w, rnd)) { w.tagebuch.push({ epoch: e, ...line }); }
    if (w.tagebuch.length > 160) w.tagebuch.splice(0, w.tagebuch.length - 160);
    this.last = { epoch: e, ertrag, evals: t.evals, weight, log };
    return this.last;
  }

  /** Eine neue Fassung des Mutators? Jede zweite Linie der Werkstatt übernimmt ihn, die anderen behalten ihren eigenen – was besser ist, zeigt sich dann im Betrieb. */
  spread(mut) {
    if (this._mut === mut.hash) return; this._mut = mut.hash; const L = this.st.elites(); if (L.some((x) => x.e.mut.hash === mut.hash)) return;
    for (const { e } of L) if (this.rnd() < 0.5) e.mut = mut;
  }

  /** Sucht gemeinsame Teilstücke in den gelungenen Programmen und schreibt diese kürzer auf. */
  learnLibrary(e) {
    const { rnd, st, w } = this, all = st.elites(), lib = w.lib;
    if (all.length < 24) return null;
    const pick = []; for (let i = 0; i < Math.min(150, all.length); i++) pick.push(all.splice(Math.floor(rnd() * all.length), 1)[0].e);
    const live = pick.filter((x) => size(x.p) > 4), r = lib.learn(rnd, live.map((x) => x.p), { epoch: e, rounds: 2, pairs: 1400, maxSize: 2000 });
    r.progs.forEach((p, i) => { if (size(p) <= size(live[i].p)) { live[i].p = p; live[i].size = size(p); } });
    const gone = lib.forget([...st.elites().map((x) => x.e.p), ...w.programs(), ...st.elites().slice(0, 1).map((x) => x.e.mut)], 4);
    if (!r.added.length && !gone.length) return null;
    const top = r.added.map((id) => lib.get(id)).filter(Boolean).sort((a, b) => b.uses - a.uses)[0];
    if (top) w.emit({ kind: 'baustein', id: top.name });
    return { kind: 'baustein', name: top?.name, stufe: top ? lib.depth(top.id) : 0, uses: top?.uses || 0, neu: r.added.length, weg: gone, zahl: lib.size, kurz: r.before > 0 ? 1 - r.after / r.before : 0 };
  }

  /** Die eigene Regel gegen eine Abwandlung: abwechselnde Epochen, Vergleich des Ertrags. */
  judgeRule(e, y) {
    const D = this.duel;
    if (!this.rival) { if (e > 8 && e % 6 === 0) { const c = canon(this.g.medium.breed(this.rnd, this.rule, this.g.mut, { max: 40, stau: 0.4 }), null); if (c && c.hash !== this.rule.hash) { this.rival = c; D.a = []; D.b = []; } } return null; }
    (e % 2 ? D.b : D.a).push(y);
    if (D.a.length < 7 || D.b.length < 7) return null;
    const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length, va = (v, m) => v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1), ma = mean(D.a), mb = mean(D.b), t = (mb - ma) / Math.sqrt(va(D.a, ma) / D.a.length + va(D.b, mb) / D.b.length + 1e-9), win = t > 1.7;
    const r = { kind: 'regel', win, von: ma, auf: mb, t };
    if (win) this.rule = this.rival;
    this.rival = null;
    return r;
  }

  // ─────────────────────────────────────────────────────────────── Eingriffe in die Welt ──

  /**
   * Verändert die Welt. Was geschieht, beschließt der Familienrat: Jeder darf Anträge stellen, alle stimmen ab.
   * @returns {Array} was geschah
   */
  shape(e, gaps) {
    const { w, rnd } = this, out = [], add = (x) => { if (x) out.push(x); }; this._bar.clear(); this.fam?.rat.pruefe(e, (art, ref) => this.bewaehrt(art, ref, e));
    if (e === 1 || e === 4 || (e > 4 && e % 24 === 0)) add(this.newLand(e));
    if (e === 1 || e === 3 || e % 10 === 0) add(this.newGround(e));
    if (e % 6 === 3) add(this.newMood(e));
    if (e > 5 && (e % 9 === 0 || (this.st.dom.gebilde && !this.st.dom.gebilde.schools.length))) add(this.newGattung(e));
    add(this.newGestalt(e)); this.lichten(e);
    // Gebaut wird, was die Familie schön genug findet; findet sie nichts, bleibt die Welt, wie sie ist. Höchstens drei Werke je Epoche, damit jedes seinen Platz bekommt
    const L = []; for (let k = 0; k < 4; k++) { const x = this.build(e, gaps, this.fam?.list[(e * 4 + k) % this.fam.list.length] || null); if (x) L.push(x); }
    const frisch = [], gleich = (a, b) => a.dom === b.dom && (a.p.hash === b.p.hash || this.apart(a.f, b.f, this.st.dom[a.dom].commons.usual) < EIGENHEIT);      // zwei können denselben Einfall gehabt haben
    for (const x of this.abstimmen(L, e)) { if (frisch.length >= 3) break; if (frisch.some((y) => gleich(x.a, y))) continue; frisch.push(x.a); const sp = this.admit(e, x.a); if (!sp) { if (x.b) x.b.an = false; continue; } add(x.fertig(sp)); if (x.b) this.fam.rat.eintrag(x.b, sp.id); }
    if (w.arten.length > 4 && rnd() < 0.5) add(this.refine(e));
    if (rnd() < 0.35 + gaps.klang * 0.5) add(this.newSound(e));
    if (e === 2 || e % 14 === 0) add(this.newSky(e));
    return out;
  }
  /** Ein Antrag für eine neue Art. g: wer ihn stellt; er baut, was der Welt fehlt, am liebsten, was ihm liegt, und oft im eigenen Revier */
  build(e, gaps, g = null) {
    const kann = (d) => (g ? 0.7 + 1.2 * Math.max(0, (g.kann[d]?.r || 0) + 0.2) : 1), eigen = g && g.zone >= 0 && this.rnd() < 0.6 ? g.zone : -1;
    const L = [['newBody', gaps.koerper * 0.3 * kann('koerper')], ['newBeast', gaps.wesen * 0.4 * kann('wesen')], ['newHouse', gaps.bauwerk * 0.45 * kann('bauwerk')], ['newPerson', this.w.arten.some((a) => a.dom === 'bauwerk') ? gaps.mensch * 0.4 * kann('mensch') : 0], ['newGebilde', this.st.dom.gebilde?.schools.length ? gaps.gebilde * 0.6 * kann('gebilde') : 0], ['newPlant', Math.max(0.25, gaps.form) * kann('form')]];
    let x = this.rnd() * L.reduce((s, q) => s + q[1], 0); for (const [f, q] of L) { x -= q; if (x <= 0) { const r = this[f](e, gaps, g, eigen); if (r) r.von = g; return r; } } return this.newPlant(e, gaps, g, eigen);
  }
  /** Die Familie stimmt über die Anträge ab. @returns {Array} die angenommenen, der mit den meisten Stimmen zuerst */
  abstimmen(L, e) {
    const R = this.fam?.rat; if (!R) return L; const { w } = this, voll = w.arten.filter((x) => !x.geist).length >= this.room, A = voll ? w.arten.filter((x) => x.f && !x.geist).map((x) => this.worth(x, e)).sort((p, q) => p - q) : null, weicht = A?.length ? (A[0] - A[A.length >> 1]) / 1.5 : -1.5;
    for (const x of L) { const { a, hit } = x; x.b = R.frage({ art: 'art', was: `${a.dom}:${a.ort ?? ''}`, von: x.von, gut: (hit.b - this.bar(a.dom, a.sinn || 0)) * 0.9 + 0.4, neu: hit.near, fehlt: x.fehlt ?? 0.4, last: x.last ?? 0.2, weicht, mein: (g) => (g.neigung === (a.sinn || 0) ? 0.5 : -0.35) + (g.gen ? 0.5 * this.passt(this.ton(a.p, a.dom, a.rez), [[g.farbe, 1]]) - 0.2 : 0) + (a.ort !== null && g.zone === a.ort ? 0.25 : 0) }, e, { still: true }); if (!x.b.ja) R.eintrag(x.b); }
    return L.filter((x) => x.b.ja).sort((p, q) => q.b.summe - p.b.summe);
  }

  /** Jemand möchte einer Gegend eine andere Stimmung geben: am liebsten seine eigene, dem eigenen Revier oder einem, das niemand hütet. Wer dort wohnt, bleibt; neu Gebautes richtet sich danach. */
  newMood(e) {
    const { w, rnd } = this, m = w.stimmung, F = this.fam?.list || [], g = F[Math.floor(rnd() * F.length)], frei = this.gaps().zones.map((x, z) => z).filter((z) => (g?.zone === z || !F.some((q) => q.zone === z) || rnd() < 0.15)); if (!frei.length) return null;
    const k = g ? (rnd() < 0.8 ? g.neigung : Math.floor(rnd() * 3)) : this.mood(frei[0]), L = frei.filter((z) => m[z] !== k); if (!L.length) return null; const z = g && L.includes(g.zone) && rnd() < 0.6 ? g.zone : this.revier(k, L);
    if (!this.beschluss({ art: 'stimmung', was: `${ZONES[z]}:${k}`, von: g, ...this.launen(z, k) }, e, z)) return { kind: 'rat', ...this.letzter }; w.stimmung = m.map((q, i) => (i === z ? k : q)); return { kind: 'stimmung', zone: ZONES[z], art: k, von: g?.name, b: this.letzter };
  }

  /**
   * Jemand denkt sich eine ganz neue Gattung von Dingen aus (rat.js, domains/gebilde.js). Ein kurzer Versuch zeigt, was daraus
   * werden könnte; dann entscheidet die Familie. Sind schon genug Gattungen da, muss die weichen, aus der am wenigsten wurde.
   */
  newGattung(e) {
    const { w, rnd, st } = this, d = st.dom.gebilde, F = this.fam?.list; if (!d || !F) return null; const g = F.slice().sort((p, q) => w.gattungen.filter((x) => x.von === p.name).length - w.gattungen.filter((x) => x.von === q.name).length + (rnd() - 0.5) * 1.5)[0];
    const vorrat = w.arten.filter((a) => a.dom !== 'gebilde' && a.dom !== 'mensch').map((a) => ({ dom: a.dom, p: a.p, src: a._voll?.[0] === a.p.hash ? a._voll[1] : (a._voll = [a.p.hash, toText(a.p)])[1], name: a.name, sinn: a.sinn }));
    let best = null; for (let k = 0; k < 3; k++) {
      const rez = erfinde(rnd, g, vorrat, speciesMesh, w.gattungen.map((x) => x.rez)); if (!rez) continue; const T = seedTastes(d.area.sight, GEBILDE_TASTES), n = (e * 7919 + k * 104729 + g.id * 31) >>> 0, x = { id: `t${e}${k}${g.id}`, name: cap(makeName(n, 2 + (n % 2))), von: g.name, e, art: g.neigung, rez }, s = st.gattung(x, d.schools.length && rnd() < 0.5 ? d.schools[Math.floor(rnd() * d.schools.length)].taste : T[Math.floor(rnd() * T.length)].taste, e); if (!s) continue;
      for (const _ of g.g.work(s.pop, 90, d.schools.map((q) => q.pop))) void _; s.regrade(); let v = 0; for (const q of s.pop.list) v = Math.max(v, this.sinn.werk('gebilde', q, g.neigung)); if (!best || v > best.v) best = { x, s, v };
    }
    if (!best) return null; const { x, s, v } = best, voll = d.schools.length >= GATTUNGEN, alt = voll ? d.schools.filter((q) => q.rounds >= 4).sort((p, q) => p.y - q.y)[0] : null; if (voll && !alt) return null;
    const ort = x.rez.ort, da = w.gattungen.filter((q) => q.rez.ort === ort).length; if (!this.beschluss({ art: 'gattung', was: x.name, von: g, gut: v - BODENNOTE[g.neigung] - 0.6, neu: 1.6 - 0.35 * da, fehlt: 1 - d.schools.length / GATTUNGEN, last: 0.3, weicht: alt ? (alt.y - d.schools.reduce((q, y) => q + y.y, 0) / d.schools.length) * 4 : -1, mein: (q) => (q.neigung === g.neigung ? 0.5 : -0.2) }, e, x.id)) return { kind: 'rat', ...this.letzter };
    if (alt) d.schools.splice(d.schools.indexOf(alt), 1); d.schools.push(s); w.gattungen.push({ ...x, key: '' }); w.gattungen = w.gattungen.filter((q) => d.schools.some((y) => y.gattung === q.id) || w.arten.some((y) => y.gattung === q.id));
    return { kind: 'gattung', name: x.name, von: g.name, ort, gang: x.rez.gang, teile: x.rez.teile.map((t) => t.name), alt: alt?.name, b: this.letzter };
  }

  newLand(e) {
    if (this.w.orte?.length > 2) return null;                                              // Wo Orte stehen, bleibt das Land, wie es ist: Man soll sie wiederfinden
    // Die Welt braucht Land und Meer, denn in beiden lebt etwas, und ein Relief. Unter allem, was das bietet, nimmt GENESIS, was es am schönsten findet – mit etwas Glück, und nur, wenn es das jetzige Land übertrifft.
    // Wer Häuser baut, braucht Platz dafür: Ein Land, in dem Dörfer stehen können, zählt mehr.
    const { w, rnd, sinn } = this, L = [], amp = Math.round(Math.min(AMP[1], Math.max(AMP[0], w.amp * Math.exp((rnd() - 0.5) * 0.5)))), f0 = this.st.areas.land.measure(w.land.p); let hit = null;
    for (const s of this.st.dom.land.schools) for (const e of s.pop.list) { const f = e.f; if (f[0] > 0.12 && f[0] < 0.62 && f[4] < 0.7 && f[3] < 0.35 && f[6] > 0.2) L.push({ e, s, v: sinn.werk('land', e) + 1.2 * rnd() }); }
    const haus = w.arten.some((a) => a.dom === 'bauwerk'), platz = (p, h) => (haus ? 2.4 * Math.min(1, bauland(frameLand(p), h) / 0.09) : 0), bar = f0 ? sinn.note('land', f0) + platz(w.land.p, w.amp) + 0.4 : 0;
    L.sort((x, y) => y.v - x.v); L.length = Math.min(L.length, 40); for (const x of L) { x.c = canon(x.e.p, w.lib); x.v = x.c ? x.v + platz(x.c, amp) : -9; }
    L.sort((x, y) => y.v - x.v); for (let i = 0; i < L.length && L[i].v > bar; i++) if (rifts(frameLand(L[i].c), amp) < 0.002) { hit = L[i]; break; }
    const s = hit?.s, pick = hit?.e, p = pick && canon(pick.p, w.lib);
    if (!p || p.hash === w.land.p.hash) return null;
    const orte = w.orte?.length || 0; if (!this.beschluss({ art: 'land', was: s.name, von: this.fam?.list[Math.floor(rnd() * this.fam.list.length)], gut: (hit.v - bar) / 1.2, neu: 1, fehlt: e < 6 ? 1 : 0.25, last: Math.min(1, w.arten.length / 120 + orte / 5), weicht: orte ? 2 : 0, mein: (g) => (g.zone >= 0 ? -0.2 : 0.2) }, e)) return { kind: 'rat', ...this.letzter };
    w.land = { g: pick.p, p }; w.amp = amp;
    this.survey();
    // Wer auf dem neuen Land keine Heimat mehr hat, sucht sich eine
    const a = new Float64Array(SPOTS); let moved = 0;
    for (const sp of w.arten) { const S = this.spots[sp.reich]; if (!S.n) continue; occupy(sp.heimat, S, a); let m = 0; for (let i = 0; i < S.n; i++) m += a[i]; if (m / S.n < 0.03) { this.home(sp, null); moved++; } }
    w.emit({ kind: 'land', id: p.hash });
    return { kind: 'land', schule: s.name, meer: pick.f[0], relief: Math.round(w.amp), steil: pick.f[2], moved };
  }

  /** Der schönste Boden aus allen Schulen, mit etwas Glück. null, wenn der jetzige schöner ist. */
  finest(id, now, luck) {
    const { rnd, sinn } = this, d = this.st.dom[id], f = d.area.measure(now), old = f ? sinn.note(id, f) : 0; let best = null, bv = old + luck * 0.35;
    for (const s of d.schools) for (const x of s.pop.list) { const v = sinn.werk(id, x) + luck * rnd(); if (v > bv) { bv = v; best = { x, s }; } } return best;
  }

  newGround(e = 0) {
    const { w } = this, hit = this.finest('boden', w.boden.p, 0.9), s = hit?.s, pick = hit?.x, p = pick && canon(pick.p, w.lib);
    if (!p || p.hash === w.boden.p.hash) return null;
    const alt = this.st.areas.boden.measure(w.boden.p), n0 = alt ? this.sinn.note('boden', alt) : 0; if (!this.beschluss({ art: 'boden', was: s.name, von: this.fam?.list[Math.floor(this.rnd() * this.fam.list.length)], gut: this.sinn.werk('boden', pick) - n0, neu: 0.8, fehlt: e < 6 ? 1 : 0.4, last: 0.15, mein: () => (this.rnd() - 0.5) * 0.6 }, e)) return { kind: 'rat', ...this.letzter };
    w.boden = { g: pick.p, p };
    w.emit({ kind: 'boden', id: p.hash });
    return { kind: 'boden', schule: s.name, hell: pick.f[0], bunt: pick.f[3], satt: pick.f[2] };
  }

  /** Abstand zweier Werke im Raum der Messwerte, in üblichen Streuungen */
  apart(f, g, u) { let d = 0; for (let j = 0; j < f.length; j++) { const q = (f[j] - g[j]) / u.s[j]; d += Math.min(9, q * q); } return Math.sqrt(d / f.length); }

  /** Der eigene Anspruch: Ein Werk muss zum besten Achtel dessen gehören, was der Bereich in dieser Stimmung hervorgebracht hat. Die Latte steigt mit dem Können. */
  bar(id, k) {
    const key = `${id}${k}`; let b = this._bar.get(key);
    if (b === undefined) { const v = []; for (const s of this.st.dom[id].schools) for (const x of s.pop.list) v.push(this.sinn.werk(id, x, k)); v.sort((p, q) => p - q); this._bar.set(key, b = Math.max(BODENNOTE[k], v.length ? v[Math.floor(v.length * 0.875)] : 0)); }
    return b;
  }

  /** Mittlere Farbe eines Werks in OKLab, aus seiner Fernfassung */
  ton(p, dom, rez = null) {
    let t = rez ? null : this._ton.get(p.hash);
    if (!t) { const c = speciesMesh(p, dom, 7, 350, 1, rez).color, n = c.length * 85 || 1; let r = 0, g = 0, b = 0; for (let i = 0; i < c.length; i += 3) { r += c[i]; g += c[i + 1]; b += c[i + 2]; } oklab(r / n, g / n, b / n, t = [0, 0, 0]); if (this._ton.size > 600) this._ton.clear(); this._ton.set(p.hash, t); }
    return t;
  }
  /**
   * Leitfarben der Welt in Stimmung k. Am Anfang steht ein Farbton, der nur zu dieser Welt gehört (aus ihrer Startzahl); mit
   * jeder Art zählt mehr, was GENESIS dort wirklich am liebsten gewählt hat. Dazu kommen ein zweiter Ton und die Gegenfarbe
   * des ersten. So hat jede Welt ihren eigenen Stil, und keine sieht aus wie die andere. Wer einen Lebensraum hütet, bringt
   * dort seine Lieblingsfarbe ein (wer). @returns {Array} [[Farbwinkel, Gewicht]…]
   */
  leit(k, wer = null) {
    const H = new Float64Array(24), h0 = (((this.w.seed * 0.618034 + k * 0.37) % 1) + 1) % 1 * 6.283185, h1 = h0 + 1.4 + 1.2 * ((this.w.seed * 0.754878) % 1); for (let i = 0; i < 24; i++) H[i] = 0.5 * Math.exp((Math.cos(h0 - i * 0.261799) - 1) * 9) + 0.4 * Math.exp((Math.cos(h1 - i * 0.261799) - 1) * 9) + (wer?.gen ? 1.1 * Math.exp((Math.cos(wer.farbe - i * 0.261799) - 1) * 9) : 0);
    for (const a of this.w.arten) { if ((a.sinn || 0) !== k) continue; const t = (a._tonh === a.p.hash ? a._ton : (a._tonh = a.p.hash, a._ton = this.ton(a.p, a.dom, a.rez))), c = len(t[1], t[2]); if (c < 0.03) continue; const h = Math.atan2(t[2], t[1]); for (let i = 0; i < 24; i++) { const d = Math.cos(h - i * 0.261799) - 1; H[i] += Math.min(0.12, c) * Math.exp(d * 9); } }
    const at = H.indexOf(Math.max(...H)); let b = -1; for (let i = 0; i < 24; i++) { const d = Math.min((i - at + 24) % 24, (at - i + 24) % 24); if (d > 3 && (b < 0 || H[i] > H[b])) b = i; }
    return [[at * 0.261799, 1], [b * 0.261799, 0.85], [at * 0.261799 + Math.PI, 0.6]];
  }
  /** Wie gut passt eine Farbe zu diesen Leitfarben? 0…1; Unbuntes passt fast immer */
  passt(t, L) { const c = len(t[1], t[2]); if (c < 0.03) return 0.75; const h = Math.atan2(t[2], t[1]); let b = 0; for (const [q, g] of L) b = Math.max(b, g * Math.exp((Math.cos(h - q) - 1) * 6)); return b; }

  /**
   * Sucht in den Sammlungen ein Werk für die Stimmung k. Es muss dem eigenen Anspruch genügen und darf nichts wiederholen,
   * was in der Welt lebt oder lebte. Unter denen, die das erfüllen, zählen Note, Eigenheit und ob die Farbe zum Stil passt.
   * @returns {object|null} null: nichts Passendes da – dann wird nichts gebaut
   */
  scout(id, k, suits = null, wer = null, nur = null) {
    const { w, rnd, sinn } = this, d = this.st.dom[id], u = d.commons.usual, here = w.arten.filter((a) => a.dom === id && a.f), past = w.ahnen[id], per = {}, bar = this.bar(id, k), top = [];
    for (const a of here) per[a.school] = (per[a.school] || 0) + 1;
    for (const s of nur ? [nur] : d.schools) for (const x of s.pop.list) {
      const b = sinn.werk(id, x, k); if (b < bar || (k && sinn.werk(id, x, 0) < 3)) continue;                       // auch Unheimliches muss gut gemacht sein: Ein kahler Stock ist nur ein Stock
      let near = 2; for (let i = 0; i < here.length && near >= EIGENHEIT; i++) near = Math.min(near, this.apart(x.f, here[i].f, u)); for (let i = 0; i < past.length && near >= EIGENHEIT; i++) near = Math.min(near, 0.2 + this.apart(x.f, past[i], u)); if (near < EIGENHEIT) continue;
      top.push({ x, s, near, b, v: (b - bar) * 0.55 + near * 0.5 + 0.3 / (1 + (per[s.name] || 0)) + rnd() * 0.4 + (suits ? suits(x.f) : 0) });
    }
    const L = this.leit(k, wer); let best = null, bv = -1e9;
    for (const c of top.sort((p, q) => q.v - p.v).slice(0, 8)) { c.p = canon(c.x.p, w.lib); if (!c.p) continue; const v = c.v + 0.8 * this.passt(this.ton(c.p, id, c.s.pop.area.rezept), L); if (v > bv) { bv = v; best = c; } }
    return best;
  }
  /** Ein Lebensraum für ein Tier oder einen Bau: nach Fläche gewürfelt, besondere Stimmungen etwas öfter */
  spot(gaps, from, to) { const g = []; let s = 0; for (let z = from; z < to; z++) s += g[z] = gaps.zones[z] > 0.02 ? Math.sqrt(gaps.zones[z]) * (this.w.stimmung[z] ? 1.5 : 1) : 0; let x = this.rnd() * s; for (let z = from; z < to; z++) { x -= g[z]; if (g[z] && x <= 0) return z; } return from; }

  // Jeder der folgenden Anträge sagt: was (a), wie gut (hit), was es kostet (last) – und was zu tun ist, wenn er angenommen wird (fertig)
  newPlant(e, gaps, g = null, eigen = -1) {
    const { w, rnd } = this, want = [];
    gaps.occ.forEach((r, i) => r.forEach((x, k) => { if (gaps.zones[k] > 0.02 && !(k === 5 && i === 3)) want.push([(1 - x) * Math.sqrt(gaps.zones[k]) * (0.7 + 0.6 * rnd()) * (k === eigen ? 3 : 1), i, k]); }));
    // Passung zur Rolle, kein Ausschluss: Ein Baum mit vielen Teilen trägt seine Größe, ein Bodendecker darf breit sein
    const u = this.st.dom.form.commons.usual, z1 = (f, j) => Math.max(-1.5, Math.min(1.5, (f[j] - u.m[j]) / u.s[j])); let c = 0, z = 0, hit = null;
    for (const [, i, k] of want.sort((p, q) => q[0] - p[0]).slice(0, 3)) { c = i; z = k; hit = this.scout('form', w.stimmung[z], (f) => (c === 3 ? 0.45 * z1(f, 11) + 0.12 * z1(f, 6) : c === 2 ? 0.25 * z1(f, 11) : c === 0 ? -0.4 * z1(f, 4) : 0), g || this.hueter(z)); if (hit) break; }
    if (!hit) return null; const { p } = hit;
    const [, lo, hi, per] = SIZES[c], H = lo * (hi / lo) ** (0.2 + 0.6 * rnd()), m = speciesMesh(p, 'form', 7, 350), mass = H / m.height;
    return { hit, fehlt: 1 - gaps.occ[c][z], last: 0.1 + c * 0.1, a: { dom: 'form', art: 'pflanze', wer: g || this.hueter(z), sinn: w.stimmung[z], ort: z, g: hit.x.p, p, seed: 7, mass, f: Array.from(hit.x.f), school: hit.s.name, dichte: per * (0.5 + rnd()) * Math.min(2, Math.max(0.25, (H * 0.35) / (m.radius * mass))), reich: z < SEA ? 'land' : 'meer', wind: Math.min(1, 0.18 + 0.5 * hit.x.f[10] + (hit.x.f[11] > 4 ? 0.25 : 0.1) + (z < SEA ? 0 : 0.2)) },
      fertig: (sp) => { this.home(sp, { z, c }); w.emit({ kind: 'art', id: sp.id }); return { kind: 'art', name: sp.name, groesse: SIZES[c][0], zone: ZONES[z], schule: hit.s.name, hoehe: H, weg: sp.weg, neu: hit.near, note: hit.b, art: sp.sinn, stufe: complexity(hit.x.p, w.lib).depth, f: sp.f }; } };
  }

  newBody(e, gaps, g = null, eigen = -1) {
    const { w, rnd } = this, z = eigen >= 0 && eigen < SEA ? eigen : this.spot(gaps, 0, SEA), wer = g || this.hueter(z), hit = this.scout('koerper', w.stimmung[z], null, wer); if (!hit) return null;
    const { p } = hit, m = speciesMesh(p, 'koerper', 7, 350), bau = m.zahl >= 3 && rnd() < 0.6, H = bau ? 5 + 22 * rnd() * rnd() : 0.4 + 5 * rnd() ** 2.5;
    return { hit, fehlt: gaps.koerper, last: 0.15, a: { dom: 'koerper', wer, art: bau ? 'bau' : 'stein', sinn: w.stimmung[z], ort: z, g: hit.x.p, p, seed: 7, mass: H / m.height, f: Array.from(hit.x.f), school: hit.s.name, dichte: bau ? 0.25 + rnd() * 0.5 : Math.min(60, 26 / H), wind: 0 },
      fertig: (sp) => { this.home(sp, { z }); w.emit({ kind: 'art', id: sp.id }); return { kind: sp.art, name: sp.name, schule: hit.s.name, hoehe: H, weg: sp.weg, seiten: m.zahl, zone: ZONES[z], note: hit.b, art: sp.sinn }; } };
  }

  /** Ein Gebäude. Gebaut wird im Flachen und möglichst dort, wo schon welche stehen: So wachsen Siedlungen. Ein Klotz misst einen Meter. */
  newHouse(e, gaps, g = null, eigen = -1) {
    const { w, rnd } = this, near = ZONES.map((_, z) => w.arten.filter((a) => a.dom === 'bauwerk' && a.ort === z).length); let z = 0, bv = -1; for (const q of WOHNLICH) { const v = gaps.zones[q] > 0.02 ? (0.3 + Math.sqrt(gaps.zones[q]) + 0.5 * Math.min(3, near[q])) * (0.5 + rnd()) * (q === eigen ? 2 : 1) : 0; if (v > bv) { bv = v; z = q; } }
    const k = w.stimmung[z] === 1 ? 1 : 0, wer = g || this.hueter(z), hit = this.scout('bauwerk', k, null, wer); if (!hit) return null;
    const { p } = hit, m = speciesMesh(p, 'bauwerk', 7, 350);
    return { hit, fehlt: gaps.bauwerk, last: 0.3, a: { dom: 'bauwerk', wer, art: 'bau', sinn: k, ort: z, g: hit.x.p, p, seed: 7, mass: 0.92 + 0.2 * rnd(), f: Array.from(hit.x.f), school: hit.s.name, dichte: Math.min(5, 260 / (m.breite * m.tiefe + 40)) * (0.6 + 0.6 * rnd()), wind: 0 },
      fertig: (sp) => { this.home(sp, { z, flach: true }); w.emit({ kind: 'art', id: sp.id }); return { kind: 'haus', name: sp.name, schule: hit.s.name, hoehe: m.height * sp.mass, raum: m.raum, weg: sp.weg, zone: ZONES[z], note: hit.b, art: k }; } };
  }
  /** Ein Mensch: lebt, wo Gebäude stehen, und passt zu deren Stimmung */
  newPerson(e, gaps, g = null) {
    const { w, rnd } = this, H = w.arten.filter((a) => a.dom === 'bauwerk'), h = H[Math.floor(rnd() * H.length)]; if (!h) return null;
    const k = h.sinn ? 1 : 0, wer = g || this.hueter(h.ort), hit = this.scout('mensch', k, null, wer); if (!hit) return null;
    const { p } = hit, m = figur(p, 7, 350), mass = 0.96 + 0.08 * rnd();
    return { hit, fehlt: gaps.mensch, last: 0.2, a: { dom: 'mensch', wer, art: 'wesen', sinn: k, ort: h.ort, g: hit.x.p, p, seed: 7, mass, f: Array.from(hit.x.f), school: hit.s.name, dichte: 4 + 9 * rnd(), wind: 0, gang: { ...m.gang } },
      fertig: (sp) => { sp.heimat = h.heimat; sp.heimatG = h.heimatG; w.emit({ kind: 'art', id: sp.id }); return { kind: 'mensch', name: sp.name, haus: h.name, schule: hit.s.name, hoehe: m.height * mass, weg: sp.weg, note: hit.b, art: k }; } };
  }

  /** Ein Tier. Im Meer passen Flossen und Glocken, an Land Beine – das entscheidet über den Ort, nicht über die Aufnahme. */
  newBeast(e, gaps, g = null, eigen = -1) {
    const { w, rnd } = this, sea = eigen >= SEA || (eigen < 0 && this.spots.meer.n > 20 && w.arten.filter((a) => a.dom === 'wesen' && a.reich === 'meer').length <= w.arten.filter((a) => a.dom === 'wesen' && a.reich === 'land').length * 1.6);
    const z = eigen >= 0 ? eigen : sea ? this.spot(gaps, SEA, 8) : this.spot(gaps, 0, SEA), wer = g || this.hueter(z), hit = this.scout('wesen', w.stimmung[z], (f) => (sea ? (f[14] > 0.5 ? -0.8 : 0.3) : f[14] > 0.5 ? 0.8 : f[13] > 0.5 ? -1 : 0), wer); if (!hit) return null;
    const { p } = hit, m = creature(p, 7, 350), len = sea ? 0.12 * 34 ** (rnd() * rnd()) : 0.15 * 16 ** rnd(), mass = len / Math.max(m.length, m.height * 0.7), low = m.legs ? null : m.rund ? [2 + 3 * rnd(), 8 + 10 * rnd()] : [0.3 + len * 0.6, 3 + 9 * rnd()];
    return { hit, fehlt: gaps.wesen, last: 0.25, a: { dom: 'wesen', wer, art: 'wesen', sinn: w.stimmung[z], ort: z, g: hit.x.p, p, seed: 7, mass, f: Array.from(hit.x.f), school: hit.s.name, dichte: Math.min(70, Math.max(0.4, (sea ? 14 : 3.5) / len)), wind: 0, reich: sea ? 'meer' : 'land', schwebt: sea || m.rund ? low : null, gang: { speed: Math.min(5, m.gang.speed * Math.sqrt(mass)), hop: m.gang.hop, turn: m.gang.turn } },
      fertig: (sp) => { this.home(sp, { z }); w.emit({ kind: 'art', id: sp.id }); return { kind: 'wesen', name: sp.name, meer: sea, schule: hit.s.name, hoehe: len, weg: sp.weg, note: hit.b, art: sp.sinn }; } };
  }

  /** Ein Ding aus einer selbst erfundenen Gattung (domains/gebilde.js). Ihr Rezept sagt, wo es steht oder schwebt. */
  newGebilde(e, gaps, g = null, eigen = -1) {
    const { w, rnd } = this, d = this.st.dom.gebilde, S = d.schools.filter((s) => !g || w.gattungen.some((q) => q.id === s.gattung)), s = S.sort((p, q) => w.arten.filter((a) => a.gattung === p.gattung).length - w.arten.filter((a) => a.gattung === q.gattung).length + (rnd() - 0.5) * 1.4)[0], gat = s && w.gattungen.find((q) => q.id === s.gattung); if (!gat) return null;
    const { ort, gang } = gat.rez, nass = ort === 'meer' || ort === 'wasser', z = nass ? (eigen >= SEA ? eigen : this.spot(gaps, SEA, 8)) : eigen >= 0 && eigen < SEA ? eigen : this.spot(gaps, 0, SEA), wer = g || this.hueter(z), hit = this.scout('gebilde', gat.art, null, wer, s); if (!hit) return null;
    const { p } = hit, m = speciesMesh(p, 'gebilde', 7, 900, 1, gat.rez), [lo, hi] = { boden: [1.6, 14], luft: [2.5, 16], himmel: [38, 130], wasser: [1.5, 11], meer: [1.2, 9] }[ort], H = lo * (hi / lo) ** rnd(), mass = H / Math.max(m.height, m.radius * 1.2), hoch = ort === 'luft' ? [5 + 6 * rnd(), 14 + 22 * rnd()] : ort === 'himmel' ? [130 + 60 * rnd(), 240 + 160 * rnd()] : null;
    return { hit, fehlt: gaps.gebilde, last: ort === 'himmel' ? 0.15 : 0.35, a: { dom: 'gebilde', gattung: gat.id, rez: gat.rez, wer, art: 'gebilde', sinn: gat.art, ort: z, g: hit.x.p, p, seed: 7, mass, f: Array.from(hit.x.f), school: hit.s.name, dichte: ort === 'himmel' ? 0.02 + 0.02 * rnd() : Math.min(9, 14 / H) * (0.4 + 0.8 * rnd()), wind: 0, reich: nass ? 'meer' : 'land', schwebt: hoch, gang: gang === 'steht' ? null : { speed: 0.2 + 1.3 * m.tempo, hop: 0, turn: 0.5, art: gang } },
      fertig: (sp) => { this.home(sp, { z, flach: ort === 'boden' }); w.emit({ kind: 'art', id: sp.id }); return { kind: 'gebilde', name: sp.name, gattung: gat.name, von: gat.von, ort, gang, zone: ZONES[z], hoehe: H, weg: sp.weg, note: hit.b, art: sp.sinn }; } };
  }

  // ── Der Architekt: ganze Orte (architekt.js, orte.js)

  /** Wer entwirft als Nächstes, und was? Ein Wunsch des Menschen geht vor; sonst ist an der Reihe, wer am wenigsten Orte hat, und er wählt, was ihm liegt und was es selten gibt. */
  baubeginn(e) {
    const { w, rnd } = this, F = this.fam.list, n = (t) => w.orte.filter((o) => o.genre?.a === t || o.genre?.b === t).length, wunsch = this.wuensche.shift() || null, g = F.slice().sort((p, q) => p.orte - q.orte + (rnd() - 0.5) * 1.4)[0]; let gj = wunsch && { a: wunsch.a, b: wunsch.b, t: wunsch.t, name: '' };
    const los = (L) => { const W = L.map((t) => 1 / (1 + n(t)) ** 2); let x = rnd() * W.reduce((p, q) => p + q, 0); for (let i = 0; i < L.length; i++) { x -= W[i]; if (x <= 0) return L[i]; } return L[0]; };
    if (!gj) { gj = { a: los(GENRELUST[g.neigung]), b: null, t: 0.4, name: '' }; if (rnd() < 0.55) { const b = los(GRUNDGENRES.filter((t) => t !== gj.a)); gj = { a: gj.a, b, t: Number((0.28 + 0.34 * rnd()).toFixed(2)), name: '' }; } }
    // Eine Mischung, die es noch nicht gab, bekommt einen Namen – und die Familie sagt, ob sie so etwas haben will
    if (gj.b) { const da = w.orte.find((o) => o.genre?.b && ((o.genre.a === gj.a && o.genre.b === gj.b) || (o.genre.a === gj.b && o.genre.b === gj.a))); gj.name = da?.genre.name || cap(makeName((e * 6151 + g.id * 97 + w.orte.length * 13) >>> 0, 2 + (e % 2))); if (!da && !wunsch) { const k = genre(gj).k; if (!this.beschluss({ art: 'genre', was: `${gj.name}:${gj.a}:${gj.b}`, von: g, gut: 0.35, neu: 1.4, fehlt: 1 / (1 + n(gj.b)), last: 0.1, mein: (q) => (q.neigung === k ? 0.5 : -0.2) }, e)) gj = { a: gj.a, b: null, t: 0.4, name: '' }; } }
    const V = vorrat(this.st, w, this.sinn, 70, this.mehr); if (!V.form.length || !V.koerper.length) return null; this.brauchtVorrat = true;
    return { g, gj, wunsch, min: wunsch ? 240 : 420, max: wunsch ? 420 : 1100 + 6 * w.orte.length, P: new Bauplatz({ rnd, V, genre: gj, sinn: this.sinn, netz: speciesMesh, mut: g.g.mut }) };
  }
  /** Lange genug gesucht? Wenn eine Weile nichts Schöneres mehr kam, ist es gut. */
  reif(B) { return B.P.n >= B.max || (B.P.n >= B.min && B.P.stau > 90); }
  /** Weiter am laufenden Entwurf; ist er reif, stimmt die Familie ab, und der Ort entsteht. units: Rechenzeit in Millisekunden */
  *bauen(units, e) {
    const { w, rnd } = this, t0 = performance.now(); if (!this.bau || (this.wuensche.length && !this.bau.wunsch)) this.bau = this.baubeginn(e); const B = this.bau; if (!B) return [];
    while (performance.now() - t0 < units && !this.reif(B)) { B.P.schritt(); yield 0; } if (!this.reif(B)) return []; this.bau = null; const x = B.P.best; if (!x) return [];
    const { g, gj, wunsch } = B, k = genre(gj), N = w.orte.map((o) => o.note).filter((y) => y > 0).sort((p, q) => p - q), mitte = N.length ? N[N.length >> 1] : BODENNOTE[0], gleich = w.orte.filter((o) => o.genre?.a === gj.a && (o.genre?.b || null) === gj.b).length, a = { art: 'ort', was: gj.name || gj.a, von: g, gut: (x.note - mitte) * 0.9 + 0.5, neu: 1.5 / (1 + gleich), fehlt: 1 / (1 + w.orte.length / 25), last: 0.1, mein: (q) => (q === g ? 0.5 : q.neigung === k.k ? 0.35 : -0.1) };
    if (!this.beschluss(a, e) && !wunsch) return [{ kind: 'rat', ...this.letzter }]; const b = this.letzter; if (wunsch) b.ja = b.an = true;
    let weg = null; if (w.orte.length >= MAX_ORTE) { const L = w.orte.filter((o) => !o.besucht).sort((p, q) => p.note - q.note); if (!L.length || (L[0].note >= x.note && !wunsch)) return []; weg = L[0]; }      // Die Welt ist voll: Der schwächste Ort, den noch niemand gesehen hat, macht Platz
    const da = w.orte.filter((o) => o !== weg), land = this._landjs?.[0] === w.land.p.hash + w.amp ? this._landjs[1] : (this._landjs = [w.land.p.hash + w.amp, landJS(frameLand(w.land.p), w.amp)])[1], lage = platz(rnd, land, da, x.E.R, gj.a === 'versunken' || gj.b === 'versunken', wunsch?.x !== undefined ? wunsch : null); if (!lage) return []; if (wunsch?.x !== undefined) lage.zu = wunsch;
    let id; do id = `p${e.toString(36)}${Math.floor(rnd() * 1296).toString(36)}`; while (da.some((o) => o.id === id)); const o = neuerOrt(rnd, { id, E: x.E, lage, da, von: g.name, e, note: x.note }); o.text = ortText(x.E); w.orte = [...da, new Ort({ ...o, _E: null, text: null })]; g.orte++; g.werke++;
    this.fam.rat.eintrag(b, id); this.onOrt?.({ ...ortAlsText(o), ...(weg ? { weg: weg.id } : {}) }, !!wunsch); w.emit({ kind: 'ort', id, wunsch: !!wunsch, weg: weg?.id }); return [{ kind: 'ort', name: o.name, genre: { de: k.de, en: k.en }, von: g.name, note: x.note, n: B.P.n, wunsch: !!wunsch, b }];
  }
  /** Ein Wunsch des Menschen: welches Genre, welche Beimischung, wo er gerade steht */
  wunsch(j) { if (!j || !Object.hasOwn(GENRES, j.a)) return; const n = (v) => (Number.isFinite(v) && Math.abs(v) < 9e3 ? v : undefined); this.wuensche.push({ a: j.a, b: Object.hasOwn(GENRES, j.b || '') && j.b !== j.a ? j.b : null, t: 0.45, x: n(j.x), z: n(j.z) }); if (this.wuensche.length > 4) this.wuensche.shift(); }
  /** Der laufende Entwurf als Daten: Auf dem Telefon sind Sitzungen kurz, ein Ort braucht mehrere davon */
  bauText() { const B = this.bau; return B ? { g: B.g.id, gj: B.gj, wunsch: B.wunsch, n: B.P.n, L: B.P.L.slice(0, 6).map((x) => ortText(x.E)) } : null; }
  bauLies(j) {
    if (!j || typeof j !== 'object' || !Object.hasOwn(GENRES, j.gj?.a || '') || !this.fam) return; const g = this.fam.geist(j.g) || this.fam.kopf, L = (Array.isArray(j.L) ? j.L.slice(0, 6) : []).map((t) => ortLies(t, SIG)).filter(Boolean); if (!L.length) return; const q = genre(j.gj), gj = { a: j.gj.a, b: q.id.includes('+') ? j.gj.b : null, t: Number(j.gj.t) || 0.4, name: String(j.gj.name || '').replace(/[<>&"`]/g, '').slice(0, 24) };
    const V = vorrat(this.st, this.w, this.sinn, 70, this.mehr), wunsch = j.wunsch && Object.hasOwn(GENRES, j.wunsch.a || '') ? { x: Number(j.wunsch.x) || 0, z: Number(j.wunsch.z) || 0, a: j.wunsch.a } : null, P = new Bauplatz({ rnd: this.rnd, V, genre: gj, sinn: this.sinn, netz: speciesMesh, mut: g.g.mut, start: L }); P.n = Math.min(1e5, Math.max(P.zahl * 2, Number(j.n) || 0)); this.bau = { g, gj, wunsch, min: wunsch ? 240 : 420, max: wunsch ? 420 : 1100 + 6 * this.w.orte.length, P };
  }

  /** Was trägt eine Art zur Welt bei? Wie gut sie unter ihresgleichen ihre Stimmung trifft, wie anders sie ist, ob ein Mensch sie mag. Mit den Epochen etwas weniger: Auch Schönes macht irgendwann Platz. */
  worth(x, e) {
    const u = this.st.dom[x.dom].commons.usual; let near = 1.5; for (const y of this.w.arten) if (y !== x && y.dom === x.dom && y.f) near = Math.min(near, this.apart(x.f, y.f, u));
    return this.sinn.rang(x.dom, x.f, x.sinn || 0) * 0.5 + near * 0.5 + x.like * 0.6 - (e - x.born) * 0.004 + (e - x.changed < 12 ? 0.3 : 0)
      + 2.6 / Math.sqrt(1 + this.w.arten.filter((y) => y !== x && y.dom === x.dom && (y.sinn || 0) === (x.sinn || 0)).length / (0.25 + 1.5 * this.w.stimmung.filter((k) => k === (x.sinn || 0)).length / 8));     // Seltenes zählt mehr: Sonst verdrängt eine Sorte oder eine Stimmung alle anderen
  }

  /** Zu viele Arten (etwa weil jemand aus der Familie als gewöhnlicher Bewohner bleibt)? Dann geht, wer am wenigsten beiträgt. */
  lichten(e) { const { w } = this; for (let n = 0; n < 9; n++) { const L = w.arten.filter((x) => !x.geist); if (L.length <= this.room) return; const x = L.filter((a) => a.f).map((a) => [this.worth(a, e), a]).sort((p, q) => p[0] - q[0])[0]?.[1] || L[0]; w.arten.splice(w.arten.indexOf(x), 1); w.emit({ kind: 'art', id: x.id }); } }

  /** Nimmt eine Art auf. Ist die Welt voll, weicht die, die am wenigsten beiträgt – aber nur einer besseren. @returns {object|null} null: nicht aufgenommen */
  admit(e, a) {
    const { w } = this, { wer = null } = a; let weg = null; delete a.wer; a = { born: e, changed: e, like: 0, geist: 0, von: wer?.name || '', ...a };
    if (w.arten.filter((x) => !x.geist).length >= this.room) {
      let worst = null, wv = 1e9; const same = w.arten.filter((y) => y.reich !== (a.reich || 'land')).length;
      for (const x of w.arten) { if (e - x.born < 5 || !x.f || x.geist || (x.reich !== (a.reich || 'land') && same < w.arten.length * 0.3)) continue; const v = this.worth(x, e); if (v < wv) { wv = v; worst = x; } }
      if (!worst || this.worth(a, e) < wv + 0.15) return null;
      w.arten.splice(w.arten.indexOf(worst), 1); weg = worst.name; const L = w.ahnen[worst.dom]; L.push(Array.from(worst.f)); if (L.length > 90) L.shift();
    }
    const id = `${a.dom[0]}${e}${a.p.hash.slice(0, 4)}`, n = (parseInt(a.p.hash.slice(0, 7), 36) + e) >>> 0;
    const sp = { id, name: `${cap(makeName(n, 2 + (n % 2)))}${a.dom !== 'koerper' ? ` ${makeName(n * 7 + 3, 2)}` : ''}`, born: e, changed: e, like: 0, gang: null, reich: 'land', schwebt: null, ...a };
    w.arten.push(sp); sp.weg = weg; if (wer) wer.werke++;
    return sp;
  }

  /** Sucht einer Art eine Heimat: dort, wo in ihrer Größe am wenigsten steht (bevorzugt in Zone z). */
  home(sp, want) {
    const { w, rnd } = this, S = this.spots[sp.reich], gap = new Float64Array(S.n), a = new Float64Array(SPOTS), c = this.sizeOf(sp), z = want?.z ?? -1;
    gap.fill(z < 0 ? 0.7 : sp.sinn ? 0.08 : 0.35);                                              // Wer für eine besondere Gegend gebaut ist, bleibt dort
    if (z >= 0) for (let i = 0; i < S.n; i++) if (S.z[i] === z) gap[i] = 1;
    if (want?.flach) for (let i = 0; i < S.n; i++) gap[i] *= S.s[i] < 0.22 ? 1 : S.s[i] < 0.4 ? 0.3 : 0.02;       // Häuser stehen nicht am Hang
    for (const o of w.arten) { if (o === sp || sp.dom === 'bauwerk' || o.art !== sp.art || o.reich !== sp.reich || !o.heimat || this.sizeOf(o) !== c) continue; occupy(o.heimat, S, a); for (let i = 0; i < S.n; i++) gap[i] *= 1 - 0.75 * a[i]; }
    const r = settle(rnd, S, gap, this.g.mut, w.lib); sp.heimat = r.prog; sp.heimatG = r.prog;
  }

  /** Verfeinert eine vorhandene Art: Nachkommen, die ihr ähnlich bleiben, ihre Stimmung aber besser treffen. */
  refine(e) {
    const { w, rnd, st, g } = this, L = w.arten.filter((a) => a.f && e - a.changed > 3); if (!L.length) return null;
    const a = L[Math.floor(rnd() * L.length)], d = st.dom[a.dom], s = d.schools.find((x) => x.name === a.school) || (a.rez ? null : d.schools[Math.floor(rnd() * d.schools.length)]); if (!s) return null;
    const area = s.pop.area, from = a.f, u = d.commons.usual, soll = (f) => this.sinn.note(a.dom, f, a.sinn || 0); let best = null, bn = soll(from), geno = a.g, steps = 0;
    for (let k = 0; k < 70; k++) {
      const kid = g.medium.breed(rnd, geno, g.mut, { mate: s.pop.list[Math.floor(rnd() * s.pop.list.length)]?.p, lib: w.lib, libList: w.lib.list, max: area.max }), c = canon(kid, w.lib);
      if (!c || c.hash === a.p.hash) continue;
      const f = area.measure(c); if (!f || this.apart(f, from, u) > 0.9) continue;
      const n = soll(f); if (n > bn + 0.02) { bn = n; best = { g: kid, p: c, f: Array.from(f) }; geno = kid; steps++; }
    }
    if (!best) return null;
    const h0 = this.w._meshes(a, true).height; Object.assign(a, best, { changed: e, school: s.name }); a.mass *= h0 / this.w._meshes(a, true).height;
    w.emit({ kind: 'art', id: a.id });
    return { kind: 'wandel', name: a.name, schule: s.name, steps, note: bn };
  }

  newSound(e) {
    const { w, rnd, st } = this, d = st.dom.klang, K = w.klang, count = (r) => K.patches.filter((p) => p.rolle === r).length;
    const need = ['grund', 'stimme', 'wesen', 'wasser'].sort((a, b) => count(a) - count(b) + (rnd() - 0.5) * 0.8)[0];
    let best = null, bv = -1e9;
    for (const s of d.schools) for (const x of s.pop.list) { if (role(x.f) !== need) continue; let near = 2; for (const p of K.patches) if (p.f) near = Math.min(near, this.apart(x.f, p.f, d.commons.usual)); const b = Math.max(this.sinn.werk('klang', x, 0), this.sinn.werk('klang', x, 2)), v = near + 0.4 * rnd() + 0.4 * (b - 5); if (near > 0.2 && b > 4.5 && v > bv) { bv = v; best = { x, s }; } }
    if (e % 9 === 0 || !w.tuned) { let m = 0, b = -1; for (let i = 0; i < 240; i++) { const q = 1 | (Math.floor(rnd() * 2048) << 1), v = scaleScore(q) + rnd() * 0.05 - (w.tuned === q ? 0.1 : 0); if (v > b) { b = v; m = q; } } w.tuned = m; K.skala = scaleOf(m); K.puls = Math.round(Math.min(96, Math.max(36, K.puls + (rnd() - 0.5) * 14))); }
    const p = best && canon(best.x.p, w.lib); if (!p) return null;
    const n = parseInt(p.hash.slice(0, 7), 36) >>> 0, a = { id: `k${e}${p.hash.slice(0, 4)}`, name: cap(makeName(n, 2)), rolle: need, g: best.x.p, p, f: Array.from(best.x.f), school: best.s.name, born: e, like: 0 }; let weg = null;
    if (K.patches.length >= 16) { const o = K.patches.filter((x) => count(x.rolle) > 2).sort((x, y) => x.like - y.like || x.born - y.born)[0]; if (o) { K.patches.splice(K.patches.indexOf(o), 1); weg = o.name; } }
    K.patches.push(a); w.emit({ kind: 'klang', id: a.id });
    return { kind: 'klang', name: a.name, rolle: need, schule: best.s.name, weg, toene: K.skala.length };
  }

  /** Luft und Licht: Sonnenstand, Dunst, Wolken wandern ein Stück. Aus sechs Möglichkeiten nimmt GENESIS die reizvollste – tiefes Licht, etwas Dunst, ein paar Wolken –, aber nicht immer dieselbe. */
  newSky(e = 0) {
    const { w, rnd } = this, L = w.luft, go = (x, a, b, s) => Math.min(b, Math.max(a, x + (rnd() - 0.5) * s)), reiz = (q) => 0.7 * rnd() - Math.abs(q.sunAlt - 20) / 30 - Math.abs(q.haze - 0.3) - 0.6 * Math.abs(q.clouds - 0.4); let best = null, bv = -1e9;
    for (let k = 0; k < 6; k++) { const warm = rnd(), q = { sunAz: (L.sunAz + 360 + (rnd() - 0.5) * 120) % 360, sunAlt: go(L.sunAlt, 9, 62, 30), haze: go(L.haze, 0.08, 0.85, 0.4), clouds: go(L.clouds, 0.05, 0.9, 0.5), tint: warm > 0.35 ? [1, 0.84 + 0.13 * rnd(), 0.62 + 0.3 * rnd()] : [0.78 + 0.2 * rnd(), 0.86 + 0.1 * rnd(), 1] }, v = reiz(q); if (v > bv) { bv = v; best = q; } }
    if (!this.beschluss({ art: 'luft', was: `${Math.round(best.sunAlt)}`, von: this.fam?.list[Math.floor(rnd() * this.fam.list.length)], gut: bv - reiz(L) + 0.3, neu: 0.8, fehlt: e < 6 ? 1 : 0.4, last: 0.05, mein: (g) => (g.neigung === 1 ? (best.haze > L.haze ? 0.4 : -0.3) : best.sunAlt < 30 ? 0.3 : -0.1) }, e)) return { kind: 'rat', ...this.letzter };
    w.luft = best; w.emit({ kind: 'luft', id: 'luft' });
    return { kind: 'luft', alt: w.luft.sunAlt, dunst: w.luft.haze, wolken: w.luft.clouds };
  }

  /** Kennzahlen einer Epoche: Bausteine, Stufen, Arten, Vielfalt, Länge gefaltet/aufgefaltet, Ertrag, Allmende, Ertrag der Suche, mittlere Note der Arten */
  vitals(ertrag) {
    const { w, st } = this, A = w.arten.filter((a) => a.f); let div = 0, n = 0, fold = 0, flat = 0, deep = 0;
    for (let i = 0; i < A.length; i++) { const c = complexity(A[i].g, w.lib); fold += c.folded; flat += c.flat; deep += c.depth; for (let j = i + 1; j < A.length; j++) if (A[i].dom === A[j].dom) { div += this.apart(A[i].f, A[j].f, st.dom[A[i].dom].commons.usual); n++; } }
    const k = Math.max(1, A.length); let com = 0; for (const d of Object.values(st.dom)) com += d.commons.added;
    return [w.epoch, w.lib.size, w.lib.maxDepth, w.arten.length, n ? div / n : 0, fold / k, flat / k, ertrag, com, this.self?.level || 0, A.reduce((q, a) => q + this.sinn.note(a.dom, a.f, a.sinn || 0), 0) / k];
  }
}
export { HEIMAT };
