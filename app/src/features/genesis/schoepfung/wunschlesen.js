// Was soll es können? Liest aus einem Satz, welche Wirkung gewünscht ist und wovon sie leben soll, für den Erfinder (erfinder.js).
//
// „Erfinde etwas, das mit Wind Wasser den Hügel hinauf bringt“: Der Wind steht hinter „mit“, er ist also die Kraft; das Wasser ist der
// Zweck, und „hinauf“ verlangt ein Teil, das hebt. Wörter gehören zu Begriffen, ihre Rolle kommt aus dem Satz. Darum braucht es keine
// Liste fertiger Sätze.

/** Begriffe an ihren Wortanfängen (nach lauter()); * steht für jede Endung */
const BEGRIFFE = {
  wind: 'wind windes windkraft sturm* boe* luftzug brise wehen weht breeze windy blow*',
  regen: 'regen* regnet tau tautropfen niederschlag rain* dew',
  sonne: 'sonne* tageslicht sonnenlicht* solar* sun sunlight sunshine sunbeam*',
  nebel: 'nebel* dunst fog mist',
  wasser: 'wasser* grundwasser pumpe* fluss flusses bach baches quellwasser trinkwasser durst* trinken water* river stream thirst* drink*',
  klang: 'weckt aufweckt weck* geraeusch* laerm krach noise* musik* klang* kling* klaeng* erkling* ton toene toenen lied* melodie* instrument* sing* gesang glocke* laeut* orchester konzert* orgel* harfe* trommel* sound* music* song* melod* tune* bell* organ harp* chime*',
  licht: 'licht* lichter hell* erhell* beleucht* dunkel* finster* finsternis light* bright* dark* illuminat*',
  leuchten: 'lampe* laterne* fackel* leucht* strahl* leuchtturm signal* schein* funkel* glow* shine* beacon*',
  drehung: 'dreh* kreisel* antrieb* antreib* motor* energie strom kraft bewegung zahnrad* zahnraed* rotat* spin* power* engine*',
  mehl: 'mehl muehle* mahl* brot* korn* getreide backen flour grain bread grind*',
  nahrung: 'essen fuetter* futter gemuese* garten gaerten ernte* pflanz* blume* beet* feld felder acker hunger* satt bewaesser* giess* waesser* obst food garden* plant* crop* hunger vegetable*',
  wohnen: 'wohn* bewohn* unterschlupf obdach schlafen behausung live living dwell* shelter*',
  schau: 'zeit uhr* uhrzeit stunde* planet* sterne sternen sternenhimmel kalender mond jahreszeit* clock* time planets stars calendar',
  aussicht: 'aussicht* ausblick ueberblick ausguck fernblick umsehen weitblick view* lookout*',
};
const TAB = Object.entries(BEGRIFFE).map(([k, s]) => [k, s.split(' ').map((w) => (w.endsWith('*') ? [w.slice(0, -1), 1] : [w, 0]))]), HIMMEL = new Set(['wind', 'regen', 'sonne', 'nebel']);
/** Der Begriff hinter einem Wort; zusammengesetzte Wörter auch am hinteren Teil („Musikinstrument“, „Sonnenlicht“) */
export function begriff(t) { const z = /^(.{3,}?)s?(?:maschinen?|apparate?|geraete?|anlagen?|generator|machines?)$/.exec(t); if (z) return begriff(z[1]); for (const [k, L] of TAB) for (const [w, a] of L) if (t === w || (a && w.length > 2 && t.startsWith(w))) return k; return null; }

const KRAFT = /^(mit|mittels|mithilfe|durch|aus|von|vom|dank|per|bei|wenn|sobald|nutzt|benutzt|verwendet|braucht|angetrieben|with|from|by|using|uses|when|whenever|if|out)$/, FUELL = /^(dem|der|den|des|die|das|ein|eine|einem|einer|einen|es|hilfe|nur|viel|etwas|ganz|reinem|purem|the|a|an|it|of|only|pure)$/;
const FANGEN = /^(faeng\w*|auffaeng\w*|einfaeng\w*|sammel\w*|speicher\w*|trink\w*|melk\w*|holt?|gewinn\w*|einsammel\w*|lenkt?\w*|leitet?\w*|buendel\w*|umleitet|catch\w*|collect\w*|gather\w*|store\w*|captur\w*|direct\w*|guide\w*)$/;
const HEBEN = /\b(hinauf|rauf|herauf|empor|hoch|bergauf|nach oben|heb\w*|pump\w*|schoepf\w*|foerder\w*|uphill|upwards?|up|lift\w*|pump\w*|grundwasser|aus (?:dem|der) (?:boden|erde|tiefe|see|fluss|bach|meer|teich)|(?:out of|from) the (?:ground|lake|river|sea))\b/, ICH = /\b(mich|uns|man|ich|wir|me|us|you)\b/, OBEN = /\b(hoch|hinauf|rauf|in die luft|in den himmel|nach oben|ueber die (wolken|baeume)|up|into the (air|sky)|high)\b/;

