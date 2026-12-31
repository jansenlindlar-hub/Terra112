// Eine frühere Kopie bekommt den Hinweis und versucht es noch einmal. Die echte Vergangenheit bleibt, wie sie war: Hier rechnet eine Kopie.
import { Wissen, anfang } from '../../../../kern/selbst/wissen.js';
import { loese } from '../../../../kern/selbst/nacht.js';
import { wuerfel } from '../../../../kern/selbst/welt.js';
import { doppelgaenger, verkleidet } from '../../../../kern/neun/geraet9.js';
import { kanon } from '../../../../kern/selbst/regeln.js';
import { plan } from '../../../../kern/dreizehn/zeitplan.js';
import { zahl } from '../huelle.js';
import { erfinde } from './welten.js';
export function frueherTest(x) {
  if (x.r.art === 'erfunden') { const W = erfinde(x.r.saat), r = wuerfel(x.r.saat ^ 0x77), leer = new Wissen(), mit = new Wissen(), w = kanon(W.M); mit._zaehlTeil(mit.teil(w, 0, 'Hinweis'), 0, 1); let a = 0, b = 0, c = 0, d = 0; const n = 8; for (let i = 0; i < n; i++) { const P = [0, 1, 2, 3].sort(() => r() - 0.5), M = verkleidet(W.M, P, r() < 0.5), Z = doppelgaenger(M, r), s = Math.floor(r() * 1e9); a += loese(leer, anfang(), M, 0, wuerfel(s), 3e5).gut; b += loese(mit, anfang(), M, 0, wuerfel(s), 3e5).gut; if (Z) { c += loese(leer, anfang(), Z, 0, wuerfel(s), 3e5).gut; d += loese(mit, anfang(), Z, 0, wuerfel(s), 3e5).gut; } } return `Dasselbe Gerät mit vertauschten Tasten, ${n} Mal: Ohne Hinweis versteht die frühe Kopie ${a} davon, mit Hinweis ${b}. Bei ${n} Doppelgängern, die an einer Stelle anders sind, waren es ohne ${c}, mit ${d}. ${d >= c ? 'Der Hinweis hat sie nicht in die Irre geführt.' : 'Hier führt der Hinweis in die Irre.'}`; }
  const art = x.r.mitgebracht.art; if (x.welt === 'kueste' && (art === 'regel' || art === 'werkzeug')) { const L = [[1000, 1001, 24], [600, 1000, 30], [3600, 1000, 25], [900, 7, 1]].map(([n, z, q]) => [plan(n, `${z}/${q}`, '1', 'fest').schlimmst.zahl, plan(n, `${z}/${q}`, '1', 'nah').schlimmst.zahl]), gl = L.filter(([a, b]) => Math.abs(a - b) < 1e-9).length; return `Vier Zeitpläne, die sie nie gesehen hat. Ohne den Hinweis rundet sie jede Dauer einzeln und liegt am Ende bis zu ${L.map(([a]) => zahl(a, 1)).join(', ')} Millisekunden daneben. Mit dem Hinweis sind es ${L.map(([, b]) => zahl(b, 2)).join(', ')}. In ${gl} ${gl === 1 ? 'Fall' : 'Fällen'} ändert der Hinweis nichts, weil die Dauer schon genau auf das Raster passt.`; } return 'Für diesen Fund gibt es keine Aufgabe, die eine frühere Kopie heute lösen könnte. Er bleibt ein Gedanke im Archiv.';
}
