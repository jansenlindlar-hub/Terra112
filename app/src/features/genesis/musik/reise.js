// Musik für Reisen: über das Land, durch die Luft, hinauf und durchs All.
//
// Jede der vier Lagen hat ihre eigenen Stücke (reise_start.js) für dasselbe aufgenommene Orchester: über dem Boden Holzbläser, Harfe und ein Cello, in der
// Höhe Hörner, Chor und weite Geigen, beim Aufstieg ein einziger langer Anlauf, im All fast nur noch Liegendes. Ein Stück hat Vorspiel, Steigerung und Schluss; danach ist
// ein paar Sekunden Ruhe, dann kommt das nächste. Wechselt die Lage, löst eins das andere ab.
//
// Komponiert ist nur das Gerüst. Wie hoch die Melodie greift, wer sie singt und wo es aufblitzt, sagt das Land (landschaft.js), das man gleich erreicht: Alle paar
// Sekunden schaut die Musik neun Sekunden voraus und lässt, was noch nicht gespielt ist, neu schreiben. Tageslicht wählt die Leiter, der Ort die Tonart, im All der
// Himmelskörper, dem man nahe ist – auf den Bruchteil eines Halbtons genau.

import { Kapelle } from './kapelle.js';
import { LEITERN, toenung } from './stile.js';
import { START } from './reise_start.js';
import { leihe } from './werkbank.js';
import { Zeichenkasten, zeichenVon } from './zeichen.js';

/** So laut im Verhältnis zu allem anderen (Stücke haben −20 LUFS; auf einer Tour ist Musik die Hauptsache, darum mehr als in der Welt von GENESIS); die Kamera blickt so viele Sekunden voraus; so weit schaut die Musik voraus (s); so oft schreibt sie neu (s) */
const LAUT = 0.8, BLICK = 4.5, SICHT = 9, NEU = 3;
/** Sekunden Ruhe zwischen zwei Stücken, wenn das erste ganz verklungen ist (das dauert fünf); so lange muss eine neue Lage bestehen, bis die Musik ihr folgt; so lange klingt das alte Stück noch in das neue hinein */
const RUHE = [0.5, 3.5], SICHER = 2, HINUEBER = 6;
/** Fällt eine Schwelle in diese Ruhe, gehört sie ihr so viele Sekunden allein. Am Ende einer Tour beginnt so kein Stück mehr, das gleich wieder aufhört */
const ALLEIN = 5;
/** Über Grund: Ab hier ist es Luft, darunter wieder Land (m) */
const LUFT = [230, 170];
/** Sonnenhöhe → Leiter: am Tag hell, nach Sonnenuntergang dunkler */
const leiter = (alt) => (alt > 14 ? 'lydisch' : alt > 2 ? 'ionisch' : alt > -7 ? 'dorisch' : 'aeolisch');
const mod = (a, n) => ((a % n) + n) % n;

export class Reise {
  /** @param {object} o { ctx, ziel: AudioNode, zufall: 0…1, stuecke: eigene Sammlung (Prüfungen) } */
  constructor({ ctx, ziel, zufall = Math.random, stuecke = START }) { this.c = ctx; this.ziel = ziel; this.r = zufall; this.S = stuecke; this.an = false; this.v = 0.9; this.ort_ = 0; this.nr = 0; this.t = 0; this._frisch(); }
  _frisch() { this.lage = null; this.unsicher = 0; this.u = 0; this.pause = 0; this.war = null; this.w = []; this.f = []; this.ton = null; this.hoehe = null; this.seit = null; this.wartet = 0; }
  _leihe() { if (this.leihe) return; this.leihe = leihe(this.c); this.kapelle = new Kapelle({ ctx: this.c, ziel: this.ziel, bank: this.leihe.bank }); this.kapelle.laut(LAUT * this.v); this.kasten = new Zeichenkasten({ bank: this.leihe.bank, tonart: () => ({ grund: this.stimmung?.grund ?? this.grund ?? 0, farbe: toenung(LEITERN[this.skala || 'ionisch']) }) }); this.kasten.lege(zeichenVon('reise')); }

