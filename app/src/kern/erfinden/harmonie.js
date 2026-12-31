// Aus einem Guss: Teile aus zehn verschiedenen Dingen passen farblich selten zusammen. Hier bekommt ein Entwurf ein Holz, ein Metall, einen Stoff und eine Farbe.
// Getauscht wird nur innerhalb derselben Stoffart, damit Gewicht und Festigkeit gleich bleiben und die Prüfung weiter gilt. Glas, Stein, Licht, Wasser, Laub, Rinde und Scans bleiben, wie sie sind.
import { stoffart } from './koerper.js';
/** Von Hand zusammengestellt: vier Stoffe, die nebeneinander gut aussehen */
export const PALETTEN = [
  { holz: 'nussholz', metall: 'messing', tuch: 'cord:#6d7a58', farbe: '#e9e1cf' }, { holz: 'holz:#b98d5c', metall: 'eisen', tuch: 'jute', farbe: '#efe8d8' }, { holz: 'beize:#2c4048', metall: 'kupfer', tuch: 'samt:#7a2e33', farbe: '#2c4048' }, { holz: 'holz:#8a5c38', metall: 'stahl', tuch: 'jeans', farbe: '#dbe2e4' },
  { holz: 'nussholz', metall: 'eisen', tuch: 'leder:#8a4c28', farbe: '#a8482c' }, { holz: 'holz:#d3b68a', metall: 'messing', tuch: 'tuch:#54707a', farbe: '#54707a' }, { holz: 'beize:#6f8478', metall: 'messing', tuch: 'tuch:#e4dac2', farbe: '#e4dac2' }, { holz: 'holz:#74482a', metall: 'kupfer', tuch: 'cord:#c08a3a', farbe: '#3c4a34' },
];
const LASS = /^(?:rinde|eichenrinde|birkenrinde|kiefernrinde|weidenrinde|korb|laub|gras|haut|fell|schuppen|reptil|fischhaut|horn|flosse|feder|knochen|auge|membran|gummi|glut|licht|neon|glas|eis|kristall|wasser|lava|zucker|schokolade|lebkuchen|waffel|kaese|papier|banner|karton)$/, LACK = /^(?:farbe|lack|kunststoff)$/;
/** @param {Array} L Teile  @param {number} nr welche Palette */
export function harmonie(L, nr) {
  const P = PALETTEN[((nr % PALETTEN.length) + PALETTEN.length) % PALETTEN.length]; return L.map((t) => { const s = String(t.st || ''), n = s.replace(/^\*/, '').split(':')[0]; if (!n || t.form === 'scan' || t.form === 'licht' || t.form === 'feuer' || t.form === 'text' || LASS.test(n)) return t; if (LACK.test(n)) return { ...t, st: `${n === 'lack' ? 'lack' : 'farbe'}:${P.farbe}` }; const a = stoffart(n).art, z = a === 'holz' ? P.holz : a === 'metall' ? P.metall : a === 'weich' ? P.tuch : null; return z && stoffart(z).art === a ? { ...t, st: z } : t; });
}
