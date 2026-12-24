// Der Direktor: entscheidet, woran gearbeitet wird, und führt die Welt durch ihre Epochen.
//
// Auftrag: immer fähiger werden – das steht über allem anderen. Darum wechseln sich zwei Runden ab, und beide zusammen
// sind eine Epoche: erst eine Runde am SELBST (Bibliothek, Suche, Schulen, eigene Regeln), dann eine an den WERKEN (Welt
// und Organe der App). Dem Selbst gehört immer mindestens die Hälfte der Rechenzeit, am Anfang mehr. Ob es dabei wirklich
// fähiger wird, sagt nicht der Direktor, sondern die laufende Prüfung in self.js.
//
// Woran bei den Werken gearbeitet wird, bestimmt ein kleines Programm (DIREKTOR) aus Lernfortschritt und Lücken; auch
// dieses Programm tritt gegen Abwandlungen seiner selbst an.
//
// Eine Lücke ist etwas, das der Welt fehlt: Höhen, Hänge oder Ufer, an denen kaum etwas wächst, eine Größe von Pflanzen,
// die es noch nicht gibt, eine Rolle im Klang, die niemand spielt. Fertig wird die Welt nie.

import { makeSig, parse, canon, Machine, size } from './lang.js';
import { complexity, makeName } from './library.js';
import { frameLand, landJS, moisture, rifts, AMP, LAND, LAND_GERM } from './domains/land.js';
import { role, scaleScore, scaleOf } from './domains/klang.js';
import { occupy, settle, HEIMAT } from './domains/heimat.js';
import { speciesMesh, cap } from './world.js';
import { creature } from './domains/wesen.js';
import { DOMAINS } from './studio.js';
import { write } from './diary.js';

export const DIREKTOR = makeSig({ name: 'direktor', in: ['ertrag', 'luecke', 'ruhe', 'reife', 'zufall'].map((n) => ({ n, lo: 0, hi: 1 })), out: [{ n: 'gewicht', lo: 0, hi: 1 }] });
export const DIREKTOR_SEED = 'gewicht = 0.08 + 0.45 * ertrag + 0.5 * luecke + 0.15 * ruhe';

/** Größenklassen der Pflanzen: Name, Höhe von–bis in Metern, Stück je Hektar */
export const SIZES = [['teppich', 0.06, 0.35, 1500], ['kraut', 0.35, 1.4, 520], ['strauch', 1.4, 4.5, 110], ['baum', 4.5, 26, 34]];
/** Lebensräume: fünf an Land, drei im Meer */
export const ZONES = ['ufer', 'niederung', 'huegel', 'hang', 'hoehe', 'flachwasser', 'riff', 'tiefe'];
const SPOTS = 200, SEA = 5;
const field = () => ({ n: 0, h: new Float64Array(SPOTS), s: new Float64Array(SPOTS), f: new Float64Array(SPOTS), r: new Float64Array(SPOTS), z: new Uint8Array(SPOTS) });

/** Lebensraum einer Stelle: Nummer in ZONES */
const zoneOf = (h, s, f, amp) => (h < 0 ? (h > -18 ? 5 : h > -90 ? 6 : 7) : h < 16 ? 0 : s > 0.55 ? 3 : h > amp * 0.42 ? 4 : f > 0.6 ? 1 : 2);
export class Director {
  /** @param {object} o { rnd, world, studio, self, rule } */
  constructor({ rnd, world, studio, self = null, rule = null, own = null }) {
    this.own = own;                                                                        // Anteil des Selbst; null: nach Auftrag, mindestens die Hälfte
    this.rnd = rnd; this.w = world; this.st = studio; this.self = self; this.g = studio.g; this.vm = new Machine();
    this.rule = rule || canon(parse(DIREKTOR_SEED, DIREKTOR)); this.rival = null; this.duel = { a: [], b: [] };
    this.idle = Object.fromEntries(DOMAINS.map((d) => [d, 1])); this.usefulness = 0; this.notes = [];
    this.spots = { land: field(), meer: field() };
    this.survey(); this.recheck();
    if (!studio.dom.form.schools.length) studio.sow();
  }

