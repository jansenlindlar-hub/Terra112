# Dreiecks-Haushalt: Was zeichnet die Welt an einem Ort? Summen je Art über alle geladenen Kacheln
# (ohne Sichtkegel), dazu die Fahrzeuge. Für die Zahlen im Bericht.
#   PORT=8772 Q=medium python3 tools/test/t.py tools/test/city/budget.py
from common import *
Q = os.environ.get('Q', 'medium')
URL = BASE + '&q=' + Q + '&rings=' + os.environ.get('RINGS', '1,0')
JS = """(() => { const a = __terra, out = { tier: a.engine.tierId, kacheln: 0, boden: 0, struktur: 0, details: 0, detailsSichtbar: 0, baeume: 0, markierungen: 0, lichtkegel: 0 };
  const n = (m) => m ? (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 : 0;
  const mb = (m) => { if (!m) return 0; let b = m.geometry.index ? m.geometry.index.array.byteLength : 0; for (const k in m.geometry.attributes) b += m.geometry.attributes[k].array.byteLength; return b / 1048576; };
  out.speicherMB = { struktur: 0, details: 0, detailsSichtbar: 0, schilder: 0 }; out.kachelnMitDetails = 0;
  for (const rec of a.world.tiles.near.values()) { out.kacheln++; out.boden += n(rec.ground); out.struktur += n(rec.struct); out.baeume += n(rec.trees); out.markierungen += n(rec.marks); out.lichtkegel += n(rec.pools);
    out.speicherMB.struktur += mb(rec.struct); out.speicherMB.schilder += mb(rec.signs) + (rec.signs ? rec.signs.material.map.image.width * rec.signs.material.map.image.height * 4 * 1.33 / 1048576 : 0);
    if (rec.details && rec.details.length) { out.kachelnMitDetails++; out.viertelMitDetails = (out.viertelMitDetails || 0) + rec.details.length; }
    for (const d of rec.details || []) { out.details += n(d.mesh); out.speicherMB.details += mb(d.mesh); if (d.mesh.visible) { out.detailsSichtbar += n(d.mesh); out.speicherMB.detailsSichtbar += mb(d.mesh); } } }
  for (const k in out.speicherMB) out.speicherMB[k] = +out.speicherMB[k].toFixed(1);
  const t = a.traffic; out.fahrzeuge = { nah: 0, fern: 0, dreiecke: 0, zeichenaufrufe: 0 };
  for (const ty of t.types || []) { for (const [m, c] of [[ty.near, ty.nNear], [ty.far, ty.nFar]]) { if (!c) continue; out.fahrzeuge.zeichenaufrufe++; out.fahrzeuge.dreiecke += c * m.geometry.attributes.position.count / 3; } out.fahrzeuge.nah += ty.nNear; out.fahrzeuge.fern += ty.nFar; }
  out.fahrspuren = t.lanes.length; out.ampelHalte = t.lanes.reduce((s, l) => s + (l.stops ? l.stops.length : 0), 0); out.geparkt = t.parkedList ? t.parkedList.length : (t.parked ? t.parked.count : 0);
  return out; })()"""
SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)   # auch nachgeforderte Stadt-Details abwarten
STEPS = WAIT + [sun(17, False), view(-104, 8, 0, 5.9, 0.1, 5, 'walk'), run(3, 0.1), SETTLE, run(8, 0.3), ('js', JS), INFO]
