// GENESIS in der App: startet den Algorithmus (src/evolve), öffnet das Tor zu seiner Welt und trägt sie hinein.
//
// Der Algorithmus rechnet nebenher in einem eigenen Faden. Was er fertigstellt, erscheint hier – auch während man in seiner
// Welt steht: Eine neue Art wächst dann vor den eigenen Augen heran.

import './strings.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { toast, veil } from '../../ui/feedback.js';
import { bus } from '../../core/events.js';
import { OwnPlace } from './place.js';
import { achteAuf } from '../../core/faeden.js';
import { flaechenstapelDa } from './bauhuette/flaechenstapel.js';
import { gestaltenAlt } from './lebendig/gestalt.js';
import { OwnSound } from './sound.js';
import { auftakt } from './auftakt.js';
import { Flora } from './flora.js';
import { Raster } from '../../evolve/raster.js';
import { Spiel } from './spiel.js';
import { Garderobe } from './garderobe.js';
import { Schwelle } from './innen/index.js';
import { Sammler } from '../../bibliothek/sammler.js';
import { Lesesaal } from '../../bibliothek/seite.js';

const fill = (key, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(key));

export class Genesis {
  constructor(app, Evolution) {
    this.app = app; this.evo = new Evolution({ store: app.store, knobs: app.knobs || null }); this.place = null; this.sound = null; this._pending = null; this.spiel = new Spiel({ app, gen: this });
    this.garderobe = new Garderobe({ app, evo: this.evo });
    this.sammler = new Sammler({ evo: this.evo, spiel: this.spiel }); this.saal = new Lesesaal({ app, evo: this.evo, gen: this });      // alles Erfundene kommt in die Bibliothek (src/bibliothek)
    this.evo.world.on?.('change', (d) => this._changed(d));
    // Seine Meeresarten leben auch in den echten Gewässern der Erde (world/seabed.js) – als das, was sie sind: erfunden
    app.world.seabed.Flora = Flora; this._sea(); this._seaT = 0;
    bus.on('world:enter', (e) => { if (!e?.own) this._left(); }); if (/[?&]rueckblick\b/.test(globalThis.location?.search || '')) setTimeout(() => this.rueckblick().catch((e) => console.info('[genesis] Rückblick:', String(e?.message || e))), 2500); if (/[?&]weltenbaum\b/.test(globalThis.location?.search || '')) setTimeout(() => this.weltenbaum().catch((e) => console.info('[genesis] Weltenbaum:', String(e?.message || e))), 2500);
  }

  /** Der lernende Kern mit seiner Bibliothek (src/kern). Wird erst beim ersten Ruf geladen; im gewöhnlichen Spiel ruft ihn niemand */
  lernkern() { return (this._lernkern ||= import('./lernkern.js').then((m) => m.oeffne(this))); }

  /** Eine Entdeckung und derselbe Augenblick mit und ohne sie. Verborgen: Nur dieser Ruf oder ?rueckblick in der Adresse öffnet die Ansicht */
  rueckblick(daten) { return import('./bauhuette/rueckblick.js').then((m) => m.oeffne(this, daten)); }
  /** Die Forschungsansicht: welche Welt welche gegründet hat, was sie fand, und derselbe Weg mit und ohne den Fund. Verborgen wie der Rückblick */
  weltenbaum(o) { return import('./bauhuette/weltenbaum.js').then((m) => m.oeffne(this, o)); }