/**
 * @param {string[]} T Wörter des Satzes, klein und ohne Umlaute
 * @returns {{ tut: string[], von: string[], mit: string[], form: string|null } | null} tut leer: Nur die Kraft ist genannt („etwas mit Wind“). null: Es ist von beidem keine Rede
 */
/** „Wasseruhr“, „Windorgel“, „Dampforgel“: vorn die Kraft, hinten der Zweck */
export const zerlegt = (t) => { const m = /^(wasser|wind|sonnen|regen|dampf|nebel|water|wind|sun|rain|steam)([a-z]{3,})$/.exec(t), z = m && begriff(m[2]); return z && !HIMMEL.has(z) && z !== 'wasser' ? [m[2], 'mit', m[1] === 'sonnen' ? 'sonne' : m[1]] : [t]; };

export function liesWunsch(T0) {
  const T = T0.flatMap(zerlegt);
  const roh = T.join(' '), tut = [], von = [], mit = [], dazu = (L, x) => { if (!L.includes(x)) L.push(x); }, B = T.map(begriff), gegen = T.findIndex((t) => /^(gegen|against)$/.test(t));
  /** Steht das Wort hinter „mit“, „aus“, „durch“ …? Füllwörter dürfen dazwischen stehen, ein anderes Hauptwort nur mit „und“: „mit Wind Wasser …“ meint den Wind */
  const kraft = (i) => { for (let j = i - 1, n = 0; j >= 0 && n < 5; j--, n++) { if (KRAFT.test(T[j])) return true; if (FUELL.test(T[j]) || /^(und|oder|and|or)$/.test(T[j]) || (B[j] && /^(und|oder|and|or)$/.test(T[j + 1]))) continue; return false; } return false; };
  const ohne = B.find((b, i) => b && HIMMEL.has(b) && T.slice(Math.max(0, i - 2), i).some((t) => /^(ohne|without)$/.test(t)));
  for (const [i, b] of B.entries()) {
    if (!b || b === ohne) continue; const nah = T.slice(Math.max(0, i - 3), i + 4).some((t) => FANGEN.test(t));
    if (HIMMEL.has(b)) { dazu(von, b); if (kraft(i) || gegen >= 0) continue; if (nah || b === 'sonne') { if (b === 'sonne') { if (nah || /licht|light/.test(T[i])) dazu(tut, 'licht'); } else dazu(tut, b === 'wind' ? 'drehung' : 'trinkwasser'); } continue; }
    if (b === 'wasser') { if (kraft(i)) { dazu(mit, 'wasser'); continue; } dazu(tut, 'trinkwasser'); if (HEBEN.test(roh)) dazu(mit, 'wasserschnecke'); continue; }
    if (b === 'licht' && kraft(i)) { dazu(von, 'sonne'); continue; }
    if (b === 'licht' && nah && /^licht|^light/.test(T[i])) { dazu(von, 'sonne'); dazu(tut, 'leuchten'); continue; }
    if (b === 'licht') { dazu(tut, gegen >= 0 || von.includes('wind') || /\b(nacht\w*|nachts|abends|night)\b/.test(roh) ? 'leuchten' : 'licht'); continue; }
    if (b === 'drehung' && (tut.length || B.slice(i + 1).some((q) => q && !HIMMEL.has(q)))) continue; dazu(tut, b);
  }
  if (ICH.test(roh) && OBEN.test(roh) && !tut.length) dazu(tut, 'aussicht'); if (tut.includes('schau') && !tut.includes('leuchten') && /\b(nacht|nachts|night)\b/.test(roh)) dazu(tut, 'leuchten');
  if (/\b(langeweile|traurig\w*|spass|freude|froh|kinder|boredom|fun|joy|kids|children)\b/.test(roh) && !tut.length) { dazu(tut, 'klang'); dazu(tut, 'schau'); }
  // Licht aus Wind oder Wasser wird gedreht: Dann leuchtet es auch nachts
  if (tut.includes('licht') && von.length && !von.includes('sonne')) { tut[tut.indexOf('licht')] = 'leuchten'; } if (tut.includes('licht') && tut.includes('leuchten')) tut.splice(tut.indexOf('licht'), 1);
  if (T.some((t) => /^(dampf|steam)/.test(t))) dazu(mit, 'dampfkugel');
  const rad = mit.indexOf('wasser'); if (rad >= 0 && von.includes('sonne')) { mit.splice(rad, 1); dazu(mit, 'dampfkugel'); } else if (rad >= 0) { mit.splice(rad, 1); if (!von.length) dazu(von, 'regen'); if (tut.some((x) => ['mehl', 'schau', 'leuchten', 'drehung'].includes(x))) dazu(mit, 'wasserrad'); }
  if (ohne && !von.length) dazu(von, ohne === 'regen' || ohne === 'nebel' ? 'wind' : 'regen');
  if (!tut.length && rad >= 0 && !mit.length) dazu(tut, 'trinkwasser'); if (!tut.length && !von.length && !mit.length) return null; return { tut: tut.slice(0, 3), von, mit, form: tut[0] === 'aussicht' && OBEN.test(roh) ? 'turm' : null };
}
