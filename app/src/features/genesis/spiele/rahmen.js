// Der gemeinsame Rahmen aller Minispiele: Startkarte, Anzeige im Spiel, Zurufe, Pause, Ergebnis. Er kennt keine Spielregeln; jedes Spiel
// sagt ihm, was dasteht. Gestaltet wie die übrige Oberfläche (spiel.css), eigene Regeln stehen in spiele.css.

import { t } from '../../../ui/i18n.js';
import { fuell } from './texte.js';

const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }, knopf = (cls, text, tu) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); tu(); }); return b; };
export const svg = (d, cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); for (const x of [].concat(d)) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', x); s.append(p); } return s; };
export const ZEICHEN = {
  tinte: 'M12 3.5c-4.6 0-7.2 3-7.2 6.3 0 2 .9 3.2 1 4.6.1 1.5-1.4 2.1-1.2 3.6.2 1.3 1.8 1.4 2.5.3.5-.8.6-1.8 1.4-1.8s.7 1.4.9 2.4c.2 1.2.9 2.1 2.6 2.1s2.4-.9 2.6-2.1c.2-1 .1-2.4.9-2.4s.9 1 1.4 1.8c.7 1.1 2.3 1 2.5-.3.2-1.5-1.3-2.1-1.2-3.6.1-1.4 1-2.6 1-4.6 0-3.3-2.6-6.3-7.2-6.3z', echo: ['M9.5 5.5a3.4 3.4 0 110 6.8 3.4 3.4 0 010-6.8zM3.8 19.2c.4-3.4 2.6-5 5.7-5s5.300 1.600 5.700 5', 'M15 5.900a3.200 3.200 0 010 6M17.200 14.600c1.900.8 3 2.300 3.300 4.600'], blase: ['M12 3.200a8.800 8.800 0 100 17.600 8.800 8.800 0 000-17.600z', 'M12 7.400V12l3 2.200', 'M6.600 8.600c.7-1.300 1.700-2.200 3-2.700'], luft: ['M3 8.800h10.600c3.400 0 3.400-5 .3-5-1.500 0-2.300 1-2.300 2.100', 'M3 12.600h15c3.800 0 3.700 5.600.2 5.600-1.600 0-2.500-1.100-2.500-2.300', 'M3 16.400h7.600c2.800 0 2.800 4.200.2 4.200-1.200 0-1.900-.8-1.900-1.700'], wurzel: ['M2.500 19.500c2-9 5.600-13 9.500-13s7.500 4 9.500 13', 'M7.200 19.500c.9-5.600 2.500-8.200 4.800-8.200s3.900 2.600 4.800 8.200', 'M4.300 14.400h4M15.700 14.400h4M7.800 9.600l2 2.600M16.200 9.600l-2 2.600'],
  zu: 'M6 6l12 12M18 6L6 18', pause: 'M9 6v12M15 6v12', uhr: ['M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17z', 'M12 7.500V12l2.800 1.900'], pokal: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v3M8.500 20h7M10 17h4', auge: 'M3 12c2.500-4.300 5.500-6.500 9-6.500s6.500 2.200 9 6.500c-2.500 4.300-5.500 6.500-9 6.500S5.500 16.300 3 12zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
};
export const zeit = (s, n = 2) => { const m = Math.floor(s / 60), r = s - m * 60; return m ? `${m}:${r < 10 ? '0' : ''}${r.toFixed(n)}` : r.toFixed(n); };

export class Rahmen {
  constructor() { const E = (this.el = el('div')); E.id = 'spiele'; this.blende = el('div', 'mg-blende'); this.hud = el('div', 'mg-hud'); this.karteEl = el('div', 'mg-karte'); this.gross = el('div', 'mg-gross'); this.rufe = el('div', 'mg-rufe'); this.hinweis = el('div', 'mg-hinweis'); this.kleckse = el('div', 'mg-kleckse'); E.append(this.kleckse, this.hud, this.rufe, this.gross, this.hinweis, this.blende, this.karteEl); document.body.append(E); const l = el('link'); l.rel = 'stylesheet'; l.href = new URL('./spiele.css', import.meta.url).href; document.head.append(l); this.H = {}; }
  /** true, solange eine Karte offen ist, die eine Antwort will */
  get offen() { return this.karteEl.classList.contains('is-on'); }

  // ─────────────────────────────────────────────────────────────── Karten ──

  _karte(cls, ...teile) { document.body.dataset.sprich = '1'; const k = el('div', `mg-blatt ${cls}`); k.append(...teile.filter(Boolean)); this.karteEl.replaceChildren(k); void this.karteEl.offsetWidth; this.karteEl.classList.add('is-on'); k.scrollTop = 0; return k; }
  zu() { this.karteEl.classList.remove('is-on'); clearTimeout(this._zt); this._zt = setTimeout(() => { if (!this.offen) this.karteEl.replaceChildren(); }, 400); if (!this.karteBleibt) delete document.body.dataset.sprich; }

