// Nachweis zu einer gezeigten Regel: was du vorgemacht hast, was sie vorhersagte, wo du sie korrigiert hast und was daraus wurde. Und der Rückweg: dieselbe Spur noch einmal lernen.
import { BEREICHE, erklaere, kurz, lauf } from './bereiche.js';
import { alsSchloss } from './einsatz.js';
import { Sitzung } from './sitzung.js';
import { folge, istRegel, schalter, sichereNachweis, tabelleVon } from '../nachweis.js';
import { unterschied } from '../../../../kern/neun/geraet9.js';
import { artVon } from '../../../../kern/neun/eigenvorrat.js';
const daneben = (e) => (e.sagte || []).map((y, i) => (i && !!y !== !!e.y[i] ? i : -1)).filter((i) => i > 0);
export async function regelInhalt(r) {
  const B = BEREICHE[r.bereich], K = (x) => kurz(r.bereich, x), vor = r.log.filter((e) => e.art === 'vor'), R = r.log.filter((e) => e.art === 'frage'), mit = R.some((e) => e.sagte), F = R.flatMap((e, n) => daneben(e).map((i) => [String(n + 1), e.w.slice(0, i).map(K).join(' '), e.sagte[i] ? B.tut : 'nichts', e.y[i] ? B.tut : 'nichts'])), schloss = r.bereich === 'welt' ? alsSchloss(r) : null;
  return { titel: `${B.name}: eine Regel, die GENESIS sich hat zeigen lassen`, vorspann: ['Vorgemacht und korrigiert hast du. Die Regel dahinter hat GENESIS selbst gefunden. Das Lernverfahren wurde programmiert.', `Ein oranges Kästchen heißt: Danach gilt „${B.tut}“. Gestrichelt: Dort hatte sie etwas anderes vorhergesagt.`], teile: [
    ['Die Regel', [...erklaere(r, r.bereich), tabelleVon(r, K, B.tut, 'nichts')]],
    ['Lernspur', [...vor.flatMap((e) => ['Vorgemacht:', folge(e.tat, e.d, K)]), ...R.flatMap((e, n) => { const f = daneben(e); return [`Runde ${n + 1}: ${!e.sagte ? 'ihre Vorhersage wurde damals noch nicht mitgeschrieben' : f.length ? `${f.length} von ${e.w.length} falsch vorhergesagt` : 'alles richtig vorhergesagt'}`, folge(e.w, e.y, K, f)]; })]],
    ['Gegenbeweise', F.length ? ['Jede Zeile hat eine frühere Vermutung widerlegt.', { tabelle: [['Runde', 'Nach', 'Sie sagte', 'Richtig war'], ...F] }] : [mit ? 'In diesen Runden lag sie nie daneben.' : 'Nicht mitgeschrieben.']],
    ['Wie sicher ist das?', [`Die Regel erklärt jedes der ${vor.reduce((a, e) => a + e.tat.length, 0) + R.reduce((a, e) => a + e.w.length, 0)} gezeigten Ereignisse. Ein Beweis für jede denkbare Folge ist das nicht.`, r.bereich === 'welt' ? (schloss ? `Als Schloss vollständig geprüft: Es geht in frühestens ${schloss.schritte} Berührungen auf, und niemand kann sich aussperren.` : 'Als Schloss taugt die Regel nicht. Die Welt benutzt sie deshalb nicht.') : null]] ],
    einstellungen: { Bereich: B.name, 'Im Einsatz': r.aktiv && r.einsatz ? 'ja' : 'nein', 'Höchstens so viele Lagen': '6', 'Fehlerlose Runden bis zur Abgabe': '3', ...(await schalter()) }, daten: { was: 'regel', zeit: r.zeit, regel: { bereich: r.bereich, k: r.k, D: r.D, Y: r.Y.map(Number) }, log: r.log } };
}
export const regelNachweis = async (r) => sichereNachweis(await regelInhalt(r), `terra-regel-${r.bereich}`);
/** Nachrechnen: Passt die Regel zu jeder Zeile der Spur? Und kommt GENESIS aus derselben Spur ohne Vorwissen wieder auf sie? */
export async function rechneRegelNach(d) {
  const r = d.regel, L = d.log; if (!istRegel(r) || !BEREICHE[r.bereich] || r.k !== BEREICHE[r.bereich].dinge.length || !Array.isArray(L) || !L.length || L.length > 80 || !Number.isFinite(d.zeit)) throw new Error('Die Regel in dieser Datei ist unvollständig');
  const ok = (w, y) => Array.isArray(w) && w.length && w.length <= 80 && w.every((x) => Number.isInteger(x) && x >= 0 && x < r.k) && Array.isArray(y) && y.length === w.length + 1 && y.every((v) => v === 0 || v === 1); let falsch = 0, von = 0; const S = new Sitzung(r.k); for (const e of L) { const w = e.art === 'vor' ? e.tat : e.w, y = e.art === 'vor' ? e.d : e.y; if (!['vor', 'frage'].includes(e.art) || !ok(w, y)) throw new Error('Die Lernspur in dieser Datei ist beschädigt'); const s = lauf(r, w); von += w.length; falsch += w.filter((_, i) => s[i + 1] !== y[i + 1]).length; if (e.art === 'vor') await S.zeig(w, y); else await S.antworte(w, y); }
  const M = S.maschine, gleich = !!M && unterschied(M, { k: r.k, D: r.D, Y: r.Y.map(Number) }) === null; return { von, falsch, gleich, gefunden: !!M, regel: { id: `${Date.now()}`, bereich: r.bereich, zeit: d.zeit, k: r.k, D: r.D, Y: r.Y.map(Number), form: r.D.length > 1 ? JSON.stringify(artVon(r.D)) : null, fragen: L.filter((e) => e.art === 'frage').length, log: L.map((e) => (e.art === 'vor' ? { art: 'vor', tat: e.tat, d: e.d } : { art: 'frage', w: e.w, y: e.y, ...(ok(e.w, e.sagte) ? { sagte: e.sagte } : {}) })), aktiv: false, einsatz: false, eingelesen: Date.now() } };
}
