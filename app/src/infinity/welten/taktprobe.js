// Probe „Die verpasste Fähre“: Ein Tor öffnet und schließt nach einem Takt, den niemand erklärt. Wer losgeht, wenn es gerade offen ist, steht oft davor, wenn es zu ist.
//
//   Folge      nur 0 und 1 je Takt. Woher sie kommt, erfährt die Lernende nicht
//   Regel      ein kleines Programm: aus Vergangenem die Zukunft. Bausteine sind allgemein: ein Echo mit Abstand a, zwei Echos mit „oder“ / „und“, Abstände zwischen Öffnungen fortschreiben. Gesucht wird nach Größe
//   Gegenprobe Tut sich etwas nur, wenn vorher jemand auf eine Platte trat, ist kein Takt am Werk. Auf einer Kopie bleibt man einmal weg und sieht nach
//   Übertragen dasselbe Suchverfahren auf Helligkeit und Lautheit. Fast gleiche Fälle, in denen es falsch wäre, gehören dazu

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Wie sich ein Tor verhält. art: gleich, zwei, wechsel, wachsend, ausloeser, zufall. f(t, tritte): offen? */
export function tor(art, r) {
  const g = (a, b) => a + Math.floor(r() * (b - a + 1)); if (art === 'gleich') { const p = g(5, 11), o = g(1, 2), f = g(0, p - 1); return { art, f: (t) => (t + f) % p < o }; }
  if (art === 'zwei') { const p = g(4, 6), q = p + g(2, 4), f = g(0, p - 1), h = g(0, q - 1); return { art, f: (t) => (t + f) % p === 0 || (t + h) % q === 0 }; }
  if (art === 'wechsel') { const a = g(3, 5), b = a + g(2, 5), p = a + b, f = g(0, p - 1); return { art, f: (t) => { const u = (t + f) % p; return u === 0 || u === a; } }; }
  if (art === 'wachsend') { const a = g(3, 5), T = []; let t = g(0, 3), d = a; while (t < 400) { T.push(t); t += d; d += 1; if (d > a + 7) d = a; } const S = new Set(T); return { art, f: (x) => S.has(x) }; }
  if (art === 'ausloeser') { const k = g(3, 5); return { art, k, f: (t, tritte) => !!tritte && tritte.has(t - k) }; }
  const S = new Set(); for (let t = 0; t < 400; t++) if (r() < 0.2) S.add(t); return { art: 'zufall', f: (t) => S.has(t) };
}
/** Wer regelmäßig vorbeikommt, tritt regelmäßig auf die Platte: So sieht auch ein Auslöser wie ein Takt aus */
export const gewohnheit = (r, n = 400) => { const p = 6 + Math.floor(r() * 4), f = Math.floor(r() * p), S = new Set(); for (let t = f; t < n; t += p) S.add(t); return S; };

/** Vorhersage: Ist es zur Zeit T offen, wenn man bis einschließlich jetzt alles gesehen hat? null: weiß nicht */
export function sage(R, s, jetzt, T) {
  const e = (a) => { const q = T - a; return q >= 0 && q <= jetzt ? s[q] : null; }; if (R[0] === 'jetzt') return s[jetzt]; if (R[0] === 'echo') return e(R[1]); if (R[0] === 'oder' || R[0] === 'und') { const x = e(R[1]), y = e(R[2]); if (x === null || y === null) return null; return R[0] === 'oder' ? x || y : x && y; }
  // Abstände: die letzten Öffnungen fortschreiben. 'wie vor n': der Abstand, der n Öffnungen zurückliegt; 'plus': letzter Abstand und sein Zuwachs
  const O = []; for (let t = jetzt; t >= 0 && O.length < 8; t--) if (s[t] && !(t > 0 && s[t - 1])) O.unshift(t); if (O.length < 4) return null; const D = O.slice(1).map((t, i) => t - O[i]); let t = O[O.length - 1]; const L = [...D]; for (let k = 0; k < 40 && t < T; k++) { const n = L.length, d = R[0] === 'abstand' ? L[n - R[1]] : 2 * L[n - 1] - L[n - 2]; if (!(d > 0)) return null; t += d; L.push(d); } return t === T;
}
/** Alle Regeln der Größe nach. Kosten einer Prüfung: eine Vorhersage je geprüftem Zeitpunkt */
export function* regeln(k, weit) { yield ['jetzt']; for (let a = k; a <= weit; a++) yield ['echo', a]; for (const n of [1, 2, 3]) yield ['abstand', n]; yield ['plus']; for (let a = k; a <= weit; a++) for (let b = a + 1; b <= weit; b++) { yield ['oder', a, b]; yield ['und', a, b]; } }
/**
 * Sucht die kleinste Regel, die das Gesehene k Takte voraus trifft. s: Folge bis jetzt. @returns {{ R, treffer, geprueft, kosten }}
 * Geprüft wird nur an dem, was damals schon bekannt war; die ersten Takte dienen als Vorlauf
 * selten: Öffnungen sind selten. Zählt jeder Takt gleich viel, gewinnt leicht eine Regel, die fast immer „zu“ sagt. Mit selten zählt jede verpasste oder erfundene Öffnung
 */