  /**
   * Startkarte. o: { kicker, name, regel, tipps: [kleine Hinweise], zusatz, gegnerTitel, gegner: [{ bild, name, stil, text, farbe }], werte: [[Zeichen, Beschriftung, Wert]], wahl: { titel, liste: [{ id, name, info, bild }], aktiv, tu(id) }, ja, nein, spielen }
   */
  start(o) {
    const kopf = el('header'), G = el('div', 'mg-gegner'), W = el('div', 'mg-werte'); kopf.append(el('small', '', o.kicker), el('h2', '', o.name), el('p', '', o.regel)); if (o.tipps?.length) { const u = el('ul', 'mg-tipps'); for (const x of o.tipps) u.append(el('li', '', x)); kopf.append(u); } if (o.zusatz) kopf.append(el('p', 'muted', o.zusatz));
    for (const g of o.gegner || []) { const z = el('div', 'mg-wer'), tx = el('div'), n = el('b', '', g.name); if (g.farbe) z.style.setProperty('--f', g.farbe); if (g.stil) n.append(el('i', '', g.stil)); tx.append(n, el('span', '', g.text)); z.append(g.bild || el('span', 'mg-leer'), tx); G.append(z); } for (const [z, b, w] of o.werte || []) { const d = el('div'); d.append(svg(ZEICHEN[z] || ZEICHEN.uhr), el('span', '', b), el('b', '', w)); W.append(d); }
    let wahl = null; if (o.wahl) { wahl = el('div', 'mg-wahl'); const info = el('p', 'mg-wahl-info'), reihe = el('div', 'mg-reihe'), zeig = (x) => { info.replaceChildren(el('b', '', x.name), document.createTextNode(` ${x.info}`)); for (const b of reihe.children) { const an = b.dataset.id === x.id; b.classList.toggle('is-on', an); b.setAttribute('aria-pressed', an); } }; for (const x of o.wahl.liste) { const b = knopf('', null, () => { o.wahl.tu(x.id); zeig(x); }); b.dataset.id = x.id; b.setAttribute('aria-label', x.name); b.append(x.bild); reihe.append(b); } zeig(o.wahl.liste.find((x) => x.id === o.wahl.aktiv) || o.wahl.liste[0]); wahl.append(el('h3', '', o.wahl.titel), reihe, info); }
    const fuss = el('footer'); fuss.append(knopf('cta', o.spielen || t('mgSpielen'), o.ja), knopf('ghost', t('mgNein'), o.nein)); const mitte = el('div', 'mg-mitte'); if (wahl) mitte.append(wahl); if (o.gegner?.length) mitte.append(el('h3', '', o.gegnerTitel || t('mgGegner')), G); if (o.werte?.length) mitte.append(W); return this._karte('mg-start', kopf, mitte, fuss);
  }
  pause(weiter, raus) { const f = el('footer'), k = el('header'); k.append(el('h2', '', t('mgPause')), el('p', '', t('mgPauseText'))); f.append(knopf('cta', t('mgWeiter'), weiter), knopf('ghost', t('mgRaus'), raus)); return this._karte('mg-klein', k, f); }
  /** Ergebnis. o: { titel, unter, marken: [Text…], liste: [{ platz, name, wert, du, farbe }], geschichte, werte, nochmal(), fertig() } */
  ergebnis(o) {
    const k = el('header'), L = el('ol', 'mg-liste'), W = el('div', 'mg-werte'), f = el('footer'); k.append(el('small', '', o.unter), el('h2', '', o.titel)); if (o.marken?.length) { const m = el('div', 'mg-marken'); for (const x of o.marken) m.append(el('span', '', x)); k.append(m); } for (const x of o.liste || []) { const li = el('li', x.du ? 'ist-du' : ''); if (x.farbe) li.style.setProperty('--f', x.farbe); li.append(el('i', '', x.platz), el('b', '', x.name), el('span', '', x.wert)); L.append(li); } for (const [z, b, w] of o.werte || []) { const d = el('div'); d.append(svg(ZEICHEN[z] || ZEICHEN.uhr), el('span', '', b), el('b', '', w)); W.append(d); } if (o.nochmal) f.append(knopf('cta', t('mgNochmal'), o.nochmal)); f.append(knopf(o.nochmal ? 'ghost' : 'cta', t('mgFertig'), o.fertig)); const m = el('div', 'mg-mitte'); if (o.geschichte) m.append(el('p', 'mg-geschichte', o.geschichte)); if (o.liste?.length) m.append(L); if (o.werte?.length) m.append(W); return this._karte('mg-ende', k, m, f);
  }

