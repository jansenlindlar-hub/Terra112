// Die eigene Welt von GENESIS als Ort in TERRA.
//
// Der Rest der App (Figur, Kamera, Ton, Anzeige, Touren) kennt nur eine „Welt“ mit Boden, Kollision, Namen und Kacheln.
// Dieser Ort bringt all das selbst mit – aus Formeln statt aus Karten. Deshalb kann man darin gehen, fliegen und Touren
// machen, ohne dass irgendwo sonst etwas umgebaut werden musste.
//
// Wasser ist überall dasselbe: Meer, See oder Teich, wasser(x, z) sagt für jede Stelle Spiegel, Grund und Art. Figur, Taucher, Bild und
// Aufträge fragen nur das. Neue Gewässer legt man in gewaesser ab (meer/gewaesser.js); Land, Bewuchs und Wasserfläche folgen von selbst.

import { Terrain } from './terrain.js';
import { zeit } from '../../core/zeitkonto.js';
import { STUFE } from './siedlung.js';
import { Flora } from './flora.js';
import { Orte } from './orte.js';
import { Luft, Teilchen } from './luft.js';
import { blickwahl, findeStart } from './ankunft.js';
import { Gewaesser } from './meer/gewaesser.js';
import { seegrund } from './meer/grund.js';
import { Meer } from './meer/index.js';
import { Meeresorte } from './meer/orte.js';
import { bodenfotosAn, bodenfotosAus, bodenfotosTakt, gesteine } from './bodenfotos.js';
import { farbklang } from './farbklang.js';
import { flaechenstapelDa } from './bauhuette/flaechenstapel.js';
import { lage } from './stoff.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { neu } from '../../infinity/schalter.js';
import { grundwelt, sichtboden } from '../../infinity/boden.js';

const NONE = -Infinity;

