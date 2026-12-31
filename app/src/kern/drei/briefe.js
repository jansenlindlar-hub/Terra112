// Was Welten einander schreiben, und was die Empfängerin damit macht.
//
//   frage           „Was zeigt sich bei dir nach dieser Folge?“ Die Empfängerin tut es in ihrer eigenen Welt und antwortet mit einer eigenen Beobachtung
//   gesuch          „Mir fehlt eine Unterscheidung.“ Geht nicht an alle, sondern an die, die zu diesem Thema etwas anbieten (Brett)
//   werkzeug        eine Unterscheidung ohne Namen: ihre Form („Zahl einer Tat im 3er-Takt“) und der Versuch, mit dem sie auffiel. Welche Tat gemeint ist, muss die Empfängerin selbst herausfinden
//   gegenbeispiel   „Bei mir gilt das nur bis hierhin.“ Dazu der Versuch, an dem es sichtbar wurde
//
// Keine Nachricht ändert den Lernstand der Empfängerin. Ein Werkzeug verändert nur, woran sie zuerst zweifelt; geglaubt wird erst, was sie in ihrer Welt selbst gesehen hat. Jede Nachricht trägt die
// Wurzeln ihrer Belege: die Beobachtungen, mit denen alles anfing. Kommt dieselbe Wurzel auf drei Wegen, bleibt es ein Beleg.

import { IMMER, KLASSEN, NIE, klassenName, preisVon } from './merker.js';

const ART = ['ZS', 'ZM', 'LT', 'VA', 'VO', 'LO'];
/** Die Form einer Unterscheidung ohne Nummern: T Tat, Z Zeichen, I immer, N nie */
export function formVon(m, k, q) { const t = (e) => (e === IMMER ? 'I' : e === NIE ? 'N' : e < k ? 'T' : e < k + q ? 'Z' : 'E'); return `${ART[m.art]}.${t(m.x)}.${t(m.y)}.${m.c}`; }
export const formText = (f) => { const [a, x, y, c] = f.split('.'), W = { T: 'einer Tat', Z: 'eines Zeichens', I: 'der Schritte', E: 'eines erfundenen Ereignisses' }, S = { T: ' seit einer Tat', Z: ' seit einem Zeichen', N: '', E: ' seit einem erfundenen Ereignis' }; return a === 'ZS' ? `Zahl ${W[x]}${S[y]} bis ${c}` : a === 'ZM' ? `Zahl ${W[x]}${S[y]} im ${c}er-Takt` : a === 'LT' ? 'welches von zweien zuletzt kam' : a === 'VA' ? `die Tat vor ${c} Schritten` : a === 'VO' ? `das Zeichen vor ${c} Schritten` : 'das letzte Zeichen einer Tat'; };
/** Welche Unterscheidungen dieser Lernerin haben diese Form? */
export function mitForm(l, form) { const L = []; for (let i = 0; i < l.D0; i++) if (formVon(l.formen[i], l.k, l.q) === form) L.push(i); return L; }

/** Wie sicher ist sie sich ihres Gesetzes? Nur was passt, wenig Auswahl lässt und eine Weile gehalten hat, wird angeboten */
export function gesetz(w) { const l = w.lerner, e = l.E[0]; if (!e || e.fehler || !e.m.length || l.T < 24 || l.T - Math.max(0, l.ueberraschung) < 12) return null; let s = 0; for (let i = 0; i < Math.min(12, l.E.length); i++) s += l.gewicht(i); if (1 / s < 0.4) return null; return { formen: [...e.m].filter((d) => d < l.D0).map((d) => formVon(l.formen[d], l.k, l.q)), wurzel: `${w.id}.${l.T}` }; }

/** Merkt sich eine Behauptung mit ihren Wurzeln. @returns {boolean} war etwas Neues daran? */
export function notiere(w, form, wurzeln, stand, von = null) { const N = (w.notizen ||= []); let n = N.find((x) => x.form === form); if (!n) { n = { form, wurzeln: [], stand: 'vorgeschlagen', von: [], eigene: 0 }; N.push(n); } let neu = false; for (const r of wurzeln) if (!n.wurzeln.includes(r)) { n.wurzeln.push(r); neu = true; } if (von !== null && !n.von.includes(von)) n.von.push(von); const RANG = ['vorgeschlagen', 'erprobt', 'bestätigt', 'eingeschränkt', 'widerlegt']; if (RANG.indexOf(stand) > RANG.indexOf(n.stand)) n.stand = stand; return neu; }
/** Verstärkt den Zweifel an allem, was diese Form hat. Mehr bewirkt ein Werkzeug von außen nicht */
export function neige(w, form, mal = 12) { (w.hinweise ||= {})[form] = mal; w.zw = null; }

