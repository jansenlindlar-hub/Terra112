// Menü: Tagebuch, Licht & Zeit, Wanderer, Einstellungen, Über TERRA.
// Wird bei jedem Öffnen aus dem aktuellen Zustand neu aufgebaut.

import { GARDEROBE, planVon } from '../avatar/figures.js';
import { bildAdresse } from '../avatar/wesen_bild.js';
import { t, getLanguage, formatDistance, formatCoords, compassWord } from './i18n.js';
import { toast, toastWeg } from './feedback.js';
import { stimmRegler } from './stimmregler.js';
import { ACCENT_COLORS, availableFigures } from '../avatar/index.js';
import { fileUrl, credits, listAreas } from '../library/library.js';
import { packung } from '../library/gepackt.js';
import { CONFIG } from '../config.js';
import { bus } from '../core/events.js';
import { host } from '../platform/host.js';
import { KLEIN } from '../core/geraet.js';

const $ = (id) => document.getElementById(id);
const bilder = new Map();       // Vorschaubilder der Wesen, einmal gerechnet
// Lizenzkürzel der Bibliothek in lesbarer Form
const licenseName = (id) => ({ PD: t('publicDomain'), 'PD-NASA': `${t('publicDomain')}, NASA`, 'PD-USGov': `${t('publicDomain')}, USGS/NASA`, 'CC0-1.0': 'CC0 1.0', 'CC-BY-4.0': 'CC BY 4.0', 'CC-BY-SA-4.0': 'CC BY-SA 4.0' })[id] || String(id);

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