  /** Neue Fassung der App, neue Maße? Jede Art wird einmal frisch vermessen; was den technischen Vertrag nicht mehr erfüllt, verlässt die Welt. */
  recheck() {
    const { w } = this, gone = new Set(), old = this.st.stale; if (old) this.st.remeasure(); this.st.founders();
    if (!this.st.areas.land.measure(w.land.p)) { if (!this.newLand(w.epoch)) { const p = canon(parse(LAND_GERM, LAND)); w.land = { g: p, p }; this.survey(); } w.emit({ kind: 'land', id: w.land.p.hash }); }
    if (!old && w.checked) return; w.checked = true;
    for (const a of w.arten) { const f = this.st.areas[a.dom].measure(a.p); if (f) a.f = Array.from(f); else gone.add(a); }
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
    const roles = ['grund', 'stimme', 'wesen', 'wasser'].map((r) => w.klang.patches.filter((p) => p.rolle === r).length), solid = w.arten.filter((a) => a.dom === 'koerper').length, beasts = w.arten.filter((a) => a.dom === 'wesen').length;
    return { occ, zones, form: g / n, koerper: Math.max(0.05, 1 - solid / (3 + w.epoch * 0.05)), wesen: Math.max(0.12, 1 - beasts / (5 + w.epoch * 0.12)), land: w.epoch < 6 ? 0.8 : 0.12, boden: w.epoch < 6 ? 0.8 : 0.15, klang: Math.max(0.08, 1 - roles.reduce((s, x) => s + Math.min(1, x / 2), 0) / 4) };
  }

  /** Wie viele Arten verträgt die Welt? Sie wächst mit den Epochen, aber langsamer als die Zeit. */
  get room() { return Math.min(64, Math.round(10 + 6.5 * Math.sqrt(this.w.epoch))); }