export function finde(s, k, { vorrat = 6000, weit = 24, gut = 0.97, selten = true } = {}) {
  const n = s.length; let kosten = 0, geprueft = 0, best = { R: ['jetzt'], treffer: 0 }; for (const R of regeln(k, Math.min(weit, n >> 1))) { let a = 0, m = 0, f = 0; const ab = Math.max(weit >> 1, k); for (let T = ab + k; T < n; T++) { if (selten && !s[T] && m > 24 && (T & 1)) continue; const p = sage(R, s, T - k, T); kosten++; m++; if (p !== null && !!p === !!s[T]) a++; else if (s[T] || p) f++; if (selten && f > 2 && a / m < 0.75) break; } geprueft++; const offen = s.slice(ab + k).filter(Boolean).length || 1, w = selten ? 1 - f / (2 * offen) : a / Math.max(1, m); if (w > best.treffer + 1e-9) best = { R, treffer: w }; if (best.treffer >= gut || kosten >= vorrat) break; } return { ...best, geprueft, kosten };
}
/** Wann losgehen? Der früheste Augenblick ab jetzt, zu dem es nach der Regel in k Takten offen ist. null: nicht zu sagen */
export function losgehen(R, s, k, frist = 30) { const jetzt = s.length - 1; if (R[0] === 'jetzt') return s[jetzt] ? 0 : null; for (let w = 0; w < frist; w++) { const p = sage(R, s, jetzt, jetzt + w + k); if (p) return w; } return null; }

/**
 * Ein Versuch: Jemand sieht H Takte zu, geht dann los und braucht k Takte bis zum Tor; am Tor wartet er höchstens G Takte. @returns {{ da, wartet }}
 * R: Regel oder null (enthält sich und wartet einfach am Tor, bis es aufgeht)
 */
export function gang(T, R, k, H, tritte = null, G = 3) { const s = Array.from({ length: H }, (_, t) => (T.f(t, tritte) ? 1 : 0)); let los = null, t = H - 1; for (let w = 0; w < 40 && los === null; w++) { const d = R ? losgehen(R, s, k) : 0; if (d === 0) { los = t; break; } t++; s.push(T.f(t, tritte) ? 1 : 0); } if (los === null) return { da: false, wartet: 40, los: null }; for (let g = 0; g <= G; g++) if (T.f(los + k + g, tritte)) return { da: g === 0, wartet: g, los }; return { da: false, wartet: G, los }; }

/** Kommt es vom Takt oder von einem Tritt? Auf einer Kopie bleibt einmal alles gleich, nur niemand tritt auf die Platte. @returns {'takt'|'tritt'} */
export function gegenversuch(T, tritte, von, n) { let mit = 0, ohne = 0; const leer = new Set([...tritte].filter((t) => t < von)); for (let t = von; t < von + n; t++) { mit += T.f(t, tritte) ? 1 : 0; ohne += T.f(t, leer) ? 1 : 0; } return ohne < 0.5 * mit ? 'tritt' : 'takt'; }

/** Dasselbe Verfahren für Bild und Ton: eine Reihe von Messwerten wird an ihrer Mitte in 0 und 1 geteilt */
export function alsFolge(W) { const S = [...W].sort((a, b) => a - b), lo = S[Math.floor(S.length * 0.1)], hi = S[Math.floor(S.length * 0.98)], g = (lo + hi) / 2; return Array.from(W, (v) => (v > g ? 1 : 0)); }
export const taktname = (R) => R.join('.');
export function taktInWorten(R, l = 'de') { const d = l === 'de'; if (R[0] === 'jetzt') return d ? 'geht los, wenn es jetzt offen ist' : 'sets off when it is open now'; if (R[0] === 'echo') return d ? `was vor ${R[1]} Takten war, kommt wieder` : `what was ${R[1]} beats ago comes again`; if (R[0] === 'oder' || R[0] === 'und') return d ? `was vor ${R[1]} ${R[0] === 'oder' ? 'oder' : 'und auch'} vor ${R[2]} Takten war, kommt wieder` : `what was ${R[1]} ${R[0] === 'oder' ? 'or' : 'and also'} ${R[2]} beats ago comes again`; if (R[0] === 'plus') return d ? 'die Abstände wachsen jedes Mal gleich weiter' : 'the gaps keep growing by the same step'; return d ? (R[1] === 1 ? 'der letzte Abstand wiederholt sich' : `der Abstand von vor ${R[1]} Öffnungen wiederholt sich`) : R[1] === 1 ? 'the last gap repeats' : `the gap from ${R[1]} openings ago repeats`; }
export function pruefeTakt(R) { if (!Array.isArray(R)) return ['jetzt']; const z = (x) => klemm(Math.round(Number(x) || 1), 1, 60); if (R[0] === 'echo') return ['echo', z(R[1])]; if (R[0] === 'oder' || R[0] === 'und') return [R[0], z(R[1]), z(R[2])]; if (R[0] === 'abstand') return ['abstand', klemm(z(R[1]), 1, 3)]; return R[0] === 'plus' ? ['plus'] : ['jetzt']; }