  /** Startet den Algorithmus: Er übernimmt die Schrauben der Darstellung (core/knobs.js) und rechnet nebenher weiter. */
  async begin() {
    const app = this.app, e = app.engine, touch = matchMedia('(pointer: coarse)').matches;
    const go = () => this.evo.start?.({ level: e.level, stufe: e.hoechste ? 'max' : e.level, crashed: !!app.guard.crashed, device: { dpr: devicePixelRatio || 1, w: innerWidth, h: innerHeight, cores: navigator.hardwareConcurrency || 0, gpu: '', touch } });
    try { await go(); } catch (err) { console.info('[terra] GENESIS startet nicht:', err?.message || err); return; }
    this.sammler.beginne(); if (!/Firefox/.test(navigator.userAgent)) this.evo.bib.dauerhaft();                                     // Firefox fragt den Menschen; dort erst auf der Seite der Bibliothek
    this.running = true; bus.on('quality', () => { this.running = false; Promise.resolve(go()).finally(() => { this.running = true; }); });
    bus.on('gfx:lost', () => this.evo.trouble?.('gfx'));
    // Verdeckt läuft keine Bildschleife mehr, also hier: Was GENESIS seit dem letzten Mal gelernt hat, wird jetzt gesichert
    const ab = () => { if (this.spiel?.leben) this.spiel.sichere(true); }, fort = () => { const weg = document.visibilityState !== 'visible'; this.evo.weg?.(weg); if (weg) ab(); }; document.addEventListener('visibilitychange', fort); addEventListener('pagehide', () => { this.evo.weg?.(true); ab(); }); addEventListener('pageshow', fort);
    // Seine Rechenkerne im Bild: Wolkenform und Filmkurve. Lässt sich einer nicht übersetzen, gilt sofort wieder der vorige.
    const put = (name) => { const src = this.evo.organSource?.(name), r = e.renderer; if (!src) return; const ok = { wolkenform: () => e.clouds?.setGene(src), filmkurve: () => e.usePost && e.post.setTone(src) }[name]; if (!ok) return; r.debug.onShaderError = (gl, prog, vs, fs) => { r.debug.onShaderError = null; const why = (gl.getShaderInfoLog(fs) || 'Fehler').slice(0, 60); this.evo.organFailed?.(name, why); if (name === 'wolkenform') e.clouds?.setGene(null); else e.post.setTone(null); }; ok(); setTimeout(() => { r.debug.onShaderError = null; }, 6000); };
    this.evo.on?.('organ', (d) => { if (d.art === 'glsl') put(d.name); });
    for (const n of ['wolkenform', 'filmkurve']) { const s = this.evo.organSource?.(n); if (s && (this.evo.adopt?.node?.(n)?.gen || 0) > 0) put(n); }
  }

  /** Meldet GENESIS jedes Bild: Dauer, Ort, ob gerade etwas lädt oder ruht. */
  report(ms) {
    this.nebenher?.bild(ms); if (!this.running || !(ms > 0)) return; const a = this.app, st = a.state, p = a.player, w = a.world, agl = p.agl || 0, moving = st === 'world' && (p.speed > 1.5 || Math.hypot(a.input.move.x, a.input.move.y) > 0.1), veiled = document.getElementById('veil').classList.contains('is-on');
    const space = st === 'cosmos', kind = st === 'world' && !w.own ? w.tiles.surfaceAt(p.pos.x, p.pos.z) : null, cut = veiled || st !== this._st; this._st = st; this._calm = moving ? 0 : (this._calm || 0) + ms;
    a.engine.steered = !!this.evo.steers; a.engine.every = this.evo.every; if (this._l30 !== a.engine.tier) { this._l30 = a.engine.tier; this.evo.setLieber30?.(a.engine.tier.lieber30); }
    this.evo.frame({ ms, faden: a.faden || 0, grafik: a.engine.zaun?.ms || 0, dt: ms / 1000, scene: space ? 'space' : st === 'orbit' ? 'orbit' : agl > 900 ? 'clouds' : p.overWater ? 'water' : kind === 'forest' ? 'forest' : kind === 'hard' ? 'city' : 'country', night: w.env.state.night || 0, speed: p.speed || 0, moving, loading: st === 'loading' || st === 'travel' || !!a.engine.vor || (a.service?.backlog || 0) > 2 || (w.own?.terrain.pending || 0) > 6, visible: document.visibilityState === 'visible', cut, calm: this._calm > 900 });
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
    this.place = new OwnPlace({ engine: app.engine, snap: s }); if (this.ankunft && this.place.h(this.ankunft[0], this.ankunft[1]) > (s.land.sea || 0) + 0.4) this.place._start = { x: this.ankunft[0], z: this.ankunft[1] };
    if (app.infinity) app.infinity.gestalt(); else app.avatars.setGestalt('wesen');       // das gewählte Wesen – oder, auf Wunsch, ein Mensch (infinity/index.js)
    app.globe.ruhe(); app.engine.post.ruhe(false); app.world.tiles?.ruhe?.();
    app.world.enterOwn(this.place); app.world.env.timeOffset = 0; this.spiel.betritt(this.place);
    app._loadingSince = performance.now(); app.state = 'loading';
    this.sound?.stop(); this.sound = app.sound.ctx ? new OwnSound(app.sound, s, { sprache: getLanguage, ...(await this.sammler.fuerKlang()) }) : null; this.sammler.klang = this.sound; this.sound?.musikRegler(app.settings.musikAus ? 0 : app.settings.musik ?? 1); app.sound.hush = true;
    if (!app.settings.hints.genesis) { app.settings.hints.genesis = true; app.saveSettings(); setTimeout(() => { if (this.inside && !document.body.dataset.menue && !document.body.dataset.auftakt) toast(t('genHint'), 9000); }, 7000); }
  }

