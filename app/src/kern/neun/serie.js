// GENESIS arbeitet an mehreren Aufgaben zugleich. Jede lässt sich anhalten und genau dort fortsetzen. Leichte Aufgaben hören früh auf, ihr Rest kommt aufs Sparkonto, und das Sparkonto geht dorthin, wo der größte Gewinn zu erwarten ist.
// Zwischen verwandten Aufgaben wandern Fragen, keine Lösungen: Eine Folge, die hier einen verborgenen Fehler aufgedeckt hat, wird dort in der eigenen Welt noch einmal gefragt. Die Antwort muss sich jede selbst holen.
import { Konto, Zugang } from './konto.js';
import { Erinnerer } from './erinnerer.js';
import { Fragenwahl, STIL } from './fragen9.js';
import { alsZahl } from './konto.js';
import { ruecklage } from './wege.js';
import { Sparkonto, gewinn, jetzt } from './sparkonto.js';
export class Aufgabe9 {
  /** welt: { k, beispiele, frage } · opt: Einstellungen des Erinnerers (kammer, vor, je) · stil: Art zu fragen */
  constructor(id, welt, { opt = {}, stil = STIL, preis, saat = 1, rollen = true } = {}) { Object.assign(this, { id, opt: { saat, ...opt }, stil, rollen }); this.konto = new Konto(0); this.zg = new Zugang(welt, this.konto, preis ? { preis } : {}); this.e = null; this.m = 0; this.f = 0; this.voll = false; this.post = []; this.fund = []; this.fremd = 0; this.leer = 0; this.buch = []; this.belege = []; }
  get lage() { return { n: this.e?.Z.length || 1, k: this.zg.k, m: this.m, f: this.f, voll: this.voll, h: this.konto.n / 500 }; }
  /** Eine Verwechslung festhalten: zwei Vorgeschichten, die bisher gleich gespeichert waren, und die Fortsetzung, nach der sie verschieden enden */
  _beleg(r, von = null) { if (r?.was === 'teilung') this.belege.push({ u: r.w1, v: r.w2, e: r.e, bei: this.konto.n, von }); }
  _fehler(w, wie) { this.m = 0; this.voll = false; if (w) { this.fund.push({ w, wie, bei: this.konto.n }); } }
  /** So viel mehr darf sie ausgeben. Sie arbeitet, bis der Betrag bis auf die Rücklage verbraucht ist. halt(this): eigene Entscheidung aufzuhören */
  gib(E, halt = null) {
    this.konto.grenze += E; try { this.e ||= new Erinnerer(this.zg, this.opt); this.F ||= new Fragenwahl(this.e, 'eigen', { stil: this.stil, rollen: this.rollen }); for (;;) {
      if (!this.voll) { let s; do { s = this.e.schritt(); if (s.was === 'gegenbeispiel' || s.was === 'riss') { this._fehler(s.w, 'beispiel'); this._beleg(s.r); this.voll = false; } } while (s.was !== 'vollstaendig'); this.voll = true; }
      if (halt?.(this)) break; if (this.konto.rest < ruecklage(this.e) + 2 * this.zg.preis + 60) break; let w = null, von = null; while (this.post.length && w === null) { const p = this.post.shift(); if (this.zg.kennt(p.w) && this.e.lauf(p.w) === this.zg.M.get(p.w)) continue; w = p.w; von = p.von; } if (w === null) w = this.F.naechste(); const alt = this.zg.kennt(w), y = this.zg.f(w, 'kontrolle'), p = this.e.lauf(w); /* Eine schon beantwortete Folge ist keine neue Prüfung. Findet sich lange nichts Neues, ist diese Welt ausgefragt */ if (alt && y === p) { if (++this.leer > 60) break; continue; } this.leer = 0; if (von === null) this.F.ergebnis(y !== p); if (y === p) this.m++; else { this.f++; if (von !== null) this.fremd++; this._fehler(w, von === null ? this.F.zuletzt : `Frage von ${von}`); this.buch.push({ bei: this.konto.n, w, y, sagte: p, von }); this._beleg(this.e.zerlege(w), von); } } } catch (x) { if (!x.leer) throw x; this.grund = x.message; } return this;
  }
  /** Abgabe: nur ein vollständiges Modell, das genug Kontrollfragen in Folge bestanden hat. Das Verkleinern ist aus der Rücklage bezahlt */
  abgabe(mindest = 10) { if (!this.voll || this.m < mindest) return null; try { return (this.fertig = this.e.klein()); } catch (x) { if (!x.leer) throw x; return null; } }
  /** Passt ein fremdes Modell zu den eigenen Beispielen? Anteil der Übereinstimmung, bezahlt je gelesenem Zeichen */
  aehnlich(M) { if (!M) return 0; let g = 0, n = 0; try { for (const b of this.zg.B.slice(0, 24)) { this.konto.zahle(b.w.length, 'verwandt'); let z = 0, y = M.je ? undefined : M.Y[0]; for (const c of b.w) { const x = alsZahl(c); if (M.je) y = M.Y[z][x]; z = M.D[z][x]; if (!M.je) y = M.Y[z]; } g += y === b.y; n++; } } catch (x) { if (!x.leer) throw x; } return n ? g / n : 0; }
}
/**
 * Eine Reihe von Aufgaben mit einem gemeinsamen Vorrat. L: Aufgabe9 in der Reihenfolge ihres Eintreffens · je: Vorrat je Aufgabe · G: gelernte Einschätzung (sparkonto.js)
 * tausch: Fragen an verwandte Aufgaben weitergeben · verwandt(a): Kennung derselben Baureihe oder null
 * impuls: Eine fremde Frage weckt ihren Empfänger sofort. Ohne Impuls liegt sie still in seinem Fach, bis er aus einem anderen Grund an der Reihe ist
 * wie: 'gezielt' (größter erwarteter Gewinn zuerst), 'gleich' (reihum) oder 'selbst': Sie nimmt, was bei einem solchen Vorrat in ihren Übungen am meisten brachte (V, siehe gelernt.js)
 */