  // ─────────────────────────────────────────────────────── Anzeige im Spiel ──

  /** o: { rennen: true } große Platzzahl, Runden, Karte und Extra – sonst { titel } mit Punkten und Zeit, auf Wunsch mit kleinem Plan (plan). halt(): Knopf oben rechts; extra(): Knopf unten */
  anzeige(o) {
    const H = (this.H = {}); this.hud.replaceChildren(); this.hud.className = `mg-hud${o.rennen ? ' ist-rennen' : ''}`; const links = el('div', 'mg-links'), rechts = el('div', 'mg-rechts'); if (o.rennen) { H.platz = el('b', '', '6'); H.von = el('span', '', '/6'); const p = el('div', 'mg-platz'); p.append(H.platz, H.von); H.runde = el('div', 'mg-runde'); H.zeit = el('div', 'mg-zeit', '0.00'); H.los = el('div', 'mg-rundenzeit'); links.append(p, H.runde, H.zeit, H.los); H.karte = el('canvas', 'mg-plan'); H.extra = knopf('mg-extra', null, o.extra); H.extra.setAttribute('aria-label', 'Extra'); H.extra.append(svg(ZEICHEN.luft)); this.hud.append(H.extra); } else { H.titel = el('div', 'mg-titel', o.titel); H.werte = el('div', 'mg-punkte'); H.zeit = el('div', 'mg-zeit'); H.balken = el('div', 'mg-balken'); H.balken.append(el('i')); links.append(H.titel, H.werte, H.zeit, H.balken); if (o.plan) H.karte = el('canvas', 'mg-plan'); }
    const h = knopf('round small mg-halt', null, o.halt); h.setAttribute('aria-label', t('mgPause')); h.append(svg(ZEICHEN.pause)); rechts.append(h); if (H.karte) rechts.append(H.karte); this.hud.append(links, rechts); this.hud.classList.add('is-on'); document.body.dataset.mg = '1'; return H;
  }
  anzeigeZu() { this.hud.classList.remove('is-on'); delete document.body.dataset.mg; this.rufe.replaceChildren(); this.gross.classList.remove('is-on'); this.hinweis.classList.remove('is-on'); this.klecks(0); }
  /** Setzt einen Text nur, wenn er sich geändert hat */
  text(k, x) { const e = this.H[k]; if (e && e._t !== x) { e._t = x; e.textContent = x; return true; } return false; }

  /** Ein großes Wort in der Mitte */
  wort(text, ms = 1200, cls = '') { const g = this.gross; g.className = `mg-gross ${cls}`; g.textContent = text; void g.offsetWidth; g.classList.add('is-on'); clearTimeout(this._gt); this._gt = setTimeout(() => g.classList.remove('is-on'), ms); }
  /** Ein leiser Hinweis zur Bedienung */
  tipp(text, ms = 4200) { this.hinweis.textContent = text; this.hinweis.classList.add('is-on'); clearTimeout(this._ht); this._ht = setTimeout(() => this.hinweis.classList.remove('is-on'), ms); }
  /** Jemand ruft etwas: Name und Satz, höchstens zwei zugleich */
  ruf(name, text, farbe, ms = 2600) { const r = el('div', 'mg-ruf'); if (farbe) r.style.setProperty('--f', farbe); r.append(el('b', '', name), el('span', '', text)); this.rufe.append(r); while (this.rufe.children.length > 2) this.rufe.firstChild.remove(); requestAnimationFrame(() => r.classList.add('is-on')); setTimeout(() => { r.classList.remove('is-on'); setTimeout(() => r.remove(), 350); }, ms); }
  /** Tinte auf dem Bild: k 0…1 */
  klecks(k) { const K = this.kleckse; if (k > 0 && !K.childElementCount) for (let i = 0; i < 7; i++) { const b = el('i'); b.style.cssText = `left:${8 + ((i * 37) % 84)}%;top:${10 + ((i * 53) % 66)}%;width:${22 + ((i * 29) % 26)}vmax;--r:${(i * 71) % 360}deg`; K.append(b); } K.style.opacity = k; if (k <= 0 && K.childElementCount) K.replaceChildren(); }

  /** Kurz dunkel, dann tu(), dann wieder hell */
  async wechsel(tu, ms = 340) { const b = this.blende; b.style.transitionDuration = `${ms}ms`; b.classList.add('is-on'); await new Promise((r) => setTimeout(r, ms + 40)); try { await tu(); } finally { await new Promise((r) => setTimeout(r, 90)); b.classList.remove('is-on'); } }
  anzeigeText(key, ...a) { return fuell(key, ...a); }
}
