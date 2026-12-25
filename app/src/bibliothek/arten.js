// Was in der Bibliothek steht, und woran man es erkennt. Ein Eintrag ist immer gleich gebaut, egal ob Pflanze, Ort oder Lied:
//
//   { a: Art, i: Kennung (eindeutig in seiner Art), t: wann (Millisekunden), n: Name, v: von wem, e: Epoche, q: Güte 0…10, d: der Inhalt }
//
// Neue Arten brauchen keine Anmeldung; wer etwas Neues sammeln will (Spiele, Rätsel …), legt es einfach unter eigenem Namen ab.

import { checksum } from '../evolve/memory.js';

/** Die bekannten Arten in der Reihenfolge, in der sie gezeigt werden */
export const ARTEN = ['werk', 'ort', 'wesen', 'kleid', 'stueck', 'bau', 'spiel', 'haus', 'szene', 'jaeger', 'funktion'];
export const GROESSTER = 200000;                                                              // Zeichen, die ein einzelner Eintrag höchstens haben darf

const zahl = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; }, wort = (x, n) => String(x ?? '').replace(/[<>\u0000-\u001f]/g, '').slice(0, n);
export const ART = /^[a-z]{2,12}$/, KENNUNG = /^[\w./:~-]{1,64}$/;
/** Namen, mit denen ein Objekt beim Umwandeln Unfug treiben könnte */
const BOESE = /^(?:toString|valueOf|toJSON|constructor|__proto__|prototype)$/, VERDACHT = /"(?:toString|valueOf|toJSON|constructor|__proto__|prototype)"|\\u00/;
/** Liest JSON, das von außen kommt. @returns {*} undefined, wenn es keines ist */
export function lies(text) { try { return VERDACHT.test(text) ? JSON.parse(text, (k, v) => (BOESE.test(k) ? undefined : v)) : JSON.parse(text); } catch { return undefined; } }

/** Bringt einen Eintrag in Form. @returns {object|null} null: unbrauchbar. Ob der Inhalt etwas taugt, prüft, wer ihn benutzt */
export function pruefe(x) {
  if (!x || typeof x !== 'object' || !ART.test(x.a) || !KENNUNG.test(x.i) || !x.d || typeof x.d !== 'object') return null;
  const e = { a: x.a, i: x.i, t: Math.round(zahl(x.t, 0, 9e15, 0)), d: x.d }; if (x.n && typeof x.n === 'object') { const de = wort(x.n.de ?? x.n.en, 80), en = wort(x.n.en ?? x.n.de, 80); if (de) e.n = de === en ? de : { de, en }; } else if (x.n) e.n = wort(x.n, 80); if (x.v) e.v = wort(x.v, 24); if (x.e) e.e = zahl(x.e, 0, 1e9, 0) | 0; const q = zahl(x.q, 0, 10, 0); if (q) e.q = Number(q.toFixed(2)); return e;
}
/** Kennung aus dem Inhalt: Gleiches bekommt dieselbe */
export const kennung = (d) => checksum(JSON.stringify(d)).slice(0, 14);

/** 53 Bit aus Art und Kennung: So viel genügt, um unter Millionen Einträgen zu wissen, ob es einen schon gibt */
export function schluessel(a, i) { const s = `${a}/${i}`; let x = 0xdeadbeef, y = 0x41c6ce57; for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); x = Math.imul(x ^ c, 2654435761); y = Math.imul(y ^ c, 1597334677); } x = Math.imul(x ^ (x >>> 16), 2246822507) ^ Math.imul(y ^ (y >>> 13), 3266489909); y = Math.imul(y ^ (y >>> 16), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909); return 4294967296 * (2097151 & y) + (x >>> 0); }

const grob = (x) => Math.sign(x) * Math.round(Math.log1p(Math.abs(x) * 8) * 2.5);
/** Wie sieht es ungefähr aus? Zwei Einträge mit derselben Zahl unterscheidet kaum jemand; nur solche dürfen gehen, wenn der Platz ausgeht */
export function aehnlich(e) {
  let h = 2166136261, n = 0; const zu = (s) => { for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619); h = Math.imul(h ^ 124, 16777619); }, geh = (x, k, tief) => { if (n > 64 || tief > 5) return; if (typeof x === 'number') { if (Number.isFinite(x)) { n++; zu(String(grob(x))); } } else if (typeof x === 'string') { if (!/^(?:id|i|h|n|name|von|v|text|wann|t|s|seed)$/.test(k) && x.length < 24) zu(x); } else if (Array.isArray(x)) for (const y of x) geh(y, k, tief + 1); else if (x && typeof x === 'object') for (const y of Object.keys(x)) if (!/^(?:id|h|name|von|wann|eltern|s|seed)$/.test(y)) { zu(y); geh(x[y], y, tief + 1); } };
  zu(e.a); if (Array.isArray(e.d.f) && e.d.f.length > 3) { zu(String(e.i).split('/')[0]); geh(e.d.f, 'f', 0); } else geh(e.d, 'd', 0); return h >>> 0;
}
/** Unterart, für Auswahl und Anzeige: bei Werken der Bereich, bei Kleidern die Art, bei Musik das Genre … */
export function unterart(e) { const d = e.d, u = e.a === 'werk' ? e.i.split('/')[0] : e.a === 'kleid' ? d.plan?.art : e.a === 'stueck' ? d.genre || d.g?.ge : e.a === 'ort' ? (Array.isArray(d.genre) ? d.genre[0] : d.genre?.a) : e.a === 'jaeger' ? d.als : d.u; return typeof u === 'string' && /^[\w-]{1,16}$/.test(u) ? u : ''; }

/** Wie nah sind sich zwei Einträge derselben Art? 0 fremd … 1 gleich. Aus den Messwerten, sonst aus dem Aufbau */
export function naehe(a, b) {
  const x = a.d.f, y = b.d.f; if (Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.length) { let s = 0; for (let i = 0; i < x.length; i++) { const p = grob(x[i]) - grob(y[i]); s += Math.min(9, p * p); } return Math.exp(-s / x.length / 1.6); }
  const M = (d) => { const S = new Set(), geh = (v, k, t) => { if (S.size > 160 || t > 6) return; if (typeof v === 'number') S.add(`${k}${grob(v)}`); else if (typeof v === 'string') { if (v.length < 24) S.add(`${k}:${v}`); } else if (v && typeof v === 'object') for (const q of Object.keys(v)) geh(v[q], `${k}.${q}`, t + 1); }; geh(d, '', 0); return S; }, p = M(a.d), q = M(b.d); let n = 0; for (const s of p) if (q.has(s)) n++; return p.size && q.size ? n / Math.max(p.size, q.size) : 0;
}