  /** Seite „GENESIS“ im Menü: hingehen, was ringsum wächst, und alles, was der Algorithmus über sich selbst misst (features/evolve). */
  panel(body, { h }) {
    queueMicrotask(() => klappen(body, [t('spKarte'), t('spFaeden'), t('spFrei')]));
    const p = this.app.player.pos, near = this.inside && !this.unten ? this.app.world.own.flora.nearby(p.x, p.z, 80, 4) : [];
    if (!this.inside) body.append(h('p', { text: t('genHint') }), h('button', { class: 'cta gen-go', type: 'button', text: fill('genVisit', this.snap.name), onclick: () => this.enter() }));
    this.spiel.panel(body, h);
    this.garderobe.panel(body, h);
    this.saal.welt(body, h);
    if (near.length) body.append(h('h3', { text: t('genNear') }), ...near.map(({ k: { a } }) => {
      const say = (v, b, other) => { if (!this.evo.world.like(a.id, v)) return; b.classList.add('is-on'); other().classList.remove('is-on'); toast(fill(v > 0 ? 'genLiked' : 'genDisliked', a.name), 3200); };
      const yes = h('button', { class: 'ghost', type: 'button', text: t('genLike'), onclick: () => say(1, yes, () => no) }), no = h('button', { class: 'ghost', type: 'button', text: t('genDislike'), onclick: () => say(-1, no, () => yes) });
      return h('div', { class: 'gen-kind' }, portrait(a), h('div', {}, h('b', { text: a.name }), h('small', { text: fill('genSince', a.epoche ?? 0, new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: a.height < 1 ? 2 : 1 }).format(a.height)) }), h('div', { class: 'row' }, yes, no)));
    }), h('p', { class: 'muted', text: t('genLikeInfo') }));
    this._family(body, h);
    this.page?.render(body);
  }

  /** Die Familie: wer lebt gerade, woher er kommt, was er mag und kann */
  _family(body, h) {
    const s = this.snap, L = s.familie; if (!L || L.length < 2) return; const by = new Map(s.arten.map((a) => [a.id, a]));
    body.append(h('h3', { text: t('genFamily') }), h('p', { class: 'muted', text: t('genFamilyInfo') }), ...L.map((x) => {
      const a = by.get(x.gestalt), her = x.haupt && !x.eltern.length && !x.neu ? t('genHead') : [x.haupt ? t('genHead') : '', x.neu ? t('genAnew') : x.eltern.length ? fill('genChild', x.gen, x.eltern.join(t('genAnd'))) : ''].filter(Boolean).join(', ');
      const kann = [fill('genLikes', t(`genMood${x.neigung}`)), x.zone >= 0 ? fill('genTends', t(`genZone${x.zone}`)) : '', x.kann ? fill('genBest', t(`genDom_${x.kann}`)) : '', x.werke ? (x.werke === 1 ? t('genWork1') : fill('genWorks', x.werke)) : ''].filter(Boolean).join(' · ');
      return h('div', { class: 'gen-kind' }, a ? portrait(a) : h('span', { class: 'gen-blank', 'aria-hidden': 'true' }), h('div', {}, h('b', { text: x.name }), h('small', { text: her }), h('small', { text: kann })));
    }));
  }

  _sea() { const a = this.snap.arten.filter((x) => x.reich === 'meer'), sig = a.map((x) => x.id + x.name).join(); if (sig !== this._seaSig) { this._seaSig = sig; this.app.world.seabed.setLife(a); } }

  /** Durch das Tor ins Innere von GENESIS (innen/) */
  innen(o) { (this.schwelle ||= new Schwelle({ spiel: this.spiel })).hinein(o); }

  _left() { if (!this.place) return; { const F = flaechenstapelDa(); F?.ruhe(24); F?.weiter(); } setTimeout(() => { if (!this.inside) gestaltenAlt(0); }, 2500); this.app.infinity?.dinge?.verlasse(); this.app.avatars.setGestalt(null); this.spiel.verlasse(); this.place = null; if (this.app.ui.menu.tab === 'genesis') this.app.ui.menu.tab = 'journal'; delete document.body.dataset.own; this.sammler.gedaechtnis().catch(() => {}); this.sound?.stop(); this.sound = this.sammler.klang = null; this.app.sound.hush = false; }

  /** GENESIS hat etwas verändert. Kleine Änderungen sammeln sich eine Weile, dann kommen sie zusammen in die Welt. */
  _changed(d) { this.onChange?.(d); this._seaDirty = true; if (!this.inside) return; (this._pending || (this._pending = [])).push(d); }

  frame(dt) {
    if (this._seaDirty && (this._seaT += dt) > 4 && !this.inside) { this._seaDirty = false; this._seaT = 0; this._sea(); }
    if (!this.inside) { if (this.place && this.app.state === 'orbit') this._left(); flaechenstapelDa()?.frame(dt, this.app.engine.camera); return; }
    if (!this.unten) this.sound?.update(dt, this.app); if (this.app.state === 'world') this.spiel.frame(dt);
    if (!this._pending || this.unten || !this.place || this.place.welt) return;
    this._wait = (this._wait || 0) + dt; if (this._wait < 3) return;
    const list = this._pending, s = this.snap; this._pending = null; this._wait = 0;
    const before = new Set(this.place.snap.arten.map((a) => a.id)), land = this.place.snap.land.glsl !== s.land.glsl;
    this.place.apply(s); this.app.world.env.setOwn(this.place.himmel); this.sound?.setWorld(s); this.spiel.neueWelt(s);
    const neu = s.arten.find((a) => !before.has(a.id)), ort = list.find((d) => d.kind === 'ort'); if (ort) { const o = (s.orte || []).find((q) => q.id === ort.id); if (o) { toast(fill(ort.wunsch ? 'spWuenschNeu' : 'spNeuerOrt', this.spiel.name(o)), 8000); return; } }
    toast(neu ? fill(neu.geist ? 'genNewGeist' : neu.dom === 'bauwerk' ? 'genNewHaus' : neu.dom === 'mensch' ? 'genNewMensch' : neu.art === 'wesen' ? 'genNewWesen' : 'genNew', neu.name) : land ? t('genLand') : list.some((x) => x.kind === 'luft') ? t('genLight') : fill('genEpoch', s.epoch), 5200);
  }
}