  /** Sind die Aufnahmen zu haben? Ohne Streicher und Harfe beginnt hier nichts, und die Werkbank geht gleich wieder zurück. @returns {Promise<boolean>} */
  async bereit(geduld = 8000) { this._leihe(); let u; const spaet = new Promise((r) => { u = setTimeout(r, geduld, null); }), L = await Promise.race([Promise.all([['harfe', 62], ['streicher', 62], ['streicher', 45]].map(([i, m]) => this.leihe.bank.ton(i, m).catch(() => null))), spaet]); clearTimeout(u); const da = !!L?.every((G) => G?.echt); if (!da && !this.an) this._ab(); return da; }

  /** Der Ort bestimmt die Tonart und welche Stücke er hat. x: 0…1 */
  ort(x) { this.ort_ = x; this.grund = mod(4 + Math.floor(x * 12), 12); this.nr = 0; }
  laut(v) { this.v = v; this.kapelle?.laut(LAUT * v); }
  start(ein = 6) { clearTimeout(this.uhr); this._leihe(); if (this.an) return; this.an = true; this.ein = ein; this._frisch(); this.kapelle.laut(LAUT * this.v); }
  /** Hört auf. aus: Ausklingen (s). War eben erst eine Schwelle, ist man angekommen, und das bekommt seinen Akkord */
  halt(aus = 8) { if (!this.an) return; this.an = false; if (aus >= 4 && this.t - (this.schwelleT ?? -99) < 8) this._geste('ankunft', 1); this.kapelle.halt(aus); clearTimeout(this.uhr); this.uhr = setTimeout(() => this._ab(), aus * 1000 + 9000); }
  _ab() { this.kapelle?.ende(); const L = this.leihe; this.kapelle = this.leihe = this.kasten = null; if (L) setTimeout(() => L.zurueck(), 1500); }