export class OwnPlace {
  /** @param {object} o { engine, snap } snap: Schnappschuss aus evolve/world.js */
  constructor({ engine, snap }) {
    this.flaechen = flaechenstapelDa()?.wach() || null; this.flaechenDa = !this.flaechen; this.flaechen?.finally(() => { this.flaechenDa = true; });      // kommt man aus der Tiefe oder von der Erde, holt der Stapel seine Oberflächen zurück (bauhuette/flaechenstapel.js, ruhe)
    this.engine = engine; this.snap = snap; this.uhr = 10.5; const O = this.orte = new Orte({ engine, land: (x, z) => { const l = this.snap.land; return seegrund(x, z, l.js(x, z), l.sea || 0); } }); O.setze(snap.orte || []); this.baugrund = null; this.baeche = [];                  // Bachläufe (region/bett.js)
    // Das Land in Schichten: Formel, unter Wasser zum Meeresgrund geformt, und Orte, darauf Bauplätze (trocken), ebene Plätze unter den Bauwerken am Meeresgrund, darin Teiche und Seen (h)
    const seen = this._seen = new Gewaesser(), trocken = this.trocken = (x, z) => { const y0 = O.hoehe(x, z), y = this.baugrund ? this.baugrund.hoehe(x, z, y0) : y0; let b = y; for (const B of this.baeche) b = B.hoehe(x, z, b); return b; }, sea = snap.land.sea || 0, eben = (x, z, y) => (y < sea && this.meer ? this.meer.ebne(x, z, y) : y), h = this.h = (x, z) => seen.hoehe(x, z, eben(x, z, trocken(x, z))); this._wunsch = []; this._gefuellt = 0; this._seeT = 0;
    this.terrain = new Terrain({ scene: engine.scene, far: engine.level === 'low' ? 5200 : 9000, orte: O, klar: engine.level !== 'low' }); this.luft = new Luft(); this.teilchen = new Teilchen(engine);
    this.meer = new Meer({ engine, scene: engine.scene, h, roh: (x, z) => seen.hoehe(x, z, trocken(x, z)), sea, frei: (x, z, r) => O.frei(x, z, r) && seen.frei(x, z, 0.5) && (!this.baugrund || this.baugrund.frei(x, z, 0)) });
    this.meer.nachOrt = (L) => { for (const o of L) { const r = Meeresorte.sockel(o.art) * 1.7; if (r) { this.terrain.neuIm(o.x, o.z, r, false); this.flora.leereIm(o.x, o.z, r); this._platz = true; } } };
    this.flora = new Flora({ scene: engine.scene, engine, h, seed: snap.seed, laune: (x, z) => this.snap.stimmung?.[this.zone(x, z)] || 0, frei: (x, z, r, rand) => O.frei(x, z, r, rand) && (!lage.spur || r < 0.2 || lage.spur.frei(x, z, r)) && seen.frei(x, z, rand ? 16 : 0.3) && (!this.baugrund || this.baugrund.frei(x, z, rand ? 26 : 0)) });
    const spiegel = (x, z) => seen.bei(x, z)?.spiegel ?? this._bach(x, z) ?? (this.snap.land.sea || 0) + (this.flut || 0), flora = this.flora, D = flora.dorf;
    const sicht = sichtboden(h, () => this.terrain.stand), boden = this.boden = (x, z) => (neu.halt ? sicht(x, z) : h(x, z));      // worauf man steht: die gezeichneten Dreiecke (infinity/boden.js)
    this.collision = {
      ground: (x, z) => Math.max(boden(x, z), spiegel(x, z)), hasDetail: () => true, isWater: (x, z) => boden(x, z) < spiegel(x, z), deckAt: (x, z, max) => D.dach(x, z, max), roofAt: (x, z, max) => D.dach(x, z, max + STUFE - 0.55, STUFE - 0.42), insideBuilding: (x, z, y) => D.massiv(x, z, y),
      // Häuser halten Klotz für Klotz auf (siedlung.js), Stämme und Steine als Kreis
      pushOut: (p, r, feet = -1e9, head = feet + 1.7) => { const a = flora.pushOut(p, r, feet), c = O.schiebe(p, r, feet), b = D.schieb(p, r, feet, head); return a || b || c; }, resolve: (p, r, feet, head) => { flora.pushOut(p, r, feet); O.schiebe(p, r, feet); return D.schieb(p, r, feet, head ?? feet + 1.7); }, addTile() {}, removeTile() {}, clear() {}, setSolids() {},
    };
    grundwelt(this.collision, { boden, flora, orte: O, dorf: D });
    this.tiles = {
      near: new Map(), far: new Map(), lamps: { count: 0 }, roadsVersion: -7, failed: 0, own: true, props: { update() {}, spotsNear: () => [], posters: [] },
      get progress() { return 1; }, counts: { near: 0, far: 0, pending: 0, withStructures: 0 }, reset() {}, update() {}, lightAt: (x, z, out = {}) => Object.assign(out, { lamp: 0, sky: 1, white: 0 }),
      oceanDistance: (x, z, max = 700) => this._sea(x, z, max), treeTop: (x, z, r) => flora.treeTop(x, z, r),
      surfaceAt: (x, z) => { const y = h(x, z), s = Math.hypot(h(x + 1.5, z) - y, h(x, z + 1.5) - y) / 1.5, w = 0.78 - y / 620 - s * 0.35; return y < 3 ? 'sand' : s > 0.75 ? 'rock' : w > 0.52 ? 'grass' : 'earth'; }, _grassAt: () => 0,
    };
    this.labels = {
      placeAt: (x, z) => ({ town: this.snap.name, local: this.gegend(x, z) }), streetAt: () => null, addNear() {}, removeNear() {}, addFar() {}, removeFar() {}, clear() {},
      nearby: (x, z) => flora.nearby(x, z).map((b) => ({ kind: 'poi', name: b.k.geist ? `${b.k.a.name} · ${t('genKin')}` : b.k.a.name, x: b.x, y: b.y + 0.35 + b.k.height * 0.05, z: b.z, d: b.d })),
    };
    this._start = flora.heim = this._findStart(); this.meer.start = this._start; this._himmel = { ...this.sky, decke: this.sky.clouds * 0.62, nebel: 0, fahl: 0 }; this._z = -1; this._zt = 0;
  }

  // ───────────────────────────────────────────────────────────── Wasser ──

  /**
   * Das Wasser an einer Stelle, gleich welches.
   * @returns {{ spiegel: number, grund: number, art: string, id?: string }|null} Höhe der Oberfläche und des Bodens darunter [m]; art: 'meer', 'see', 'teich', 'becken', 'brunnen' oder was beim Anlegen stand; null im Trockenen
   */
  wasser(x, z) { const G = this._seen.bei(x, z), B = G ? undefined : this._bach(x, z), grund = this.h(x, z), spiegel = G ? G.spiegel : B ?? (this.snap.land.sea || 0) + (this.flut || 0); return grund < spiegel ? { spiegel, grund, art: G ? G.art : B === undefined ? 'meer' : 'bach', ...(G && { id: G.id }) } : null; }

  _bach(x, z) { for (const B of this.baeche) { const w = B.spiegel(x, z); if (w !== undefined) return w; } return undefined; }
  /** Nach jeder Änderung an baeche oder ihrem Wasserstand (B.voll). neu: Der Boden ringsum hat sich geändert */
  laufe(neu = false) { this.terrain.meer?.laufe(this.baeche, this.h, neu); }

