// Wie ein Satz gemeint ist: aus seinen Worten, dem Satzzeichen und der Laune dessen, der ihn sagt. Die kleine deutsche Stimme (voca.js) spricht jeden Satz in seiner eigenen Stimmung.
//
// Das ist eine feste Wortliste von mir, kein Lernverfahren. Im Zweifel gewinnt die Laune der Person.

const W = [
  ['fluestern', /(^|[^\p{L}])(p+s+t+|leise jetzt|ganz leise|kein (laut|wort|mucks)|nicht so laut|weck (ihn|sie|es) nicht|schläft (gleich|noch|nebenan|hinter|hier)|hörst du das( auch)?)([^\p{L}]|$)/iu],
  ['mitfuehlend', /(^|[^\p{L}])(hab keine angst|keine angst|ich bin (ja )?(da|bei dir)|(es|das) tut mir (so |sehr )?leid|schon gut|alles wird (wieder )?gut|ruh dich( erst)? aus|du bist nicht allein|du ärmste[rs]?|du arme[rs]?)([^\p{L}]|$)/iu],
  ['zornig', /(^|[^\p{L}])(schon wieder|unverschämt|(so eine |was für eine )?frechheit|lass(t)? das|verschwinde|jetzt reicht( e)?s|mir reicht( e)?s|genug jetzt|wer war das|wütend|zum kuckuck|verflixt|verdammt|hände weg|dieb|gestohlen|betrogen)([^\p{L}]|$)/iu],
  ['traurig', /(^|[^\p{L}])(traurig|verloren|vermiss\p{L}*|weine\p{L}*|geweint|gestorben|begraben|einsam|ganz allein|nie wieder|nie mehr|nie zurück\p{L}*|leider|schade|abschied|tränen|trauer|zu spät|(ist|sind|war|waren) (fort|tot|weg|gegangen|verschwunden))([^\p{L}]|$)/iu],
  ['ernst', /(^|[^\p{L}])(vorsicht|achtung|gefahr|gefährlich|niemals|auf keinen fall|pass(t)? auf|hüte dich|warne|warnung|im ernst|meine ich ernst|sofort zurück|alarm|sinkt|brennt|giftig)([^\p{L}]|$)/iu],
  ['amuesiert', /(^|[^\p{L}])(haha\p{L}*|hihi\p{L}*|lustig\p{L}*|witz\p{L}*|kicher\p{L}*|ulkig\p{L}*|drollig\p{L}*|zum lachen|stell dir vor|unter uns gesagt|kitzl\p{L}*|kitzel\p{L}*)([^\p{L}]|$)/iu],
  ['aufgeregt', /(^|[^\p{L}])(hurra|juhu|endlich|geschafft|gewonnen|schnell|beeil\p{L}*|los(,| gehts?| geht es)|komm(t)?,|auf geht|land in sicht|gefunden|wir haben es|es lebt|es klappt|es dreht)([^\p{L}]|$)[^?]*!/iu],
  ['staunt', /(^|[^\p{L}])(oh|ah|oho|nanu|unglaublich|donnerwetter|sieh nur|seht nur|schau( mal| nur)?|noch nie (gesehen|gehört)|ein wunder|wie groß|wie schön|größer als|wirklich\?|ist das wahr)([^\p{L}]|$)/iu],
  ['nachdenklich', /(^|[^\p{L}])(hm+|vielleicht|mir scheint|ich frage mich|ich glaube|manchmal|man sagt|man erzählt|eigentlich|seltsam|merkwürdig|ob wohl|wer weiß|wenn ich nur wüsste|ich weiß nicht)([^\p{L}]|$)/iu],
  ['froh', /(^|[^\p{L}])(danke|freu\p{L}*|willkommen|wunderbar\p{L}*|herrlich\p{L}*|prächtig\p{L}*|großartig\p{L}*|prima|gut gemacht|glücklich\p{L}*|glück|schön\p{L}*|lieb von dir|guten (morgen|tag|appetit)|hallo|fein)([^\p{L}]|$)/iu],
];
const GRUND = { froh: 'froh', zornig: 'zornig', traurig: 'traurig', staunt: 'staunt', fluestern: 'fluestern', ruhig: 'warm' };
/** @param {string} satz  @param {string} laune der Person ('ruhig', 'froh', 'traurig' …)  @param {boolean} fest die Laune gilt, was immer gesagt wird */
export function stimmungVon(satz, laune = 'ruhig', fest = false) {
  const g = GRUND[laune] || 'warm'; if (fest || g === 'fluestern') return g; const f = W.find(([, r]) => r.test(satz))?.[0]; if (!f) return /\?\s*$/.test(satz) && g === 'warm' ? 'neutral' : g;
  if (g === 'traurig' && ['froh', 'aufgeregt', 'amuesiert', 'staunt'].includes(f)) return 'warm'; if (g === 'zornig' && f !== 'ernst') return 'zornig'; return f;
}
/** Alle Sätze einer Rede: Ohne eigenen Hinweis bleibt die Stimmung des vorigen Satzes, wenn er traurig, leise, tröstend oder ärgerlich war */
export function stimmungen(S, laune, fest) { let v = null; return S.map((x) => { const e = W.some(([, r]) => r.test(x)), t = !e && v && !fest && ['traurig', 'fluestern', 'mitfuehlend', 'zornig'].includes(v) ? v : stimmungVon(x, laune, fest); v = t; return t; }); }
/** Zerlegt eine Rede in Sätze; ganz kurze bleiben beim nächsten. Punkte in Zahlen und Abkürzungen sind vorher ausgeschrieben (ausgeschrieben.js) */
export function saetze(text) {
  const A = String(text).match(/[^.!?…]+(?:[.!?…]+["“”»’)]*|$)\s*/g) || [String(text)], S = []; let v = ''; for (const a of A) { const s = (v + a).trim(); if (!/[\p{L}\d]/u.test(s)) continue; if (s.length < 9 && /[,…]$/.test(s)) { v = `${s} `; continue; } S.push(s); v = ''; } if (v.trim()) S.push(v.trim()); return S;
}
/** Wie lange nach diesem Satz geschwiegen wird (Sekunden) */
export const pause = (satz) => (/…["“”»)]*$/.test(satz) ? 0.55 : /[!?]["“”»)]*$/.test(satz) ? 0.3 : 0.34);
