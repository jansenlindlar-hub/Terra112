// GENESIS in der App: startet den Algorithmus (src/evolve), öffnet das Tor zu seiner Welt und trägt sie hinein.
//
// Der Algorithmus rechnet nebenher in einem eigenen Faden. Was er fertigstellt, erscheint hier – auch während man in seiner
// Welt steht: Eine neue Art wächst dann vor den eigenen Augen heran.

import './strings.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { toast, veil } from '../../ui/feedback.js';
import { bus } from '../../core/events.js';
import { OwnPlace } from './place.js';
import { OwnSound } from './sound.js';
import { Flora } from './flora.js';
import { Raster } from '../../evolve/raster.js';

const fill = (key, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(key));

export class Genesis {
  constructor(app, Evolution) {
    this.app = app; this.evo = new Evolution({ store: app.store, knobs: app.knobs || null }); this.place = null; this.sound = null; this._pending = null;
    this.evo.world.on?.('change', (d) => this._changed(d));
    // Seine Meeresarten leben auch in den echten Gewässern der Erde (world/seabed.js) – als das, was sie sind: erfunden
    app.world.seabed.Flora = Flora; this._sea(); this._seaT = 0;
    bus.on('world:enter', (e) => { if (!e?.own) this._left(); });
  }

  /** Startet den Algorithmus: Er übernimmt die Schrauben der Darstellung (core/knobs.js) und rechnet nebenher weiter. */
  async begin() {
    const app = this.app, e = app.engine, touch = matchMedia('(pointer: coarse)').matches;
    const go = () => this.evo.start?.({ level: e.level, crashed: !!app.guard.crashed, device: { dpr: devicePixelRatio || 1, w: innerWidth, h: innerHeight, cores: navigator.hardwareConcurrency || 0, gpu: '', touch } });
    try { await go(); } catch (err) { console.info('[terra] GENESIS startet nicht:', err?.message || err); return; }
    this.running = true; bus.on('quality', () => { this.running = false; Promise.resolve(go()).finally(() => { this.running = true; }); });
    bus.on('gfx:lost', () => this.evo.trouble?.('gfx'));
    // Seine Rechenkerne im Bild: Wolkenform und Filmkurve. Lässt sich einer nicht übersetzen, gilt sofort wieder der vorige.
    const put = (name) => { const src = this.evo.organSource?.(name), r = e.renderer; if (!src) return; const ok = { wolkenform: () => e.clouds?.setGene(src), filmkurve: () => e.usePost && e.post.setTone(src) }[name]; if (!ok) return; r.debug.onShaderError = (gl, prog, vs, fs) => { r.debug.onShaderError = null; const why = (gl.getShaderInfoLog(fs) || 'Fehler').slice(0, 60); this.evo.organFailed?.(name, why); if (name === 'wolkenform') e.clouds?.setGene(null); else e.post.setTone(null); }; ok(); setTimeout(() => { r.debug.onShaderError = null; }, 6000); };
    this.evo.on?.('organ', (d) => { if (d.art === 'glsl') put(d.name); });
    for (const n of ['wolkenform', 'filmkurve']) { const s = this.evo.organSource?.(n); if (s && (this.evo.adopt?.node?.(n)?.gen || 0) > 0) put(n); }
  }

  /** Meldet GENESIS jedes Bild: Dauer, Ort, ob gerade etwas lädt oder ruht. */
  report(ms) {
    if (!this.running || !(ms > 0)) return; const a = this.app, st = a.state, p = a.player, w = a.world, agl = p.agl || 0, moving = st === 'world' && (p.speed > 1.5 || Math.hypot(a.input.move.x, a.input.move.y) > 0.1), veiled = document.getElementById('veil').classList.contains('is-on');
    const space = st === 'cosmos', kind = st === 'world' && !w.own ? w.tiles.surfaceAt(p.pos.x, p.pos.z) : null, cut = veiled || st !== this._st; this._st = st; this._calm = moving ? 0 : (this._calm || 0) + ms;
    a.engine.steered = !!this.evo.steers;
    this.evo.frame({ ms, dt: ms / 1000, scene: space ? 'space' : st === 'orbit' ? 'orbit' : agl > 900 ? 'clouds' : p.overWater ? 'water' : kind === 'forest' ? 'forest' : kind === 'hard' ? 'city' : 'country', night: w.env.state.night || 0, speed: p.speed || 0, moving, loading: st === 'loading' || st === 'travel' || (a.service?.backlog || 0) > 2 || (w.own?.terrain.pending || 0) > 6, visible: document.visibilityState === 'visible', cut, calm: this._calm > 900 });
    if (this.evo.strained && !this._told) { this._told = true; a._relieve(); }
  }

