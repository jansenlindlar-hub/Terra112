// Die Seite „Bibliothek“ im Menü: wie viel es je Art gibt, was zuletzt dazukam, blättern mit Bildern, hören, mögen, Verwandte.
// Dazu der Abschnitt „Meine Welt“ auf der Seite von GENESIS: sichern, wiederherstellen und der Weg zurück.

import './texte.js';
import { getLanguage, t } from '../ui/i18n.js';
import { toast } from '../ui/feedback.js';
import { host } from '../platform/host.js';
import { ARTEN, unterart } from './arten.js';

const fuell = (k, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(k)), nf = (x, d = 0) => new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: d }).format(x), wort = (k) => (t(k) === k ? '' : t(k)), JE = 24;
const seit = (ms) => { const s = (ms - Date.now()) / 1000, f = new Intl.RelativeTimeFormat(getLanguage(), { numeric: 'auto' }); for (const [n, e] of [[86400 * 30, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']]) if (-s >= n) return f.format(Math.round(s / n), e); return f.format(0, 'minute'); };
const STIL = `.bb-netz { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 12px; margin: 14px 0; } .bb-karte { display: block; text-align: left; min-width: 0; } .bb-karte canvas, .bb-gross canvas { display: block; width: 100%; aspect-ratio: 1; border-radius: 14px; background: radial-gradient(circle at 50% 78%, rgba(241, 245, 243, 0.12), rgba(241, 245, 243, 0.04)); }
.bb-karte b { display: block; font-weight: 500; font-size: 13px; margin-top: 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .bb-karte small { color: var(--haze); font-size: 12px; } .bb-karte b.is-lieb::before { content: '♥ '; color: var(--ember); } .bb-gross { max-width: 340px; margin: 10px 0 14px; } .bb-arten { margin: 14px 0 4px; } .bb-arten small { opacity: 0.65; margin-left: 4px; } .bb-seite pre { white-space: pre-wrap; overflow-wrap: anywhere; font: 400 12px/1.5 ui-monospace, Menlo, monospace; padding: 10px 12px; border-radius: 10px; background: rgba(241, 245, 243, 0.06); } .bb-seite .row, .bb-welt .row { margin-top: 12px; gap: 8px; } .bb-seite .is-on { border-color: var(--ember); color: var(--ember); } .bb-welt .is-warn { border-color: var(--ember); color: var(--ember); }`;

/** Bilder aus dem Malfaden; er endet, wenn eine Weile niemand mehr blättert */
class Bilder {
  constructor() { this.w = null; this.nr = 0; this.wartet = new Map(); this.fertig = new Map(); }
  async _mal(e, w, h) { if (this.ohne || typeof Worker === 'undefined') { await new Promise((r) => setTimeout(r, 30)); return (await import('./maler.js')).malen(e, w, h); } if (!this.w) { this.w = new Worker(new URL('./malfaden.js', import.meta.url), { type: 'module', name: 'bibliotheksbilder' }); this.w.onmessage = ({ data: m }) => { this.wartet.get(m.id)?.ja(m.b); this.wartet.delete(m.id); if (!this.wartet.size) { clearTimeout(this.uhr); this.uhr = setTimeout(() => this.ende(), 30000); } }; this.w.onerror = (x) => { x.preventDefault?.(); this.ohne = true; const L = [...this.wartet.values()]; this.wartet.clear(); this.ende(); for (const q of L) this._mal(q.e, q.w, q.h).then(q.ja, () => q.ja(null)); }; } clearTimeout(this.uhr); return new Promise((ja) => { const id = ++this.nr; this.wartet.set(id, { ja, e, w, h }); this.w.postMessage({ id, e, w, h }); }); }
  /** Eine Leinwand, die sich füllt, sobald das Bild da ist. gross: Bildpunkte */
  bild(e, gross) { const c = document.createElement('canvas'), k = `${e.a}/${e.i}/${gross}`; c.width = c.height = gross; c.setAttribute('aria-hidden', 'true'); let p = this.fertig.get(k); if (!p) { p = this._mal(e, gross, gross); this.fertig.set(k, p); if (this.fertig.size > 160) this.fertig.delete(this.fertig.keys().next().value); } p.then((b) => { if (b) c.getContext('2d').putImageData(new ImageData(b.daten, b.breite, b.hoehe), 0, 0); }).catch(() => {}); return c; }
  ende() { this.w?.terminate(); this.w = null; }
}

export class Lesesaal {
  /** @param {object} o { app, evo, gen } */
  constructor({ app, evo, gen }) { this.app = app; this.evo = evo; this.bib = evo.bib; this.gen = gen; this.B = new Bilder(); this.art = 'werk'; if (!document.getElementById('bb-stil')) document.head.append(Object.assign(document.createElement('style'), { id: 'bb-stil', textContent: STIL })); }
  _name(e) { const n = e.n && typeof e.n === 'object' ? e.n[getLanguage()] || e.n.de : e.n; return n || (e.a === 'weise' ? wort('bbA_weise') : (e.a === 'stueck' && wort(`bbM_${unterart(e)}`)) || wort(`bbU_${unterart(e)}`) || wort(`bbA_${e.a}`) || e.a); }
  _wann(e) { return e.t > 1.6e12 ? seit(e.t) : t('bbFrueher'); }

  // ─────────────────────────────────────────────────────────────────────────── Blättern ──

  async zeig(body, h) {
    this.h = h; const S = (this.el = h('section', { class: 'bb-seite' })); body.append(S); this.bib.dauerhaft(); let K = await this.bib.stand().catch(() => null); if (K && !(K.arten.stueck && K.arten.wesen)) { S.append(h('h3', { text: t('bbTitel') }), h('p', { class: 'muted', role: 'status', text: t('bbRaeumt') })); await this.gen?.sammler?.jetzt(); K = await this.bib.stand().catch(() => null); S.replaceChildren(); } if (!S.isConnected || !K) return; const alle = Object.values(K.arten).reduce((a, b) => a + b, 0), neu = Math.max(0, ...Object.values(K.zuletzt)); S.append(h('h3', { text: t('bbTitel') }), h('p', { class: 'muted', text: t('bbInfo') }));
    if (!alle) { S.append(h('p', { text: t('bbLeer') })); return; } S.append(h('p', { text: fuell('bbZahl', nf(alle), neu > 1.6e12 ? seit(neu) : t('bbFrueher')) })); if (K.voll) S.append(h('p', { class: 'muted', text: t('bbVoll') })); const da = [...ARTEN, ...Object.keys(K.arten).filter((a) => !ARTEN.includes(a))].filter((a) => K.arten[a]); if (this.art !== 'herz' && !K.arten[this.art]) this.art = da[0];
    const wahl = h('div', { class: 'seg bb-arten' }, ...[...da, ...(K.herzen ? ['herz'] : [])].map((a) => { const b = h('button', { type: 'button', 'data-a': a }, a === 'herz' ? t('bbLiebe') : wort(`bbA_${a}`) || a, h('small', { text: nf(a === 'herz' ? K.herzen : K.arten[a]) })); b.addEventListener('click', () => { this.art = a; this._liste(); }); return b; })); this.liste = h('div'); this.wahl = wahl; S.append(wahl, this.liste); this._liste();
  }
  async _liste() {
    const { h, liste, art } = this; for (const b of this.wahl.children) b.classList.toggle('is-on', b.dataset.a === art); const netz = h('div', { class: 'bb-netz' }), mehr = h('button', { class: 'ghost', type: 'button', text: t('bbMehr') }); liste.replaceChildren(netz, mehr); mehr.hidden = true; let ab = 0;
    const lade = async () => { mehr.disabled = true; const { L, n } = await this.bib.seite(art === 'herz' ? '' : art, { ab, n: JE, ...(art === 'herz' ? { nur: 'herz' } : {}) }); if (!netz.isConnected) return; ab += JE; for (const e of L) netz.append(this._karte(e)); mehr.hidden = ab >= n; mehr.disabled = false; }; mehr.addEventListener('click', lade); await lade();
  }
  _karte(e) { const { h } = this, b = h('button', { class: 'bb-karte', type: 'button', onclick: () => this._eins(e) }, this.B.bild(e, 132), h('b', { text: this._name(e) }), h('small', { text: this._wann(e) })); if (e.herz > 0) b.children[1].classList.add('is-lieb'); return b; }

  /** Ein Eintrag für sich */
  async _eins(e) {
    const { h, el } = this, oben = this.app.ui.menu.body, wo = oben.scrollTop, alt = [...el.children]; this.still(); const herz = (v, b, o) => h('button', { class: `ghost${e.herz === v ? ' is-on' : ''}`, type: 'button', text: t(v > 0 ? 'bbMag' : 'bbNicht') }), ja = herz(1), nein = herz(-1), setz = (v) => async () => { e.herz = e.herz === v ? 0 : v; ja.classList.toggle('is-on', e.herz === 1); nein.classList.toggle('is-on', e.herz === -1); await this.bib.herz(e.a, e.i, e.herz); if (e.herz && (e.a === 'wesen' || e.a === 'kleid')) this.gen?.garderobe?.herz(e.i, e.herz); if (e.herz && e.a === 'stueck') this.gen?.sound?.herz?.(e.herz, e.i); }; ja.addEventListener('click', setz(1)); nein.addEventListener('click', setz(-1));
    const zurueck = h('button', { class: 'ghost', type: 'button', text: t('bbZurueck'), onclick: () => { this.still(); el.replaceChildren(...alt); oben.scrollTop = wo; } }), hoer = e.a === 'stueck' || (e.a === 'werk' && e.i.startsWith('klang/')) ? h('button', { class: 'cta', type: 'button', text: t('bbHoeren') }) : null; hoer?.addEventListener('click', () => this._hoere(e, hoer)); const nah = h('div'), text = e.a === 'funktion' ? e.d.text : e.a === 'spiel' ? await import('../features/genesis/spiele/spielwort.js').then((m) => m.spielregel(e.d.g, getLanguage())).catch(() => '') : '';
    el.replaceChildren(zurueck, h('div', { class: 'bb-gross' }, this.B.bild(e, 340)), h('h3', { text: this._name(e) }), h('p', { class: 'muted', text: [(e.a === 'stueck' && wort(`bbM_${unterart(e)}`)) || wort(`bbU_${unterart(e)}`) || wort(`bbA_${e.a}`), e.v ? fuell('bbVon', e.v) : '', e.e ? fuell('bbEpoche', nf(e.e)) : '', this._wann(e)].filter(Boolean).join(' · ') }), text ? h(e.a === 'spiel' ? 'p' : 'pre', { text }) : '', h('div', { class: 'row' }, hoer, ja, nein), nah); oben.scrollTop = 0;
    const V = await this.bib.verwandte(e.a, e.i, 3).catch(() => []); if (V.length && nah.isConnected) nah.append(h('h3', { text: t('bbNah') }), h('div', { class: 'bb-netz' }, ...V.map((x) => this._karte(x))));
  }

  // ─────────────────────────────────────────────────────────────────────────────── Hören ──

  async _hoere(e, knopf) {
    if (this.spielt) { this.still(); return; } const s = this.app.sound; s.unlock?.(); const c = s.ctx; if (!c) return; knopf.textContent = t('bbStill'); const uhr = setInterval(() => { if (!knopf.isConnected || this.app.ui.menu.root.hidden) this.still(); }, 400), aus = (tu) => { this.spielt = () => { clearInterval(uhr); this.spielt = null; knopf.textContent = t('bbHoeren'); tu(); }; }; aus(() => {}); this.gen?.sound?.kapelle?.halt(0.8);
    if (e.a === 'stueck') { const [{ Werkbank }, { Kapelle }] = await Promise.all([import('../features/genesis/musik/werkbank.js'), import('../features/genesis/musik/kapelle.js')]); if (!this.spielt) return; const bank = new Werkbank(c), k = new Kapelle({ ctx: c, ziel: s.master, bank }); k.laut(0.62); aus(() => { k.ende(); setTimeout(() => bank.ende(), 1500); }); k.spiele({ id: e.i, g: e.d.g }, { ein: 0.4 }).fertig.then(() => this.still()); return; }
    const [{ KLANG, render }, { lang }, { canon, fromJSON }] = await Promise.all([import('../evolve/domains/klang.js'), import('../evolve/knapp.js'), import('../evolve/lang.js')]), q = lang(e.d.p, KLANG.B), p = q && fromJSON(q, KLANG, null, 1200), cp = p && canon(p); if (!cp || !this.spielt) { this.still(); return; } const d = render(cp, 22050, 3, 220), b = c.createBuffer(1, d.length, 22050), n = c.createBufferSource(), g = c.createGain(); b.getChannelData(0).set(d); g.gain.value = 0.5; n.buffer = b; n.connect(g); g.connect(s.master); n.start(); n.onended = () => this.still(); aus(() => { try { n.stop(); } catch { /* schon still */ } g.disconnect(); });
  }
  still() { this.spielt?.(); }

  // ────────────────────────────────────────────────────────────────────────── Meine Welt ──

  /** Abschnitt auf der Seite „GENESIS“: sichern, wiederherstellen, zurück */
  welt(body, h) {
    const { bib, app, evo } = this, S = h('section', { class: 'bb-welt' }), sagt = h('p', { class: 'muted', role: 'status' }), reihe = h('div', { class: 'row' }), knopf = (k, tu, cls = 'ghost') => h('button', { class: cls, type: 'button', text: t(k), onclick: tu }), prozent = (k) => (x) => { sagt.textContent = fuell(k, Math.round(x * 100)); }, tag = (ms) => new Date(ms).toLocaleString(getLanguage(), { dateStyle: 'medium', timeStyle: 'short' }), datei = h('input', { type: 'file', hidden: true }), warte = (an) => { for (const b of reihe.children) b.disabled = an; };
    const anfang = () => { reihe.replaceChildren(sichern, holen, datei); warte(false); }, neuLaden = () => { app.guard?.leaving?.(null); location.reload(); };
    const sichern = knopf('bbSichern', async () => { warte(true); try { this.gen?.spiel?.sichere(true); app.journal?.flush?.(); app.traces?.flush?.(); prozent('bbPackt')(0); await evo.sichern?.(); const w = evo.world, { datei: blob, bericht } = await bib.sichere({ name: w.name, epoche: w.epoch }, prozent('bbPackt')); sagt.textContent = fuell('bbFertig', nf(bericht.bytes / 1e6, 1)); const name = `TERRA-${(w.name || 'Welt').replace(/[^\p{L}\p{N}-]/gu, '')}-${new Date().toISOString().slice(0, 10)}.terra`;
      reihe.replaceChildren(knopf('bbTeilen', async () => { const ok = (host.canShareFiles && (await host.shareImage(blob, name, 'TERRA'))) || (await host.saveFile(blob, name)) === 'saved'; sagt.textContent = t(ok ? 'bbGesichert' : 'bbNichtGesichert'); if (ok) anfang(); }, 'cta'), knopf('bbZurueck', () => { sagt.textContent = ''; anfang(); })); } catch (e) { console.info('[genesis] Sicherung', e?.message || e); sagt.textContent = t('bbNichtGesichert'); anfang(); } }), holen = knopf('bbHolen', () => datei.click());
    datei.addEventListener('change', async () => { const f = datei.files?.[0]; datei.value = ''; if (!f) return; warte(true); const r = await bib.pruefeDatei(f, prozent('bbPrueft')).catch(() => ({ ok: false, grund: 'kaputt' })); if (!r.ok) { sagt.textContent = t(`bbG_${r.grund}`); anfang(); return; } sagt.textContent = `${fuell('bbDatei', tag(r.t), r.name || 'GENESIS', nf(r.epoche), nf(Object.values(r.arten).reduce((a, b) => a + b, 0)))} ${t('bbFrage')}`;
      reihe.replaceChildren(knopf('bbJa', async () => { warte(true); app.store.zu = true; const lief = evo.dreamer?.started; evo.dreamer?.stop(); const q = await bib.stelleWieder(f, prozent('bbSpielt')).catch(() => ({ ok: false, grund: 'speicher' })); if (q.ok) { neuLaden(); return; } app.store.zu = false; if (lief) evo._run(); sagt.textContent = t(`bbG_${q.grund}`); anfang(); }, 'cta'), knopf('bbNein', () => { sagt.textContent = ''; anfang(); })); });
    S.append(h('h3', { text: t('bbWelt') }), h('p', { class: 'muted', text: t('bbWeltInfo') }), reihe, sagt); anfang(); body.append(S);
    bib.davor().then((d) => { if (!d || !S.isConnected) return; let sicher = false; const b = knopf('bbDavor', async () => { if (!sicher) { sicher = true; b.textContent = t('bbDavorFrage'); b.classList.add('is-warn'); return; } b.disabled = true; app.store.zu = true; evo.dreamer?.stop(); const r = await bib.zurueck().catch(() => ({ ok: false })); if (r.ok) neuLaden(); else { app.store.zu = false; toast(t('bbNichtGesichert'), 4000); } }); S.append(h('p', { class: 'muted', text: fuell('bbDavorInfo', tag(d.t)) }), h('div', { class: 'row' }, b)); });
  }
}