  /** Gewässer auf Wunsch: { x, z, r, spiegel?, tief?, art?, id? } (meer/gewaesser.js · fasse). Die Liste ersetzen oder ergänzen genügt */
  get gewaesser() { return this._wunsch; }
  set gewaesser(L) { this._wunsch = Array.isArray(L) ? L : []; this._fuelle(); }

  /** Formt Land, Bewuchs und Wasserflächen nach der Liste – nur dort, wo sich etwas geändert hat. @returns {number} so viele Stellen */
  _fuelle() {
    this._gefuellt = this._wunsch.length; const anders = this._seen.setze(this._wunsch, this.trocken, this.snap.land.sea || 0); for (const G of anders) { const r = G.r * 1.25 * (1 + G.saum) + 4; this.terrain.neuIm(G.x, G.z, r); this.flora.leereIm(G.x, G.z, r); }
    if (anders.length) this.terrain.meer?.fasse(this._seen.liste, this.h); return anders.length;
  }

  /** Lebensraum einer Stelle: Nummer (evolve/world.js · ZONES) */
  zone(x, z) { const h = this.h, y = h(x, z) - (this.snap.land.sea || 0); return this.snap.land.zone(y, Math.hypot(h(x + 6, z) - h(x, z), h(x, z + 6) - h(x, z)) / 6); }
  /** … in Worten, mit der Stimmung, die GENESIS ihm gegeben hat */
  gegend(x, z) { const w = this.orte.wo(x, z); if (w && w.l < 1.15) return this.name(w.o); const n = this.zone(x, z), k = this.snap.stimmung?.[n] || 0; return k ? `${t(`genZone${n}`)}, ${t(`genMood${k}`)}` : t(`genZone${n}`); }

  /** Wo man ankommt: ankunft.js sucht die Stelle mit dem schönsten ersten Blick */
  _findStart() { return findeStart(this); }
  /** Name eines Ortes in der Sprache der App */
  name(o) { return o.name[getLanguage() === 'de' ? 'de' : 'en'] || o.name.de; }
  get start() { return this._start; }

  /** Wohin man bei der Ankunft blickt. @param {number} up Augenhöhe über dem Boden [m]  @param {number} sun Richtung der Sonne [Grad] */
  viewFrom(x, z, up, sun) { return blickwahl(this, x, z, up, sun); }

  _sea(x, z, max) { for (let r = 0; r < max; r += Math.max(6, r * 0.22)) for (let k = 0; k < 10; k++) if (this.h(x + Math.cos(k * 0.628) * r, z + Math.sin(k * 0.628) * r) < 0) return r; return Infinity; }

  enter() { this.apply(this.snap, true); this._fotos(); }
  /** Die Fotos des Bodens; welche Gesteine, folgt aus dem Ton des Felsens dieser Welt */
  _fotos() { const F = farbklang(this.snap).F, s = this.snap; bodenfotosAn(this.engine, gesteine(F.slice(15, 18), F.slice(18, 21), Math.round((s.land.amp || 0) * 7 + (s.luft?.sunAz || 0))), s.bodenbild || null); }

  /** Neuer Stand: Land, Boden und Arten übernehmen. @param {boolean} calm ohne Wachstumsschau (Ankunft) */
  apply(snap, calm = false) { const neu = this.snap !== snap && this.snap.land.glsl !== snap.land.glsl, alt = new Set(this.orte.alle); this.snap = snap; const mehr = this.orte.setze(snap.orte || []); this.terrain.setWorld(snap, this.h); if (neu || mehr) { this._seen.setze([], this.trocken); this._fuelle(); } else this.terrain.meer?.fasse(this._seen.liste, this.h); if (mehr && !neu) for (const o of this.orte.alle) if (!alt.has(o)) { this.terrain.neuIm(o.x, o.z, o.R * 1.45); for (const c of this.flora.cells) c.clear(); this.flora.dorf.neuesLand(); } if (neu) this.flora.neuesLand(); this.flora.setKinds(snap.arten, calm); this.meer.setze(snap); }

  /** Himmel dieser Welt für world/environment.js */
  get sky() { const l = this.snap.luft, w = ((this.uhr - 12.5) / 24) * 6.283185, s = Math.asin(Math.sin(l.sunAlt * 0.0174533) * Math.cos(w)) * 57.29578; return { sunAz: l.sunAz + (w * 57.29578) * 0.9, sunAlt: s, haze: l.haze, tint: l.tint.slice(), clouds: l.clouds }; }
  /** Uhrzeit dieser Welt (0–24), geführt vom Leben der Bewohner (spiel.js); Ankunft ist immer bei Tag. Dunkelheit: 0 Tag … 1 tiefe Nacht */
  get dunkel() { const h = this.uhr; return h > 12 ? Math.min(1, Math.max(0, (h - 19.4) / 1.6)) : Math.min(1, Math.max(0, (5.6 - h) / 1.4)); }
  /** … und der Himmel, wie er gerade ist: mit der Stimmung der Gegend */
  get himmel() { return this._himmel; }
  get ready() { return this.flaechenDa && !this.flora.todo.length && this.meer.nahFertig && this.terrain.built > 24 && this.terrain.pending < 12 && this.flora.cells[0].size > 90 && this.orte.fertig; }

