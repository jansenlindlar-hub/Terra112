// Der Sammler: sieht überall hin, wo etwas erfunden wird, und legt es in die Bibliothek – alles unter demselben Dach, egal ob es aus
// der Werkstatt, der Tiefe, dem Atelier, vom Komponisten, aus der Bauhütte oder vom Spielerfinder kommt. Er wartet auf Ereignisse und
// arbeitet in Pausen; das Einordnen geschieht im Faden der Bibliothek.

import { LIB } from '../evolve/lang.js';
import { lebende } from '../evolve/erinnerung.js';
import { lies } from '../evolve/spielwiese.js';
import { ortAlsText } from '../evolve/orte.js';
import { spielname } from '../features/genesis/spiele/spielwort.js';
import { kennung } from './arten.js';

const einzeln = (L) => (Array.isArray(L) ? L.filter((x) => x && typeof x === 'object') : []);
/** Die anderen Funktionen, auf denen diese baut – sonst wäre sie eines Tages nicht mehr zu verstehen */
function gebraucht(d, lib) { const M = new Map(), geh = (x) => { for (const q of x.nodes) if (q[0] >= LIB && !M.has(q[0]) && M.size < 24) { const y = lib.get(q[0]); if (y) { M.set(q[0], [q[0], y.t, y.rt, y.nodes, y.w || 0]); geh(y); } } }; geh(d); return M.size ? { mit: [...M.values()] } : {}; }
export class Sammler {
  /** @param {object} o { app, evo, spiel } */
  constructor({ evo, spiel = null }) { this.evo = evo; this.bib = evo.bib; this.spiel = spiel; this.da = new Set(); this.klang = null; }
  /** Beginnt zu sammeln (nach evo.start). Was mitgeliefert wird und was frühere Fassungen hinterlassen haben, kommt in kleinen Schritten dazu; ist noch gar nichts da, gleich nach dem Start */
  beginne({ ruhe = 12000 } = {}) {
    const { evo } = this; evo.on('unten', (d) => this.unten(d)); evo.on('atelier', (d) => this.atelier(d)); evo.on('epoche', () => this.rundgang()); this.uhr = setInterval(() => this.rundgang(), 60000); this.uhr?.unref?.();
    const v = setInterval(() => this.vorlagen().catch(() => {}), 300000); v?.unref?.(); this.bib.open().catch(() => {}).then(() => { this.vorlagen().catch(() => {}); const t = setTimeout(() => this.jetzt(), this.bib.zahl.werke ? ruhe : Math.min(ruhe, 2500)); t?.unref?.(); }); return this;
  }
  /** Räumt sofort ein, was noch fehlt (die Seite der Bibliothek ruft das, wenn sie leer ist). @returns {Promise<void>} */
  jetzt() { return (this._raeumt ||= this._bestand().catch((e) => console.info('[genesis] Bibliothek', e?.message || e)).finally(() => { this._raeumt = null; })); }
  async _bestand() {
    const atme = () => new Promise((r) => setTimeout(r, 60)), w = this.evo.world; await this.bib.pflege(); await atme(); this.atelier(this.evo.atelier || (await import('../evolve/atelier_start.js')).default); await atme();
    { const L = []; for (const x of lebende(w, () => 5)) { L.push(x); if (L.length >= 32) { await this.bib.werke(L.splice(0)); await atme(); } } if (L.length) await this.bib.werke(L); } await atme(); this.unten(this.evo.unten); await atme(); this._neu('ort', this.evo.world.orte.filter((o) => o.text || o.E).map((o) => ({ i: o.id, n: o.name, v: o.von, e: o.e, q: o.note, d: ortAlsText(o) }))); await atme(); this.rundgang(); await atme(); const g = (await this.bib.hole('sonst', 'gesammelt')) || {}; if (!g.musik) { const { START } = await import('../features/genesis/musik/musik_start.js'); await this.bib.dazu('stueck', START.map((s) => this._stueck(s))); await this.bib.lege('sonst', 'gesammelt', { ...g, musik: 1 }); }
  }
  /** Nur, was in dieser Sitzung noch nicht dort war */
  _neu(art, L) { const N = L.filter((e) => { const k = `${art}/${e.i}`; if (this.da.has(k)) return false; this.da.add(k); return true; }); return N.length ? this.bib.dazu(art, N).catch(() => { for (const e of N) this.da.delete(`${art}/${e.i}`); return 0; }) : Promise.resolve(0); }

