// „Augen zu“: Es wird langsam dunkel. Du streichst, bis du eine der drei Rillen spürst, und nimmst den Finger weg. Noch im Dunkeln hörst du deinen eigenen Strich über dich hinwegziehen.
// Du sagst, welche Rille es war. Dann wird es hell, und du stehst in ihr. Gezählt wird, was du erkannt hast; ob du sofort wusstest, wo du bist, sagst nur du.
import { h, zahl } from '../../features/genesis/labor/huelle.js';
import { bus } from '../../core/events.js';
import { RILLEN } from './stoffe.js';
import { T, knopf } from './leiste.js';
const warte = (ms) => new Promise((r) => setTimeout(r, ms)), NAME = [['Die erste, mittelbreite', 'The first, medium wide'], ['Die zweite, breite', 'The second, wide'], ['Die letzte, schmale', 'The last, narrow']];
/** Die drei Rillen als Zeichen: Breite und Abstand maßstäblich, eine hervorgehoben */
export function zeichen(i) { const von = RILLEN[0][0] - 1, lang = RILLEN[2][0] - von + 1, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 100 26'); s.setAttribute('class', 'gs-zeichen'); s.setAttribute('aria-hidden', 'true'); RILLEN.forEach(([z, w], k) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'), b = (w / lang) * 100 * 1.5; r.setAttribute('x', ((z - von) / lang) * 100 - b / 2); r.setAttribute('width', b); r.setAttribute('y', 3); r.setAttribute('height', 20); r.setAttribute('rx', 1.5); r.setAttribute('fill', k === i ? 'currentColor' : 'rgba(255,255,255,.22)'); s.append(r); }); return s; }
export class AugenZu {
  constructor(g) { this.g = g; this.aus = []; }
  _hoer(n, f) { this.aus.push(bus.on(n, f)); }
  _sag(...K) { this.text.replaceChildren(...K.filter(Boolean)); }
  los() {
    const g = this.g; if (g.phase !== 'fuehlt' || !g.ort?.F.muschel || g.augen) return false; g.augen = this; g.leiste?.zeige(false); this.el = h('div', { class: 'gs-dunkel' }); this.text = h('div', { class: 'gs-dunkeltext', role: 'status' }); document.body.append(this.el, this.text); this._sag(h('p', { text: T('Gleich wird es langsam dunkel. Streich über die Muschel, bis du eine der drei Rillen spürst, und nimm den Finger dort weg.', 'It will slowly get dark. Stroke across the shell until you feel one of the three grooves, then lift your finger.') }), h('div', { class: 'gs-knoepfe' }, knopf(T('Augen zu', 'Eyes closed'), () => this.dunkel(), { wichtig: true }), knopf(T('Doch nicht', 'Not now'), () => this.ende()))); return true;
  }
  async dunkel() {
    const g = this.g; this.el.classList.add('ist-zu'); this._sag(h('p', { text: T('Streich jetzt.', 'Stroke now.') }), knopf(T('Licht an', 'Lights on'), () => this.ende())); await warte(1300); if (!g.augen) return; let fertig = false; this._hoer('gespuer:los', async () => { if (fertig) return; /* Auch wer in der Rille liegen bleibt, war zuletzt in ihr: Die Kante hinein zählt genauso wie die hinaus */ const i = g._ueber.at(-1)?.rille; if (i === undefined) { this._sag(h('p', { text: T('Das war noch keine Rille. Die Muschel liegt oben auf der Platte.', 'No groove yet. The shell lies at the upper end of the board.') }), knopf(T('Licht an', 'Lights on'), () => this.ende())); return; } fertig = true; await this.hinein(i); });
  }
  async hinein(i) {
    const g = this.g, S = g.str; this.ziel = i; this.mehrere = new Set(g._ueber.map((x) => x.rille)).size; this._sag(h('p', { text: T('Hör hin.', 'Listen.') })); await warte(350); void S; if (!g.schrumpfe(i)) { this.ende(); return; } g._echo = 0; for (let k = 0; k < 60 && g.phase !== 'kerbe'; k++) await warte(100); if (!g.augen) return; const da = g.letzte && g.riese.ziehe(g.letzte, Math.max(0.35, g.W.echo || 0.5)); if (da) { for (let k = 0; k < 160 && g.riese.laeuft && g.riese.A.t < g.riese.A.dauer; k++) await warte(100); } const t0 = performance.now(); this._sag(h('p', { text: T('Über welche Rille bist du zuletzt gestrichen?', 'Which groove did you cross last?') }), h('div', { class: 'gs-wahl' }, NAME.map((n, k) => { const b = knopf('', () => this.antwort(k, performance.now() - t0), { name: T(n[0], n[1]) }); b.append(zeichen(k), h('span', { text: T(n[0], n[1]) })); return b; }), knopf(T('Das weiß ich nicht', 'I don’t know'), () => this.antwort(-1, performance.now() - t0))));
  }
  async antwort(k, ms) {
    const g = this.g; this.a = { ziel: this.ziel, antwort: k, ms: Math.round(ms), zeit: Date.now(), W: { ...g.W }, mehrere: this.mehrere }; this._sag(); this.el.classList.remove('ist-zu'); await warte(1700); if (!g.augen) return; this._sag(h('p', { text: T('Wusstest du beim Öffnen gleich, wo du stehst?', 'When you opened your eyes, did you know where you were standing?') }), h('div', { class: 'gs-knoepfe' }, ...[[T('Sofort', 'At once'), 2], [T('Nach einem Moment', 'After a moment'), 1], [T('Nein', 'No'), 0]].map(([n, w]) => knopf(n, () => this.schluss(w)))));
  }
  schluss(w) {
    const g = this.g, a = this.a; a.klar = w; g.augenbuch.push(a); if (g.augenbuch.length > 200) g.augenbuch.shift(); g.sichere(); const L = g.augenbuch, r = L.filter((x) => x.antwort === x.ziel).length; this._sag(h('p', { text: a.antwort === a.ziel ? T(`Stimmt, es war ${NAME[a.ziel][0].toLowerCase()} Rille. Du stehst mitten in ihr.`, 'Right. You are standing in the middle of it.') : T(`Es war ${NAME[a.ziel][0].toLowerCase()} Rille. Du stehst in ihr.`, 'It was a different one. You are standing in it.') }), h('p', { class: 'muted', text: T(`Bisher ${zahl(r)} von ${zahl(L.length)} erkannt. Raten träfe etwa jede dritte.`, `${r} of ${L.length} recognised so far. Guessing would hit about one in three.`) }), knopf(T('Umsehen', 'Look around'), () => this.ende())); clearTimeout(this._z); this._z = setTimeout(() => this.ende(), 12000);
  }
  ende() { const g = this.g; clearTimeout(this._z); for (const f of this.aus) f?.(); this.aus = []; this.el?.classList.remove('ist-zu'); const e = this.el, t = this.text; t?.remove(); setTimeout(() => e?.remove(), 1500); if (g.augen === this) g.augen = null; if (g.phase === 'fuehlt') g.leiste?.zeige(true); }
}
