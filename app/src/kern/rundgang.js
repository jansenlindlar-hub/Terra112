// Der Rundgang: GENESIS geht mit dem, was sie gefunden hat, durch die Liste der Einsatzorte und sieht nach, wo es noch nützt.
//
// Für jeden Ort bekommt sie Fälle zum Lernen und andere zum Bestätigen, dazu eine Funktion, die durchspielt, was eine Entscheidung anrichtet.
// Sie nimmt zuerst jede Regel der Bibliothek in jeder Gestalt (auswahl.js) und besetzt die Plätze mit dem, was hier bekannt ist. Danach sucht
// sie selbst. Was besser ist als das bisherige Verfahren, wird mit seiner Herkunft abgelegt und gilt an diesem Ort als „experimentell“, bis
// eine getrennte Messung im echten Programm es freigibt. Auch was nichts bringt, wird mit dem Grund festgehalten.

import { findeRang, findeRegel } from './auswahl.js';
import { verweis } from './bibliothek.js';
import { ORTE } from './einsatz.js';
import { lesbar } from './sprache.js';

/** Regeln, die schon irgendwo eine Entscheidung treffen, als Ausdrücke mit offenen Plätzen */
const bekannte = (bib) => bib.liste((e) => e.art === 'regel' && e.zusatz?.einsatz && !Object.values(e.stand).every((s) => s === 'verworfen')).map((e) => ({ t: offen(e.weg), id: e.id, v: e.v }));
const offen = (t) => (Array.isArray(t) ? [t[0], ...t.slice(1).map(offen)] : typeof t === 'string' ? t.replace(/^x/, 'p') : t);
/**
 * @param {Bibliothek} bib
 * @param {object} O { ort, art: 'rang'|'auswahl', merkmale, lernen, bestaetigen, schaden, bisher: Rang oder Ausdruck des bisherigen Verfahrens als Zahl(en) }
 * @param {object} o { ohne: Bibliothek nicht benutzen (für den Vergleich), budget }
 */
export function untersuche(bib, O, { ohne = false, budget = 3e7 } = {}) {
  budget = O.budget ?? budget; const t0 = performance.now(), vorher = ohne ? [] : bekannte(bib), v = bib.beginne({ id: `versuch:rundgang-${O.ort}${ohne ? '-ohne' : ''}`, art: 'versuch', name: `Rundgang: ${O.frage || O.ort}`, von: { ort: O.ort, merkmale: O.merkmale, kennt: vorher.map((r) => r.id) }, belege: [`rundgang:${O.ort}`] });
  const x = O.art === 'rang' ? findeRang(O.lernen, O.schaden, { bestaetigen: O.bestaetigen, budget, vorher }) : findeRegel(O.lernen, O.bestaetigen, { budget, vorher }), t = x.rang ?? x.regel, bisher = O.bisher ?? 1, note = O.art === 'rang' ? x.bestaetigt : x.bestaetigt?.note, lohnt = t && note < bisher * 0.95, aus = x.ausBibliothek && x.wie === (x.ausBibliothek.id ?? null) ? x.ausBibliothek.id : null, ms = performance.now() - t0, urteil = !t ? 'keine Regel gefunden' : lohnt ? 'lohnt sich' : `bringt zu wenig (${note.toFixed(3)} statt ${bisher.toFixed(3)})`;
  bib.beende(v.id, { weg: t, nach: { note, bisher, urteil, geprueft: x.geprueft, davonBibliothek: x.versucht || 0, gefundenBei: x.gefundenBei, ms: Math.round(ms) } }); let e = null; if (lohnt) e = bib.lege({ id: `regel:${O.ort}`, art: 'regel', name: `${O.frage || O.ort}`, von: O.merkmale, weg: t, nach: O.art, aus: [verweis(v), ...(aus ? [verweis(bib.hole(aus))] : [])], belege: [`rundgang:${O.ort}`], kosten: { geprueft: x.geprueft, schritte: x.schritte }, stand: { [O.ort]: 'experimentell' }, zusatz: { einsatz: O.ort, art: O.art, lesbar: lesbar(t, null, O.merkmale), note, bisher, uebertragenVon: aus } });
  return { ort: O.ort, regel: t, lesbar: t && lesbar(t, null, O.merkmale), note, bisher, urteil, lohnt, aus, eintrag: e, versuch: v, ms, ...x };
}
/** Alle Orte der Reihe nach. Was am ersten gefunden wurde, steht am zweiten schon bereit */
export const rundgang = (bib, L, o = {}) => L.map((O) => untersuche(bib, O, o));
/** Ergebnis der Messung im echten Programm: freigeben oder verwerfen, mit Grund. Die Regel bleibt in jedem Fall in der Bibliothek */
export function entscheide(bib, ort, gut, grund, werte = null) { const id = `regel:${ort}`, e = bib.hole(id); if (!e) return null; const v = bib.lege({ art: 'versuch', name: `Messung im Programm: ${ort}`, von: { regel: verweis(e), ort }, nach: { gut, grund, ...(werte || {}) }, aus: [verweis(e)], belege: [`messung:${ort}`] }); if (!gut) bib.widerspricht(id, { ort, grund }); bib.setzeStand(id, ort, gut ? 'erprobt' : 'verworfen', grund); return v; }
/** Was im Betrieb gelten soll, als Datei für einsatz.js: nur Regeln für Orte, die es im Programm gibt, jede mit ihrem Stand */
export function freigaben(bib) { const O = {}; for (const e of bib.liste((e) => e.art === 'regel' && ORTE[e.zusatz?.einsatz])) O[e.zusatz.einsatz] = { regel: e.weg, stand: e.stand[e.zusatz.einsatz], id: verweis(e), lesbar: e.zusatz.lesbar, ...(e.grund[e.zusatz.einsatz] ? { grund: e.grund[e.zusatz.einsatz] } : {}) }; return O; }

/**
 * Wo steckt die Zeit? GENESIS schaltet Teile einzeln ab und misst im Wechsel mit dem vollen Betrieb. Ein Teil gilt erst dann als Posten, wenn fast
 * alle Paare in dieselbe Richtung zeigen; was darf: Teile, an denen ein Einsatzort hängt.
 * @param {string[]} teile @param {function} messe async (abgeschaltet: string|null) → Millisekunden @param {object} orte Teil → Einsatzort
 */
export async function engpass(teile, messe, { paare = 6, orte = {} } = {}) {
  const L = []; let schritte = 0; for (const t of teile) { const D = [], V = []; for (let i = 0; i < paare; i++) { const ab = i % 2 ? [await messe(null), await messe(t)] : (await messe(t).then(async (x) => [await messe(null), x])); schritte += 2; D.push(ab[0] - ab[1]); V.push(ab[0]); } D.sort((a, b) => a - b); V.sort((a, b) => a - b); const m = D[D.length >> 1], voll = V[V.length >> 1], sicher = D.filter((d) => d > 0).length; L.push({ teil: t, ms: m, anteil: m / voll, dafuer: sicher, paare, posten: sicher >= paare - 1 && m > 0, ort: orte[t] || null }); }
  L.sort((a, b) => b.ms - a.ms); return { liste: L, groesster: L.find((x) => x.posten) || null, machbar: L.find((x) => x.posten && x.ort) || null, messungen: schritte };
}
