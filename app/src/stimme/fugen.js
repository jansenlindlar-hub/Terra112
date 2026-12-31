// Zusammengesetzte Wörter richtig vorlesen: „Flusspferde“ ist Fluss und Pferde, nicht „Flusspf-erde“. Hier wird die Fuge gesucht; jeder Teil wird für sich gelesen (laute.js) und
// wieder zusammengesetzt: Der erste trägt den Hauptdruck, die übrigen einen leichteren.
//
// Die Teile stammen aus der freien Wortliste github.com/enz/german-wordlist (CC0): wie oft ein Wort dort als erster und als letzter Teil vorkommt (tools/stimme/leser/teile.py).

let T = null;
export function teileSetzen(text) { T = new Map(String(text).split(' ').map((z) => [z.slice(0, -2), [Number(z.at(-2)), Number(z.at(-1))]])); return T.size; }
export const teileDa = () => !!T;
export const teileHolen = (base) => fetch(new URL('teile.txt', base)).then((r) => (r.ok ? r.text() : Promise.reject(new Error('fehlt')))).then(teileSetzen).catch(() => 0);
const FUGE = ['s', 'es', 'n', 'en'], VOR = ['ver', 'be', 'ent', 'er', 'zer', 'ge', 'miss', 'un', 'an', 'ab', 'auf', 'aus', 'ein', 'vor', 'zu', 'um', 'bei', 'nach', 'mit', 'her', 'hin'], IMMERS = /(ling|heit|keit|ung|schaft|tum|ion|tät)s$/;
/** Partizipien mit trennbarer Vorsilbe (zugeschlagen, weggelaufen) haben ihre Fuge an anderer Stelle; die liest das Netz richtig */
const PARTIZIP = /^(ab|an|auf|aus|bei|ein|her|hin|los|mit|nach|vor|zu|um|durch|fest|frei|heran|heraus|hinaus|herein|hinein|herunter|hinunter|vorbei|zurück|zusammen)ge.{3,}(t|en|te|ten|ter|tes|tem|ene|ener|enes|enen)$/;
function erster(a) { const q = T.get(a); if (q?.[0]) return q[0]; for (const f of FUGE) if (a.length - f.length >= 3 && a.endsWith(f)) { const r = T.get(a.slice(0, -f.length)); if (r?.[0]) return r[0] - 0.5; } return 0; }
/** Letzter Teil, auch verkleinert oder weiblich: Pferd-chen, Taucher-in */
function letzter(b) { const q = T.get(b)?.[1]; if (q) return q; for (const [e, um] of [['chen', 1], ['lein', 1], ['innen'], ['in']]) if (b.endsWith(e) && b.length - e.length > 3) { const st = b.slice(0, -e.length), k = T.get(st) || (um && T.get(st.replace(/ä(?=[^aeiouäöü]*$)/, 'a').replace(/ö(?=[^aeiouäöü]*$)/, 'o').replace(/ü(?=[^aeiouäöü]*$)/, 'u'))); if (k?.[1]) return k[1] - 0.5; } return 0; }
const ENDE = new Set('wochen monats jahres kriegs lebens tages satz spiel kapitel saison schul quartals jahrhundert strassen straßen'.split(' '));
/** @returns {string[]} die Teile eines kleingeschriebenen Wortes, oder nur es selbst */
export function teile(w, tief = 3) {
  if (!T || w.length < (w.startsWith('öl') ? 5 : 7) || PARTIZIP.test(w)) return [w]; let best = null, bs = 0; const L = w.length;
  for (let i = w.startsWith('öl') ? 2 : 3; i < L - 2; i++) {
    const a = w.slice(0, i), b = w.slice(i), va = erster(a); if (va < 0.5 || (i === 3 && va < 4) || VOR.includes(a)) continue; if (a.endsWith('s') && !IMMERS.test(a) && T.get(a.slice(0, -1))?.[0] && T.get(`s${b}`)?.[1] > 2) continue;
    if (b === 'ende' && !ENDE.has(a)) continue; const hb = letzter(b), B = tief > 1 && b.length > 6 ? teile(b, tief - 1) : [b]; if (!hb && B.length < 2) continue; if (b.length === 3 && hb < 5) continue;
    let s = B.length > 1 && !(hb > 3) ? (va + B.reduce((x, y, k) => x + (k === B.length - 1 ? letzter(y) : erster(y)), 0)) / (B.length + 1) - 0.55 * B.length - (B.some((y) => y.length < 4) || a.length < 5 ? 0.5 : 0) : (va + hb) / 2 - 0.3; s -= i === 3 ? 0.9 : i === 4 ? 0.3 : 0; s -= b.length < 5 ? 0.3 : 0; if (s > bs) { bs = s; best = hb > 3 ? [a, b] : [a, ...B]; }
  }
  if (!best || bs < 1.4) return [w]; const q = T.get(w); if (q && q[0] + q[1] > 8 && bs < 5) return [w]; return best;
}
const SELBST = /[aeiouyɑɐɔəɛɜɪʊøœʏæ]/, HART = new Set([...'ptkfsʃxçmnŋlrɾ']), ALS_ENDE = { weg: 'vˈeːk', wege: 'vˈeːɡə', weges: 'vˈeːɡəs', wegen: 'vˈeːɡən' };
/** Setzt die Lautschriften der Teile zusammen. P: [Lautschrift, …], W: die Teile dazu */
export function fuege(P, W = []) {
  let o = ''; P.forEach((p, k) => {
    let s = k && ALS_ENDE[W[k]] ? ALS_ENDE[W[k]] : p; if (!k) { if (!s.includes('ˈ')) { s = s.replace('ˌ', ''); const i = s.search(SELBST); if (i >= 0) s = `${s.slice(0, i)}ˈ${s.slice(i)}`; } o = s; return; }
    s = s.replace(/ˌ/g, '').replace(/ˈ/g, 'ˌ'); if (!s.includes('ˌ')) { const i = [...s].findIndex((c) => SELBST.test(c) && c !== 'ə'); if (i >= 0) s = `${[...s].slice(0, i).join('')}ˌ${[...s].slice(i).join('')}`; }
    if (o.endsWith('t') && s.startsWith('ts')) o = o.slice(0, -1); else if (HART.has(s[0]) && o.endsWith(s[0]) && !(s[0] === 't' && s[1] === 's')) s = s.slice(1); o += s;
  }); return o;
}
