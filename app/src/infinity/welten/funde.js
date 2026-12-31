// Funde aus den Welten: was vorgeschlagen, geprüft, übernommen, abgelehnt oder zurückgenommen wurde.
//
//   Vorschlag   kommt aus einer Tochterwelt und gilt nirgends
//   Gegenprobe  Die Mutter prüft auf frischen Abwandlungen, die keine Tochter gesehen hat, mit denselben Würfeln für alte und neue Fassung
//   Gilt        Erst dann handeln Bewohner danach. Jeder Fund lässt sich einzeln abschalten und zurücknehmen
//   Widerruf    trägt eine Nummer, die nur steigt. Eine ältere Nachricht, eine alte Sicherung oder eine verspätete Tochter kann ihn nicht aufheben

import { lies, schreibe } from '../fach.js';
import { bus } from '../../core/events.js';
import { GRUND, Konto } from './suche.js';
import { name, versuch } from './forschung.js';
import { abwandeln, merkwuerfel, pruefeFassung, zahlen } from './versuche.js';

const FACH = 'terra.infinity.funde', wahr = Number.isFinite;
export const REGEL = Object.freeze({ faelle: 12, mehr: 2, schaden: 1 });

export class Funde {
  constructor(app) { this.app = app; this.L = []; this.stempel = 0; this.sperren = {}; this.aus = null; this.P = new Map(); this._lies(); }
  /**
   * Eine Aufgabe der Mutterwelt anmelden. Rätsel: { plan, vorrat: Schritte, die ein Bewohner je Versuch hat }.
   * Anderes bringt eigene Prüfungen mit: { grund, lies(U) → geprüfte Fassung, name(U), probe(U, saat) → { alt, neu, n, schaden, gut } }
   */
  aufgabe(k, o) { this.P.set(k, o); for (const f of this.L) if (f.k === k && o.lies) f.U = o.lies(f.U); }
  _name(k, U) { const A = this.P.get(k); return A?.name ? A.name(U) : name(U); }
  _lesen(k, U) { const A = this.P.get(k); return A?.lies ? A.lies(U) : k === 'lager' ? zahlen(pruefeFassung(U)) : U; }
  /** Die Fassung, nach der an dieser Stelle gerade gehandelt wird */
  fassung(k) { const f = this.gilt(k); return f ? f.U : this.P.get(k)?.grund || GRUND; }
  gilt(k) { for (let i = this.L.length - 1; i >= 0; i--) { const f = this.L[i]; if (f.k === k && f.stand === 'gilt' && f.id !== this.aus) return f; } return null; }
  /** @returns {{ alt, neu, n, schaden, geholfen }} */
  gegenprobe(k, U, saat) { const A = this.P.get(k); if (!A) return null; if (A.probe) return A.probe(U, saat); const r = merkwuerfel(saat), K = new Konto(1e9); let alt = 0, neu = 0, schaden = 0, geholfen = 0; for (let i = 0; i < REGEL.faelle; i++) { const Q = abwandeln(A.plan, r), s = 1 + Math.floor(r() * 1e9), a = versuch(Q, GRUND, s, K, A.vorrat).geloest, b = versuch(Q, U, s, K, A.vorrat).geloest; alt += a; neu += b; if (a && !b) schaden++; if (b && !a) geholfen++; } return { alt, neu, n: REGEL.faelle, schaden, geholfen, kosten: Math.round(1e9 - K.rest) }; }
  /** Nachricht einer Tochter. Prüft, entscheidet, merkt sich beides */
  vorschlag(W, g) {
    const k = W.akte.stelle || 'lager', U = this._lesen(k, g.U), n = this._name(k, U), t = Number(g.t) || Date.now(); if (this.sperren[`${k}|${n}`] !== undefined && !(g.stempel > this.sperren[`${k}|${n}`])) { bus.emit('funde:gesperrt', { k, n }); return null; } if (this.L.some((f) => f.k === k && this._name(k, f.U) === n && f.stand === 'gilt')) return null; const p = this.gegenprobe(k, U, (t % 1e9) | 1), ja = !!p && (p.gut !== undefined ? p.gut : p.neu - p.alt >= REGEL.mehr && p.schaden <= REGEL.schaden), f = { id: `f${this.L.length + 1}-${(t % 1e6).toString(36)}`, k, U, von: W.i, art: g.art, kosten: g.kosten | 0, kontrolle: g.kontrolle, sieger: g.sieger, probe: p, stand: ja ? 'gilt' : 'abgelehnt', t }; if (ja) for (const x of this.L) if (x.k === k && x.stand === 'gilt') x.stand = 'abgeloest'; this.L.push(f); if (this.L.length > 60) this.L.splice(0, 10); this.sichere(); bus.emit(ja ? 'funde:gilt' : 'funde:abgelehnt', { fund: f }); return f;
  }
  widerrufe(id) { const f = this.L.find((x) => x.id === id); if (!f || f.stand !== 'gilt') return false; f.stand = 'widerrufen'; f.stempel = ++this.stempel; this.sperren[`${f.k}|${this._name(f.k, f.U)}`] = f.stempel; this.sichere(); bus.emit('funde:widerrufen', { fund: f }); return true; }
  /** Von Hand wieder zulassen: Das darf nur der Spieler, keine Nachricht */
  erlaube(id) { const f = this.L.find((x) => x.id === id); if (!f || f.stand !== 'widerrufen') return false; delete this.sperren[`${f.k}|${this._name(f.k, f.U)}`]; for (const x of this.L) if (x.k === f.k && x.stand === 'gilt') x.stand = 'abgeloest'; f.stand = 'gilt'; this.sichere(); bus.emit('funde:gilt', { fund: f }); return true; }
  zustand() { return { v: 1, stempel: this.stempel, sperren: this.sperren, L: this.L }; }
  sichere() { return schreibe(FACH, this.zustand()); }
  /** Einen fremden oder älteren Stand dazunehmen: Funde kommen dazu, Widerrufe von hier und dort gelten beide */
  vereine(j) { const S = this._pruefe(j); if (!S) return 0; let n = 0; for (const [k, s] of Object.entries(S.sperren)) if (!(this.sperren[k] >= s)) this.sperren[k] = s; this.stempel = Math.max(this.stempel, S.stempel); for (const f of S.L) if (!this.L.some((x) => x.id === f.id)) { this.L.push(f); n++; } for (const f of this.L) if (f.stand === 'gilt' && this.sperren[`${f.k}|${this._name(f.k, f.U)}`] !== undefined) f.stand = 'widerrufen'; const da = new Set(); for (let i = this.L.length - 1; i >= 0; i--) { const f = this.L[i]; if (f.stand !== 'gilt') continue; if (da.has(f.k)) f.stand = 'abgeloest'; da.add(f.k); } this.sichere(); return n; }
  _pruefe(j) { if (!j || j.v !== 1 || !Array.isArray(j.L)) return null; const s = {}; for (const [k, v] of Object.entries(j.sperren || {}).slice(0, 200)) if (typeof k === 'string' && k.length < 300 && wahr(v)) s[k] = v; return { stempel: wahr(j.stempel) ? j.stempel : 0, sperren: s, L: j.L.slice(0, 80).filter((f) => f && typeof f.id === 'string' && f.id.length < 40 && typeof f.k === 'string' && f.k.length < 20 && ['gilt', 'abgelehnt', 'widerrufen', 'abgeloest'].includes(f.stand)).map((f) => ({ ...f, U: this._lesen(f.k, f.U) })) }; }
  _lies() { try { const { j: S, woher } = lies(FACH, (q) => this._pruefe(q)); this.woher = woher; if (S) { this.L = S.L; this.stempel = S.stempel; this.sperren = S.sperren; for (const f of this.L) if (f.stand === 'gilt' && this.sperren[`${f.k}|${this._name(f.k, f.U)}`] !== undefined) f.stand = 'widerrufen'; } } catch { /* leer */ } }
}
