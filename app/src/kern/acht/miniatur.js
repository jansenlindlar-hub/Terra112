// Eine Miniatur: ihr eigener, eingefrorener Wissensstand (nur lesbar) und das Lesegerät für die gemeinsame Tafel, das für alle Generationen dasselbe ist.
// Wege: erst passende gemeinsame Regeln unverändert, dann ihre kleinste Korrektur, dann die eigene Suche. Welche davon erlaubt sind und in welcher Reihenfolge, bestimmt der Aufrufer.
import { Tafelkopf } from '../sieben/tafeln.js';
import { FUELL } from '../sechs/lex/lex.js';
import { kurztext } from '../sechs/lex/sprechen.js';
import { alsSchritt, bestimme, einsetzen, eins, form, konto, korrigiere, rechne, stimmt, unterscheide } from './anpassen.js';
import { baue } from './bauer.js';
import { streu } from './regelwerk.js';
const js = JSON.stringify, worte = (lex, t) => new Set(lex.zerlege(t || '').filter((w) => w.zahl === undefined && w.text === undefined && !w.form && !FUELL.has(w.g) && !FUELL.has(w.w)).map((w) => w.g));
export class Miniatur {
  /** privat: JSON-Text des Lernstands. Er wird nie verändert; pruefzahl belegt das */
  constructor({ id, name, fach = null, privat, lex, grund, saat = 1, wahl = {} }) { Object.assign(this, { id, name, fach, privat, lex, grund, saat, wahl }); this.pruefzahl = streu(privat); this.bytes = privat.length; this.kopf = null; }
  unveraendert() { return streu(this.privat) === this.pruefzahl; }
  _kopf() { return (this.kopf ||= new Tafelkopf({ lex: this.lex, grund: this.grund, saat: this.saat, zustand: JSON.parse(this.privat), wahl: { ...(this.wahl || {}) } })); }
  schlaf() { this.kopf = null; }
  /** Eigene Suche des eingefrorenen Kerns. Danach ist er wieder wie vorher */
  sucht(text, B, { grenze = 30000, mess = null, fragen = 3 } = {}) { const K = this._kopf(); let R = K.loese(text, B.map((b) => ({ ...b })), { grenze }), n = 0; while (R.art === 'frage' && n < fragen && mess) { const y = mess(R.frage.x); n++; if (y === undefined) break; R = K.antworte(R, y, { grenze }); } const p = R.p ? K.loeseAuf(R.p) : null, a = { p, versuche: R.versuche, fragen: n, treu: R.p && R.E ? K.treu(R) : 0, inWorten: R.p ? kurztext(R.p, { werkzeuge: K.wz }) : null }; this.kopf = null; return a; }
  /** Einen fehlenden Rechenschritt von unten bauen. Bausteine und Preise kommen von der gemeinsamen Tafel; ohne sie gelten die Elementarpreise */
  baut(B, { mess = null, fragen = 3, versuche = 4e5, speicher = 100000, makros = [], preise = undefined, zahlen = [] } = {}) { if (B.some((b) => b.x.some((v) => typeof v === 'string') || typeof b.y === 'string')) return { p: null, versuche: 0, fragen: 0, grund: 'Texte baut sie nicht' }; const r = baue(B, { mess, fragen, versuche, speicher, makros, zahlen, nach: 99, ...(preise ? { preise } : {}) }); return { p: r.P ? alsSchritt(r.P, B[0].x.length) : null, P: r.P, versuche: r.gebaut, spuren: r.spuren, fragen: r.fragen, F: r.F, B: r.B, uebrig: r.n, beweis: r.beweis, preis: r.preis }; }
  /** Welche Regeln könnten passen? Erst Form, dann gemeinsame Wörter mit dem Auftrag. Kostet nur den Blick ins Verzeichnis */
  passende(werk, text, B, { fach = this.fach, stand = null } = {}) { const W = worte(this.lex, text); return werk.verzeichnis().map((f) => (stand === null ? f : werk.aktuell(f.regel, stand))).filter((f) => f && form(f.inhalt, B)).map((f) => { const V = worte(this.lex, `${f.name} ${f.text}`), g = [...W].filter((w) => V.has(w)).length; return { f, nah: g / Math.max(1, Math.min(W.size, V.size)), fach: f.bereich.includes(fach) ? 1 : 0 }; }).sort((a, b) => b.fach - a.fach || b.nah - a.nah || a.f.seit - b.f.seit); }
  /**
   * Eine Regel am eigenen Fall prüfen. mess: erlaubte Messung (gezählt). @returns { art: 'passt' | 'angepasst' | 'gilt nicht', p, g, S, fragen, B, L }
   * Bleiben mehrere Möglichkeiten übrig, sucht sie die kürzeste Eingabe, an der sie sich widersprechen, und fragt genau danach
   */
  probiere(f, B0, { mess = null, fragen = 4, k = konto(3e5), aendern = true, zweifel = true } = {}) {
    const I = f.inhalt, B = B0.map((b) => ({ x: b.x, y: b.y })), F = []; let L = bestimme(I, B, k).map((g) => ({ art: 'passt', g, p: einsetzen(I, g ?? undefined) })), art = L.length ? 'passt' : 'angepasst', n = 0; const kern = I.kern ? einsetzen(I, I.offen.vorgabe) : I.p; const neu = () => (aendern ? korrigiere(kern, B, k).L.map((e) => ({ ...e, art: 'angepasst', eingriff: e.art })) : []); if (!L.length) L = neu();
    while (mess && n < fragen && L.length) {
      let u = unterscheide(L.map((l) => l.p), B, k); if (!u && zweifel && L[0].art === 'passt' && L.length === 1 && !F.length) { const a = korrigiere(L[0].p, B, k).L; u = a.length ? unterscheide([L[0].p, ...a.map((e) => e.p)], B, k) : null; /* Alle sind sich einig: Sie zweifelt trotzdem einmal und prüft gegen kleine Abwandlungen */ }
      if (!u) break; const y = mess(u.x); n++; if (y === undefined) break; F.push({ x: u.x, y, sagt: u.sagt.map((v) => v ?? null) }); B.push({ x: u.x, y }); L = L.filter((l) => stimmt(l.p, B, k)); if (!L.length) { L = bestimme(I, B, k).map((g) => ({ art: 'passt', g, p: einsetzen(I, g ?? undefined) })); art = L.length ? 'passt' : 'angepasst'; if (!L.length) L = neu(); }
    }
    const b = L[0]; return b ? { ...b, art: b.art, L: L.length, F, B, k, eindeutig: L.length === 1 } : { art: 'gilt nicht', F, B, k, L: 0, gegen: B.find((q) => !eins(rechne(kern, q.x, k), q.y)) || null }; void art;
  }
}
export { konto };
void js;
