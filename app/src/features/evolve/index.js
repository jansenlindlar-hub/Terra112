// Erweiterung „evolve“: GENESIS sichtbar machen – ein Abschnitt fürs Menü und die Nachtanzeige.
//
//   import { renderEvolution, openNight } from './features/evolve/index.js';
//   renderEvolution(container, app.evolution);
//
// Gerechnet wird in src/evolve; hier wird nur gezeigt, was report() liefert, und geschaltet, was der Mensch will.

import './strings.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { Raster } from '../../evolve/raster.js';

const NS = 'http://www.w3.org/2000/svg';
const say = (k, v = {}) => Object.entries(v).reduce((s, [n, x]) => s.replaceAll(`{${n}}`, String(x)), t(k));
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c) el.append(c);
  return el;
}
const nf = (x, d = 0) => new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: d }).format(x);

export async function install(app) {
  if (!document.getElementById('evolve-css')) document.head.append(Object.assign(document.createElement('link'), { id: 'evolve-css', rel: 'stylesheet', href: new URL('./evolve.css', import.meta.url).href }));
  // Läuft ein Umbau, liegt am linken Rand die Schaltfläche zum Original (app/boot.js): Der Text im Menü weicht ihr aus
  document.documentElement.classList.toggle('umgebaut', globalThis.__umbau?.lauf?.art === 'umbau');
  const evo = () => app.evolution || app.evo;
  return { render: (el) => renderEvolution(el, evo(), app.genesis || app.gen || null), night: () => openNight(evo()) };
}

