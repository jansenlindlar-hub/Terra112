// Vom Satz zur Lautschrift. Bekannte Wörter stehen im Wörterbuch (worte.js), Namen und neu gelernte Wörter werden nach den
// gelernten Aussprache (leser.js) oder, solange die nicht geladen ist, nach den Regeln der Sprache gelesen. Zahlen und Kürzel stehen vorher in Worten (ausgeschrieben.js). Gebraucht wird die Lautschrift vom Sprachmodell (werk.js).

import { ausgeschrieben } from './ausgeschrieben.js';
import { lies as gelesen } from './leser.js';
import { fuege, teile } from './fugen.js';
import { HAND } from './aussprache.js';
import { DE, EN } from './worte.js';

const lies = (t) => { const M = new Map(); for (const z of t.split('\n')) { const i = z.indexOf(' '); M.set(z.slice(0, i), z.slice(i + 1)); } return M; };
let BUCH = null; const buch = (l) => (BUCH ||= { de: lies(DE), en: lies(EN) })[l];

// ── Deutsch: Die Schrift sagt fast alles
const V = 'aeiouäöüy', LANG = { a: 'ɑː', e: 'eː', i: 'iː', o: 'oː', u: 'uː', ä: 'ɛː', ö: 'øː', ü: 'yː', y: 'yː' }, KURZ = { a: 'a', e: 'ɛ', i: 'ɪ', o: 'ɔ', u: 'ʊ', ä: 'ɛ', ö: 'œ', ü: 'ʏ', y: 'ʏ' };
const ZWEI = [['tsch', 'tʃ'], ['sch', 'ʃ'], ['chs', 'ks'], ['ph', 'f'], ['th', 't'], ['qu', 'kv'], ['ck', 'k'], ['tz', 'ts'], ['ng', 'ŋ'], ['nk', 'ŋk'], ['pf', 'pf'], ['ss', 's'], ['dt', 't']], EINS = { b: 'b', c: 'k', d: 'd', f: 'f', g: 'ɡ', h: 'h', j: 'j', k: 'k', l: 'l', m: 'm', n: 'n', p: 'p', q: 'k', r: 'ɾ', s: 's', t: 't', v: 'f', w: 'v', x: 'ks', z: 'ts', ß: 's' }, DOPPEL = [['aa', 'ɑː'], ['ee', 'eː'], ['oo', 'oː'], ['ie', 'iː'], ['ei', 'aɪ'], ['ai', 'aɪ'], ['ey', 'aɪ'], ['ay', 'aɪ'], ['au', 'aʊ'], ['eu', 'ɔø'], ['äu', 'ɔø'], ['ou', 'uː']];
export function deutsch(w) {
  w = w.toLowerCase(); let o = '', i = 0, silbe = 0; const n = w.length, betont = /^(be|ge|er|ver|zer|ent)[^aeiouäöü]*[aeiouäöü]/.test(w) && n > 5 ? 1 : 0, druck = () => (silbe++ === betont ? 'ˈ' : '');
  while (i < n) {
    const c = w[i], vor = w[i - 1] || '', z = DOPPEL.find(([q]) => w.startsWith(q, i)); if (z) { o += druck() + z[1]; i += 2; if (w[i] === 'h' && !V.includes(w[i + 1] || 'x')) i++; continue; }
    if (V.includes(c)) { const r = w.slice(i + 1), k = /^[^aeiouäöüy]*/.exec(r)[0]; if (c === 'e' && silbe > betont && /^(n|l|r|m|s|t|st|nd|)$/.test(k) && i + 1 + k.length === n) { silbe++; if (k === 'r') { o += 'ɜ'; i += 2; continue; } o += 'ə'; i++; continue; } if (r[0] === 'h' && !V.includes(r[1] || 'x')) { o += druck() + LANG[c]; i += 2; continue; } const lang = !k.length || (k.length === 1 && i + 1 + k.length < n) || (k.length === 1 && n <= 4 && !'mnt'.includes(k)) || /^(br|dr|gr|tr|kr|pr|bl|gl|kl|pl|fl|fr)$/.test(k); o += druck() + (lang ? LANG[c] : KURZ[c]); i++; continue; }
    if (w.startsWith('ch', i) && !w.startsWith('chs', i)) { o += i === 0 ? (V.includes(w[2] || '') && 'ei'.includes(w[2]) ? 'ç' : 'k') : 'aou'.includes(vor) ? 'x' : 'ç'; i += 2; continue; }
    if (i === 0 && (w.startsWith('st') || w.startsWith('sp')) && n > 2) { o += 'ʃ'; i++; continue; } const q = ZWEI.find(([x]) => w.startsWith(x, i)); if (q) { o += q[1]; i += q[0].length; continue; }
    if (c === 's' && V.includes(w[i + 1] || 'x') && (i === 0 || V.includes(vor) || 'lmnr'.includes(vor))) { o += 'z'; i++; continue; } if (c === 'h' && V.includes(vor)) { i++; if (!V.includes(w[i] || 'x')) continue; o += 'h'; continue; } if (c === 'i') { i++; continue; }
    const ende = i === n - 1 || (i < n - 1 && !V.includes(w[i + 1]) && !'lrmn'.includes(w[i + 1])); if (ende && 'bdg'.includes(c)) { o += { b: 'p', d: 't', g: vor === 'i' ? 'ç' : 'k' }[c]; i++; while (w[i] === c) i++; continue; } if (c === 'r' && ende && i > 0 && V.includes(vor)) { o += 'ɾ'; i++; while (w[i] === 'r') i++; continue; } if (EINS[c]) o += EINS[c]; i++; while (w[i] === c && !V.includes(c)) i++;
  } return o.includes('ˈ') ? o : `ˈ${o}`;
}