export function serie(L, je, G, { genug = 10, tausch = true, gezielt = true, verwandt = null, schritt = 500, runde = 0, impuls = true, wie = 'gezielt', V = null } = {}) {
  if (wie === 'selbst') { const v = [...V].reverse().find((q) => je >= q.ab); wie = v.wie; tausch = v.fragen; }
  const S = new Sparkonto(), Post = new Map(), teile = (a) => { if (!tausch || !verwandt) return; const v = verwandt(a); if (v === null) return; const P = Post.get(v) || Post.set(v, []).get(v); for (const q of a.fund.splice(0)) { if (P.some((p) => p.w === q.w)) continue; P.push({ w: q.w, von: a.id }); for (const b of L) if (b !== a && verwandt(b) === v && b.e) b.post.push({ w: q.w, von: a.id }); } };
  for (const a of L) { if (tausch && verwandt) for (const p of Post.get(verwandt(a)) || []) a.post.push(p); let g = 0; while (g < je && !(a.voll && a.m >= genug && !a.post.length)) { const h = Math.min(schritt, je - g); a.gib(h, gezielt ? (q) => q.m >= genug && !q.post.length : null); g += h; } if (gezielt && je - g > 0) S.einzahlen(je - g, `Aufgabe ${a.id}`, 'früher fertig'); if (gezielt) { const rest = a.konto.rest - (a.e ? ruecklage(a.e) : 0); if (rest > 0) { a.konto.grenze -= rest; S.einzahlen(rest, `Rest ${a.id}`, 'nicht gebraucht'); } } teile(a); }
  if (gezielt && wie === 'gleich') { let i = 0; while (S.stand >= G.happen) { const a = L[i++ % L.length]; a.gib(S.auszahlen(G.happen, a.id)); } return S; }
  if (gezielt) { const w = (a) => (impuls && a.post.length ? 1 : 0) + gewinn(G, a.lage), W = L.map(w), H = Math.max(400, Math.min(G.happen, Math.round(je / 8))); let n = 0;
    /* Zuerst bekommt jede Aufgabe, die noch gar kein vollständiges Modell hat, ein Häppchen, die aussichtsreichsten vorn. Erst danach geht es streng nach erwartetem Gewinn */
    if (runde) for (const i of L.map((_, i) => i).filter((i) => !L[i].voll).sort((a, b) => W[b] - W[a])) for (let q = 0; q < runde && !L[i].voll; q++) { const b = S.auszahlen(G.happen, L[i].id, +W[i].toFixed(4)); if (!(b > 0)) break; L[i].gib(b); teile(L[i]); W[i] = w(L[i]); }
    while (S.stand >= H && n++ < 1e6) { let j = 0; for (let i = 1; i < W.length; i++) if (W[i] > W[j]) j = i; if (!(W[j] > 0)) break; const b = S.auszahlen(H, L[j].id, +W[j].toFixed(4)), f0 = L[j].fund.length; L[j].gib(b); void f0; const vor = L.map((a) => a.post.length); teile(L[j]); W[j] = w(L[j]); for (let i = 0; i < L.length; i++) if (L[i].post.length !== vor[i]) W[i] = w(L[i]); } }
  return S;
}
export { jetzt };