  /** Eine Schwelle der Reise: ein neuer Abschnitt, die Umlaufbahn, das Ende. v: Stärke, 0.3 ist üblich */
  schwelle(v = 0.3) { if (!this.an) return; this.schwelleT = this.t; if (this.seit !== null && !this.kapelle.jetzt) this.wartet = this.t + ALLEIN; this._geste('schwelle', v / 0.3); }
  /** Spielt ein Zeichen in der Tonart des Augenblicks. Was nicht gleich bereitliegt, kommt zu spät und bleibt weg */
  async _geste(art, v) { const c = this.c, t0 = c.currentTime, Z = await this.kasten?.hol(art); if (!Z || c.state !== 'running' || c.currentTime - t0 > 0.8) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = Z.b; s.playbackRate.value = 2 ** ((this.stimmung?.fein || 0) / 12); g.gain.value = 0.7 * v * this.v; s.connect(g); g.connect(this.ziel); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); }

  /**
   * In jedem Bild. s: { sunAlt: Sonnenhöhe (Grad), height: m über Grund, breath: 0…1|null, ton: Hertz des Himmelskörpers|null (dann ist man im All),
   *   sample: (Sekunden voraus) → { rel: 0…1, kind, pan }|null; null: gerade ist kein Land unter einem }
   */
  takt(dt, s) {
    if (!this.an) return; this.t += dt; if ((this.u += dt) < 0.25) return; const d = this.u; this.u = 0; const K = this.kapelle, A = K.jetzt; this._lage(s, d); this._stimme(s, A); if (A?.laeuft && s.breath !== null && s.breath !== undefined) A.B.atem(s.breath);
    if (!A) { if (this.war) { this.war = null; this.pause = RUHE[0] + (RUHE[1] - RUHE[0]) * this.r(); } if ((this.pause -= d) <= 0 && this.t >= this.wartet) this._beginne(s); return; } this.war = A; if (A.laeuft) this.kasten.takt(d);
    if (this.neu && (A.laeuft || this.t - this.seit > 12)) { this._beginne(s); return; } if (A.laeuft && s.sample) this._schau(A, s);
  }

  /** Land, Luft, Aufstieg oder All? Eine neue Lage gilt erst, wenn sie ein paar Sekunden bleibt */
  _lage(s, d) {
    const h = s.height ?? 0, vor = this.hoehe ?? h; this.hoehe = h; let l = this.lage; if (s.ton) l = 'all'; else if (s.sample) l = h > LUFT[l === 'land' || !l ? 0 : 1] ? 'luft' : 'land'; else if (h > vor * 1.002) l = 'auf'; else if (h < vor * 0.998) l = 'luft'; l ||= 'luft';
    if (l === this.lage) { this.unsicher = 0; return; } if (this.lage && (this.unsicher += d) < SICHER) return; this.neu = !!this.lage; this.lage = l; this.unsicher = 0;
  }
  /** Im All gibt der Himmelskörper den Grundton, sonst der Ort. Kommt man zu einem anderen, gleitet das ganze Orchester mit (spiele.js: treibe) */
  _stimme(s, A) {
    const ton = this.lage === 'all' ? s.ton || this.ton : null; this.skala = ton ? 'lydisch' : leiter(s.sunAlt ?? 20); const m = ton ? 69 + 12 * Math.log2(ton / 440) : this.grund ?? 4, g = Math.round(m); this.stimmung = { grund: mod(g, 12), fein: ton ? m - g : 0 }; if (ton === this.ton) return; this.ton = ton;
    if (A?.laeuft && ton && !this.neu) { const h = mod(m - A.g.g + 6, 12) - 6, hoch = Math.round(h); A.treibe({ hoch, fein: h - hoch }); }
  }

  /** Das nächste Stück dieser Lage. Jeder Ort hat seine Reihenfolge; keins kommt gleich noch einmal */
  _waehle() {
    const L = this.S.filter((q) => q.g.ge === `reise_${this.lage}`), hell = ['aeolisch', 'dorisch', 'ionisch', 'lydisch'], i = hell.indexOf(this.skala); let K = []; for (let w = 0; w < 4 && !K.length; w++) K = L.filter((q) => Math.abs(hell.indexOf(q.g.m) - i) <= w); const frisch = K.filter((q) => !(this.zuletzt ||= []).includes(q.id)); if (frisch.length) K = frisch; if (!K.length) return null;
    const q = K[mod(Math.floor(this.ort_ * 997) + this.nr++, K.length)]; this.zuletzt = [q.id, ...this.zuletzt].slice(0, 3); return q;
  }
  _beginne(s) {
    const q = this._waehle(), wechsel = this.neu; this.neu = false; this.seit = this.t; if (!q) { this.pause = 30; return; } this.w = []; this.f = []; this.bis = 0; this.alt = -99; const { grund, fein } = this.stimmung; if (s.sample) this._sieh(s, 0.8, SICHT);
    this.kapelle.spiele(q, { grund, ein: this.ein ?? (wechsel ? 3 : 2), ueber: HINUEBER, trieb: { fein }, land: { w: this.w, f: this.f } }); this.ein = null;
  }

  /** Schaut so weit voraus, wie gleich gespielt wird, höchstens vier Stellen auf einmal, denn jeder Blick kostet das Land ein paar Abfragen. verzug: So lange dauert es noch, bis das Stück beginnt */
  _sieh(s, verzug, bis) { for (let i = 0; i < 4 && this.bis < bis; i++, this.bis += 1) { const q = s.sample(BLICK + verzug + this.bis); if (q) this.w.push([this.bis, q.rel, q.kind, q.pan || 0]); } }
  /** Während ein Stück läuft: weiterschauen, und alle paar Sekunden schreiben, was kommt */
  _schau(A, s) {
    const t = A.t; this.bis = Math.max(this.bis, Math.floor(t)); this._sieh(s, -t, t + SICHT); if (t - this.alt < NEU || this.schreibt || !A.P?.phrasen) return; this.alt = t;
    // Wer die nächste Phrase singt, entscheidet, worüber man in ihren ersten Sekunden fliegt. Einmal entschieden, bleibt es dabei
    for (const [x, a] of A.P.phrasen) { if (a > this.bis - 1.5 || this.f.some((q) => q[0] === x)) continue; const Z = {}; for (const [w, , art] of this.w) if (w >= a - 1 && w < a + 7) Z[art] = (Z[art] || 0) + 1; const [art] = Object.keys(Z).sort((p, q) => Z[q] - Z[p]); if (art) { this.f.push([x, art]); this.f.sort((p, q) => p[0] - q[0]); } }
    this.schreibt = A.schreibe({ w: this.w, f: this.f }).catch(() => false).finally(() => { this.schreibt = null; });
  }
}