/** Bis auf das Wichtigste liegt alles zusammengeklappt, damit man die Seite auf einen Blick übersieht. Was man geöffnet hat, bleibt offen */
const AUF = new Set();
function klappen(body, offen) {
  let d = null; const neu = (titel, vor) => { const q = document.createElement('details'), s = document.createElement('summary'); q.className = 'klapp'; q.open = AUF.has(titel); s.textContent = titel; q.append(s); q.addEventListener('toggle', () => { if (q.open) AUF.add(titel); else AUF.delete(titel); }); vor.replaceWith(q); return q; };
  for (const e of [...body.children]) { if (e.tagName === 'H3') { d = null; if (!offen.includes(e.textContent)) d = neu(e.textContent, e); } else if (e.classList.contains('evo')) { const p = document.createElement('i'); e.before(p); neu('GENESIS', p).append(e); d = null; } else if (e.firstElementChild?.tagName === 'H3') { const p = document.createElement('i'), k = e.firstElementChild; e.before(p); neu(k.textContent, p).append(e); k.remove(); d = null; } else if (d) d.append(e); }
}

/** Kleines Bild einer Art, ohne Grafikkarte gezeichnet. */
function portrait(a, S = 72) {
  const c = document.createElement('canvas'), R = new Raster(S, S), img = new ImageData(S, S), D = img.data, k = Math.min((S - 8) / a.height, (S - 6) / (2 * a.radius)); c.width = c.height = S; c.setAttribute('aria-hidden', 'true');
  R.clear().mesh(a.lod, { az: 0.6, tilt: 0.12, scale: k, x: S / 2, y: S - 4 - a.radius * k * 0.11, cs: 255 });
  let hell = 0, zahl = 0; for (let i = 0; i < S * S; i++) if (R.z[i] > -1e8) { hell += 0.2126 * R.c[i * 3] + 0.7152 * R.c[i * 3 + 1] + 0.0722 * R.c[i * 3 + 2]; zahl++; } hell /= Math.max(1, zahl); const auf = hell < 0.17 ? Math.min(6, (0.17 / Math.max(hell, 0.003)) ** 0.85) : 1;      // sehr Dunkles anheben, wie draußen auch
  for (let i = 0; i < S * S; i++) { if (R.z[i] < -1e8) continue; const l = 0.35 + 0.75 * Math.max(0, -0.4 * R.n[i * 3] + 0.7 * R.n[i * 3 + 1] + 0.55 * R.n[i * 3 + 2]); for (let e = 0; e < 3; e++) D[i * 4 + e] = 255 * Math.min(1, R.c[i * 3 + e] * auf * l * 1.5) ** 0.4545; D[i * 4 + 3] = 255; }
  c.getContext('2d').putImageData(img, 0, 0); return c;
}

