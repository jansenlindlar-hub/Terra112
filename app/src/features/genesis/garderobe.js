// Die Garderobe: Was das Atelier erfindet (evolve/atelier.js), kommt hier ins Menü, sobald es fertig ist – und zurück geht, was
// man wirklich anzieht. Fragebögen gibt es nicht: Wer etwas eine Weile trägt, mag es; wer es nach Sekunden ablegt, eher nicht.

import { extendStrings, getLanguage, t } from '../../ui/i18n.js';
import { toast } from '../../ui/feedback.js';
import { bildAdresse } from '../../avatar/wesen_bild.js';
import START from '../../evolve/atelier_start.js';

extendStrings({
  de: { atTitel: 'Aus dem Atelier', atInfo: 'GENESIS entwirft Gestalten und Kleider, die es noch nie gab. Was du trägst oder magst, bleibt für immer und gibt den nächsten Entwürfen die Richtung.', atVon: 'entworfen von {0}', atAn: 'Anziehen', atMag: 'Gefällt mir', atNicht: 'Nicht meins', atGemerkt: '„{0}“ bleibt für immer in deiner Garderobe.', atWeg: '„{0}“ macht Platz für Neues.', atNeu: 'Neu im Atelier: {0}' },
  en: { atTitel: 'From the atelier', atInfo: 'GENESIS designs beings and clothes that never existed before. What you wear or like stays for good and guides the next designs.', atVon: 'designed by {0}', atAn: 'Put on', atMag: 'I like it', atNicht: 'Not for me', atGemerkt: '“{0}” stays in your wardrobe for good.', atWeg: '“{0}” makes room for something new.', atNeu: 'New in the atelier: {0}' },
});
const fuell = (k, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(k)), WEILE = 40, LANGE = 240, KURZ = 7;

export class Garderobe {
  /** @param {{ app, evo }} o  evo.atelier: die Sammlung oder null, evo.on('atelier'), evo.reaktion(L) */
  constructor({ app, evo }) {
    this.app = app; this.evo = evo; this.zeit = new Map(); this.offen = []; this.an = new Set(); this.d = null; this.bringe(evo.atelier || START); evo.on?.('atelier', (d) => this.bringe(d)); this.uhr = setInterval(() => this._takt(), 1000);
  }
  _name(x) { return x.name?.[getLanguage()] || x.name?.de || String(x.name || ''); }
  /** Eine neue Fassung der Sammlung: alles davon steht danach im Menü */
  bringe(d) { if (!d || !Array.isArray(d.figuren) || !Array.isArray(d.kleider)) return; this.d = d; const n = (L) => L.map((x) => ({ id: x.id, plan: x.plan, name: this._name(x), kleider: x.kleider })); this.app.avatars.erfinde({ figuren: n(d.figuren), kleider: n(d.kleider) }); }
  finde(id) { return this.d?.figuren.find((x) => x.id === id) || this.d?.kleider.find((x) => x.id === id) || null; }

  /** Jede Sekunde: Was trägt man gerade, und wie lange schon? Nur, wenn man wirklich unterwegs ist */
  _takt() {
    const { app, zeit } = this; if (document.visibilityState !== 'visible' || app.state !== 'world') return; const look = app.avatars.look || {}, jetzt = new Set([look.figure, ...(Array.isArray(look.kleid) ? look.kleid : [])].filter((id) => this.finde(id)));
    for (const id of jetzt) { const s = (zeit.get(id) || 0) + 1; zeit.set(id, s); if (s === WEILE) this.offen.push({ id, r: 1 }); if (s === LANGE) this.offen.push({ id, r: 1.5 }); } for (const id of this.an) if (!jetzt.has(id) && zeit.get(id) <= KURZ) { this.offen.push({ id, r: 0 }); zeit.delete(id); } this.an = jetzt; this._melde();
  }
  /** Was sich angesammelt hat, geht an das Atelier, sobald es wach ist */
  _melde() { if (!this.offen.length) return; if (this.evo.reaktion?.(this.offen)) this.offen = []; else if (this.offen.length > 40) this.offen.splice(0, 20); }
  /** Herz (+1) oder Ablehnung (−1) */
  herz(id, v) { const x = this.finde(id); if (!x) return; this.offen.push({ id, h: Math.sign(v) }); this._melde(); toast(fuell(v > 0 ? 'atGemerkt' : 'atWeg', this._name(x)), 3600); }
  /** Anziehen: eine Gestalt mit dem, was zu ihr passt, oder ein Kleid zu dem, was man schon trägt */
  trage(id) { const x = this.finde(id), { app } = this, look = app.avatars.look; if (!x) return; if (this.d.figuren.includes(x)) app.setLook({ figure: id, kleid: (x.kleider || []).filter((k) => this.finde(k)) }); else app.setLook({ kleid: [...(look.kleid || []).filter((k) => this.finde(k)?.plan.art !== x.plan.art && k !== id), id].slice(-5) }); }

  /** Für die Seite „GENESIS“ im Menü: die drei jüngsten Stücke zum Anprobieren. h: der Elementbauer des Menüs */
  panel(body, h) {
    const { d, app } = this, alle = [...d.figuren, ...d.kleider], neu = (d.neu || []).map((id) => alle.find((x) => x.id === id)).filter(Boolean).slice(-3).reverse(), L = neu.length ? neu : [d.figuren[0], d.figuren[Math.floor(d.figuren.length / 2)], d.kleider[0]].filter(Boolean), traeger = d.figuren.find((x) => x.id === app.avatars.look?.figure)?.plan || d.figuren[0]?.plan;
    body.append(h('h3', { text: t('atTitel') }), h('p', { class: 'muted', text: t('atInfo') }), ...L.map((x, i) => {
      const figur = d.figuren.includes(x), bild = h('span', { 'aria-hidden': 'true', style: 'flex:none;width:72px;height:72px;border-radius:12px;background:rgba(241,245,243,.07) center/cover' }), ja = h('button', { class: 'ghost', type: 'button', text: t('atMag'), onclick: () => { this.herz(x.id, 1); ja.classList.add('is-on'); nein.classList.remove('is-on'); } }), nein = h('button', { class: 'ghost', type: 'button', text: t('atNicht'), onclick: () => { this.herz(x.id, -1); nein.classList.add('is-on'); ja.classList.remove('is-on'); } });
      setTimeout(() => { if (bild.isConnected !== false) bild.style.backgroundImage = `url("${bildAdresse(figur ? x.plan : traeger, figur ? [] : [x.plan], { breite: 96, hoehe: 96, nah: figur ? 0 : 0.5 })}")`; }, 60 + i * 60);
      return h('div', { class: 'gen-kind' }, bild, h('div', {}, h('b', { text: this._name(x) }), h('small', { text: fuell('atVon', x.von || 'GENESIS') }), h('div', { class: 'row' }, h('button', { class: 'ghost', type: 'button', text: t('atAn'), onclick: () => this.trage(x.id) }), ja, nein)));
    }));
  }
  dispose() { clearInterval(this.uhr); }
}
