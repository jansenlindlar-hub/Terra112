// Ein kleiner Versuch zur Vermutung aus dem Zitat: Genügt eine einzige einfache Beziehung – von, Weg, nach – für vier verschiedene Fragen?
//
// Verglichen wird mit vier getrennten Speichern, die nichts voneinander wissen: einer Tabelle gesehener Fälle, dem ähnlichsten Nachbarn für
// Vorhersage und Handlung, einer Suche von vorn fürs Erfinden. Gezählt wird, was richtig ist, was es kostet und wie viel Platz es braucht.
import { Genesis, band } from '../../app/src/kern/genesis.js';
import { zufall } from '../../app/src/kern/sprache.js';
import { LERN, folge } from './aufgaben.mjs';
import { besteht, nah } from './pruefer.mjs';

const weit = (a, b) => { const A = [].concat(a), B = [].concat(b), n = Math.max(A.length, B.length); let s = 0; for (let i = 0; i < n; i++) s += Math.abs((A[i] ?? 0) - (B[i] ?? 0)) + (A[i] === undefined || B[i] === undefined ? 8 : 0); return s; };
export function bandversuch(saat = 1, { zahl = 60, budget = 4e6 } = {}) {
  const r = zufall(saat * 13 + 5), G = new Genesis({ budget }), Q = folge(LERN, zahl * 2, saat * 1009 + 7, { reihum: true }), O = { faelle: 0, band: { erinnern: [0, 0], vorhersagen: [0, 0], handeln: [0, 0], erfinden: [0, 0], zeichen: 0 }, getrennt: { erinnern: [0, 0], vorhersagen: [0, 0], handeln: [0, 0], erfinden: [0, 0], zeichen: 0 } };
  for (const q of Q) {
    if (O.faelle >= zahl) break; const a = q.aufgabe, B = a.beispiele, H = q.verborgen; const x = G.fuelle(band(B.map((b) => b.ein), null, B.map((b) => b.aus), { typen: a.typen, aus: a.aus })); O.band.erfinden[1] += x.schritte; O.getrennt.erfinden[1] += x.schritte; const gut = !!x.weg && besteht(x.weg, a.typen, H, G.W); O.faelle++; if (gut) { O.band.erfinden[0]++; O.getrennt.erfinden[0]++; } const weg = x.weg; O.band.zeichen += JSON.stringify(weg || B).length; O.getrennt.zeichen += JSON.stringify(B).length * 2 + JSON.stringify(weg || '').length;
    // Erinnern: ein gesehener Fall
    const b = B[Math.floor(r() * B.length)]; if (weg) { const e = G.fuelle(band([b.ein], weg, [b.aus])); O.band.erinnern[1] += e.schritte; if (e.stimmt) O.band.erinnern[0]++; } else O.band.erinnern[0]++; O.getrennt.erinnern[0]++; O.getrennt.erinnern[1] += B.length * 6;
    // Vorhersagen: ein Fall, den noch niemand gesehen hat
    const h = H[Math.floor(r() * H.length)]; if (weg) { const e = G.fuelle(band([h.ein], weg, null)); O.band.vorhersagen[1] += e.schritte; if (nah(h.aus, e.nach[0])) O.band.vorhersagen[0]++; } const N = B.slice().sort((p, s) => weit(p.ein, h.ein) - weit(s.ein, h.ein))[0]; O.getrennt.vorhersagen[1] += B.length * 12; if (nah(h.aus, N.aus)) O.getrennt.vorhersagen[0]++;
    // Handeln: Welche von acht erlaubten Eingaben bewirkt das Gewünschte?
    const W = H.slice(0, 8), ziel = W[Math.floor(r() * W.length)]; if (weg) { const e = G.fuelle(band(null, weg, [ziel.aus]), { handlungen: W.map((w) => w.ein) }); O.band.handeln[1] += e.schritte; if (e.von && W.some((w) => JSON.stringify(w.ein) === JSON.stringify(e.von[0]) && nah(ziel.aus, w.aus))) O.band.handeln[0]++; } const M = W.map((w) => [Math.min(...B.map((p) => weit(p.aus, ziel.aus) + 0.2 * weit(p.ein, w.ein))), w]).sort((p, s) => p[0] - s[0])[0][1]; O.getrennt.handeln[1] += B.length * 8 * 12; if (nah(ziel.aus, M.aus)) O.getrennt.handeln[0]++;
  } return O;
}
