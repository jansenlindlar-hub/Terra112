// Eine Lernsitzung ohne Oberfläche: vorführen, nachfragen, fertig. Läuft im Browser und in Node gleich, deshalb lässt sie sich prüfen.
// Erfahrung heißt hier: die Formen früherer Regeln, ohne Namen und ohne Entscheidung. Jedes Fach hat seine eigene Tafel; die eigene zählt dreifach, denn ein gemeinsamer Vorrat ließ neue Fächer verhungern (GENESIS IX, dritter Prüfteil).
import { Spurlerner, gleich } from '../../../../kern/neun/spurlerner.js';
import { kleinst } from '../../../../kern/neun/geraet9.js';
import { artVon } from '../../../../kern/neun/eigenvorrat.js';
/** Alle bekannten Formen als Vorrat: { Form: Gewicht } */
export function formen(stand, bereich) { const F = {}; for (const [b, T] of Object.entries(stand.tafeln)) for (const [f, n] of Object.entries(T)) if (n > 0) F[f] = (F[f] || 0) + (b === bereich ? 3 : 1); return Object.keys(F).length ? F : null; }
/** Dazu die Formen von der gemeinsamen Tafel: was GENESIS nachts an TERRAs eigenen Geräten gesehen hat. Eigene Erfahrung mit dir wiegt weiter mehr */
export function mitNacht(F, nacht) { if (!nacht || !Object.keys(nacht).length) return F; const aus = { ...(F || {}) }; for (const [f, g] of Object.entries(nacht)) aus[f] = (aus[f] || 0) + 6 * g; return aus; }
const pause = () => new Promise((ja) => (globalThis.requestAnimationFrame ? requestAnimationFrame(() => ja()) : setTimeout(ja, 0)));
export class Sitzung {
  /** scheibe: so viele Schritte am Stück, danach darf der Bildschirm zeichnen */
  constructor(k, { formen: F = null, scheibe = 160000, runden = 24 } = {}) { this.k = k; this.F = F; this.scheibe = scheibe; this.runden = runden; this.log = []; this._neu(); }
  _neu() { this.L = new Spurlerner(this.k, { formen: this.F, vorrat: this.scheibe }); this.einig = 0; }
  get regel() { return this.L.beste; }
  /** Bis zu wie vielen Lagen ist gerechnet, dass keine andere Regel zu allem Gesehenen passt? 0: noch nicht einzig */
  get einzigBis() { const R = this.L.R; return R?.einzig ? R.bis : 0; }
  get moeglich() { const R = this.L.R; return R?.einzig && !R.rivalen.length ? 1 : new Set([this.L.beste, ...this.L.H, ...(R?.rivalen || [])]).size; }
  get fragen() { return this.log.filter((e) => e.art === 'frage').length; }
  async zeig(tat, d) { this.log.push({ art: 'vor', tat: [...tat], d: [...d] }); this.L.zeig(tat, d); return this.denke(); }
  /** Überlegen in Scheiben, jederzeit abbrechbar. Sagt, ob eine Regel gefunden ist und ob sie alle sparsamen Möglichkeiten durchgesehen hat */
  async denke() { this.halt = false; let r = 0; for (; r < this.runden && !this.halt; r++) { this.L.ueberlege(); if (!this.L.leer || this.L.H.length >= this.L.merke) break; await pause(); } if (!this.halt) { await pause(); this.L.klaere(); } return { gefunden: !!this.L.beste, moeglich: this.L.H.length, erschoepft: this.L.leer, abgebrochen: this.halt }; }
  frage() { return (this.offen = this.L.frage()); }
  async antworte(w, y, sagte = null) { const vorher = this.L.H.length, einig = !!this.offen?.einig; this.log.push({ art: 'frage', w: [...w], y, einig, ...(sagte ? { sagte: [...sagte] } : {}) }); const weg = this.L.antworte(w, y); this.einig = einig && !weg ? this.einig + 1 : 0; const r = await this.denke(); return { ...r, ausgeschlossen: weg, vorher }; }
  /** Zwei Proben hintereinander, bei denen alle Vermutungen dasselbe sagten und es stimmte: Dann gibt sie die Regel ab. Bewiesen ist sie damit nicht, sie heißt „gelernt“, nicht „sicher“ */
  get fertig() { return this.einig >= 2; }
  /** Die letzte Antwort zurücknehmen: von vorn aus dem Protokoll, ohne sie */
  async zurueck() { const L = this.log.slice(0, -1); this.log = []; this._neu(); for (const e of L) { this.log.push(e); if (e.art === 'vor') this.L.zeig(e.tat, e.d); else this.L.antworte(e.w, e.y); } return this.denke(); }
  worte(namen) { return this.L.worte((x) => namen[x]); }
  /** Die gelernte Maschine ohne doppelte Lagen; offene Stellen gelten als „nein“ */
  get maschine() { const h = this.regel; return h ? kleinst({ k: this.k, D: h.D, Y: h.Y.map((y) => (y ? 1 : 0)) }) : null; }
  get form() { const M = this.maschine; return M && M.D.length > 1 ? JSON.stringify(artVon(M.D)) : null; }
}
/** Regel aufnehmen: sie selbst und eine Stimme für ihre Form auf der Tafel ihres Fachs */
export function nimm(stand, bereich, S, namen, zeit) { const M = S.maschine, r = { id: `${zeit}`, bereich, zeit, k: S.k, D: M.D, Y: M.Y, form: S.form, fragen: S.fragen, worte: S.worte(namen), log: S.log }; for (const q of stand.regeln) if (q.bereich === bereich) q.aktiv = false; r.aktiv = true; stand.regeln.push(r); if (r.form) { const T = (stand.tafeln[bereich] ||= {}); T[r.form] = (T[r.form] || 0) + 1; } return r; }
/** Zurücknehmen: Auch die Stimme auf der Tafel verschwindet, sonst lebte die Regel als Vorurteil weiter. Ins Archiv kommt sie trotzdem */
export function widerrufe(stand, id, zeit) { const i = stand.regeln.findIndex((r) => r.id === id); if (i < 0) return null; const [r] = stand.regeln.splice(i, 1), T = stand.tafeln[r.bereich]; if (T?.[r.form]) { T[r.form]--; if (T[r.form] <= 0) delete T[r.form]; } (stand.archiv ||= []).push({ ...r, aktiv: false, widerrufen: zeit }); if (stand.archiv.length > 200) stand.voll = true; return r; }
/** Hätte sie ohne Erfahrung mehr fragen müssen? Dieselbe Vorführung, dieselbe Regel als Gegenüber, einmal ohne die Tafeln. Rechnet nur nach, fragt niemanden */
export async function nachgerechnet(r, stand) { const wahr = (w) => { let z = 0; for (const x of w) z = r.D[z][x]; return r.Y[z]; }, vor = r.log.filter((e) => e.art === 'vor'), O = {}; const andere = { tafeln: JSON.parse(JSON.stringify(stand.tafeln)) }; if (andere.tafeln[r.bereich]?.[r.form]) andere.tafeln[r.bereich][r.form]--; for (const [n, F] of [['ohne', null], ['mit', formen(andere, r.bereich)]]) { const S = new Sitzung(r.k, { formen: F }); for (const e of vor) await S.zeig(e.tat, e.d); let q = 0, da = null; for (; q <= 20; q++) { if (S.regel && gleich({ D: S.regel.D, Y: S.regel.Y.map((y) => y ?? 0) }, r, r.k)) { da = q; break; } const f = S.frage(); if (!f) break; await S.antworte(f.w, wahr(f.w)); } O[n] = da; } return O; }