  get snap() { return this.evo.world.snapshot(); }
  get inside() { return !!this.app.world.own; }

  /** Betritt die Welt von GENESIS (vom Globus oder von einem Ort aus). */
  async enter() {
    const app = this.app; if (this.inside || !['orbit', 'world'].includes(app.state)) return;
    const from = app.state, s = this.snap; app.state = 'travel'; app.input.setMode('none'); app.ui.menu.root.hidden = true; app.sound.unlock();
    document.documentElement.style.setProperty('--sky', '#0f2a33');
    await veil.show({ kicker: t('genKicker'), name: s.name, meta: fill('genMeta', s.epoch, s.arten.length) });
    app.ui.orbit.show(false); app.ui.hud.show(false); if (from === 'world') app.world.leave();
    app.player.spawned = false; app.arrivalName = s.name; app._place = { own: true, lat: 0, lon: 0, name: s.name, detail: fill('genMeta', s.epoch, s.arten.length) };
    document.body.dataset.own = '1'; app.ui.menu.tab = 'genesis';
    this.place = new OwnPlace({ engine: app.engine, snap: s });
    app.world.enterOwn(this.place); app.world.env.timeOffset = 0;
    app._loadingSince = performance.now(); app.state = 'loading';
    this.sound?.stop(); this.sound = app.sound.ctx ? new OwnSound(app.sound, s) : null; app.sound.hush = true;
    if (!app.settings.hints.genesis) { app.settings.hints.genesis = true; app.saveSettings(); setTimeout(() => { if (this.inside) toast(t('genHint'), 9000); }, 7000); }
  }

  /** Seite „GENESIS“ im Menü: hingehen, was ringsum wächst, und alles, was der Algorithmus über sich selbst misst (features/evolve). */
  panel(body, { h }) {
    const p = this.app.player.pos, near = this.inside ? this.app.world.own.flora.nearby(p.x, p.z, 80, 4) : [];
    if (!this.inside) body.append(h('p', { text: t('genHint') }), h('button', { class: 'cta gen-go', type: 'button', text: fill('genVisit', this.snap.name), onclick: () => this.enter() }));
    if (near.length) body.append(h('h3', { text: t('genNear') }), ...near.map(({ k: { a } }) => {
      const say = (v, b, other) => { if (!this.evo.world.like(a.id, v)) return; b.classList.add('is-on'); other().classList.remove('is-on'); toast(fill(v > 0 ? 'genLiked' : 'genDisliked', a.name), 3200); };
      const yes = h('button', { class: 'ghost', type: 'button', text: t('genLike'), onclick: () => say(1, yes, () => no) }), no = h('button', { class: 'ghost', type: 'button', text: t('genDislike'), onclick: () => say(-1, no, () => yes) });
      return h('div', { class: 'gen-kind' }, portrait(a), h('div', {}, h('b', { text: a.name }), h('small', { text: fill('genSince', a.epoche ?? 0, new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: a.height < 1 ? 2 : 1 }).format(a.height)) }), h('div', { class: 'row' }, yes, no)));
    }), h('p', { class: 'muted', text: t('genLikeInfo') }));
    this.page?.render(body);
  }

  _sea() { const a = this.snap.arten.filter((x) => x.reich === 'meer'), sig = a.map((x) => x.id + x.name).join(); if (sig !== this._seaSig) { this._seaSig = sig; this.app.world.seabed.setLife(a); } }

  _left() { if (!this.place) return; this.place = null; if (this.app.ui.menu.tab === 'genesis') this.app.ui.menu.tab = 'journal'; delete document.body.dataset.own; this.sound?.stop(); this.sound = null; this.app.sound.hush = false; }

  /** GENESIS hat etwas verändert. Kleine Änderungen sammeln sich eine Weile, dann kommen sie zusammen in die Welt. */
  _changed(d) { this.onChange?.(d); this._seaDirty = true; if (!this.inside) return; (this._pending || (this._pending = [])).push(d); }

  frame(dt) {
    if (this._seaDirty && (this._seaT += dt) > 4 && !this.inside) { this._seaDirty = false; this._seaT = 0; this._sea(); }
    if (!this.inside) { if (this.place && this.app.state === 'orbit') this._left(); return; }
    this.sound?.update(dt, this.app);
    if (!this._pending) return;
    this._wait = (this._wait || 0) + dt; if (this._wait < 3) return;
    const list = this._pending, s = this.snap; this._pending = null; this._wait = 0;
    const before = new Set(this.place.snap.arten.map((a) => a.id)), land = this.place.snap.land.glsl !== s.land.glsl;
    this.place.apply(s); this.app.world.env.setOwn(this.place.sky); this.sound?.setWorld(s);
    const neu = s.arten.find((a) => !before.has(a.id));
    toast(neu ? fill('genNew', neu.name) : land ? t('genLand') : list.some((x) => x.kind === 'luft') ? t('genLight') : fill('genEpoch', s.epoch), 5200);
  }
}