export class Menu {
  constructor(app) {
    this.app = app;
    this.root = $('menu');
    this.body = $('menu-body');
    this.tab = 'journal';
    $('menu-close').addEventListener('click', () => this.close());
    $('tabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]');
      if (b) this.show(b.dataset.tab);
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.root.hidden) this.close(); });
  }

  open(tab) {
    this.root.hidden = false;
    document.body.dataset.menue = '1';
    toastWeg();
    this._prevMode = this.app.input.mode;
    this.app.input.setMode('none');
    this.show(tab || this.tab);
  }

  close() {
    this.root.hidden = true;
    delete document.body.dataset.menue;
    clearInterval(this._tick);
    this.app.input.setMode(this.app.state === 'world' ? 'world' : 'orbit');
  }

  show(tab) {
    this.tab = tab;
    clearInterval(this._tick);
    for (const b of $('tabs').children) { const on = b.dataset.tab === tab; b.classList.toggle('is-on', on); if (on) b.parentNode.scrollTo?.({ left: b.offsetLeft - b.parentNode.offsetLeft - 40 }); }
    this.body.textContent = '';
    this.body.scrollTop = 0;
    const own = this.pages?.[tab]; if (own) own(this.body, { h }); else this[`_${tab}`]();
    this._fassung(tab);
  }

  /** Ganz oben: welche Fassung läuft (Einstellungen und Über TERRA) und in jedem Reiter, wenn eine neue geladen wird oder bereitliegt (main.js). */
  _fassung(tab) {
    this._fassungAus?.(); this._fassungAus = null;
    const F = this.app.fassung, zeile = h('div', { class: 'fassung', role: 'status' }), hier = tab === 'settings' || tab === 'about';
    let sagt = '';
    const male = () => {
      const laedt = F && !F.da && F.anteil !== null && F.anteil < 1, text = F?.da ? t('updateReady') : laedt ? t('updateLoading', { n: Math.floor(F.anteil * 100) }) : sagt;
      const knopf = F?.da ? h('button', { class: 'cta', type: 'button', text: t('updateNow'), onclick: () => location.reload() })
        : hier && F?.sieh && !laedt && !sagt ? h('button', { class: 'ghost', type: 'button', text: t('updateLook'), onclick: async () => { sagt = t('updateAsking'); male(); try { sagt = await F.sieh() ? t('updateLoading', { n: 0 }) : t('updateNone'); } catch { sagt = t('updateOffline'); } male(); } }) : null;
      zeile.replaceChildren(...[hier ? h('b', { text: `TERRA ${CONFIG.version}` }) : null, text ? h('span', { text }) : null, knopf].filter(Boolean));
      zeile.hidden = !zeile.firstChild;
    };
    male(); this.body.prepend(zeile); this._fassungAus = bus.on('fassung', male);
  }

  /** Eigene Seite einer Erweiterung: legt einen Reiter vor den Einstellungen an. @param {(body: HTMLElement, tools: object) => void} draw */
  page(id, label, draw) {
    (this.pages || (this.pages = {}))[id] = draw;
    $('tabs').insertBefore(h('button', { type: 'button', 'data-tab': id, text: label }), $('tabs').querySelector('[data-tab="settings"]'));
  }

  // ── Tagebuch
  _journal() {
    const { journal, lanterns } = this.app;
    const s = journal.stats;
    const stat = (value, label) => h('div', {}, h('b', { text: value }), h('span', { text: label }));
    this.body.append(h('div', { class: 'stats' },
      stat(formatDistance(s.walk), t('statsWalk')), stat(formatDistance(s.glide), t('statsGlide')),
      stat(String(journal.visits.length), t('statsPlaces')), stat(String(lanterns.items.length), t('statsLights'))));

    const visits = journal.recent(60);
    if (!visits.length) { this.body.append(h('p', { class: 'empty-note', text: t('journalEmpty') })); }
    else {
      const fmt = new Intl.DateTimeFormat(getLanguage(), { day: 'numeric', month: 'long', year: 'numeric' });
      const list = h('ul', { class: 'list' });
      for (const v of visits) {
        list.append(h('li', {},
          h('div', { class: 'l-main' },
            h('div', { class: 'l-name', text: v.name || t('unknownPlace') }),
            h('div', { class: 'l-meta', text: [v.detail, fmt.format(new Date(v.last)), v.meters > 50 ? formatDistance(v.meters) : ''].filter(Boolean).join(', ') })),
          h('button', { class: 'go', type: 'button', text: t('travel'), onclick: () => { this.close(); this.app.travelTo({ lat: v.lat, lon: v.lon, name: v.name, detail: v.detail }); } }),
          h('button', { type: 'button', text: t('remove'), onclick: () => { journal.remove(v.id); this.show('journal'); } })));
      }
      this.body.append(list);
    }
    if (lanterns.items.length) {
      this.body.append(h('h3', { text: t('lightsHeading') }));
      const list = h('ul', { class: 'list' });
      for (const l of [...lanterns.items].reverse()) {
        list.append(h('li', {},
          h('div', { class: 'l-main' },
            h('div', { class: 'l-note', text: l.note || '·' }),
            h('div', { class: 'l-meta', text: formatCoords(l.lat, l.lon) })),
          h('button', { class: 'go', type: 'button', text: t('travel'), onclick: () => { this.close(); this.app.travelTo({ lat: l.lat, lon: l.lon }); } }),
          h('button', { type: 'button', text: t('remove'), onclick: () => { lanterns.remove(l.id); this.show('journal'); } })));
      }
      this.body.append(list);
    }
  }

  // ── Licht & Zeit
  _light() {
    const app = this.app, env = app.world.env;
    const read = h('div', { class: 'time-read' });
    const facts = h('div', { class: 'facts' });
    const slider = h('input', { type: 'range', id: 'time-offset', min: '-720', max: '720', step: '15', value: String(Math.round(env.timeOffset / 60000)) });
    const refresh = () => {
      const off = Math.round(env.timeOffset / 60000);
      const lt = env.localTime();
      const world = app.state === 'world';
      read.textContent = world ? `${lt.text}  ${lt.exact ? t('localTime') : t('solarTime')}` : (off === 0 ? t('timeLive') : `${off > 0 ? '+' : '−'}${Math.abs(off / 60).toFixed(2).replace(/\.?0+$/, '').replace('.', ',')} h`);
      facts.textContent = '';
      if (off !== 0) facts.append(h('div', { text: `${off > 0 ? '+' : '−'}${Math.floor(Math.abs(off) / 60)} h ${String(Math.abs(off) % 60).padStart(2, '0')} min` }));
      else facts.append(h('div', { text: t('timeLive') }));
      if (world) {
        const st = env.state;
        facts.append(h('div', { text: t('sunLine', { alt: Math.abs(Math.round(st.sunAlt)), updown: st.sunAlt >= 0 ? t('above') : t('below'), dir: `${Math.round(st.sunBearing)}° ${compassWord(st.sunBearing)}` }) }));
        facts.append(h('div', { text: t('moonLine', { pct: Math.round(st.moonFraction * 100) }) }));
        const w = env.weather;
        facts.append(h('div', { text: w.known ? `${Math.round(w.temperature)} °C, ${t('wx_' + w.kind)}` : t('weatherUnknown') }));
      }
    };
    slider.addEventListener('input', () => { env.timeOffset = +slider.value * 60000; env._clock = 99; refresh(); });
    this.body.append(read,
      h('div', { class: 'field' }, h('label', { for: 'time-offset', text: t('timeLabel') }), slider,
        h('div', { class: 'row' }, h('button', { class: 'ghost', type: 'button', text: t('timeBack'), onclick: () => { env.timeOffset = 0; env._clock = 99; slider.value = '0'; refresh(); } }))),
      facts);
    const sw = h('input', { type: 'checkbox', id: 'live-weather', checked: app.settings.liveWeather });
    sw.addEventListener('change', () => { app.settings.liveWeather = sw.checked; env.liveWeather = sw.checked; app.saveSettings(); env.refreshWeather(); });
    this.body.append(h('label', { class: 'switch', for: 'live-weather' }, h('span', { text: t('liveWeather') }), sw));
    // Wetter zum Ausprobieren: gespielt, nicht gemessen – die Anzeige sagt das dazu.
    const stage = h('div', { class: 'seg' });
    const kinds = [null, 'clear', 'partly', 'rain', 'storm', 'snow', 'fog', 'sea'];
    const paint = () => [...stage.children].forEach((b, i) => b.classList.toggle('is-on', (env.staged || null) === kinds[i]));
    const label = (k) => { const s = t('wx_' + k); return s[0].toUpperCase() + s.slice(1); };
    for (const k of kinds) stage.append(h('button', { type: 'button', text: k ? label(k) : t('wxReal'), onclick: () => { env.setStagedWeather(k); paint(); } }));
    paint();
    this.body.append(h('h3', { text: t('wxTry') }), stage, h('p', { class: 'muted', text: t('wxTryInfo') }));
    refresh();
    this._tick = setInterval(refresh, 1000);
  }

  // ── Wanderer: Name, Figur, Akzentfarbe
  _wanderer() {
    const app = this.app, look = app.avatars.look;
    const name = h('input', { type: 'text', id: 'look-name', maxlength: '24', value: look.name || '', placeholder: t('namePlaceholder') });
    name.addEventListener('input', () => { app.setLook({ name: name.value.trim() }); });
    // Figuren der Bibliothek, je mit einem Vorschaubild (tools/assets/scripts/avatar-thumbs.py)
    const figures = h('div', { class: 'figures', role: 'radiogroup', 'aria-label': t('figureChoice') });
    const figureField = h('div', { class: 'field' }, h('div', { class: 'label', text: t('figureChoice') }), figures, h('p', { class: 'figure-note', text: t('figureCredit') }));
    figureField.hidden = true;
    // Bilder der Wesen rechnet das Gerät selbst (avatar/wesen_bild.js), eins nach dem anderen, damit das Menü flüssig bleibt
    const malen = (ziel, plan, kleider, key) => { const da = bilder.get(key); if (da) { ziel.style.backgroundImage = `url("${da}")`; return; } reihe.push(() => { const u = bildAdresse(plan, kleider, { breite: 208, hoehe: 208, nah: 0.5 }); if (bilder.size > 240) bilder.delete(bilder.keys().next().value); bilder.set(key, u); ziel.style.backgroundImage = `url("${u}")`; }); if (reihe.length === 1) setTimeout(naechstes, 30); };
    const reihe = [], naechstes = () => { if (this.tab !== 'wanderer') { reihe.length = 0; return; } reihe[0]?.(); reihe.shift(); if (reihe.length) setTimeout(naechstes, 12); };
    // Kleidung: nur für Wesen, mehrere Stücke zugleich. Jedes Bild zeigt die gewählte Figur in diesem Stück.
    const kleider = h('div', { class: 'figures' }), kleidFeld = h('div', { class: 'field' }, h('div', { class: 'label', text: t('kleidWahl') }), kleider), grossFeld = h('div', { class: 'field' });
    const zeigKleider = () => {
      const plan = planVon(look.figure); kleidFeld.hidden = grossFeld.hidden = !plan; kleider.replaceChildren(); if (!plan) return;
      for (const g of GARDEROBE) {
        const an = () => (look.kleid || []).includes(g.id), bild = h('span', { class: 'portrait' }), b = h('button', { type: 'button', 'aria-pressed': String(an()), class: an() ? 'is-on' : '' }, bild, h('span', { class: 'who', text: g.name || t(g.label) })); malen(bild, plan, [g.kleid], `${look.figure}|${g.id}|${g.name || ''}`);
        b.addEventListener('click', () => { const L = (look.kleid || []).filter((k) => k !== g.id); app.setLook({ kleid: an() ? L : [...L, g.id].slice(-5) }); for (const [i, o] of [...kleider.children].entries()) { const da = (look.kleid || []).includes(GARDEROBE[i].id); o.classList.toggle('is-on', da); o.setAttribute('aria-pressed', String(da)); } }); kleider.append(b);
      }
    };
    availableFigures().then((list) => {
      if (this.tab !== 'wanderer' || !list.length) return;
      for (const f of list) {
        const url = f.wesen ? '' : f.echt ? new URL(`../../assets/library/leute/bild-${f.echt}.webp`, import.meta.url).href : fileUrl('avatar', f.id, 'thumb'), bild = h('span', { class: 'portrait', style: url ? `background-image:url("${url}")` : '' }); if (f.wesen) malen(bild, f.wesen, [], `${f.id}|${f.name || ''}`); if (f.eigen) import('../figur/eigene.js').then((m) => m.lies(f.id)).then((q) => { if (q?.vorschau) { const u = URL.createObjectURL(new Blob([q.vorschau], { type: 'image/jpeg' })); bild.style.backgroundImage = `url("${u}")`; setTimeout(() => URL.revokeObjectURL(u), 60000); } }).catch(() => {});
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(f.id === look.figure), class: f.id === look.figure ? 'is-on' : '' }, bild, h('span', { class: 'who', text: (typeof f.name === 'object' ? f.name[getLanguage()] || f.name.en : f.name) || t(f.label) }));
        b.addEventListener('click', () => { app.setLook({ figure: f.id }); zeigKleider(); for (const o of figures.children) { o.classList.toggle('is-on', o === b); o.setAttribute('aria-checked', String(o === b)); } });
        figures.append(b);
      }
      figureField.hidden = false; zeigKleider();
    });
    const sw = h('div', { class: 'swatches' });
    for (const c of ACCENT_COLORS) {
      const b = h('button', { type: 'button', 'aria-label': c, style: `background:${c}`, class: c === look.cloak ? 'is-on' : '' });
      b.addEventListener('click', () => { app.setLook({ cloak: c }); for (const o of sw.children) o.classList.toggle('is-on', o === b); });
      sw.append(b);
    }
    const gross = h('input', { type: 'range', id: 'look-gross', min: '0.35', max: '2', step: '0.05', value: String(look.gross || 1), style: 'width:100%' });
    gross.addEventListener('input', () => app.setLook({ gross: Number(gross.value) }));
    grossFeld.append(h('label', { for: 'look-gross', text: t('figureSize') }), gross); kleidFeld.hidden = grossFeld.hidden = !planVon(look.figure);
    const shades = h('input', { type: 'checkbox', id: 'look-shades', checked: look.shades !== false });
    shades.addEventListener('change', () => { app.setLook({ shades: shades.checked }); });
    this.body.append(
      h('div', { class: 'field' }, h('label', { for: 'look-name', text: t('yourName') }), name),
      figureField,
      kleidFeld, grossFeld,
      h('label', { class: 'switch', for: 'look-shades' }, h('span', { text: t('shades') }), shades),
      h('div', { class: 'field' }, h('div', { class: 'label', text: t('accentColor') }), sw));
  }

  // ── Einstellungen
  _settings() {
    const app = this.app, s = app.settings;
    const seg = (label, options, current, onPick) => {
      const row = h('div', { class: 'seg' });
      for (const [value, text] of options) {
        const b = h('button', { type: 'button', text, class: value === current ? 'is-on' : '' });
        b.addEventListener('click', () => { for (const o of row.children) o.classList.toggle('is-on', o === b); onPick(value); });
        row.append(b);
      }
      return h('div', { class: 'field' }, h('div', { class: 'label', text: label }), row);
    };
    this.body.append(seg(t('quality'), [['auto', t('q_auto')], ['low', t('q_low')], ['medium', t('q_medium')], ['high', t('q_high')], ['max', t('q_max')]], s.quality, (v) => { app.setQuality(v); this.show('settings'); }));
    this.body.append(h('p', { class: 'figure-note', id: 'quality-note', text: [t('q_maxInfo'), app.guard?.vorsicht ? t('q_vorsicht') : ''].filter(Boolean).join(' ') }));
    { // Gerätebericht: ein Tipp, und der Text liegt in der Zwischenablage. Wo das nicht geht, steht er zum Markieren da
      const info = h('p', { class: 'figure-note', role: 'status', text: t('reportInfo') }), feld = h('textarea', { class: 'bericht', readonly: true, rows: '7', hidden: true, 'aria-label': t('reportCopy') });
      this.body.append(h('div', { class: 'row', style: 'margin:10px 0 6px' }, h('button', { class: 'ghost', type: 'button', id: 'geraetebericht', text: t('reportCopy'), onclick: async () => { const text = (await import('../core/geraetebericht.js')).bericht(app); feld.value = text; feld.hidden = false; try { await navigator.clipboard.writeText(text); info.textContent = t('reportCopied'); } catch { feld.focus(); feld.select(); } } })), info, feld);
    }
    this.body.append(
      seg(t('language'), [['de', 'Deutsch'], ['en', 'English']], getLanguage(), (v) => { app.setLanguage(v); this.show('settings'); }));
    const calm = h('input', { type: 'checkbox', id: 'immersive-on', checked: s.immersive !== false });
    calm.addEventListener('change', () => { s.immersive = calm.checked; app.immersion.setEnabled(calm.checked); app.saveSettings(); });
    const sound = h('input', { type: 'checkbox', id: 'sound-on', checked: s.sound });
    sound.addEventListener('change', () => { s.sound = sound.checked; app.sound.setEnabled(sound.checked); app.saveSettings(); });
    this.body.append(h('label', { class: 'switch', for: 'sound-on' }, h('span', { text: t('sound') }), sound));
    this.body.append(stimmRegler(app));   // wer die Stimmen schlecht versteht, macht nur sie lauter
    this.body.append(seg(t('voiceKind'), [['auto', t('vk_auto')], ...(KLEIN ? [] : [['natur', t('vk_natur')]]), ['frueher', t('vk_frueher')]], s.stimmArt || 'auto', (v) => { s.stimmArt = v; app.saveSettings(); app.genesis?.spiel?.stimmArt?.(v); this.show('settings'); }), h('p', { class: 'figure-note', text: t(KLEIN ? 'voiceKindInfo' : 'voiceKindInfoPC') }));
    this.body.append(h('label', { class: 'switch', for: 'immersive-on' }, h('span', { text: t('immersive') }), calm));
    // Erweiterungen dürfen eigene Abschnitte anhängen: menu(body, { h, seg })
    for (const f of Object.values(app.features || {})) f?.menu?.(this.body, { h, seg });
    // Luftbild-Ebene (Erweiterung features/imagery; braucht Netz)
    const aerial = app.features?.imagery;
    if (aerial?.available) {
      const sw = h('input', { type: 'checkbox', id: 'imagery-on', checked: aerial.enabled });
      sw.addEventListener('change', () => aerial.setEnabled(sw.checked));
      this.body.append(h('label', { class: 'switch', for: 'imagery-on' }, h('span', { text: t('imagery') }), sw), h('p', { class: 'muted', text: t('imageryInfo') }));
    }

    this.body.append(h('h3', { text: t('storage') }), h('p', { text: t('storageInfo') }));
    const st = app.service.stats;
    this.body.append(h('p', { class: 'muted', text: t('tilesStat', { n: st.pack + st.cache + st.net, pack: st.pack, cache: st.cache, net: st.net }) }));
    this.body.append(h('div', { class: 'row', style: 'margin-top:12px' },
      h('button', { class: 'ghost', type: 'button', text: t('clearTiles'), onclick: async () => { try { await caches.delete(CONFIG.cache.name); } catch { /* kein Cache */ } toast(t('cleared')); } }),
      h('button', { class: 'ghost', type: 'button', text: t('clearTraces'), onclick: () => { app.traces.clear(); toast(t('cleared')); } })));
    // Die ganze Bibliothek (Fotos, Modelle, Archivdaten) auf einmal holen – der Service Worker meldet den Fortschritt.
    if ('serviceWorker' in navigator && !host.embedded) {
      const status = h('p', { class: 'muted', text: t('offlineInfo', { mb: packung() ? 570 : 340 }) });      // gemessen von tools/make-shell.mjs, gerundet
      const button = h('button', { class: 'ghost', type: 'button', text: t('offlineSave') });
      button.addEventListener('click', async () => {
        const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
        if (!reg?.active) { status.textContent = t('offlineNoWorker'); return; }
        button.disabled = true;
        status.textContent = t('offlineStart');
        const onMessage = (e) => {
          const d = e.data;
          if (d?.type !== 'cache-library-progress') return;
          if (d.done < d.total) { status.textContent = t('offlineProgress', { done: d.done, total: d.total }); return; }
          navigator.serviceWorker.removeEventListener('message', onMessage);
          button.disabled = false;
          status.textContent = d.failed ? t('offlineFailed', { n: d.failed, total: d.total }) : t('offlineDone', { total: d.total });
        };
        navigator.serviceWorker.addEventListener('message', onMessage);
        reg.active.postMessage({ type: 'cache-library', gepackt: packung() });
      });
      this.body.append(h('div', { class: 'row', style: 'margin-top:12px' }, button), status);
    }
    if (!host.standalone && !host.embedded) this.body.append(h('p', { class: 'muted', style: 'margin-top:18px', text: t('install') }));
  }

  // Quellen der Foto- und Modellbibliothek, gebündelt nach Urheber und Lizenz; die Einzeltitel stehen aufklappbar darunter.
  _libraryCredits(link) {
    const box = h('div');
    listAreas().then((areas) => credits(areas)).then((items) => {
      if (this.tab !== 'about' || !items.length) return;
      const groups = new Map();
      for (const it of items) {
        const k = `${it.author}|${it.license}`;
        if (!groups.has(k)) groups.set(k, { author: it.author, license: it.license, items: [] });
        groups.get(k).items.push(it);
      }
      const list = h('ul', { class: 'credits' });
      for (const g of groups.values()) {
        const titles = h('details', {}, h('summary', { text: g.items.length === 1 ? t('libraryItem') : t('libraryItems', { n: g.items.length }) }));
        for (const it of g.items) {
          const row = h('div');
          row.append(/^https?:/.test(it.source || '') ? link(it.title || it.id, it.source) : (it.title || it.id));
          titles.append(row);
        }
        const el = h('li');
        el.append(`${g.author} (${licenseName(g.license)})`, titles);
        list.append(el);
      }
      box.append(h('h3', { text: t('libraryHeading') }), h('p', { class: 'muted', text: t('libraryInfo', { n: items.length }) }), list);
    }).catch(() => { /* ohne Bibliothek bleibt der Abschnitt leer */ });
    return box;
  }

  // ── Über
  _about() {
    const link = (text, href) => h('a', { href, target: '_blank', rel: 'noopener', text });
    const li = (...nodes) => { const el = h('li'); el.append(...nodes); return el; };
    this.body.append(
      h('p', { text: t('aboutText') }),
      h('p', { text: t('estimateNote') }),
      h('h3', { text: t('dataHeading') }),
      h('ul', { class: 'credits' },
        li('Karte: © ', link('OpenStreetMap-Mitwirkende', 'https://www.openstreetmap.org/copyright'), ' (ODbL), Schema © ', link('OpenMapTiles', 'https://openmaptiles.org/'), ', Kacheln von ', link('OpenFreeMap', 'https://openfreemap.org/')),
        li('Relief: ', link('Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'), ' (Mapzen, Registry of Open Data on AWS) aus SRTM, GMTED, NED, ETOPO1 u. a.'),
        li('Wetter und Zeitzone: ', link('Open-Meteo', 'https://open-meteo.com/'), ' (CC BY 4.0)'),
        li('Ortssuche: ', link('Photon', 'https://photon.komoot.io/'), ' von komoot, Daten © OpenStreetMap'),
        li('Küstenlinien des Globus: ', link('Natural Earth', 'https://www.naturalearthdata.com/'), ' über world-atlas'),
        li('Weltraumwetter: ', link('NOAA SWPC', 'https://www.swpc.noaa.gov/'), ', ', link('NASA DONKI', 'https://kauai.ccmc.gsfc.nasa.gov/DONKI/'), ' und NASA OMNIWeb (gemeinfrei). Kp-Werte: GFZ Potsdam, Matzka et al. 2021 (CC BY 4.0). Sonnensturm Mai 2024: ', link('Hayakawa et al. 2025, ApJ 979, 49', 'https://doi.org/10.3847/1538-4357/ad9335'), ' (CC BY 4.0)'),
        li('Erdbeben: ', link('USGS', 'https://earthquake.usgs.gov/'), ' (gemeinfrei). Satellitenbahnen: ', link('CelesTrak', 'https://celestrak.org/'), ', gerechnet mit satellite.js (MIT). Bahnen und Zeiten: NASA/JPL'),
        ...(this.app.features?.imagery?.attribution ? [li('Luftbild: ', this.app.features.imagery.attribution)] : []),
        li('Klänge in der Welt von GENESIS: Regen von D W, Waldregen von Corsica_S, Bach von mystiscool (freesound.org, CC BY), weitere Aufnahmen gemeinfrei, unter anderem von Joseph SARDIN (BigSoundBank) und felix.blume. Musik: in TERRA komponiert, gespielt von aufgenommenen Instrumenten aus freien Sammlungen; sie stehen unten in der Bibliothek'),
        li('Stimmen: Englisch nach ', link('LibriTTS-R', 'https://www.openslr.org/141/'), ', Koizumi et al. 2023 (CC BY 4.0), Deutsch tiny-voca-de von marselnenaj (Apache 2.0), auf Wunsch Supertonic 3 von Supertone (Open RAIL-M, Bedingungen in der Lizenzdatei) oder wie früher Thorsten-Voice und Kerstin (CC0), Modelle des Projekts Piper, bearbeitet. Spracherzeugung mit ONNX Runtime, © Microsoft (MIT)'),
        li('Wortschatz von GENESIS: abgeleitet aus ', link('OdeNet', 'https://github.com/hdaSprachtechnologie/odenet'), ' (CC BY-SA 4.0), ', link('WordNet', 'https://wordnet.princeton.edu/'), ' (© Princeton University), CILI (CC BY 4.0) und ', link('wordfreq', 'https://github.com/rspeer/wordfreq'), ' (CC BY-SA 4.0); die Wortliste steht unter CC BY-SA 4.0'),
        li('Technik: ', link('three.js', 'https://threejs.org/'), ' (MIT), earcut (ISC), acorn (MIT). Schriften: Marcellus, Hanken Grotesk, Caveat (SIL OFL)')),
      this._libraryCredits(link),
      ...(this.app.service.packs?.length ? [h('h3', { text: t('packsHeading') }), ...this.app.service.packs.map((p) => h('p', { text: `${p.name}: ${p.note || p.attribution || ''}` }))] : []),
      h('p', { class: 'version', text: `TERRA ${CONFIG.version}${(k => (k ? ` (Stand ${k.slice(0, 6)})` : ''))(document.querySelector('script[data-fassung]')?.dataset.fassung)}, Qualität ${this.app.engine.tierId}${this.app.engine.tierId === 'medium' && this.app.engine.tier.ssao ? ' + (Telefon „Hoch“)' : ''}, Nahschatten ${this.app.engine.tier.nearShadows || 'aus'}, Pipeline ${this.app.service.mode}` }));
  }
}