/** Bearbeitet die Post, bevor sie weiter nachdenkt. Beantworten kostet eigene Schritte und eigene Rechenzeit */
export function bearbeite(w) {
  const l = w.lerner, N = w.netz; for (const b of w.post.splice(0, 4)) { (w.gelesen ||= []).push(b.nr); if (w.gelesen.length > 400) w.gelesen.splice(0, 200); N.beiGelesen?.(w, b); switch (b.art) {
    case 'frage': { const f = b.inhalt.folge.filter((a) => a < w.umg.k).slice(0, 16); if (!f.length) break; let o = -1; w.umg.neu(w.z); l.frisch(); w.echt += w.umg.frisch; for (const a of f) { w.zeit++; w.echt += w.umg.kosten[a]; o = w.umg.tue(w.z, a); l.erlebe(a, o); } N.schreibe({ von: w.id, an: b.von, art: 'antwort', auf: b.nr, inhalt: { folge: f, zeichen: o }, wurzeln: [`${w.id}.${w.zeit}`] }); break; }
    case 'gesuch': { const g = gesetz(w); if (g) for (const f of g.formen) N.schreibe({ von: w.id, an: b.von, art: 'werkzeug', auf: b.nr, inhalt: { form: f, ort: w.id }, wurzeln: [g.wurzel] }); else (w.schulden ||= []).push(b.von); break; }
    case 'werkzeug': { const da = (w.notizen || []).find((x) => x.form === b.inhalt.form); if (!mitForm(l, b.inhalt.form).length) break; const neu = notiere(w, b.inhalt.form, b.wurzeln, 'vorgeschlagen', b.von); if (neu && !(da && da.stand !== 'vorgeschlagen')) neige(w, b.inhalt.form); break; }
    case 'gegenbeispiel': { notiere(w, b.inhalt.form, b.wurzeln, 'vorgeschlagen', b.von); (w.pruefen ||= []).push({ form: b.inhalt.form, statt: b.inhalt.statt, von: b.von }); neige(w, b.inhalt.statt || b.inhalt.form); break; }
    default: (w.antworten ||= []).push({ auf: b.auf, von: b.von, inhalt: b.inhalt, wurzeln: b.wurzeln }); if (w.antworten.length > 200) w.antworten.splice(0, 100); } }
}
/** Was aus Hinweisen wurde: In der eigenen besten Erklärung gelandet und dort bewährt heißt bestätigt; an ihre Stelle trat eine andere Form heißt eingeschränkt – und das erfährt die Absenderin */
export function pruefeHinweise(w) {
  const g = gesetz(w); if (!g) return; const l = w.lerner, N = w.netz; for (const f of g.formen) { const n = (w.notizen || []).find((x) => x.form === f), war = n?.stand; notiere(w, f, [g.wurzel], 'bestätigt'); if (n) n.eigene = 1; if (war === 'vorgeschlagen') N.beiBestaetigt?.(w, f, n); } for (const x of w.schulden?.splice(0) || []) for (const f of g.formen) N.schreibe({ von: w.id, an: x, art: 'werkzeug', inhalt: { form: f, ort: w.id }, wurzeln: [g.wurzel] });
  const s = g.formen.join('|'); if (w.gemeldet !== s) { w.gemeldet = s; N.biete(w.id, 'gesetz', s); for (const n of w.notizen || []) if (n.stand === 'vorgeschlagen' && !g.formen.includes(n.form)) { const a = n.form.split('.'), naechste = g.formen.find((f) => { const b = f.split('.'); return b[1] === a[1] && b[2] === a[2] && b[0] !== a[0]; }); if (!naechste) continue; n.stand = 'eingeschränkt'; for (const v of n.von) N.schreibe({ von: w.id, an: v, art: 'gegenbeispiel', inhalt: { form: n.form, statt: naechste, ort: w.id, T: l.T }, wurzeln: [g.wurzel] }); } }
}
/** Steckt sie fest? Dann ein Gesuch an die, die ein Gesetz anbieten, höchstens an drei und jede nur einmal */
export function suche(w, wen = null) { const N = w.netz, G = (w.gefragt ||= []); let n = 0; for (const x of N.suche('gesetz', w.id)) { if (G.includes(x.id + ':' + x.was) || (wen && !wen(x.id))) continue; G.push(x.id + ':' + x.was); N.schreibe({ von: w.id, an: x.id, art: 'gesuch', inhalt: { thema: 'gesetz', k: w.umg.k, q: w.umg.q } }); if (++n >= 3) break; } return n; }
export const KL = KLASSEN, NAMEN = klassenName, PREISE = preisVon;