  /**
   * Eine Epoche: zwei Runden. units: Rechenaufwand in Millisekunden eines gewöhnlichen Rechners. Als Generator, damit sie
   * sich in Scheiben teilen lässt. organ(units): Arbeit an einem Organ der App, gehört zur zweiten Runde.
   */
  *epoch(units = 6000, organ = null) {
    const { w, st, rnd, g } = this, e = ++w.epoch, log = [], t = { evals: 0, neu: 0, plus: 0 }, clock = () => performance.now(), t0 = clock();
    // ── Runde 2e − 1: das Selbst
    this.onRound?.({ nr: e * 2 - 1, art: 'selbst' });
    const own = this.own ?? 0.5 + 0.15 * Math.exp(-e / 25), S = this.self;
    const lib = this.learnLibrary(e); if (lib) log.push(lib);
    yield 0;
    if (S) {
      for (const x of yield* S.work(Math.max(units * 0.25, units * own - (clock() - t0)), e)) log.push(x);
      g.mut = S.mut; g.core = S.core; g.setHunch(S.ahnung); g.setPlan(S.strategie); this.spread(S.mut);
      const k = S.koennen; if (k && e % 12 === 0) log.push({ kind: 'koennen', ...k, still: S.since });
    }
    // ── Runde 2e: die Werke
    this.onRound?.({ nr: e * 2, art: 'werk' });
    const left = units * (1 - own) * (organ ? 0.7 : 1);
    const gaps = this.gaps(), rule = this.rival && e % 2 ? this.rival : this.rule, I = new Float64Array(5), O = new Float64Array(1), weight = {};
    this.vm.load(rule); let sum = 0;
    for (const id of DOMAINS) { const d = st.dom[id], cells = d.schools.reduce((s, x) => s + x.pop.size, 0) / (d.schools.length * 90); I[0] = d.y; I[1] = gaps[id]; I[2] = Math.min(1, this.idle[id] / 6); I[3] = Math.min(1, cells); I[4] = rnd(); this.vm.run(I, null, O); sum += weight[id] = 0.02 + O[0] * (id === 'form' ? 1.6 : 1); }
    for (const id of DOMAINS) {
      const share = weight[id] / sum;
      if (share < 0.05 && rnd() > 0.3) { this.idle[id]++; continue; }
      this.idle[id] = 0;
      const r = yield* st.work(id, left * share);
      t.evals += r.evals; t.neu += r.neu; t.plus += r.plus; if (r.fein) log.push({ kind: 'karte', bereich: id, schule: r.fein[0][0], an: r.fein[0][1], zahl: r.fein.length });
    }
    if (organ) yield* organ(units * (1 - own) * 0.3);
    const ertrag = ((t.neu * 1.5 + t.plus) / Math.max(1, t.evals)) * 1000;
    const verdict = this.judgeRule(e, ertrag); if (verdict) log.push(verdict);
    // ── 3. Die Schulen
    if (e % 3 === 0) { const id = DOMAINS[Math.floor(e / 3) % DOMAINS.length], r = st.renew(rnd, id, e, g.mut); if (r) log.push({ kind: 'schule', bereich: id, ...r }); }
    yield 0;
    // ── 4. Die Welt
    for (const x of this.shape(e, gaps)) { log.push(x); yield 0; }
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

  /** Verändert die Welt dort, wo ihr am meisten fehlt. @returns {Array} was geschah */
  shape(e, gaps) {
    const { w, rnd, st } = this, out = [], add = (x) => { if (x) out.push(x); };
    if (e === 1 || e === 4 || (e > 4 && e % 24 === 0)) add(this.newLand(e));
    if (e === 1 || e === 3 || e % 10 === 0) add(this.newGround(e));
    const n = w.arten.length, want = n < this.room ? (n < 8 ? 2 : 1) : rnd() < 0.45 ? 1 : 0;
    for (let k = 0; k < want; k++) { const x = rnd(); add(x < gaps.koerper * 0.3 ? this.newBody(e) : x < gaps.koerper * 0.3 + gaps.wesen * 0.45 ? this.newBeast(e) : this.newPlant(e, k ? this.gaps() : gaps)); }
    if (n > 4 && rnd() < 0.5) add(this.refine(e));
    if (rnd() < 0.35 + gaps.klang * 0.5) add(this.newSound(e));
    if (e === 2 || e % 14 === 0) add(this.newSky(e));
    return out;
  }

  newLand(e) {
    // Die Welt braucht Land und Meer, denn in beiden lebt etwas, und ein Relief. Unter allem, was das bietet, entscheidet der Rang in der eigenen Schule.
    const { w, rnd } = this, L = [];
    for (const s of this.st.dom.land.schools) { const n = s.pop.list.slice().sort((x, y) => y.note - x.note); n.forEach((e, k) => { const f = e.f; if (f[0] > 0.12 && f[0] < 0.62 && f[4] < 0.7 && f[3] < 0.35 && f[6] > 0.2) L.push({ e, s, r: k / n.length + 0.15 * rnd() + (s.born ? 0 : -0.1) }); }); }
    L.sort((x, y) => x.r - y.r); const amp = Math.round(Math.min(AMP[1], Math.max(AMP[0], w.amp * Math.exp((rnd() - 0.5) * 0.5)))), good = []; for (let i = 0; i < L.length && i < 24 && good.length < 8; i++) { const c = canon(L[i].e.p, w.lib); if (c && rifts(frameLand(c), amp) < 0.002) good.push(L[i]); }
    const hit = good[Math.floor(rnd() * good.length)], s = hit?.s, pick = hit?.e, p = pick && canon(pick.p, w.lib);
    if (!p || p.hash === w.land.p.hash) return null;
    w.land = { g: pick.p, p }; w.amp = amp;
    this.survey();
    // Wer auf dem neuen Land keine Heimat mehr hat, sucht sich eine
    const a = new Float64Array(SPOTS); let moved = 0;
    for (const sp of w.arten) { const S = this.spots[sp.reich]; if (!S.n) continue; occupy(sp.heimat, S, a); let m = 0; for (let i = 0; i < S.n; i++) m += a[i]; if (m / S.n < 0.03) { this.home(sp, null); moved++; } }
    w.emit({ kind: 'land', id: p.hash });
    return { kind: 'land', schule: s.name, meer: pick.f[0], relief: Math.round(w.amp), steil: pick.f[2], moved };
  }

  newGround() {
    const { w, rnd } = this, S = this.st.dom.boden.schools.filter((s) => s.pop.size), s = S[Math.floor(rnd() * S.length)];
    if (!s) return null;
    const c = s.pop.list.slice().sort((a, b) => b.note - a.note).slice(0, 5), pick = c[Math.floor(rnd() * c.length)], p = pick && canon(pick.p, w.lib);
    if (!p || p.hash === w.boden.p.hash) return null;
    w.boden = { g: pick.p, p };
    w.emit({ kind: 'boden', id: p.hash });
    return { kind: 'boden', schule: s.name, hell: pick.f[0], bunt: pick.f[3], satt: pick.f[2] };
  }

  /** Abstand zweier Werke im Raum der Messwerte, in üblichen Streuungen */
  apart(f, g, u) { let d = 0; for (let j = 0; j < f.length; j++) { const q = (f[j] - g[j]) / u.s[j]; d += Math.min(9, q * q); } return Math.sqrt(d / f.length); }

  /** Welchen Rang hat eine Art heute im Urteil ihrer Schule? 1: besser als alles in der Sammlung. Gibt es die Schule nicht mehr: 0,35. */
  rank(a) {
    const s = this.st.dom[a.dom].schools.find((x) => x.name === a.school), L = s?.pop.list; if (!L?.length || !a.f) return 0.35;
    const n = s.pop.note(Float64Array.from(a.f), 1); let k = 0; for (const e of L) if (e.note < n) k++; return k / L.length;
  }

  /**
   * Wählt aus den Sammlungen ein Werk für die Welt – aus jeder Schule, nicht nur aus der besten. Anders genug muss es sein,
   * aber mehr Abstand zählt nicht mehr (sonst sammeln sich nur Extreme an); darüber hinaus entscheidet das Urteil der Schule.
   */
  scout(id, suits = null) {
    const { w, rnd } = this, d = this.st.dom[id], here = w.arten.filter((a) => a.dom === id && a.f), per = {};
    for (const a of here) per[a.school] = (per[a.school] || 0) + 1;
    let best = null, bv = -1;
    for (const s of d.schools) {
      const L = s.pop.list.slice().sort((a, b) => b.note - a.note), n = Math.min(L.length, Math.max(6, Math.ceil(L.length * 0.35)));
      for (let k = 0; k < n; k++) {
        const x = L[k]; let near = 2.5; for (const a of here) near = Math.min(near, this.apart(x.f, a.f, d.commons.usual));
        const v = Math.min(1, near) * 0.9 + (1 - k / n) * 0.9 + 0.35 / (1 + (per[s.name] || 0)) + rnd() * 0.35 + (suits ? suits(x.f) : 0);
        if (v > bv && near > 0.3) { bv = v; best = { x, s, near }; }
      }
    }
    return best;
  }

  newPlant(e, gaps) {
    const { w, rnd } = this; let c = 0, z = 0, bg = -1;
    gaps.occ.forEach((r, i) => r.forEach((x, k) => { const v = (1 - x) * Math.sqrt(gaps.zones[k]) * (0.7 + 0.6 * rnd()); if (gaps.zones[k] > 0.02 && !(k === 5 && i === 3) && v > bg) { bg = v; c = i; z = k; } }));
    // Passung zur Rolle, kein Ausschluss: Ein Baum mit vielen Teilen trägt seine Größe, ein Bodendecker darf breit sein
    const u = this.st.dom.form.commons.usual, z1 = (f, j) => Math.max(-1.5, Math.min(1.5, (f[j] - u.m[j]) / u.s[j]));
    const hit = this.scout('form', (f) => (c === 3 ? 0.55 * z1(f, 11) + 0.15 * z1(f, 6) : c === 2 ? 0.3 * z1(f, 11) : c === 0 ? -0.45 * z1(f, 4) : 0)); if (!hit) return null;
    const p = canon(hit.x.p, w.lib); if (!p) return null;
    const [, lo, hi, per] = SIZES[c], H = lo * (hi / lo) ** (0.2 + 0.6 * rnd()), m = speciesMesh(p, 'form', 7, 350), mass = H / m.height;
    const sp = this.admit(e, { dom: 'form', art: 'pflanze', g: hit.x.p, p, seed: 7, mass, f: Array.from(hit.x.f), school: hit.s.name, dichte: per * (0.5 + rnd()) * Math.min(2, Math.max(0.25, (H * 0.35) / (m.radius * mass))), reich: z < SEA ? 'land' : 'meer', wind: Math.min(1, 0.18 + 0.5 * hit.x.f[10] + (hit.x.f[11] > 4 ? 0.25 : 0.1) + (z < SEA ? 0 : 0.2)) });
    this.home(sp, { z, c });
    w.emit({ kind: 'art', id: sp.id });
    return { kind: 'art', name: sp.name, groesse: SIZES[c][0], zone: ZONES[z], schule: hit.s.name, hoehe: H, weg: sp.weg, neu: hit.near, stufe: complexity(hit.x.p, w.lib).depth, f: sp.f };
  }

  newBody(e) {
    const { w, rnd } = this, hit = this.scout('koerper'); if (!hit) return null;
    const p = canon(hit.x.p, w.lib); if (!p) return null;
    const m = speciesMesh(p, 'koerper', 7, 350), bau = m.zahl >= 3 && rnd() < 0.6, H = bau ? 5 + 22 * rnd() * rnd() : 0.4 + 5 * rnd() ** 2.5;
    const sp = this.admit(e, { dom: 'koerper', art: bau ? 'bau' : 'stein', g: hit.x.p, p, seed: 7, mass: H / m.height, f: Array.from(hit.x.f), school: hit.s.name, dichte: bau ? 0.25 + rnd() * 0.5 : Math.min(60, 26 / H), wind: 0 });
    this.home(sp, null);
    w.emit({ kind: 'art', id: sp.id });
    return { kind: sp.art, name: sp.name, schule: hit.s.name, hoehe: H, weg: sp.weg, seiten: m.zahl };
  }

  /** Ein Tier. Im Meer passen Flossen und Glocken, an Land Beine – das entscheidet über den Ort, nicht über die Aufnahme. */
  newBeast(e) {
    const { w, rnd } = this, d = this.st.dom.wesen, sea = this.spots.meer.n > 20 && w.arten.filter((a) => a.dom === 'wesen' && a.reich === 'meer').length <= w.arten.filter((a) => a.dom === 'wesen' && a.reich === 'land').length * 1.6;
    let best = null, bv = -1e9;
    for (let k = 0; k < 5; k++) { const h = this.scout('wesen'), p = h && canon(h.x.p, w.lib); if (!p) continue; const m = creature(p, 7, 350), v = h.near + rnd() * 0.6 + (sea ? (m.legs ? -0.8 : 0.3) : m.legs ? 0.8 : m.rund ? -1 : 0); if (v > bv) { bv = v; best = { h, p, m }; } }
    if (!best || !d) return null;
    const { h, p, m } = best, len = sea ? 0.12 * 34 ** (rnd() * rnd()) : 0.15 * 16 ** rnd(), mass = len / Math.max(m.length, m.height * 0.7), low = m.legs ? null : m.rund ? [2 + 3 * rnd(), 8 + 10 * rnd()] : [0.3 + len * 0.6, 3 + 9 * rnd()];
    const sp = this.admit(e, { dom: 'wesen', art: 'wesen', g: h.x.p, p, seed: 7, mass, f: Array.from(h.x.f), school: h.s.name, dichte: Math.min(70, Math.max(0.4, (sea ? 14 : 3.5) / len)), wind: 0, reich: sea ? 'meer' : 'land', schwebt: sea || m.rund ? low : null, gang: { speed: Math.min(5, m.gang.speed * Math.sqrt(mass)), hop: m.gang.hop, turn: m.gang.turn } });
    this.home(sp, null);
    w.emit({ kind: 'art', id: sp.id });
    return { kind: 'wesen', name: sp.name, meer: sea, schule: h.s.name, hoehe: len, weg: sp.weg };
  }

  /** Nimmt eine Art auf; ist kein Platz, weicht die, die am wenigsten beiträgt: anderen ähnlich und in ihrer Schule überholt. */
  admit(e, a) {
    const { w } = this; let weg = null;
    if (w.arten.length >= this.room) {
      let worst = null, wv = 1e9;
      for (const x of w.arten) { if (e - x.born < 5 || !x.f || (x.reich !== a.reich && w.arten.filter((y) => y.reich === x.reich).length < w.arten.length * 0.3)) continue; const u = this.st.dom[x.dom].commons.usual; let near = 2; for (const y of w.arten) if (y !== x && y.dom === x.dom && y.f) near = Math.min(near, this.apart(x.f, y.f, u)); const v = Math.min(1, near) * 0.8 + this.rank(x) * 0.9 + x.like * 0.5 + (e - x.changed < 12 ? 0.3 : 0); if (v < wv) { wv = v; worst = x; } }
      if (worst) { w.arten.splice(w.arten.indexOf(worst), 1); weg = worst.name; }
    }
    const id = `${a.dom[0]}${e}${a.p.hash.slice(0, 4)}`, n = (parseInt(a.p.hash.slice(0, 7), 36) + e) >>> 0;
    const sp = { id, name: `${cap(makeName(n, 2 + (n % 2)))}${a.dom !== 'koerper' ? ` ${makeName(n * 7 + 3, 2)}` : ''}`, born: e, changed: e, like: 0, gang: null, reich: 'land', schwebt: null, ...a };
    w.arten.push(sp); sp.weg = weg;
    return sp;
  }

  /** Sucht einer Art eine Heimat: dort, wo in ihrer Größe am wenigsten steht (bevorzugt in Zone z). */
  home(sp, want) {
    const { w, rnd } = this, S = this.spots[sp.reich], gap = new Float64Array(S.n), a = new Float64Array(SPOTS), c = this.sizeOf(sp), z = want?.z ?? -1;
    gap.fill(z < 0 ? 0.7 : 0.35);
    if (z >= 0) for (let i = 0; i < S.n; i++) if (S.z[i] === z) gap[i] = 1;
    for (const o of w.arten) { if (o === sp || o.art !== sp.art || o.reich !== sp.reich || !o.heimat || this.sizeOf(o) !== c) continue; occupy(o.heimat, S, a); for (let i = 0; i < S.n; i++) gap[i] *= 1 - 0.75 * a[i]; }
    const r = settle(rnd, S, gap, this.g.mut, w.lib); sp.heimat = r.prog; sp.heimatG = r.prog;
  }

  /** Verfeinert eine vorhandene Art: Nachkommen, die ihr ähnlich bleiben, in ihrer Schule aber mehr gelten. */
  refine(e) {
    const { w, rnd, st, g } = this, L = w.arten.filter((a) => a.f && e - a.changed > 3); if (!L.length) return null;
    const a = L[Math.floor(rnd() * L.length)], d = st.dom[a.dom], s = d.schools.find((x) => x.name === a.school) || d.schools[Math.floor(rnd() * d.schools.length)];
    const from = a.f, u = d.commons.usual; let best = null, bn = s.pop.note(from, 1), geno = a.g, steps = 0;
    for (let k = 0; k < 70; k++) {
      const kid = g.medium.breed(rnd, geno, g.mut, { mate: s.pop.list[Math.floor(rnd() * s.pop.list.length)]?.p, lib: w.lib, libList: w.lib.list, max: d.area.max }), c = canon(kid, w.lib);
      if (!c || c.hash === a.p.hash) continue;
      const f = d.area.measure(c); if (!f || this.apart(f, from, u) > 0.9) continue;
      const n = s.pop.note(f, 1); if (n > bn + 1e-4) { bn = n; best = { g: kid, p: c, f: Array.from(f) }; geno = kid; steps++; }
    }
    if (!best) return null;
    const h0 = this.w._meshes(a, true).height; Object.assign(a, best, { changed: e, school: s.name }); a.mass *= h0 / this.w._meshes(a, true).height;
    w.emit({ kind: 'art', id: a.id });
    return { kind: 'wandel', name: a.name, schule: s.name, steps };
  }

  newSound(e) {
    const { w, rnd, st } = this, d = st.dom.klang, K = w.klang, count = (r) => K.patches.filter((p) => p.rolle === r).length;
    const need = ['grund', 'stimme', 'wesen', 'wasser'].sort((a, b) => count(a) - count(b) + (rnd() - 0.5) * 0.8)[0];
    let best = null, bv = -1e9;
    for (const s of d.schools) for (const x of s.pop.list) { if (role(x.f) !== need) continue; let near = 2; for (const p of K.patches) if (p.f) near = Math.min(near, this.apart(x.f, p.f, d.commons.usual)); const v = near + 0.4 * rnd() + (s.pop.best ? 0.6 * (x.note / (Math.abs(s.pop.best.note) + 1e-6)) : 0); if (near > 0.2 && v > bv) { bv = v; best = { x, s }; } }
    if (e % 9 === 0 || !w.tuned) { let m = 0, b = -1; for (let i = 0; i < 240; i++) { const q = 1 | (Math.floor(rnd() * 2048) << 1), v = scaleScore(q) + rnd() * 0.05 - (w.tuned === q ? 0.1 : 0); if (v > b) { b = v; m = q; } } w.tuned = m; K.skala = scaleOf(m); K.puls = Math.round(Math.min(96, Math.max(36, K.puls + (rnd() - 0.5) * 14))); }
    const p = best && canon(best.x.p, w.lib); if (!p) return null;
    const n = parseInt(p.hash.slice(0, 7), 36) >>> 0, a = { id: `k${e}${p.hash.slice(0, 4)}`, name: cap(makeName(n, 2)), rolle: need, g: best.x.p, p, f: Array.from(best.x.f), school: best.s.name, born: e, like: 0 }; let weg = null;
    if (K.patches.length >= 16) { const o = K.patches.filter((x) => count(x.rolle) > 2).sort((x, y) => x.like - y.like || x.born - y.born)[0]; if (o) { K.patches.splice(K.patches.indexOf(o), 1); weg = o.name; } }
    K.patches.push(a); w.emit({ kind: 'klang', id: a.id });
    return { kind: 'klang', name: a.name, rolle: need, schule: best.s.name, weg, toene: K.skala.length };
  }

  /** Luft und Licht: Sonnenstand, Dunst, Wolken wandern ein Stück; der Lichtton sucht Abstand zur Farbe des Bodens. */
  newSky() {
    const { w, rnd } = this, L = w.luft, go = (x, a, b, s) => Math.min(b, Math.max(a, x + (rnd() - 0.5) * s)), warm = rnd();
    w.luft = { sunAz: (L.sunAz + 360 + (rnd() - 0.5) * 120) % 360, sunAlt: go(L.sunAlt, 9, 62, 30), haze: go(L.haze, 0.08, 0.85, 0.4), clouds: go(L.clouds, 0.05, 0.9, 0.5), tint: warm > 0.35 ? [1, 0.84 + 0.13 * rnd(), 0.62 + 0.3 * rnd()] : [0.78 + 0.2 * rnd(), 0.86 + 0.1 * rnd(), 1] };
    w.emit({ kind: 'luft', id: 'luft' });
    return { kind: 'luft', alt: w.luft.sunAlt, dunst: w.luft.haze, wolken: w.luft.clouds };
  }

  /** Kennzahlen einer Epoche: Bausteine, Stufen, Arten, Vielfalt, Länge gefaltet/aufgefaltet, Ertrag, Allmende, Ertrag der Suche */
  vitals(ertrag) {
    const { w, st } = this, A = w.arten.filter((a) => a.f); let div = 0, n = 0, fold = 0, flat = 0, deep = 0;
    for (let i = 0; i < A.length; i++) { const c = complexity(A[i].g, w.lib); fold += c.folded; flat += c.flat; deep += c.depth; for (let j = i + 1; j < A.length; j++) if (A[i].dom === A[j].dom) { div += this.apart(A[i].f, A[j].f, st.dom[A[i].dom].commons.usual); n++; } }
    const k = Math.max(1, A.length); let com = 0; for (const d of Object.values(st.dom)) com += d.commons.added;
    return [w.epoch, w.lib.size, w.lib.maxDepth, w.arten.length, n ? div / n : 0, fold / k, flat / k, ertrag, com, this.self?.level || 0];
  }
}
export { HEIMAT };
