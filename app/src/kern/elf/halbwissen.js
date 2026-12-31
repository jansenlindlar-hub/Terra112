// Forscher mit halbem Wissen. Jeder lebt in einer Welt, in der nur manche Ereignisse vorkommen, und lernt dort einen Teil des Geräts ganz genau. Keiner hat je das Ganze gesehen.
// Die Konstrukteurin legt zwei solche Hälften nebeneinander und lässt offen, wie die eine auf die andere wirkt. Erst wenige Versuche am ganzen Gerät von heute legen das fest. Heraus kommt ein Entwurf, den keine der Welten allein enthielt.
import { Spurlerner } from '../neun/spurlerner.js';
import { Deuter, Deutung } from '../selbst/deuten.js';
import { Wissen, anfang } from '../selbst/wissen.js';
import { kanon } from '../selbst/regeln.js';
/** Ein Gerät, von dem man nur diese Ereignisse kennt. vor: Ereignisse, die in dieser Welt schon geschehen sind, bevor die Forschung beginnt */
export const teilwelt = (G, S, vor = []) => ({ k: S.length, runde: (w) => G.runde([...vor, ...w.map((x) => S[x])]).slice(vor.length) });
/** Eine Miniatur erforscht ihre Welt: Sie sieht einer Folge zu, sucht die kleinste Regel dahinter und fragt genau dort nach, wo eine andere ebenso kleine noch möglich wäre. Fertig ist sie, wenn es unter allen Regeln bis zu einer Lage mehr keinen Rivalen gibt */
export function erforsche(G, S, K, { runden = 8, zufall, zustaende = 5, vor = [], laenge = 14 } = {}) {
  const T = teilwelt(G, S, vor), L = new Spurlerner(T.k, { zustaende, vorrat: 400000 }), log = []; L.z = Math.floor(zufall() * 2 ** 31) || 1; let M = null, n = 0, einzig = false; const frag = (w) => { K.zahle(40 + w.length, 'vorführen'); const y = T.runde(w); n++; log.push({ tat: [...vor, ...w.map((x) => S[x])], d: y }); L.zeig(w, y); }; const w0 = []; while (w0.length < laenge) { const x = Math.floor(zufall() * T.k), l = 1 + Math.floor(zufall() * 3); for (let i = 0; i < l && w0.length < laenge; i++) w0.push(x); } frag(w0);
  for (;;) { const vorher = L.konto.n, R = L.klaere({ grenze: 60000 }); K.zahle(L.konto.n - vorher, 'überlegen'); M = R?.M || null; einzig = !!R?.einzig && R.bis > (R.n || 0); if (einzig || n >= runden) break; const v = M ? L.vorspiel({ laenge }) : null; frag(v ? v.w : Array.from({ length: laenge }, () => Math.floor(zufall() * T.k))); } return { S, vor, M: M ? { D: M.D, Y: M.Y.map((y) => +!!y) } : null, n, einzig, log };
}
/** Eine Hälfte als Teil: Ereignisse, die es in jener Welt nicht gab, lassen es unberührt. Das ist eine Annahme, die die Kritikerin prüfen muss */
export const alsHaelfte = (B) => { const n = B.M.D.length, id = Array.from({ length: n }, (_, i) => i), um = B.M.Y[0] ? 1 : 0; return { k: 4, D: id.map((s) => [0, 1, 2, 3].map((x) => { const j = B.S.indexOf(x); return j < 0 ? s : B.M.D[s][j]; })), Y: B.M.Y.map((y) => y ^ um) }; };
/**
 * Der Rat. berichte: Hälften aus verschiedenen Welten · geraet: das ganze Gerät, heute · vorspiel: eine Vorführung daraus
 * Die Regel, nach der die Hälften zusammenwirken, ist niemandem bekannt; sie bleibt offen (deuten.js)
 */
export function konstruiere(berichte, geraet, vorspiel, K, { runden = 5, zufall, E = null } = {}) { const W = new Wissen(), v = anfang(); for (const B of berichte) { if (!B?.M || B.M.D.length < 2 || new Set(B.M.Y).size < 2) continue; const w = kanon(alsHaelfte(B), K); W._zaehlTeil(W.teil(w, 0, 'bericht'), 0, 1); } if (!W.teile.length) return null; /* Alle Regeln sind möglich, keine ist vertraut */ W._plus(W.regeln, '????', 0, 1); W._plus(W.zeigt, '????', 0, 1); const D = new Offen(W, 0, v), o = new Deuter([], { runden, zufall, proben: 40, anteil: 0.8, blind: 1, deutung: D }).loese(geraet, vorspiel, K); return o; }
/** Dieselbe Deutung, nur ist hier keine Regel bekannt: immer offen suchen */
class Offen extends Deutung { suche(R, konto, bis, o) { return super.suche(R, konto, bis, { ...o, offen: true }); } }