// ── Englisch: ein kleiner Satz von Leseregeln, gut genug für Namen und einzelne Wörter
const ER = [['tion', 'ʃən'], ['sion', 'ʒən'], ['ture', 'tʃɚ'], ['ight', 'aɪt'], ['ough', 'ɔː'], ['augh', 'ɔː'], ['tch', 'tʃ'], ['sch', 'sk'], ['dge', 'dʒ'], ['igh', 'aɪ'], ['ch', 'tʃ'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'kw'], ['kn', 'n'], ['wr', 'ɹ'], ['ee', 'iː'], ['ea', 'iː'], ['oo', 'uː'], ['ou', 'aʊ'], ['ow', 'oʊ'], ['oa', 'oʊ'], ['oi', 'ɔɪ'], ['oy', 'ɔɪ'], ['ai', 'eɪ'], ['ay', 'eɪ'], ['ei', 'eɪ'], ['ey', 'i'], ['au', 'ɔː'], ['aw', 'ɔː'], ['ew', 'uː'], ['ie', 'iː'], ['ue', 'uː'], ['ar', 'ɑːɹ'], ['or', 'ɔːɹ'], ['er', 'ɚ'], ['ir', 'ɜː'], ['ur', 'ɜː']], EL = { a: 'eɪ', e: 'iː', i: 'aɪ', o: 'oʊ', u: 'uː', y: 'i' }, EK = { a: 'æ', e: 'ɛ', i: 'ɪ', o: 'ɑː', u: 'ʌ', y: 'ɪ' }, EC = { b: 'b', c: 'k', d: 'd', f: 'f', g: 'ɡ', h: 'h', j: 'dʒ', k: 'k', l: 'l', m: 'm', n: 'n', p: 'p', q: 'k', r: 'ɹ', s: 's', t: 't', v: 'v', w: 'w', x: 'ks', z: 'z' };
export function englisch(w) {
  w = w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss'); let o = '', i = 0, s = 0; const n = w.length, istV = (c) => 'aeiouy'.includes(c || '-'), druck = () => (s++ === 0 ? 'ˈ' : '');
  while (i < n) {
    const c = w[i], r = ER.find(([q]) => w.startsWith(q, i)); if (r) { const v = istV(r[0][0]); o += (v ? druck() : '') + r[1]; i += r[0].length; continue; } if (c === 'e' && i === n - 1 && s > 0) { i++; continue; }
    if (c === 'y' && i === 0) { o += 'j'; i++; continue; } if (istV(c)) { const k = /^[^aeiouy]*/.exec(w.slice(i + 1))[0], auf = (k.length === 1 && i + 2 < n) || (!k.length && i === n - 1); if (c === 'a' && i === n - 1) { o += druck() + 'ə'; i++; continue; } o += druck() + (s > 1 && !auf ? (c === 'o' ? 'ə' : c === 'e' || c === 'a' ? 'ə' : EK[c]) : auf && (s <= 1 || i === n - 1) ? EL[c] : EK[c]); i++; continue; }
    if (c === 'c' && 'eiy'.includes(w[i + 1] || '-')) { o += 's'; i++; continue; } if (c === 'g' && 'ei'.includes(w[i + 1] || '-') && i > 0) { o += 'dʒ'; i++; continue; } if (EC[c]) o += EC[c]; i++; while (w[i] === c) i++;
  } return o.includes('ˈ') ? o : `ˈ${o}`;
}