/** Eine einzelne Kurve über die Epochen: Linie, Endpunkt, Wert. Finger oder Maus lesen jeden Punkt ab. */
function chart(title, rows, col, digits = 0) {
  const W = 160, H = 64, pts = rows.map((r) => [r[0], r[col]]), xs = pts.map((p) => p[0]), hi = Math.max(1e-6, ...pts.map((p) => p[1])) * 1.06, x0 = xs[0], x1 = Math.max(x0 + 1, xs[xs.length - 1]);
  const X = (e) => 4 + ((e - x0) / (x1 - x0)) * (W - 12), Y = (v) => H - 4 - (v / hi) * (H - 12), s = (n, a) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `${title}: ${nf(pts[pts.length - 1][1], digits)}` });
  svg.append(s('line', { class: 'axis', x1: 0, x2: W, y1: H - 4, y2: H - 4, 'vector-effect': 'non-scaling-stroke' }), s('path', { class: 'line', d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('') }));
  const cross = s('line', { class: 'cross', y1: 2, y2: H - 4, x1: 0, x2: 0, 'vector-effect': 'non-scaling-stroke' }); svg.append(cross);
  const out = h('output', { text: nf(pts[pts.length - 1][1], digits) }), box = h('figure', { class: 'evo-chart' }, h('figcaption', { text: title }), svg, out);
  // Der Endpunkt bekommt eine eigene, unverzerrte Ebene (das Bild selbst wird in die Breite gezogen)
  const mark = s('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }); mark.append(s('circle', { class: 'dot', cx: 6, cy: 6, r: 4 })); mark.style.cssText = 'position:absolute;width:12px;height:12px;pointer-events:none';
  const place = (p) => { const r = svg.getBoundingClientRect(), q = box.getBoundingClientRect(); mark.style.left = `${r.left - q.left + (X(p[0]) / W) * r.width - 6}px`; mark.style.top = `${r.top - q.top + (Y(p[1]) / H) * r.height - 6}px`; };
  box.append(mark); requestAnimationFrame(() => place(pts[pts.length - 1]));
  const read = (e) => { const r = svg.getBoundingClientRect(), x = x0 + ((e.clientX - r.left) / r.width) * (x1 - x0); let b = pts[0]; for (const p of pts) if (Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; box.classList.add('is-read'); cross.setAttribute('x1', X(b[0])); cross.setAttribute('x2', X(b[0])); place(b); out.textContent = say('evoAtEpoch', { e: b[0], v: nf(b[1], digits) }); };
  const rest = () => { box.classList.remove('is-read'); place(pts[pts.length - 1]); out.textContent = nf(pts[pts.length - 1][1], digits); };
  svg.addEventListener('pointerdown', read); svg.addEventListener('pointermove', read); svg.addEventListener('pointerleave', rest); svg.addEventListener('pointercancel', rest);
  return box;
}

/** Baut den Abschnitt fürs Menü. Aktualisiert sich nach jeder Epoche, solange er sichtbar ist. */
export function renderEvolution(container, evo, gen = null) {
  if (!evo) return;
  const root = h('section', { class: 'evo' }); container.append(root);
  const draw = () => {
    const r = evo.report(), w = r.world, G = w.wachstum, open = new Set([...root.querySelectorAll('details[open]')].map((d) => d.dataset.k)); root.textContent = '';
    const toggle = (id, label, on, fn) => { const i = h('input', { type: 'checkbox', id, checked: on }); i.addEventListener('change', () => { fn(i.checked); draw(); }); return h('label', { class: 'switch', for: id }, h('span', { text: label }), i); };
    root.append(h('h3', { text: t('evoTitle') }), h('p', { text: r.asleep ? say('evoAsleep', { why: r.why }) : t('evoIntro') }), toggle('evo-on', t('evoOn'), r.enabled, (v) => { evo.setEnabled(v); gen?.spiel?.bauh?.ruhe?.(!v); }));
    if (r.enabled) root.append(toggle('evo-write', t('evoWrite'), r.writing, (v) => evo.setWriting(v)));
    const B = gen?.spiel?.bauh; if (r.enabled && B?.forschtAn) root.append(toggle('evo-wege', t('evoPaths'), B.forschtAn(), (v) => B.forsche(v)), h('p', { class: 'muted', text: t('evoPathsInfo') }), gen.weltenbaum ? h('div', { class: 'row' }, h('button', { class: 'ghost', type: 'button', id: 'evo-baum', text: t('evoTree'), onclick: () => { gen.app?.ui?.menu?.close?.(); gen.weltenbaum(); } })) : null);
    const S = r.selbst, K = S?.koennen, now = h('p', { class: 'muted evo-now' }); root.append(now); tell(now, r);
    const stat = (v, l) => h('div', {}, h('b', { text: nf(v) }), h('span', { text: l }));
    root.append(h('div', { class: 'stats' }, stat(w.epoch, t('evoEpoch')), stat(w.arten, t('evoSpecies')), stat(w.bausteine, t('evoBlocks')), stat(w.klaenge, t('evoSounds'))));
    if (G.length > 2) {
      const row = (tag, cells) => h('tr', {}, cells.map((x) => h(tag, { text: x }))), some = G.filter((_, i) => i % Math.ceil(G.length / 10) === 0 || i === G.length - 1);
      const C = (S?.kurve || []).map((x) => [x[0], x[1] * 100]);
      root.append(h('div', { class: 'evo-grid' }, C.length > 2 ? chart(t('evoAbleChart'), C, 1) : null, chart(t('evoGrowBlocks'), G, 1), chart(t('evoGrowLength'), G, 6)));
      root.append(details('table', open, t('evoTable'), null, h('table', {}, row('th', [t('evoEpoch'), t('evoBlocks'), t('evoGrowLength'), t('evoSpecies')]), some.map((x) => row('td', [nf(x[0]), nf(x[1]), nf(x[6]), nf(x[3])])))));
    }
    // Was es über das Gerät weiß – in Sätzen
    const facts = [];
    for (const s of (r.steer?.scenes || []).slice().sort((a, b) => b.frames - a.frames).slice(0, 4)) facts.push(say('evoScene', { scene: t(`sc_${s.scene}`), fps: r.steer.fps, q: nf(s.quality * 100), t: nf(s.inTime * 100, 1) }));
    if (r.steer?.warm > 0.8) facts.push(t('evoWarm'));
    if (r.quarantine.caps.length) facts.push(say('evoCaps', { n: r.quarantine.caps.map((c) => c.id).join(', ') }));
    for (const k of r.taste.filter((x) => x.tours > 1).slice(0, 2)) facts.push(say('evoTours', { kind: k.kind, n: k.tours, d: k.done }));
    const own = []; if (K) own.push(say('evoAble', { v: nf(K.wert * 100), a: nf(K.von * 100), b: nf(K.bis * 100), n: K.n })); if (S?.tried) own.push(say('evoSelf', { w: S.wins, n: S.tried })); if (S?.since > 20) own.push(say('evoStill', { n: S.since }));
    if (own.length) root.append(h('h3', { text: t('evoSelfHead') }), h('ul', { class: 'evo-facts' }, own.map((x) => h('li', { text: x }))));
    if (r.hirn?.length) root.append(h('h3', { text: t('evoBrain') }), h('p', { class: 'muted', text: t('evoBrainInfo') }), h('ul', { class: 'evo-facts' }, r.hirn.slice().sort((a, b) => b[2] - a[2]).map(([d, n, v]) => h('li', { text: say('evoBrainRow', { d: t(`evoDom_${d}`), v: nf(v * 100), n: nf(n) }) }))));
    root.append(h('h3', { text: t('evoLearned') }), facts.length ? h('ul', { class: 'evo-facts' }, facts.map((x) => h('li', { text: x }))) : h('p', { class: 'muted', text: t('evoNothing') }));
    const L = getLanguage() === 'en' ? 'en' : 'de', diary = w.tagebuch.slice(-5).reverse();
    if (diary.length) root.append(h('h3', { text: t('evoDiary') }), h('ul', { class: 'evo-diary' }, diary.map((d) => h('li', {}, h('small', { text: `${t('evoEpoch')} ${d.epoch}` }), d[L]))));
    root.append(h('h3', { text: t('evoCode') }), ...r.organs.filter((o) => o.name !== 'mutator').map((o) => details(o.name, open, t(`org_${o.name}`) === `org_${o.name}` ? o.name : t(`org_${o.name}`), [o.gen ? say('evoGen', { g: o.gen }) : t('evoSeed'), o.trial ? t('evoTrial') : '', o.art === 'glsl' && o.gen ? say('evoCost', { a: nf(o.cost, 1), b: nf(o.seedCost, 1) }) : ''].filter(Boolean).join(', '), h('pre', { text: o.text }))), ...Object.entries(S?.code || {}).filter((x) => x[1]).map(([k, x]) => details(k, open, t(`org_${k}`), t('evoSelfCode'), h('pre', { text: x }))));
    if (evo.umbau) renderUmbau(root, evo.umbau, open);
    const reset = h('button', { class: 'ghost', type: 'button', text: t('evoReset') }); let sure = false;
    reset.addEventListener('click', async () => { if (!sure) { sure = true; reset.textContent = t('evoResetAsk'); reset.classList.add('is-warn'); setTimeout(() => { if (sure) { sure = false; reset.textContent = t('evoReset'); reset.classList.remove('is-warn'); } }, 5000); return; } sure = false; await evo.reset(); draw(); (await import('../../ui/feedback.js')).toast(t('evoResetDone')); });
    root.append(h('div', { class: 'row' }, r.enabled && r.writing && !r.asleep ? h('button', { class: 'cta', type: 'button', text: t('evoDream'), onclick: () => openNight(evo) }) : null, reset), h('p', { class: 'muted', style: 'margin-top:10px', text: t('evoDreamInfo') }));
  };
  draw();
  const offU = evo.umbau?.on((was) => { if (!root.isConnected) { offU(); return; } if (was !== 'runde' && !root.contains(document.activeElement)) draw(); });
  const offR = evo.on('runde', () => { const el = root.isConnected && root.querySelector('.evo-now'); if (el) tell(el, evo.report()); });
  const off = evo.on('epoche', () => { if (!root.isConnected) { off(); offR(); return; } if (!root.contains(document.activeElement) || document.activeElement?.tagName !== 'INPUT') draw(); });
  return root;
}
/** Was geändert wurde und wo, auf Englisch – die Werkbank schreibt ihre Notizen deutsch */
const EN = [[/^alle Regeln an (\d+) Stellen/, 'all rules at $1 places'], [/^Regel (\w+) an (\d+) Stellen/, 'rule “$1” at $2 places'], [/^Regel (\w+)/, 'rule “$1”'], [/^Zahl im Schattenprogramm/, 'shader number'], [/^Zahl/, 'number'], [/^Stellgröße/, 'setting'], [/^Farbe/, 'colour'], ['einen Schritt weggelassen', 'left out a step'], ['einen Schritt wiederholt', 'repeated a step'], ['zwei Schritte vertauscht', 'swapped two steps'], ['einen Ausdruck gekürzt', 'shortened an expression'], ['Bedingung immer wahr', 'condition always true'], ['Bedingung immer falsch', 'condition always false'], ['Modulebene', 'module level'], ['ohne Namen', 'unnamed'], ['Schattenprogramm', 'shader'], ['ganzes Modul', 'whole module'], [/^(\d+) Module/, '$1 modules'], ['kein Startcode', 'no start code'], ['kein dauerhafter Speicher', 'no permanent storage']];
const note = (x) => (getLanguage() === 'en' ? EN.reduce((s, [a, b]) => s.replace(a, b), x) : x);
/** Der Umbau: was am Quelltext geändert ist, womit es belegt ist und was der Mensch dazu sagt (src/umbau) */
function renderUmbau(root, u, open) {
  const r = u.report(), say_ = async (k) => (await import('../../ui/feedback.js')).toast(t(k), 3600), p1 = (x) => nf(100 * x, 1); root.append(h('h3', { text: t('umTitle') }), h('p', { class: 'muted', text: t('umIntro') })); if (!r.moeglich) { root.append(h('p', { text: say('umNo', { why: note(r.grund) }) })); return; }
  const i = h('input', { type: 'checkbox', id: 'um-on', checked: r.an }); i.addEventListener('change', () => u.setAn(i.checked)); root.append(h('label', { class: 'switch', for: 'um-on' }, h('span', { text: t('umOn') }), i));
  const n = r.gemessen.length + r.eigen.length + r.probe.length, F = [r.lauf === 'umbau' ? [say('umRuns', { n: r.zahl }), r.ruhig ? t('umQuiet') : ''].filter(Boolean).join(' ') : r.wahl === 'original' ? t('umChose') : t('umOrig')]; if (r.an && r.naechster && r.wahl !== 'original') F.push(say('umNext', { n: r.naechster.zahl ?? n })); else if (r.an && r.webtod >= 2) F.push(t('umDied')); else if (r.an && r.lauf !== 'umbau' && !r.naechster) F.push(t('umWait')); if (r.aus) F.push(say('umFailed', { why: r.aus.grund }));
  const X = r.stufen, a = (X['anders oder kaputt'] || 0) + (X['läuft davon'] || 0) + (X.verboten || 0) + (X['andere Stadt'] || 0) + (X['andere Werke bei neuen Aufgaben'] || 0), c = X.gewonnen || 0; if (r.versucht) F.push(say(r.module ? 'umCount' : 'umCount0', { n: nf(r.versucht), m: nf(r.module || 0), a: nf(a), b: nf(Math.max(0, r.versucht - a - c)), c: nf(c) }));
  for (const z of ['app', 'selbst']) { const hier = r.bilanz.geraet?.[z], b = hier || r.bilanz.labor?.[z]; if (b && !b.fehler) F.push(say((b.gewinn > 0.002 ? 'umGain' : 'umSlow') + (z === 'app' ? 'App' : 'Self'), { v: p1(b.gewinn), w: t(hier ? 'umHere' : 'umLab'), n: b.n })); } if (!r.gemessen.length && r.versucht) F.push(t('umNone')); if (r.versuch) F.push(say('umBusy', { p: r.versuch.path.replace(/^src\//, ''), w: note(r.versuch.was) }));
  root.append(h('ul', { class: 'evo-facts' }, F.map((x) => h('li', { text: x }))));
  const code = (k) => [h('small', { text: t('umBefore') }), h('pre', { text: k.alt }), h('small', { text: t('umAfter') }), h('pre', { text: k.neu })], name = (k) => `${k.path.replace(/^src\//, '')}, ${note(k.wo)}`;
  // Was zusammen gefunden und gemessen wurde, steht einmal da – mit allen Stellen darunter
  const bund = new Map(); for (const k of r.gemessen) { const g = bund.get(k.id); if (g) g.push(k); else bund.set(k.id, [k]); }
  if (bund.size) root.append(h('h3', { text: t('umMeasured') }), ...[...bund.values()].map((G) => { const k = G[0]; return details(`um-${k.id}`, open, name(k), `${note(k.was)}. ${say(k.art === 'werke' ? 'umMore' : 'umSame', { v: p1(k.gewinn), n: k.n })}`, ...(G.length > 1 ? G.flatMap((x) => [h('small', { text: x.path.replace(/^src\//, '') }), h('pre', { text: `${x.alt}\n→\n${x.neu}` })]) : code(k))); }));
  const frei = [...r.probe.map((k) => ({ ...k, neu_: true })), ...r.eigen.slice().reverse()]; if (frei.length) root.append(h('h3', { text: t('umFree') }), h('p', { class: 'muted', text: t('umFreeInfo') }), ...frei.map((k) => {
    const los = (v) => () => { u.urteil(k.id, v); say_(v > 0 ? 'umKept' : 'umGone'); }; return details(`um-${k.id}`, open, name(k), `${note(k.was)}. ${t(k.lob ? 'umLiked' : k.neu_ ? 'umTrial' : 'umAlive')}`, ...code(k), h('div', { class: 'row' }, k.lob ? null : h('button', { class: 'ghost', type: 'button', text: t('umLike'), onclick: los(1) }), h('button', { class: 'ghost', type: 'button', text: t('umDislike'), onclick: los(-1) })));
  }));
  const S = details('um-safe', open, t('umSafe'), ''); S.addEventListener('toggle', async () => { if (!S.open || S.voll) return; S.voll = true; for (const k of (await u.boot.kopien()).slice(0, 8)) { const b = h('button', { class: 'ghost', type: 'button', text: t('umFetch') }); let sure = false; b.addEventListener('click', () => { if (sure) { u.boot.zurueckholen(k.t); return; } sure = true; b.textContent = t('umFetchAsk'); b.classList.add('is-warn'); }); S.append(h('div', { class: 'um-safe' }, h('span', { text: say('umSafeRow', { d: new Date(k.t).toLocaleString(getLanguage(), { dateStyle: 'medium', timeStyle: 'short' }), o: k.orte, l: k.lichter }) }), b)); } }); root.append(S);
  root.append(h('div', { class: 'row' }, r.lauf === 'umbau' ? h('button', { class: 'ghost', type: 'button', text: t('umBack'), onclick: () => u.original() }) : r.an && (r.naechster || r.wahl === 'original') ? h('button', { class: 'cta', type: 'button', text: t('umGo'), onclick: () => u.starten() }) : null));
}
/** Was gerade geschieht: woran die laufende Runde arbeitet */
function tell(el, r) { el.textContent = !r.enabled || !r.writing || !r.runde ? t('evoRest') : say(r.runde.art === 'selbst' ? 'evoRoundSelf' : 'evoRoundWork', { n: nf(r.runde.nr) }); }
const details = (k, open, title, sub, ...body) => h('details', { 'data-k': k, open: open.has(k) }, h('summary', {}, title, sub ? h('small', { text: sub }) : null), ...body);

/** Nachtanzeige: Stammbaum der Epochen, darüber die jüngste Art, die sich langsam dreht. Ein Tipp weckt auf. */
export async function openNight(evo) {
  if (document.querySelector('.evo-night')) return;
  const { toast } = await import('../../ui/feedback.js'), ok = await evo.dream({ share: 0.85 });
  if (!ok) { toast(t('evoNoPower')); return; }
  const who = h('div', { class: 'who' }), what = h('div', { class: 'what' }), cv = h('canvas'), words = h('div', { class: 'say' }), hint = h('div', { class: 'hint', text: t('evoWake') });
  const box = h('div', { class: 'evo-night', role: 'dialog', 'aria-label': t('evoDream') }, h('header', {}, who, what), cv, h('footer', {}, words, hint)); document.body.append(box);
  const PW = 240, PH = 320, R = new Raster(PW, PH), img = new ImageData(PW, PH), tmp = document.createElement('canvas'); tmp.width = PW; tmp.height = PH; let turn = 0, sp = null, line = 0, fit = null;
  const text = () => {
    const r = evo.report(), w = r.world, g = r.genesis, L = getLanguage() === 'en' ? 'en' : 'de', d = w.tagebuch.slice(-3); who.textContent = `${w.name}, ${t('evoEpoch')} ${w.epoch}`;
    what.textContent = r.dream.warm ? t('evoTooWarm') : [`${w.arten} ${t('evoSpecies')}`, `${w.bausteine} ${t('evoBlocks')}`, g ? say('evoYield', { y: nf(g.ertrag) }) : '', g ? say('evoTried', { n: nf(g.evals) }) : ''].filter(Boolean).join(', ');
    words.textContent = d.length ? d[line++ % d.length][L] : ''; hint.textContent = r.dream.charging === false ? t('evoPlug') : t('evoWake');
    const A = evo.world.snapshot().arten; const neu = A.filter((a) => a.art === 'pflanze' || a.art === 'wesen').sort((a, b) => b.epoche - a.epoche)[0] || A[A.length - 1];
    // Wahre Ausdehnung des Netzes, damit die Gestalt beim Drehen nie an den Bildrand stößt
    if (neu !== sp) { sp = neu; const p = sp.mesh.position; let r = 1e-6, top = 1e-6; for (let i = 0; i < p.length; i += 3) { r = Math.max(r, Math.hypot(p[i], p[i + 2])); top = Math.max(top, p[i + 1]); } fit = Math.min((PH - 34) / top, (PW - 12) / (2 * r)); fit = { s: fit, foot: PH - 8 - r * fit * 0.12 }; }
  };
  const draw = () => {
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth * dpr, H = cv.clientHeight * dpr; if (!W || !H) return; if (cv.width !== W | 0) { cv.width = W; cv.height = H; }
    const c = cv.getContext('2d'); c.clearRect(0, 0, W, H);
    // Stammbaum: jede Art ein Zweig, so hoch wie ihr Alter; die Äste schwingen kaum merklich
    const A = evo.world.arten, E = Math.max(1, evo.world.epoch), base = H * 0.97, top = H * 0.08; turn += 0.02; c.lineWidth = 1.2 * dpr; c.lineCap = 'round';
    A.slice().sort((a, b) => a.born - b.born).forEach((a, i, all) => { const u = (i + 0.5) / all.length - 0.5, y0 = base - (base - top) * 0.72 * (a.born / E), x = W / 2 + u * W * 0.92 + Math.sin(turn * 0.5 + i) * 2 * dpr, y1 = Math.max(top, y0 - (base - top) * (0.1 + 0.16 * (1 - Math.abs(u)))); c.strokeStyle = a.reich === 'meer' ? 'rgba(127,180,217,0.38)' : a.dom === 'form' ? 'rgba(255,176,97,0.36)' : 'rgba(169,184,196,0.34)'; c.beginPath(); c.moveTo(W / 2, base); c.bezierCurveTo(W / 2, (base + y0) / 2, x, (y0 + base) / 2, x, y1); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(x, y1, 1.8 * dpr, 0, 6.3); c.fill(); });
    if (sp) {
      R.clear().mesh(sp.mesh, { az: turn, tilt: 0.12, scale: fit.s, x: PW / 2, y: fit.foot, cs: 255 }); const D = img.data;
      for (let i = 0; i < R.z.length; i++) { const k = i * 3, q = i * 4; if (R.z[i] < -1e8) { D[q + 3] = 0; continue; } const l = 0.35 + 0.75 * Math.max(0, -0.4 * R.n[k] + 0.7 * R.n[k + 1] + 0.55 * R.n[k + 2]); for (let e = 0; e < 3; e++) D[q + e] = 255 * Math.min(1, R.c[k + e] * l * 1.5) ** 0.4545; D[q + 3] = 255; }
      tmp.getContext('2d').putImageData(img, 0, 0); const z = Math.min((H * 0.56) / PH, (W * 0.8) / PW); c.imageSmoothingQuality = 'high'; c.globalAlpha = 0.94; c.drawImage(tmp, W / 2 - (PW * z) / 2, H * 0.03, PW * z, PH * z); c.globalAlpha = 1;
    }
  };
  text(); draw(); const a = setInterval(draw, 110), b = setInterval(text, 9000), off = evo.on('traum', (s) => { if (!s.on) close(s.why); else text(); });
  const close = (why) => { clearInterval(a); clearInterval(b); off(); box.remove(); if (why === 'akku') toast(t('evoNoPower')); };
  box.addEventListener('click', () => { evo.wake(); close(); });
}
