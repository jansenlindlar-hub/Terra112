// Die kleine deutsche Stimme für Telefone: tiny-voca-de (marselnenaj, Apache-2.0; Kern tiny-voca von n4ze3m), 20 MB für eine Frau und einen Mann, zwölf Stimmungen.
//
// Sie liest Laute, nicht Buchstaben. Die Lautschrift kommt aus laute.js; hier wird sie in die Zeichen zerlegt, die das Netz gelernt hat. Es verrät auf den Laut genau, wie lange jeder dauert:
// Danach bewegen sich die Lippen. Jede Aufnahme trägt das unhörbare Kennzeichen „von einer Maschine erzeugt“, das im Modell steckt.

export const RATE = 24000, BILD = 256 / 24000;
const SONST = ['<pad>', '<bos>', '<eos>', '<sp>', '<unk>', ',', '.', '?', '!', ';', ':', '"', "'", '(', ')', '—', '…'];
const MIT = 'b d f h j k l m n p pf r s t ts v x z ç ŋ ɡ ɾ ʃ'.split(' '), SELBST = 'a aɪ aʊ eː i iː oː uː y yː øː œ ɑː ɔ ɔø ə ɛ ɛː ɜ ɪ ʊ ʊɐ'.split(' ');
const NR = new Map([...SONST, ...MIT, ...SELBST].map((c, i) => [c, i])), VOKAL = new Set(SELBST), LAUT = new Set([...MIT, ...SELBST]), ZEICHEN = new Set(SONST.slice(5));
/** Laute aus fremden Wörtern: das Nächstliegende */
const ERSATZ = { aː: ['ɑː'], ɑ: ['a'], ɒ: ['ɔ'], ɔː: ['ɔ'], e: ['eː'], o: ['oː'], u: ['uː'], ø: ['øː'], œː: ['øː'], ɜː: ['øː'], ɐ: ['ɜ'], ʌ: ['a'], æ: ['ɛ'], ʏ: ['y'], ɹ: ['ɾ'], ʁ: ['ɾ'], w: ['v'], ð: ['d'], θ: ['s'], ʒ: ['ʃ'], g: ['ɡ'], ɲ: ['n', 'j'], ɔʏ: ['ɔø'], ɔɪ: ['ɔø'], oʊ: ['oː'], eɪ: ['eː'], β: ['v'], ɣ: ['ɡ'], ʔ: [] };
export const STIMMUNG = { neutral: 0, warm: 1, froh: 2, aufgeregt: 3, amuesiert: 4, mitfuehlend: 5, traurig: 6, staunt: 7, nachdenklich: 8, ernst: 9, fluestern: 10, zornig: 11 };
/** Lautschrift → Nummern. @returns {{ ids: number[], druck: number[], zeichen: string[], fehlt: string[] }} zeichen: je Nummer der Laut, wie ihn figur/sprechen.js kennt; fehlt: was sich nicht zuordnen ließ */
export function zerlege(laute) {
  const ids = [1], druck = [0], Z = [''], fehlt = []; let d = 0, letzt = ''; const s = String(laute).normalize('NFC').replace(/[–-]+/g, (x) => (x.length > 1 || x === '–' ? '—' : '')).replace(/[„“”»«]/g, '"').replace(/\.{3,}/g, '…'), dazu = (c, k, w) => { ids.push(NR.get(c)); druck.push(k); Z.push(w); letzt = c; };
  let haupt = false; for (let i = 0; i < s.length;) {
    const c = s[i]; if (c === 'ˈ' || c === 'ˌ') { d = c === 'ˌ' || haupt ? 2 : 1; if (c === 'ˈ') haupt = true; i++; continue; } if (/\s/.test(c)) { i++; haupt = false; if (LAUT.has(letzt) && LAUT.has(vorn(s, i))) dazu('<sp>', 0, ' '); continue; }
    if (ZEICHEN.has(c)) { if (letzt === '<sp>') { ids.pop(); druck.pop(); Z.pop(); } if (letzt !== c && ids.length > 1) dazu(c, 0, c); i++; haupt = false; continue; }
    let L = null, n = 0; for (n = 3; n > 0 && !L; n--) { const t = s.slice(i, i + n); if (t.length < n) continue; if (LAUT.has(t)) L = [t]; else if (t === 'ɑ') L = d ? ['ɑː'] : ['a']; else if (ERSATZ[t]) L = ERSATZ[t]; if (L) break; } if (!L) { if (!/[ːˑ̯̩̃ʲˤʰ]/u.test(c)) fehlt.push(c); i++; continue; } const traeger = L.findIndex((x) => VOKAL.has(x)); L.forEach((x, k) => dazu(x, d && k === Math.max(0, traeger) && (VOKAL.has(x) || L.length === 1) ? d : 0, x)); if (L.some((x) => VOKAL.has(x))) d = 0; i += n;
  }
  if (LAUT.has(letzt)) dazu('.', 0, '.'); ids.push(2); druck.push(0); Z.push(''); return { ids, druck, zeichen: Z, fehlt };
}
function vorn(s, i) { while (/[\sˈˌ]/.test(s[i] || '')) i++; for (let n = 2; n > 0; n--) { const t = s.slice(i, i + n); if (LAUT.has(t)) return t; if (ERSATZ[t]?.length) return ERSATZ[t][0]; } return s[i] || ''; }
/** @returns {{ ton: Float32Array, zeiten: [string, number, number][] }} zeiten: [Laut, Beginn, Ende] in Sekunden. o: { mann, tempo, hoehe: Halbtöne, melodie: 1 = wie gelernt, stimmung } */
export async function sprichVoca(ort, S, laute, { mann = 0, tempo = 1, hoehe = 0, melodie = 1, stimmung = 0 } = {}) {
  const { ids, druck, zeichen } = zerlege(laute), T = ort.Tensor, n = ids.length, eins = (x) => new T('float32', Float32Array.of(x), [1]), ganz = (A) => new T('int64', BigInt64Array.from(A, BigInt), [1, A.length]);
  if (n < 4) return { ton: new Float32Array(Math.round(RATE * 0.2)), zeiten: [] }; const r = await S.run({ tokens: ganz(ids), stress: ganz(druck), voice: new T('int64', BigInt64Array.of(BigInt(mann ? 1 : 0)), [1]), speed: eins(Math.max(0.4, Math.min(2.5, tempo))), pitch_shift: eins(hoehe * 0.0578), pitch_range: eins(melodie), style: new T('int64', BigInt64Array.of(BigInt(stimmung)), [1]) });
  const D = r.durations.data, zeiten = []; let t = 0; for (let i = 0; i < n; i++) { const d = Number(D[i]) * BILD; if (zeichen[i]) { if (druck[i]) zeiten.push([druck[i] === 1 ? 'ˈ' : 'ˌ', t, t]); zeiten.push([zeichen[i], t, t + d]); } t += d; } return { ton: r.audio.data, zeiten };
}
