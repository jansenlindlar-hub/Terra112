// Orbit-Oberfläche: Suche, Stimmungs-Reisen, eigene Orte, Auswahl auf dem Globus.

import { t, getLanguage, formatCoords, formatDistance } from './i18n.js';
import { toast } from './feedback.js';
import { searchPlaces, parseCoordinates } from '../geo/geocode.js';
import { ATLAS, placeName, pickByMood, nearestAtlasPlace } from '../geo/atlas.js';
import { sunAltitudeDeg } from '../geo/astro.js';
import { host } from '../platform/host.js';
import { bus } from '../core/events.js';

const $ = (id) => document.getElementById(id);

export class OrbitUI {
  constructor(app) {
    this.app = app;
    this.root = $('orbit');
    this.sheet = $('sheet');
    this.pickEl = $('pick');
    this.results = $('results');
    this.selection = null;
    this._lastMood = null;

    $('search').addEventListener('submit', (e) => { e.preventDefault(); this.search($('q').value); });
    $('q').addEventListener('input', () => { if (!$('q').value.trim()) this.results.hidden = true; });
    $('moods').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-mood]');
      if (btn) this.mood(btn.dataset.mood);
    });
    $('btn-land').addEventListener('click', () => { if (this.selection) this.app.travelTo(this.selection); });
    $('btn-menu-orbit').addEventListener('click', () => this.app.ui.menu.open());
    if (!host.canLocate) $('mood-here').hidden = true;

    bus.on('journal:changed', () => this.renderRecent());
    new ResizeObserver(() => this.measure()).observe(this.sheet);
    this.measure();
  }

  measure() {
    const wide = matchMedia('(min-width: 700px)').matches;
    const h = this.sheet.offsetHeight;
    document.documentElement.style.setProperty('--sheet-h', `${h}px`);
    this.app.globe.sheetInset = wide || this.root.hidden ? 0 : h * 0.9;
    this.app.globe.sideInset = wide && !this.root.hidden ? this.sheet.offsetWidth + 20 : 0;
  }

  show(on) {
    this.root.hidden = !on;
    if (on) { this.renderRecent(); this.renderNotice(); this.measure(); }
    else this.app.ui.labels.clear();
  }

  renderNotice() {
    const el = $('notice');
    const app = this.app;
    let text = '';
    if (host.embedded) text = t('offlinePreview');
    else if (app.service.reachable === false) text = t('offline');
    el.textContent = text;
    el.hidden = !text;
  }

  renderRecent() {
    const box = $('recent');
    const visits = this.app.journal.recent(10);
    box.textContent = '';
    for (const pack of this.app.service.packs || []) {
      if (visits.some((v) => Math.abs(v.lat - pack.center[0]) < 0.03 && Math.abs(v.lon - pack.center[1]) < 0.03)) continue;
      const b = document.createElement('button');
      b.type = 'button';
      const name = document.createElement('div'); name.className = 'v-name'; name.textContent = pack.name;
      const meta = document.createElement('div'); meta.className = 'v-meta'; meta.textContent = t('bundled');
      b.append(name, meta);
      b.addEventListener('click', () => this.select({ lat: pack.center[0], lon: pack.center[1], name: pack.name, detail: t('bundled') }, true));
      box.appendChild(b);
    }
    if (!visits.length && !box.children.length) {
      const p = document.createElement('p');
      p.className = 'empty'; p.textContent = t('recentEmpty');
      box.appendChild(p);
      return;
    }
    if (!visits.length) return;
    const fmt = new Intl.DateTimeFormat(getLanguage(), { day: 'numeric', month: 'short' });
    for (const v of visits) {
      const b = document.createElement('button');
      b.type = 'button';
      const name = document.createElement('div');
      name.className = 'v-name'; name.textContent = v.name || t('unknownPlace');
      const meta = document.createElement('div');
      meta.className = 'v-meta';
      meta.textContent = fmt.format(new Date(v.last)) + (v.meters > 50 ? `, ${formatDistance(v.meters)}` : '');
      b.append(name, meta);
      b.addEventListener('click', () => this.select({ lat: v.lat, lon: v.lon, name: v.name, detail: v.detail }, true));
      box.appendChild(b);
    }
  }

  /** Ort auf dem Globus auswählen und die Karte "Hier landen" zeigen. */
  select(place, fly = false) {
    if (!place) { this.selection = null; this.pickEl.hidden = true; this.app.globe.select(null); return; }
    let name = place.name, detail = place.detail || '';
    if (!name) {
      const near = nearestAtlasPlace(place.lat, place.lon, 60000);
      if (near) { name = near.distance < 6000 ? placeName(near.place, getLanguage()) : `${t('near')} ${placeName(near.place, getLanguage())}`; detail = near.place.land; }
    }
    this.selection = { lat: place.lat, lon: place.lon, name: place.name || (name && !name.startsWith(t('near')) ? name : null), detail };
    $('pick-name').textContent = name || formatCoords(place.lat, place.lon);
    const alt = sunAltitudeDeg(this.app.world.env.now(), place.lat, place.lon);
    const sky = alt > 8 ? '' : alt > 0 ? t('golden') : alt > -8 ? t('blue') : t('night');
    $('pick-meta').textContent = [detail, name ? formatCoords(place.lat, place.lon) : '', sky].filter(Boolean).join('   ');
    this.pickEl.hidden = false;
    this.app.globe.select(place.lat, place.lon);
    if (fly) { this.app.globe.setView(place.lat, place.lon); this.app.globe.idle = 0; }
    this.results.hidden = true;
  }

  async search(query) {
    const q = query.trim();
    if (!q) return;
    const coords = parseCoordinates(q);
    if (coords) { this.select(coords, true); $('q').blur(); return; }
    this.results.hidden = false;
    this.results.textContent = '';
    const wait = document.createElement('li');
    wait.className = 'r-empty'; wait.textContent = t('searching');
    this.results.appendChild(wait);
    const list = await searchPlaces(q, { lang: getLanguage(), online: !host.embedded && this.app.service.reachable !== false });
    this.results.textContent = '';
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'r-empty'; li.textContent = t('noResults');
      this.results.appendChild(li);
      return;
    }
    if (list.length === 1) { this.select(list[0], true); $('q').blur(); return; }
    for (const r of list) {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      const n = document.createElement('span'); n.className = 'r-name'; n.textContent = r.name;
      const d = document.createElement('span'); d.className = 'r-detail'; d.textContent = r.detail || '';
      b.append(n, d);
      b.addEventListener('click', () => { this.select(r, true); $('q').blur(); });
      li.appendChild(b);
      this.results.appendChild(li);
    }
  }

  async mood(mood) {
    if (mood === 'here') {
      try {
        const pos = await host.locate();
        this.select({ lat: pos.lat, lon: pos.lon, name: null, detail: t('here') }, true);
      } catch { toast(t('offline')); }
      return;
    }
    const p = pickByMood(mood, this.app.world.env.now(), this._lastMood);
    this._lastMood = p.id;
    this.select({ lat: p.lat, lon: p.lon, name: placeName(p, getLanguage()), detail: p.land }, true);
  }

  /** Jedes Bild: Atlas-Namen auf der sichtbaren Erdhälfte platzieren. */
  frame() {
    const globe = this.app.globe, lang = getLanguage();
    const out = {}, list = [];
    const visited = this.app.journal.visits;
    const maxLabels = globe.zoom < 0.7 ? 9 : 6;
    const scored = [];
    for (const p of ATLAS) {
      const s = globe.project(p.lat, p.lon, out);
      if (!s.visible) continue;
      scored.push({ p, x: s.x, y: s.y, f: s.facing, score: s.facing + p.size * 0.03 });
    }
    scored.sort((a, b) => b.score - a.score);
    // Überlappungen vermeiden: nur Namen mit genug Abstand zueinander
    const kept = [];
    for (const c of scored) {
      if (kept.length >= maxLabels) break;
      if (c.y > this.app.engine.height - globe.sheetInset - 10) continue;
      if (kept.some((k) => Math.abs(k.x - c.x) < 120 && Math.abs(k.y - c.y) < 34)) continue;
      kept.push(c);
    }
    for (const c of kept) {
      const isVisited = visited.some((v) => Math.abs(v.lat - c.p.lat) < 0.05 && Math.abs(v.lon - c.p.lon) < 0.05);
      list.push({
        key: 'a:' + c.p.id, cls: 'atlas' + (isVisited ? ' is-visited' : ''), text: placeName(c.p, lang),
        sx: c.x, sy: c.y - 4, alpha: Math.min(1, (c.f - 0.32) * 5),
        onTap: () => this.select({ lat: c.p.lat, lon: c.p.lon, name: placeName(c.p, lang), detail: c.p.land }),
      });
    }
    this.app.ui.labels.set(list);
    this.app.ui.labels.place(globe.camera);
  }
}
