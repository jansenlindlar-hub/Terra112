// Die Fachtafel des Spezialisten: Regeln, die sich aus echten Urteilen ergeben haben, und technische Befunde. Beides steht getrennt.
//
//   Vorliebe   gehört einem Menschen auf diesem Gerät. Sie entsteht nur aus seinen Antworten und wandert nie von selbst zu jemand anderem
//   Technik    stimmt für jeden: Rechenzeit, Verzögerung, was ein Lautsprecher nicht wiedergibt. Die darf auch die Nachtschicht eintragen
//   Widerruf   trägt eine Nummer, die nur steigt. Keine ältere Nachricht, keine alte Sicherung und kein Neustart hebt ihn auf. Wieder zulassen darf nur der Spieler
import { lies, schreibe } from '../fach.js';
export const FACH = 'terra.infinity.gespuer.tafel', FASSUNG = 'XVII.1';
const wahr = Number.isFinite, kurz = (s, n) => String(s ?? '').replace(/[<>]/g, '').slice(0, n), ARTEN = ['vorliebe', 'technik'], STAENDE = ['gilt', 'vermutet', 'widerrufen', 'abgeloest', 'abgelehnt'];
/** Eine Zeile der Tafel, geprüft und begrenzt. Fremdes kommt nur als Zahl oder kurzer Text herein */
export function pruefeRegel(r) {
  if (!r || typeof r !== 'object' || !/^[a-z]{2,20}$/.test(r.k) || !ARTEN.includes(r.art) || !STAENDE.includes(r.stand)) return null; const z = (x, a, b) => (wahr(+x) ? Math.min(b, Math.max(a, +x)) : 0); return { id: kurz(r.id, 40), k: r.k, art: r.art, stand: r.stand, stufe: z(r.stufe, 0, 1), umgebung: kurz(r.umgebung, 30) || '*', ort: kurz(r.ort, 60), geraet: kurz(r.geraet, 60), ausgabe: ['lautsprecher', 'kopfhoerer', 'keine'].includes(r.ausgabe) ? r.ausgabe : 'lautsprecher', fassung: kurz(r.fassung, 12), kosten: { ms: z(r.kosten?.ms, 0, 1000), knoten: z(r.kosten?.knoten, 0, 1000) }, wirkung: { nutzen: z(r.wirkung?.nutzen, -50, 50), streu: z(r.wirkung?.streu, 0, 50), n: z(r.wirkung?.n, 0, 1e5) | 0 }, gegen: kurz(r.gegen, 240), t: z(r.t, 0, 1e14), stempel: z(r.stempel, 0, 1e9), warum: kurz(r.warum, 160), text: kurz(r.text, 240) };
}
export class Tafel {
  constructor() { this.L = []; this.stempel = 0; this.sperren = {}; const { j, woher } = lies(FACH, (q) => this._pruefe(q)); this.woher = woher; if (j) Object.assign(this, j); this._sperre(); }
  static schluessel = (r) => `${r.art}|${r.k}|${r.umgebung}`;
  /** Die geltende Regel: erst für genau diese Umgebung, sonst die allgemeine */
  gilt(k, umgebung = '*', art = 'vorliebe') { const f = (u) => this.L.findLast((r) => r.k === k && r.art === art && r.stand === 'gilt' && r.umgebung === u); return f(umgebung) || (umgebung !== '*' ? f('*') : null) || null; }
  gesperrt(k, umgebung = '*', art = 'vorliebe') { return this.sperren[`${art}|${k}|${umgebung}`] !== undefined; }
  /** Eine Regel vorschlagen. stempel: die Nummer, die der Absender kannte. @returns {object|null} null: ein Widerruf hat Vorrang */
  schreibe(r, { stempel = this.stempel } = {}) {
    const q = pruefeRegel({ stand: 'gilt', umgebung: '*', fassung: FASSUNG, t: Date.now(), id: `r${this.L.length + 1}-${(Date.now() % 1e7).toString(36)}`, ...r }); if (!q) return null; const s = this.sperren[Tafel.schluessel(q)]; if (s !== undefined && !(stempel > s)) return null; if (q.stand === 'gilt') for (const x of this.L) if (x.stand === 'gilt' && Tafel.schluessel(x) === Tafel.schluessel(q)) x.stand = 'abgeloest'; q.stempel = this.stempel; this.L.push(q); if (this.L.length > 200) { const i = this.L.findIndex((x) => x.stand === 'abgeloest'); if (i >= 0) this.L.splice(i, 1); } this.sichere(); return q;
  }
  widerrufe(id, warum = '') { const r = this.L.find((x) => x.id === id); if (!r || r.stand === 'widerrufen') return false; r.stand = 'widerrufen'; r.warum = kurz(warum, 160); r.stempel = ++this.stempel; this.sperren[Tafel.schluessel(r)] = r.stempel; for (const x of this.L) if (x !== r && x.stand === 'gilt' && Tafel.schluessel(x) === Tafel.schluessel(r)) x.stand = 'abgeloest'; this.sichere(); return true; }
  /** Nur der Spieler darf das, mit eigener Hand */
  erlaube(id) { const r = this.L.find((x) => x.id === id); if (!r || r.stand !== 'widerrufen') return false; delete this.sperren[Tafel.schluessel(r)]; for (const x of this.L) if (x.stand === 'gilt' && Tafel.schluessel(x) === Tafel.schluessel(r)) x.stand = 'abgeloest'; r.stand = 'gilt'; r.warum = ''; this.stempel++; this.sichere(); return true; }
  _sperre() { for (const r of this.L) if (r.stand === 'gilt' && this.sperren[Tafel.schluessel(r)] !== undefined) r.stand = 'widerrufen'; }
  zustand() { return { v: 1, stempel: this.stempel, sperren: this.sperren, L: this.L }; }
  sichere() { return (this.gesichert = schreibe(FACH, this.zustand())); }
  _pruefe(j) { if (!j || j.v !== 1 || !Array.isArray(j.L)) return null; const s = {}; for (const [k, v] of Object.entries(j.sperren || {}).slice(0, 300)) if (typeof k === 'string' && k.length < 80 && wahr(v)) s[k] = v; return { stempel: wahr(j.stempel) ? j.stempel : 0, sperren: s, L: j.L.slice(-240).map(pruefeRegel).filter(Boolean) }; }
  /** Fremden Stand dazunehmen. Vorlieben eines anderen Geräts kommen nur als Vermutung herein, Widerrufe gelten von beiden Seiten */
  vereine(j, { eigenes = false } = {}) { const S = this._pruefe(j); if (!S) return 0; let n = 0; for (const [k, s] of Object.entries(S.sperren)) if (!(this.sperren[k] >= s)) this.sperren[k] = s; this.stempel = Math.max(this.stempel, S.stempel); for (const r of S.L) if (!this.L.some((x) => x.id === r.id)) { if (r.art === 'vorliebe' && r.stand === 'gilt' && !eigenes) r.stand = 'vermutet'; this.L.push(r); n++; } this._sperre(); const da = new Set(); for (let i = this.L.length - 1; i >= 0; i--) { const r = this.L[i]; if (r.stand !== 'gilt') continue; const k = Tafel.schluessel(r); if (da.has(k)) r.stand = 'abgeloest'; da.add(k); } this.sichere(); return n; }
  leere(art = null) { this.L = art ? this.L.filter((r) => r.art !== art) : []; if (!art) { this.sperren = {}; } this.sichere(); }
  /** Von dir bestätigt angenehm: Nur das darf in die ruhige Fassung */
  bestaetigt() { return new Set(this.L.filter((r) => r.art === 'vorliebe' && r.stand === 'gilt' && r.wirkung.nutzen > 0).map((r) => r.k)); }
}
/** Worauf es läuft, ohne etwas zu verraten: nur grobe Angaben, sie bleiben auf dem Gerät */
export function geraet() { const u = globalThis.navigator?.userAgent || '', i = /iPhone|iPad/.exec(u)?.[0], v = /OS (\d+)_(\d+)/.exec(u), s = globalThis.screen; return kurz(`${i ? `${i}${v ? `, iOS ${v[1]}.${v[2]}` : ''}` : /Android/.test(u) ? 'Android' : 'Computer'}${s ? `, ${s.width}×${s.height}` : ''}`, 60); }
