# Live-Daten, nachgestellt vom Testserver (LIVE=mock): Kennzeichen, Karte, Ebenen bei ihrem Maßstab, Verlauf der letzten Tage.
# WIDE=1: Querformat am Rechner.  LIVE=mock-old: alte Formate der NOAA-Produkte.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('LIVE', 'mock')
from lib import *
URL = url()
if os.environ.get('WIDE'): VIEW = (1180, 720); MOBILE = False
SUF = '-wide' if os.environ.get('WIDE') else ''
LABELS = js("(() => __terra.cosmos.labels.map(l => l.name))()")
HUB = "__terra.features.live.hub"
STEPS = READY + [
  ('waitfn', f"({HUB}.live.kp && {HUB}.live.wind && {HUB}.live.sats && {HUB}.live.quakes && {HUB}.live.cmes) || (__terra.step(0.05), false)", 60000),
  run(6, 0.2),
  J("(() => { const L = __terra.features.live, p = L.panel, s = L.hub.status(__terra.cosmos.time); return { chip: p.chip.dataset.state + ' | ' + p.chip.textContent, live: s.live, mode: s.mode, age: Math.round((Date.now() - s.fetchedAt) / 1000), prov: L.hub.provenance().map((x) => x.key + ':' + (x.live ? 'live' : 'alt') + (x.error ? '!' + x.error : '')).join(' '), net: L.hub.net.stats }; })()"),
  shot('live-chip' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p.toggle(true); await @STEP(4, 0.2); })()"),
  ('waitfn', f"({HUB}.live.neos && {HUB}.live.xray) || (__terra.step(0.05), false)", 40000),
  J("(async () => { const p = __terra.features.live.panel; await @STEP(6, 0.2); return Object.fromEntries(Object.entries(p.rows).map(([k, r]) => [k, r.v.textContent + ' | ' + r.n.textContent])); })()"),
  shot('live-card' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p._sources = true; await @STEP(3, 0.2); p.card.scrollTop = 9999; })()"), shot('live-card-sources' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p._sources = false; p.toggle(false); await @STEP(2, 0.1); })()"),
  view('aurora'),
  ('waitfn', f"{HUB}.live.ovation || (__terra.step(0.05), false)", 40000),
  run(8, 0.3), shot('live-aurora' + SUF), INFO, LABELS,
  js("(() => { const L = __terra.features.live; return { aurora: L.layers.aurora.info, sats: L.layers.satellites.status, ovMax: L.hub.live.ovation.max }; })()"),
  look(pitch=0.15), run(3, 0.2), shot('live-earth-side' + SUF), LABELS,
  view('magnetosphere'), run(10, 0.3), shot('live-mag' + SUF), INFO, js("(() => __terra.features.live.layers.magnetosphere.state)()"),
  view('sun'), run(8, 0.3), shot('live-sun' + SUF), INFO, LABELS,
  view('cme'), run(8, 0.3), shot('live-cme' + SUF), INFO, LABELS,
  # Verlauf der letzten Tage: große Datei erst auf Wunsch
  J("(async () => { const p = __terra.features.live.panel; p._history(); await @STEP(3, 0.2); return { timeline: !p.bar.hidden }; })()"),
  ('waitfn', f"{HUB}.live.windWeek || (__terra.step(0.05), false)", 40000),
  J("(async () => { const p = __terra.features.live.panel, h = p.hub; p._setTime(h.now() - 30 * 3600000); await @STEP(6, 0.2); const r = h.range; return { chip: p.chip.dataset.state + ' | ' + p.chip.textContent, days: +((r[1] - r[0]) / 86400000).toFixed(2), t: new Date(__terra.cosmos.time).toISOString(), wind: h.windAt(__terra.cosmos.time), kp: h.kpAt(__terra.cosmos.time), scale: __terra.cosmos.timeScale }; })()"),
  shot('live-history' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p._play(); await @STEP(10, 0.3); const a = __terra.cosmos.time; p._play(); return { advancedMin: 'siehe t', t: new Date(a).toISOString(), scale: __terra.cosmos.timeScale }; })()"),
  J("(async () => { const p = __terra.features.live.panel; p._history(); await @STEP(4, 0.2); return { timeline: !p.bar.hidden, dt: Math.round((__terra.cosmos.time - Date.now()) / 1000), scale: __terra.cosmos.timeScale }; })()"),
  # Zeitraffer voraus: keine Messwerte → nichts wird gezeigt, und das Kennzeichen sagt es
  J("(async () => { const a = __terra, p = a.features.live.panel; a.cosmos.time = Date.now() + 2 * 86400000; a.cosmos.timeScale = 0; a.features.live.view('magnetosphere'); await @STEP(12, 0.3); p.toggle(true); await @STEP(4, 0.2); const o = { chip: p.chip.dataset.state + ' | ' + p.chip.textContent, stamp: p.stampEl.textContent, note: p.noteEl.textContent, mag: a.features.live.layers.magnetosphere.state, wind: p.rows.wind.v.textContent, labels: a.cosmos.labels.map(l => l.name) }; return o; })()"),
  shot('live-future' + SUF),
  J("(async () => { const a = __terra, p = a.features.live.panel; p.toggle(false); a.cosmos.time = Date.now(); a.cosmos.timeScale = 1; await @STEP(4, 0.2); return p.chip.dataset.state + ' | ' + p.chip.textContent; })()"),
  js("(() => __terra.features.live.hub.net.stats)()"),
]