/** Zusammengezogenes: I'll, they've, wouldn't, Mara's */
const ENG = { "you're": 'jʊɹ', "we're": 'wɪɹ', "they're": 'ðɛɹ', "i'm": 'aɪm', "won't": 'woʊnt', "can't": 'kænt', "don't": 'doʊnt', "shan't": 'ʃænt', "let's": 'lɛts' };
function kurz(w, B) {
  if (ENG[w]) return ENG[w]; const m = /^(.+?)(n't|'(?:ll|re|ve|d|m|s))$/.exec(w); if (!m) return ''; const p = B.get(m[1]) || englisch(m[1]), z = p[p.length - 1], vokal = !/[bdfɡhjklmnŋpstvwxzðθʃʒɾ]/.test(z);
  switch (m[2]) { case "'ll": return p + (vokal ? 'l' : 'əl'); case "'re": return `${p}ɚ`; case "'ve": return p + (vokal ? 'v' : 'əv'); case "'d": return p + (vokal ? 'd' : 'td'.includes(z) ? 'ɪd' : 'əd'); case "'m": return `${p}m`; case "n't": return p + (vokal ? 'nt' : 'ənt'); default: return p + (/[szʃʒ]/.test(z) ? 'ɪz' : /[pktfθ]/.test(z) ? 's' : 'z'); }
}

const ZD = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split(' '), ZZ = ' zehn zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split(' '), YD = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), YZ = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** Zahlen bis 9999 in Worten, Telefonnummern Ziffer für Ziffer */
function zahl(s, l) { const de = l === 'de', n = Number(s); if (s.length > 4 || (s.length > 1 && s[0] === '0')) return [...s].map((c) => (de ? ZD : YD)[Number(c)]).join(' '); if (n < 20) return (de ? ZD : YD)[n]; if (n < 100) { const e = n % 10, z = Math.floor(n / 10); return de ? `${e ? `${e === 1 ? 'ein' : ZD[e]} und ` : ''}${ZZ[z]}` : `${YZ[z]}${e ? ` ${YD[e]}` : ''}`; } if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return `${de ? (h === 1 ? 'ein' : ZD[h]) : YD[h]} ${de ? 'hundert' : 'hundred'}${r ? ` ${de ? '' : 'and '}${zahl(String(r), l)}` : ''}`; } const t = Math.floor(n / 1000), r = n % 1000; return `${de ? (t === 1 ? 'ein' : ZD[t]) : YD[t]} ${de ? 'tausend' : 'thousand'}${r ? ` ${zahl(String(r), l)}` : ''}`; }

/** Ein deutsches Wort: aus dem Wörterbuch, sonst an seinen Fugen getrennt und Teil für Teil gelesen */
function deutschesWort(w, B) { const p = HAND.get(w) || B.get(w), T = HAND.has(w) ? [w] : teile(w); if (T.length > 1 && (!p || T.some((x) => HAND.has(x)))) return fuege(T.map((x) => HAND.get(x) || B.get(x) || gelesen(x) || deutsch(x)), T); return p || gelesen(w) || deutsch(w); }

/** Ein Satz in Lautschrift, Satzzeichen bleiben (sie geben den Rhythmus) */
export function laute(text, lang = 'de') {
  const l = lang === 'de' ? 'de' : 'en', B = buch(l), t = ausgeschrieben(text, l).replace(/[„“”"»«()*]/g, '').replace(/[’`´]/g, "'").replace(/…/g, '...').replace(/[–—]/g, ',').replace(/\b0\d[\d ]{4,}\d/g, (z) => [...z.replace(/ /g, '')].map((c) => zahl(c, l)).join(' ')).replace(/\d+/g, (z) => zahl(z, l)); let o = '';
  for (const m of t.matchAll(/([\p{L}]+(?:['-][\p{L}]+)*)|([.!?,:;]+)|(\s+)/gu)) { if (m[1]) { const w = m[1].toLowerCase(); let p = l === 'de' ? '' : B.get(w); if (!p && w.includes('-')) p = w.split('-').map((q) => (l === 'de' ? deutschesWort(q, B) : B.get(q) || englisch(q))).join(' '); if (!p && l === 'en') p = kurz(w, B); o += p || (l === 'de' ? deutschesWort(w, B) : englisch(w)); } else o += m[2] ? m[2].replace(/\.{2,}/, '...') : ' '; }
  o = o.replace(/\s+([.!?,:;])/g, '$1').replace(/\s+/g, ' ').trim(); return /[.!?]$/.test(o) ? o : `${o}.`;
}
