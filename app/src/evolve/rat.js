// Der Familienrat: Was an der Welt und an der Familie selbst verändert wird, entscheidet keiner allein.
//
// Wer etwas will – eine neue Art, anderes Land, eine andere Stimmung für eine Gegend, eine ganz neue Gattung von Dingen, einen
// neuen Befehl, ein größeres Gehirn, ein Kind, einen Versuch am eigenen Suchen –, stellt einen ANTRAG. Dann stimmt jeder Geist ab.
//
// WILLE   Wie jemand abstimmt, ist sein eigenes kleines Programm: Es liest, wie gut der Vorschlag ist, wie neu, was er
//         kostet, wer dafür weichen müsste, ob er zur eigenen Neigung passt und wie sich Ähnliches bewährt hat. Kinder erben
//         den Willen ihrer Eltern, leicht verändert. So stimmen nicht alle gleich.
// GEWICHT Nach einiger Zeit zeigt sich, ob ein Beschluss gut war (die Art lebt noch und gehört zu den besseren, der Befehl
//         wird gebraucht, das Gehirn sagt genauer voraus). Wer richtig lag, dessen Stimme zählt mehr: zwischen halb und
//         doppelt. Bei Gleichstand entscheidet das Oberhaupt.
//
// Wo man messen kann, hat das Messen das letzte Wort: Ob eine neue Fassung des Suchens bleibt, sagt der Zweikampf, ob ein
// größeres Gehirn bleibt, sagt seine Trefferquote. Der Rat bestimmt, was überhaupt versucht wird – und alles, wofür es keinen
// Maßstab gibt.

import { makeSig, parse, canon, Machine, toText } from './lang.js';
import { ORTE, GAENGE, GEHT, TEILE, ruesten } from './domains/gebilde.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const WILLE = makeSig({
  name: 'wille',
  in: [{ n: 'gut', lo: -3, hi: 3 }, pm('mein'), { n: 'neu', lo: 0, hi: 2 }, u01('fehlt'), u01('last'), { n: 'weicht', lo: -3, hi: 3 }, pm('bewaehrt'), u01('eigen'), u01('zufall')],
  out: [pm('ja')],
});
/** Der Wille, mit dem alles beginnt; von da an verändert er sich mit jedem Kind */
export const WILLE_SEED = 'ja = 0.25 * gut + 0.3 * mein + 0.22 * (neu - 0.5) + 0.3 * (fehlt - 0.35) - 0.25 * last - 0.12 * weicht + 0.25 * bewaehrt + 0.12 * eigen + 0.1 * (zufall - 0.5)';
/** Jeder bringt ein eigenes Gemüt mit: Dem einen ist Neues wichtiger, dem anderen Schönes, der dritte schont, was schon steht. nr 0: das Urbild */
export function willeSeed(nr = 0) {
  if (!nr) return canon(parse(WILLE_SEED, WILLE)); let s = (nr * 2654435761) >>> 0; const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, q = (x) => (x * Math.exp((r() + r() + r() - 1.5) * 1.5)).toFixed(3);
  return canon(parse(`ja = ${q(0.25)} * gut + ${q(0.3)} * mein + ${q(0.22)} * (neu - ${q(0.5)}) + ${q(0.3)} * (fehlt - 0.35) - ${q(0.25)} * last - ${q(0.12)} * weicht + ${q(0.25)} * bewaehrt + 0.12 * eigen + ${q(0.12)} * (zufall - 0.5) + ${((r() - 0.5) * 0.14).toFixed(3)}`, WILLE));
}

const I = new Float64Array(9), O = new Float64Array(1), vm = new Machine(), num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; }, klein = (x, a, b) => (x > a ? (x < b ? x : b) : x > -1e9 ? a : 0), wort = (s, n = 60) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
/** Worüber abgestimmt wird, und nach wie vielen Epochen sich zeigt, ob es gut war (0: nie oder sofort) */
export const SACHEN = { art: 10, land: 0, boden: 0, luft: 0, stimmung: 20, gattung: 30, ohne: 0, befehl: 12, hirn: 0, kind: 24, selbst: 0, ort: 40, genre: 0, haus: 30, jaeger: 36, szene: 18, weise: 0, tat: 0, gestalt: 30, kleid: 24 };
const CHRONIK = 40;

/** Wie viel zählt die Stimme eines Geistes? 0,5 … 2 */
export const gewicht = (g) => 0.5 + (1.5 * ((g.recht || 0) + 2)) / ((g.recht || 0) + (g.unrecht || 0) + 4);