  /** Was die Familie der Tiefe zuletzt beschlossen hat: Häuser, Szenen, Verworfene, Weisen */
  unten(d) {
    if (!d) return; const ohne = ({ name, von, ...g }) => (void name, void von, g); this._neu('haus', (Array.isArray(d.haus) ? d.haus : []).flatMap((P, e) => einzeln(P).map((x) => ({ i: kennung(ohne(x)), n: x.name || undefined, v: x.von, d: { g: ohne(x), ebene: e } })))); this._neu('szene', einzeln(d.szenen).filter((s) => s.id).map((s) => ({ i: String(s.id), n: s.n || s.name, v: s.von, d: s })));
    this._neu('jaeger', Object.entries(d.wesen || {}).flatMap(([als, P]) => einzeln(P).filter((x) => x.id && x.p).map((x) => ({ i: String(x.id), n: x.name, v: x.von, d: { als, p: x.p } })))); this._neu('weise', (Array.isArray(d.weisen) ? d.weisen : []).filter(Array.isArray).map((L) => ({ i: kennung(L), d: { L } })));
  }
  /** Wesen und Kleider aus dem Atelier. Was dort schon ein Herz hat, hat es auch hier */
  atelier(d) { for (const [art, L] of [['wesen', einzeln(d?.figuren)], ['kleid', einzeln(d?.kleider)]]) this._neu(art, L.filter((x) => x.id && x.plan).map((x) => ({ i: x.id, n: x.name, v: x.von, e: x.e, d: { plan: x.plan } }))).then(() => { for (const x of L) if (x.herz > 0 && !this.da.has(`herz/${x.id}`)) { this.da.add(`herz/${x.id}`); this.bib.herz(art, x.id, 1).catch(() => {}); } }); }
  /** Selbst geschriebene Funktionen, fertige Bauten, erfundene Spiele */
  rundgang() {
    const { lib } = this.evo.world, S = this.spiel; if (lib?.defs) this._neu('funktion', [...lib.defs.values()].filter((d) => d.name && !d.leih).map((d) => ({ i: `${d.name}-${kennung(d.nodes).slice(0, 6)}`, n: d.name, v: d.from, e: d.epoch, d: { n: d.name, t: d.t, r: d.rt, q: d.nodes, ...(d.w ? { w: d.w } : {}), ...gebraucht(d, lib), text: lies(d, lib).slice(0, 1200) } })));
    this._neu('bau', einzeln(S?.bauh?.s?.L).filter((b) => b.f >= 1 && !b.ab && b.g).map((b) => ({ i: kennung(b.g), n: b.n, v: b.von, q: b.lob ? 9 : 6, d: { g: b.g, u: b.was, w: b.w === 'o' ? 'oben' : 'unten' } }))).then(() => { for (const b of einzeln(S?.bauh?.s?.L)) if (b.lob && b.f >= 1 && !this.da.has(`lob/${b.i}`)) { this.da.add(`lob/${b.i}`); this.bib.herz('bau', kennung(b.g), 1).catch(() => {}); } });
    this._neu('spiel', Object.values(S?.platz?.merk?.platz || {}).map((p) => p?.spiel).filter((q) => q?.g?.dinge?.length).map((q) => { let n; try { n = { de: spielname(q.g, 'de'), en: spielname(q.g, 'en') }; } catch { n = undefined; } return { i: kennung(q.g), n, q: q.n, d: { g: q.g, u: q.g.dinge[0].k } }; }));
  }

  /** Früheres als Vorlage: Bauten für den Rat der Bauhütte, Spiele für den Spielerfinder. Gemochtes öfter; beide prüfen selbst, was sie davon brauchen */
  async vorlagen() { const S = this.spiel; if (!S) return; const [b, s] = await Promise.all([this.bib.zufall('bau', 12), this.bib.zufall('spiel', 6)]); if (S.bauh) S.bauh.frueher = b.map((e) => e.d.g); if (S.platz) S.platz.frueher = s.map((e) => e.d.g); }
  _stueck(s) { return { i: s.id, n: s.name, q: (s.note || 0) * 10, t: s.wann || 0, d: s }; }
  /** Das Lager für den Komponisten (musik/komponist.js): Er bekommt eine gute Auswahl zurück, nicht alles – die Sammlung darf ja endlos wachsen */
  lager() { return { hol: async () => { const L = await this.bib.auswahl('stueck', 480), k = this.klang?.komponist; this.lieb = L.filter((e) => e.herz); setTimeout(() => { for (const e of this.lieb) if (k && k.herzen[e.i] === undefined) k.herz(e.i, e.herz); }, 0); return L.map((e) => ({ ...e.d, id: e.i })); }, leg: async (s) => { await this._neu('stueck', [{ ...this._stueck(s), t: Date.now() }]); await this.gedaechtnis(); } }; }
  /** Was der Komponist sich merkt (Herzen, Geschmack, wie oft etwas lief) */
  async gedaechtnis() { const k = this.klang?.komponist; if (k) await this.bib.lege('sonst', 'komponist', k.stand()); }
  /** Beim Betreten der Welt: die Angaben für new OwnSound(…) */
  async fuerKlang() { const stand = await Promise.race([this.bib.hole('sonst', 'komponist'), new Promise((r) => setTimeout(() => r(null), 600))]); return { lager: this.lager(), stand }; }
}