  /**
   * Die Stimmung der Gegend liegt in der Luft: Im Unheimlichen zieht der Himmel zu, Nebel steht zwischen den Bäumen, die Farben
   * werden fahl; im Sinnlichen ist es warm und weich. Alles gleitet hinüber, während man geht. Das Umgebungsmodell
   * (world/environment.js) liest es in jedem Bild aus _himmel.
   */
  _laune(dt, x, z) {
    const S = this._himmel, base = this.sky; if ((this._zt -= dt) < 0) { this._zt = 0.4; this._z = this.zone(x, z); } const k = this.snap.stimmung?.[this._z] || 0, soll = this.festlich ? { haze: 2.4 + base.haze * 0.6, tint: [1, 0.9, 0.78], decke: 0.3, nebel: 0, fahl: -0.3 } : k === 1 ? { haze: 6 + base.haze * 4, tint: [0.62, 0.78, 0.84], decke: 0.94, nebel: 0.46, fahl: 1 } : k === 2 ? { haze: 1.6 + base.haze, tint: [1, 0.84, 0.76], decke: 0.3, nebel: 0, fahl: -0.25 } : { haze: base.haze, tint: [1, 1, 1], decke: base.clouds * 0.62 * (1 - 0.72 * this.dunkel), nebel: 0, fahl: 0 }, q = 1 - Math.exp(-dt * 0.45);
    for (const n of ['haze', 'decke', 'nebel', 'fahl']) S[n] += (soll[n] - S[n]) * q; for (let i = 0; i < 3; i++) S.tint[i] += (base.tint[i] * soll.tint[i] - S.tint[i]) * q; S.sunAz = base.sunAz; S.clouds = base.clouds; S.uhr = this.uhr; this.luft.mische(S, base, this.orte.wo(x, z), dt, this.festlich); this.nachLuft?.(S, dt);
  }

  update(dt, cam, wind, hurry = false) {
    if ((this._seeT -= dt) < 0) { this._seeT = 0.5; if (this._wunsch.length !== this._gefuellt) this._fuelle(); }          // wer nur an die Liste anhängt, bekommt sein Wasser auch
    if (this.eilig) { this._laune(0.4, cam.position.x, cam.position.z); bodenfotosTakt(dt); this.terrain.update(cam.position, 9); this.flora.update(dt, cam, null, wind, 9); this.orte.update(dt, cam, this.flora, 9); this._see(dt, cam, true); this.teilchen.update(dt, cam, this.luft, this.h); return; }      // Rückkehr aus der Tiefe: Es ist noch dunkel vor den Augen, jetzt schnell aufbauen
    if (hurry) this._laune(5, this._start.x, this._start.z); else this._laune(dt, cam.position.x, cam.position.z);           // beim Laden schon das Wetter des Ankunftsorts
    bodenfotosTakt(dt);
    this.terrain.update(cam.position, hurry ? 14 : 2.2);
    /* Fehlt noch Bewuchs und ist Zeit gespart, wächst er schneller nach: weniger Büsche, die erst vor den Füßen auftauchen */
    if (!hurry && this.flora.knapp && zeit.darf('Bewuchs')) { const t = performance.now(); this.flora.update(dt, cam, null, wind, 3.6); zeit.bucht('Bewuchs', Math.max(0, performance.now() - t - 1.8), this.flora.knapp ? 1 : 0.6); } else this.flora.update(dt, cam, null, wind, hurry ? 12 : 1.8);
    this.orte.update(dt, cam, this.flora, hurry ? 14 : 2); this._see(dt, cam, hurry); this.teilchen.update(dt, cam, this.luft, this.h);
  }
  /** Die Unterwasserwelt. Hat die Suche nach ihren Orten rings um die Ankunft Grund geebnet, wird die Karte der Umgebung einmal nachgeführt */
  _see(dt, cam, eilig) { this.meer.update(dt, cam, eilig); if (this._platz && this.meer.nahFertig) { this._platz = false; this.orte.karte.neu(); } }

  leave() { bodenfotosAus(); this.meer.dispose(); this.terrain.dispose(); this.flora.dispose(); this.orte.dispose(); this.teilchen.dispose(); }
}