export class Rat {
  constructor({ fam, rnd }) { this.fam = fam; this.rnd = rnd; this.chronik = []; this.offen = []; this.lief = {}; this.zahl = 0; this.an = 0; }

  /**
   * Eine Abstimmung. a: { art, was, von: Geist oder null, gut, neu, fehlt, last, weicht, mein: Geist → −1 … 1 }
   * @returns {object} Beschluss { ja, summe (Anteil −1 … 1), stimmen: [[Geist, Stärke]] }; er steht damit auch in der Chronik
   */
  frage(a, e, { still = false } = {}) {
    const S = []; let s = 0, W = 0; I[0] = klein(a.gut ?? 0, -3, 3); I[2] = klein(a.neu ?? 0.5, 0, 2); I[3] = klein(a.fehlt ?? 0.35, 0, 1); I[4] = klein(a.last ?? 0, 0, 1); I[5] = klein(a.weicht ?? 0, -3, 3); I[6] = klein(this.lief[a.art] ?? 0, -1, 1);
    for (const g of this.fam.list) { I[1] = klein(a.mein ? a.mein(g) : 0, -1, 1); I[7] = a.von === g ? 1 : 0; I[8] = this.rnd(); vm.load(g.wille); vm.run(I, null, O); const y = O[0], w = gewicht(g); S.push([g, y]); s += y > 0 ? w : -w; W += w; }
    const ja = Math.abs(s) < 1e-9 ? S[0][1] > 0 : s > 0, b = { nr: ++this.zahl, e, art: a.art, was: wort(a.was), von: a.von?.name || '', dafuer: S.filter((x) => x[1] > 0).map((x) => x[0].name), dagegen: S.filter((x) => x[1] <= 0).map((x) => x[0].name), an: ja, spaeter: 0, summe: s / (W || 1), stimmen: S.map((x) => [x[0].id, x[1] > 0 ? 1 : -1]), ja };
    if (!still) this.eintrag(b); return b;
  }
  /** Schreibt einen Beschluss in die Chronik. Angenommenes wird später nachgeprüft (ref: woran man es wiederfindet) */
  eintrag(b, ref = null) { if (b.ja) this.an++; if (!this.chronik.includes(b)) { this.chronik.push(b); if (this.chronik.length > CHRONIK) this.chronik.shift(); } if (ref !== null && SACHEN[b.art]) { this.offen.push({ b, ref: String(ref).slice(0, 40), bis: b.e + SACHEN[b.art] }); if (this.offen.length > 60) this.offen.shift(); } return b; }
  /** Von mehreren Vorschlägen den, für den sich am meisten Stimmgewicht findet */
  wahl(L, e) { let best = null, bs = -9; for (const a of L) { const b = this.frage(a, e, { still: true }); if (b.summe > bs) { bs = b.summe; best = [a, b]; } } return best; }

  /** Es zeigt sich, ob ein Beschluss gut war. y: +1 ja, −1 nein, 0 weder noch; stark: wie viel das zählt */
  zeigt(b, y, stark = 1) {
    b.spaeter = Math.sign(y); if (!y) return; this.lief[b.art] = (this.lief[b.art] ?? 0) * 0.9 + 0.1 * Math.sign(y);
    for (const [id, s] of b.stimmen) { const g = this.fam.geist(id); if (!g) continue; if (s === Math.sign(y)) g.recht += stark; else g.unrecht += stark; const n = g.recht + g.unrecht; if (n > 60) { g.recht *= 60 / n; g.unrecht *= 60 / n; } }
  }
  /** Sieht nach, was aus fälligen Beschlüssen geworden ist. wie(offener Beschluss) → −1, 0, 1 */
  pruefe(e, wie) { const L = this.offen; this.offen = []; for (const x of L) if (x.bis > e) this.offen.push(x); else this.zeigt(x.b, wie(x.b.art, x.ref, x.b) || 0); }