/** Kleines Bild einer Art, ohne Grafikkarte gezeichnet. */
function portrait(a, S = 72) {
  const c = document.createElement('canvas'), R = new Raster(S, S), img = new ImageData(S, S), D = img.data, k = Math.min((S - 8) / a.height, (S - 6) / (2 * a.radius)); c.width = c.height = S; c.setAttribute('aria-hidden', 'true');
  R.clear().mesh(a.lod, { az: 0.6, tilt: 0.12, scale: k, x: S / 2, y: S - 4 - a.radius * k * 0.11, cs: 255 });
  for (let i = 0; i < S * S; i++) { if (R.z[i] < -1e8) continue; const l = 0.35 + 0.75 * Math.max(0, -0.4 * R.n[i * 3] + 0.7 * R.n[i * 3 + 1] + 0.55 * R.n[i * 3 + 2]); for (let e = 0; e < 3; e++) D[i * 4 + e] = 255 * Math.min(1, R.c[i * 3 + e] * l * 1.5) ** 0.4545; D[i * 4 + 3] = 255; }
  c.getContext('2d').putImageData(img, 0, 0); return c;
}

export async function install(app) {
  const { Evolution } = await import('../../evolve/index.js');
  const g = new Genesis(app, Evolution); app.evolution = g.evo; app.genesis = g;
  // Seine Seite im Menü: Messwerte, Tagebuch, selbst geschriebener Code, Nachtmodus, Aus und Zurücksetzen
  g.page = await import('../evolve/index.js').then((m) => m.install({ evo: g.evo })).catch((err) => { console.info('[terra] Seite von GENESIS nicht geladen:', err?.message || err); return null; });
  app.ui.menu.page('genesis', 'GENESIS', (body, tools) => g.panel(body, tools)); if (!app.testMode || new URLSearchParams(location.search).has('evolve')) g.begin();
  // Tor auf dem Startbild: eine Kachel über den Stimmungen
  const moods = document.getElementById('moods')?.previousElementSibling, box = document.createElement('div'); box.className = 'gates'; box.id = 'gates';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'gate gate-genesis'; b.id = 'gate-genesis';
  const name = document.createElement('b'), sub = document.createElement('span'); b.append(name, sub); b.addEventListener('click', () => g.enter());
  const paint = () => { const s = g.evo.world; name.textContent = t('genTile'); sub.textContent = fill('genSub', s.name); }; paint(); g.paint = paint; bus.on('lang', paint);
  (document.getElementById('gates') || box).append(b); if (!box.isConnected && moods) moods.before(box);
  if (!app.features?.journeys) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../journeys/journeys.css', import.meta.url).href; document.head.append(l); }
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./genesis.css', import.meta.url).href; document.head.append(link);
  return g;
}
