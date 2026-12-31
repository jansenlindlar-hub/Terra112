// Versteht, was jemand in die Beispielfelder tippt: Zahl, mehrere Zahlen, Text; mehrere Eingaben trennt ein senkrechter Strich. Deutsche und englische Schreibweise von Kommazahlen.
const ZAHL = /^[+-]?(\d+([.,]\d+)?|[.,]\d+)(e[+-]?\d+)?$/i, alsZahl = (s) => Number(s.replace(',', '.'));
export function wert(roh) {
  const s = String(roh ?? '').trim(); if (!s) return null; if (/^".*"$|^„.*[“”]$/.test(s)) return { t: 'text', v: s.slice(1, -1) }; if (ZAHL.test(s)) return { t: 'zahl', v: alsZahl(s) }; if (/^(ja|wahr|nein|falsch)$/i.test(s)) return { t: 'wahr', v: /^(ja|wahr)$/i.test(s) };
  const innen = s.replace(/^[[(]|[\])]$/g, '').trim(), semi = innen.split(/\s*;\s*/); if (semi.length > 1 && semi.every((x) => ZAHL.test(x))) return { t: 'folge', v: semi.map(alsZahl) }; const leer = innen.split(/\s+/); if (leer.length > 1 && leer.every((x) => ZAHL.test(x.replace(/[,;]$/, '')))) return { t: 'folge', v: leer.map((x) => alsZahl(x.replace(/[,;]$/, ''))) };
  const komma = innen.split(/\s*,\s*/); if (komma.length > 1 && komma.every((x) => /^[+-]?\d+(\.\d+)?$/.test(x)) && (komma.length > 2 || /,\s/.test(innen) || /^[[(]/.test(s))) return { t: 'folge', v: komma.map(Number) }; return { t: 'text', v: s };
}
export const eingaben = (roh) => String(roh ?? '').split('|').map(wert);
/** @returns {{ X, Y, tol, arten } | { fehler }} */
export function beispiele(Z) {
  const L = Z.map(([a, b]) => [eingaben(a), wert(b)]).filter(([a, b]) => b && a.every(Boolean)); if (L.length < 4) return { fehler: 'Bitte mindestens vier vollständige Beispiele, besser acht. Je mehr, desto sicherer ist die Prüfung.' };
  const art = (L_) => new Set(L_).size, n = L[0][0].length; if (L.some(([a]) => a.length !== n)) return { fehler: 'Jedes Beispiel braucht gleich viele Eingaben.' }; const T = Array.from({ length: n }, (_, i) => { const t = L.map(([a]) => a[i].t); if (art(t) === 1) return t[0]; if (t.every((x) => x === 'zahl' || x === 'folge')) { for (const [a] of L) if (a[i].t === 'zahl') a[i] = { t: 'folge', v: [a[i].v] }; return 'folge'; } for (const [a] of L) a[i] = { t: 'text', v: String(a[i].v) }; return 'text'; });
  let y = L.map(([, b]) => b); if (art(y.map((b) => b.t)) > 1) y = y.map((b) => ({ t: 'text', v: String(b.v) })); const Y = y.map((b) => b.v), num = Y.filter((v) => typeof v === 'number'), st = Math.max(0, ...num.map((v) => (String(v).split('.')[1] || '').length)); return { X: L.map(([a]) => a), Y, tol: { abs: num.length ? Math.max(0.6 * 10 ** -st * (st ? 1 : 0.02), 1e-9) : 0, rel: num.length && st ? 0.004 : 0 }, arten: T };
}