  toJSON() { const z = (b) => ({ nr: b.nr, e: b.e, art: b.art, was: b.was, von: b.von, dafuer: b.dafuer, dagegen: b.dagegen, an: b.an, spaeter: b.spaeter, st: b.stimmen }); return { zahl: this.zahl, an: this.an, lief: Object.fromEntries(Object.entries(this.lief).map(([k, v]) => [k, Number(v.toFixed(3))])), chronik: this.chronik.map(z), offen: this.offen.filter((x) => this.chronik.includes(x.b)).map((x) => [x.b.nr, x.ref, x.bis]) }; }
  load(j) {
    if (!j || typeof j !== 'object') return; this.zahl = num(j.zahl, 0, 1e9, 0) | 0; this.an = num(j.an, 0, 1e9, 0) | 0; for (const k of Object.keys(SACHEN)) if (j.lief && typeof j.lief === 'object' && Object.hasOwn(j.lief, k)) this.lief[k] = num(j.lief[k], -1, 1, 0);
    this.chronik = Rat.lies(j); const by = new Map(this.chronik.map((b) => [b.nr, b])); this.offen = (Array.isArray(j.offen) ? j.offen.slice(-60) : []).filter((x) => Array.isArray(x) && by.has(x[0])).map((x) => ({ b: by.get(x[0]), ref: wort(x[1], 40), bis: num(x[2], 0, 1e7, 0) }));
  }
  /** Die Chronik aus einem gespeicherten Stand, geprüft (auch für die Anzeige) */
  static lies(j) { const N = (L) => (Array.isArray(L) ? L.slice(0, 9) : []).map((s) => wort(s, 24)); return (Array.isArray(j?.chronik) ? j.chronik.slice(-CHRONIK) : []).filter((b) => b && typeof b === 'object' && Object.hasOwn(SACHEN, b.art)).map((b) => ({ nr: num(b.nr, 0, 1e9, 0) | 0, e: num(b.e, 0, 1e6, 0) | 0, art: b.art, was: wort(b.was), von: wort(b.von, 24), dafuer: N(b.dafuer), dagegen: N(b.dagegen), an: !!b.an, ja: !!b.an, spaeter: [-1, 0, 1].includes(b.spaeter) ? b.spaeter : 0, stimmen: (Array.isArray(b.st) ? b.st.slice(0, 9) : []).filter((x) => Array.isArray(x) && Number.isFinite(x[0])).map((x) => [x[0] | 0, x[1] > 0 ? 1 : -1]) })); }
}

// ───────────────────────────────────────────────────────────────────── Neue Gattungen ──

/**
 * Ein Geist denkt sich eine neue Gattung aus: ein bis drei Teile, die er kennt, ein Ort, ein Gang.
 * @param {Array} vorrat bekannte Arten { dom, p: Programm, src: Text, name, sinn, seed }, @param {function} netz siehe domains/gebilde.js
 */
export function erfinde(rnd, g, vorrat, netz, schon = []) {
  const pick = (L) => L[Math.floor(rnd() * L.length)], L = vorrat.filter((a) => TEILE.includes(a.dom)); if (!L.length) return null;
  for (let t = 0; t < 12; t++) {
    const n = 1 + Math.floor(rnd() * 2.99), T = []; for (let i = 0; i < n; i++) { const d = pick(i ? ['form', 'form', 'koerper', 'wesen', 'bauwerk'] : ['koerper', 'form', 'form', 'bauwerk', 'wesen']), M = L.filter((a) => a.dom === d), N = M.filter((a) => (a.sinn || 0) === g.neigung), a = N.length > 1 && rnd() < 0.75 ? pick(N) : M.length ? pick(M) : pick(L); T.push({ dom: a.dom, p: a.p, src: a.src, seed: 7, name: a.name }); }
    const ort = pick(ORTE), gang = pick(GEHT[ort]), rez = { teile: T, ort, gang }, key = kennung(rez); if (schon.some((r) => kennung(r) === key)) continue; return ruesten(rez, netz);
  } return null;
}
const kennung = (r) => `${r.ort}|${r.teile.map((t) => t.src).join('|')}`;
/** Ein Rezept als Daten und zurück. lies(text, dom) → Programm oder null */
export const rezeptText = (r) => ({ ort: r.ort, gang: r.gang, teile: r.teile.map((t) => ({ dom: t.dom, src: t.src, name: t.name })) });
export function rezeptLies(j, lies) {
  if (!j || typeof j !== 'object' || !ORTE.includes(j.ort) || !Array.isArray(j.teile)) return null; const T = []; for (const t of j.teile.slice(0, 3)) { if (!t || !TEILE.includes(t.dom) || typeof t.src !== 'string') return null; const p = lies(t.src, t.dom); if (!p) return null; T.push({ dom: t.dom, p, src: t.src, seed: 7, name: wort(t.name, 40) }); }
  return T.length ? { teile: T, ort: j.ort, gang: GAENGE.includes(j.gang) && GEHT[j.ort].includes(j.gang) ? j.gang : GEHT[j.ort][0] } : null;
}
export const willeText = (g) => toText(g.wille);