export async function install(app) {
  const { Evolution } = await import('../../evolve/index.js');
  const g = new Genesis(app, Evolution); app.evolution = g.evo; app.genesis = g; achteAuf(() => (app.guard?.vorsicht || 0) > 0);
  try { (await import('../../infinity/index.js')).einbau(app); } catch (e) { console.info('[infinity] nicht geladen:', e?.message || e); }
  // Seine Seite im Menü: Messwerte, Tagebuch, selbst geschriebener Code, Nachtmodus, Aus und Zurücksetzen
  g.page = await import('../evolve/index.js').then((m) => m.install({ evo: g.evo, gen: g })).catch((err) => { console.info('[terra] Seite von GENESIS nicht geladen:', err?.message || err); return null; });
  app.ui.menu.page('genesis', 'GENESIS', (body, tools) => g.panel(body, tools)); import('./labor/index.js').then((m) => { m.registriere(app); const raum = new URLSearchParams(location.search).get('labor'); if (raum) m.oeffne(app, raum).catch((e) => console.info('[labor]', e?.message || e)); g.labor = (id, o) => m.oeffne(app, id, o); if (!app.testMode && !/[?&]lernen=aus\b/.test(location.search)) setTimeout(() => m.lerneNebenher(app, g), 50000); }).catch((e) => console.info('[labor] nicht geladen:', e?.message || e)); app.ui.menu.page('bibliothek', t('bbTitel'), (body, { h }) => g.saal.zeig(body, h)); if (!app.testMode || new URLSearchParams(location.search).has('evolve')) g.begin();
  // Tor auf dem Startbild: eine Kachel über den Stimmungen
  const moods = document.getElementById('moods')?.previousElementSibling, box = document.createElement('div'); box.className = 'gates'; box.id = 'gates';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'gate gate-genesis'; b.id = 'gate-genesis';
  const name = document.createElement('b'), sub = document.createElement('span'); b.append(name, sub); b.addEventListener('click', () => g.enter());
  const paint = () => { const s = g.evo.world; name.textContent = t('genTile'); sub.textContent = fill('genSub', s.name); }; paint(); g.paint = paint; bus.on('lang', paint);
  (document.getElementById('gates') || box).append(b); if (!box.isConnected && moods) moods.before(box);
  if (!app.features?.journeys) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../journeys/journeys.css', import.meta.url).href; document.head.append(l); }
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./genesis.css', import.meta.url).href; document.head.append(link); auftakt(app, g);
  if (/[?&]pruefung=/.test(location.search)) import('./pruefung/index.js').then((m) => m.pruefung(app, g));                       // nur für Vergleichsbilder und Messungen
  return g;
}
