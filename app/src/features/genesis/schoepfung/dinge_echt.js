// Was es wirklich gibt: Dinge aus eingescannten Vorlagen (echt.js). Zwei Wege führen hierher:
//   DINGE_ECHT   neue Dinge, die es bisher gar nicht oder nur ungefähr gab
//   STATT        Dinge, die GENESIS schon zeichnen konnte: Kennung, Wörter und Wirkung bleiben, die Gestalt kommt jetzt vom Scan. Fehlt er, zeichnet
//                die alte Hand
// Stehen mehrere Vorlagen da, wählt der Zufall des Dings eine: Zwei Tassen sind selten dieselbe.

import { ECHT } from './echt_liste.js';
import { sammler } from './formwerk.js';

const { T, N } = sammler(); export const DINGE_ECHT = T;
/** Wie groß etwas dasteht: Kleines größer als in echt, sonst fände man es im Gras nicht; ab einem Meter so, wie es ist */
const steht = (k) => { const g = Math.max(...ECHT[k].m); return g < 0.12 ? 0.42 : g < 0.22 ? 0.52 : g < 0.32 ? 0.62 : g < 0.5 ? 0.78 : g < 1 ? Math.max(1, g * 1.25) : g; };
/** Kleines liegt auf einem Baumstumpf, damit man es auf Augenhöhe ansehen kann. Als Teil eines anderen Dings braucht es keinen */
export function stumpf(S, r = 0.36, h = 0.62) { S.w(0, -0.12, 0, r * 1.16, r, h + 0.12, 'rinde', { n: 0 }); S.w(0, h, 0, r * 0.97, r * 0.95, 0.014, 'holz:#b8905c', { frei: 1 }); for (let i = 0; i < 5; i++) S.r([[Math.sin(i * 1.3 + 0.4) * r * 0.9, 0.16, Math.cos(i * 1.3 + 0.4) * r * 0.9], [Math.sin(i * 1.3 + 0.4) * r * 1.42, 0.0, Math.cos(i * 1.3 + 0.4) * r * 1.42], [Math.sin(i * 1.3 + 0.5) * r * 1.8, -0.12, Math.cos(i * 1.3 + 0.5) * r * 1.8]], 0.075, 0.03, 'rinde'); return h + 0.012; }
/** Das Zeichenprogramm eines echten Dings. o: { l: Größe · d: Drehung · auf: false (Boden) · dazu(S, k, y, h): was noch dazukommt } */
export function zeichneEcht(K, o = {}, alt = null) {
  return (S, G) => {
    const k = K[Math.min(K.length - 1, Math.floor(S.rnd() * K.length))], m = ECHT[k].m, l = (typeof o.l === 'object' ? o.l[k] : o.l) || steht(k), s = l / Math.max(...m), hoch = o.auf ?? (l < 0.95), y = hoch && !S.beiwerk ? stumpf(S, Math.min(0.46, Math.max(0.3, Math.max(m[0], m[2]) * s * 0.62))) : 0, h = S.echt(k, 0, y, 0, { s, d: typeof o.d === 'object' && !Array.isArray(o.d) ? o.d[k] : o.d, frei: hoch ? 1 : 0 }); if (!h) { alt?.(S, G); return; } S.oben = y + h; o.dazu?.(S, k, y, h, s);
  };
}
const E = (de, en, g, K, w = '', o = {}) => N(de, en, g, (o.h ?? Math.max(...K.map((k) => { const l = (typeof o.l === 'object' ? o.l[k] : o.l) || steht(k), m = ECHT[k].m; return (m[1] * l) / Math.max(...m) + ((o.auf ?? l < 0.95) ? 0.63 : 0); }))), zeichneEcht(K, o), w, { echt: K, ...o });

E('Handglocke', 'Hand bell', 'f', ['handglocke'], 'tischglocke* schulglocke* handglocken bimmel klingel klingeln', { tut: 'glocke' });
E('Gummihammer', 'Rubber mallet', 'm', ['gummihammer'], 'gummihaemmer schonhammer* campinghammer*');
E('Kehrblech', 'Dustpan and brush', 'n', ['kehrblech'], 'handfeger* kehrschaufel* kehrgarnitur* handbesen* schaufel_besen');
E('Schraubzwinge', 'Clamp', 'f', ['schraubzwinge'], 'zwinge zwingen leimzwinge*');
E('Zitronenpresse', 'Citrus squeezer', 'f', ['zitronenpresse', 'saftset'], 'saftpresse* entsafter* limettenpresse* orangenpresse*');
E('Butterdose', 'Butter dish', 'f', ['butterdose'], 'buttergefaess* butterglocke*');
E('Kuchenform', 'Cake tin', 'f', ['gugelhupfform', 'kuchenform'], 'backform* backformen gugelhupfform* springform* napfkuchenform* tortenform*');
E('Auflaufform', 'Baking dish', 'f', ['auflaufform', 'foermchen', 'holzform'], 'auflaufformen ofenform* foermchen kasserolle* braeter* backofenform*');
E('Honiglöffel', 'Honey dipper', 'm', ['honigloeffel'], 'honigheber* honigstab*');
E('Milchaufschäumer', 'Milk frother', 'm', ['milchschaeumer'], 'milchschaeumer* thermoskanne* thermosflasche* isolierkanne*');
E('Schnellkochtopf', 'Pressure cooker', 'm', ['schnellkochtopf'], 'dampfkochtopf* reiskocher* multikocher* schongarer*');
E('Abtropfgestell', 'Dish rack', 'n', ['abtropfgestell'], 'geschirrablage* abtropfkorb* abwaschkorb*');
E('Schreibtischbox', 'Desk organiser', 'f', ['stiftebox', 'briefstaender'], 'stiftehalter* stiftebox* briefstaender* ablage ablagen schreibtischablage* stiftbecher*');
E('Schubladenbox', 'Drawer box', 'f', ['schubladenbox'], 'schublade schubladen schubladenschrank* rollcontainer*');
E('Aufbewahrungsbox', 'Storage box', 'f', ['stoffbox'], 'stoffbox* aufbewahrungskiste* faltbox* regalbox*');
E('Futternapf', 'Pet bowl', 'm', ['futternapf'], 'futternaepfe napf naepfe hundenapf* katzennapf* fressnapf* trinknapf*');
E('Untersetzer', 'Saucer', 'm', ['untersetzer', 'untertasse'], 'untertasse_ untertassen_ unterteller* topfuntersetzer*');
E('Bambusmatte', 'Bamboo mat', 'f', ['sushimatte'], 'sushimatte* rollmatte* strohmatte*');
E('Werkzeuggürtel', 'Tool belt', 'm', ['werkzeuggurt'], 'werkzeugguertel handwerkerguertel* werkzeugtasche*');
E('Porzellantopf', 'Porcelain jar', 'm', ['utensilientopf'], 'utensilienhalter* kochloeffelhalter* keramiktopf* tontopf* steinguttopf*');
E('Teeservice', 'Tea set', 'n', ['teeservice'], 'teeset* kaffeeservice* puppengeschirr* spielgeschirr* kindergeschirr*');
E('Stapelturm', 'Stacking rings', 'm', ['stapelturm'], 'ringpyramide* stapelringe* babyspielzeug* steckturm*');
E('Holztiere', 'Wooden animals', 'pl', ['bauernhof'], 'bauernhoftiere* spielzeugtiere* tierfiguren* holzfiguren* spielfiguren*');
E('Holzspielzeug', 'Wooden toy', 'n', ['holzfeuerwehr', 'holzhubschrauber', 'spielbagger', 'spielwalze', 'schulbus_holz', 'holzflieger', 'autozug', 'spielboot', 'rennhase', 'kaktusspiel', 'spielxylofon'], 'spielzeug spielzeuge spielsachen spielwaren* kinderspielzeug*');
E('Spielzeugbagger', 'Toy excavator', 'm', ['spielbagger'], 'holzbagger* spielbagger*');
E('Spielzeughubschrauber', 'Toy helicopter', 'm', ['holzhubschrauber'], 'holzhubschrauber*');
E('Spielzeugflugzeug', 'Toy plane', 'n', ['holzflieger'], 'modellflugzeug* holzflugzeug* spielflugzeug*');
E('Spielzeugboot', 'Toy boat', 'n', ['spielboot'], 'holzboot* modellboot* spielschiff* spielzeugschiff*');
E('Spielzeugbus', 'Toy bus', 'm', ['schulbus_holz'], 'holzbus* spielzeugbusse');
E('Dinosaurierfigur', 'Dinosaur figure', 'f', ['trex', 'styracosaurus', 'triceratops'], 'dinofigur* dinosaurierfiguren spielzeugdino* dinospielzeug* dinostatue* saurierfigur*', { l: 1.5 });
E('Elefantenfigur', 'Elephant figure', 'f', ['elefantfigur'], 'elefantenstatue* steinelefant* glueckselefant*', { l: 0.95 });
E('Haifigur', 'Shark figure', 'f', ['hai'], 'spielzeughai* haimodell*', { l: 1.2, d: [0, 90, 0] });

const pflanze = (S, k, y, h, s) => { const [w] = ECHT[k].m, r = w * s * 0.42; S.w(0, y + h * 0.84, 0, r, r, 0.02, 'erde', { frei: 1 }); S.welt(0, y + h * 0.84, 0, 0.75 + 0.5 * S.rnd(), 'pflanzen'); S.oben = y + h + 0.5; };
/** Autos: Die Wunschfarbe sucht sich zuerst den passenden Lack, sonst wird der weiße Wagen lackiert */
const wagen = (K, l, o = {}) => (S, G) => { const f = G?.farbe ? S.st(`farbe:${G.farbe}`)[0] : null; let k = K[Math.min(K.length - 1, Math.floor(S.rnd() * K.length))], fa = false; if (f) { const rot = f[0] > 2.2 * Math.max(f[1], f[2]), blau = f[2] > 1.6 * f[0] && f[2] > 1.2 * f[1]; k = K.find((q) => (rot && /_rot$/.test(q)) || (blau && /_blau$/.test(q))) || K[0]; if (!/_(rot|blau)$/.test(k)) fa = G.farbe; } const m = ECHT[k].m, h = S.echt(k, 0, 0, 0, { s: l / Math.max(...m), ...(fa ? { fa } : { fa: false }), d: o.d }); if (!h) return; S.licht(0, h * 0.4, (m[2] * l) / Math.max(...m) * 0.5 + 0.6, [1, 0.95, 0.8], 9); S.oben = h; o.dazu?.(S, h, l); };
const A = (de, en, g, K, l, w, o = {}) => N(de, en, g, (Math.max(...K.map((k) => ECHT[k].m[1])) * l) / Math.max(...ECHT[K[0]].m), wagen(K, l, o), w, { echt: K, faehrt: o.v ?? 9 });
A('Geländewagen', 'Off-roader', 'm', ['gelaendewagen'], 4.7, 'gelaendewagen* jeep* suv offroader*');
A('Pritschenwagen', 'Pickup truck', 'm', ['pritschenwagen'], 5.7, 'pritschenwagen* pickup* pick-up*');
E('Müllcontainer', 'Dumpster', 'm', ['muellcontainer'], 'muellcontainer* container* dumpster* skip', { l: 1.95, auf: false });
E('Strommast', 'Utility pole', 'm', ['strommast'], 'strommast* strommasten* telegrafenmast* telefonmast* leitungsmast* utilitypole* telephonepole*', { l: 8.8, auf: false });
E('Funkmast', 'Radio mast', 'm', ['funkmast'], 'funkmast* sendemast* funkturm* sendeturm* antennenmast* handymast* radiotower* radiomast*', { l: 24, auf: false });
E('Wasserturm', 'Water tower', 'm', ['wasserturm'], 'wasserturm* wassertuerme* watertower*', { l: 18, auf: false });
E('Leitkegel', 'Traffic cone', 'm', ['leitkegel'], 'leitkegel* pylone* pylonen verkehrshuetchen* huetchen trafficcone*', { l: 0.72, auf: false });
E('Warntonne', 'Safety barrel', 'f', ['bautonne'], 'warntonne* leitbake* bautonne* baustellentonne* absperrtonne*', { l: 1.05, auf: false });
E('Autoreifen', 'Car tyre', 'm', ['autoreifen'], 'autoreifen* reifen* tyre* tire*', { l: 0.75, auf: false });
E('Leitwand', 'Concrete barrier', 'f', ['betonleitwand'], 'leitwand* betonleitwand* betonsperre* strassensperre* jerseybarrier*', { l: 2.9, auf: false });
E('Gartenpavillon', 'Garden gazebo', 'm', ['gartenpavillon'], 'gartenpavillon* gartenlaube* laube* holzpavillon* gazebo*', { l: 4.6, auf: false });
E('Schalenbrunnen', 'Tiered fountain', 'm', ['zierbrunnen'], 'schalenbrunnen* zierbrunnen* springbrunnen* marmorbrunnen* kaskadenbrunnen* tieredfountain*', { l: 3.4, auf: false, dazu: (S, k, y, h) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * Math.PI; S.r([[0, h * 0.98, 0], [Math.sin(a) * 0.2, h * 1.05, Math.cos(a) * 0.2], [Math.sin(a) * 0.42, h * 0.86, Math.cos(a) * 0.42]], 0.012, 0.006, 'wasser'); } } });
N('Ampel', 'Traffic light', 'f', 6.2, (S) => { const h = S.echt('ampelmast', 0, 0, 0, { l: 6.2 }); if (!h) return; S.echt('ampel_echt', -2.0, 4.95, 0.16, { l: 0.98, frei: 1 }); S.oben = h; }, 'ampel* ampelmast* verkehrsampel* trafficlight*', { echt: ['ampelmast', 'ampel_echt'] });

export const STATT = {
  tasse: [['tasse_blau', 'tasse_gelb', 'tasse_rot', 'becher_weiss']], teller_: [['teller_rot']], schuessel: [['schuessel_rot', 'schuessel_weiss', 'schuessel_tuerkis', 'schale_gelb', 'schale_muster', 'fussschale']], krug: [['krug_weiss']], pfanne: [['pfanne']], teekanne: [['teekanne_weiss']],
  blumentopf: [['topf_ton', 'topf_braun', 'topf_natur', 'topf_sand', 'topf_oliv', 'topf_gruen', 'topf_rot', 'topf_ziegelrot'], { l: 0.62, auf: false, dazu: pflanze }], korb_: [['waeschekorb', 'korb_klein', 'fachkorb'], { l: 0.8, auf: false }], waeschekorb: [['waeschekorb'], { l: 0.85, auf: false }],
  schuh: [['schnuerstiefel', 'reitstiefel', 'fellstiefel', 'wanderstiefel']], schuhe: [['halbschuh', 'bootsschuh', 'slipper']], stoeckelschuhe: [['pumps_leo', 'pumps_pink']], sandalen: [['sandale']], flipflops: [['sandale']], handschuh: [['gartenhandschuhe', 'strickhandschuhe']], hut2: [['hut']], strohhut: [['strohhut']], rucksack: [['rucksack'], { l: 1.05, auf: false }],
  teddy: [['teddy'], { l: 1.1, auf: false }], kuscheltier: [['eichhoernchen_pluesch', 'waschbaer_pluesch', 'hund_pluesch'], { l: 0.95, auf: false }], baustein: [['bauklotz', 'bauklotzburg'], { l: 0.9, auf: false }], holzeisenbahn: [['autozug'], { l: 1.4, auf: false }],
  laptop: [['laptop']], tablet: [['tablet'], { d: [62, 0, 0] }], tastatur: [['tastatur']], computermaus: [['maus']], kopfhoerer: [['kopfhoerer']], handtuch: [['badetuch', 'geschirrtuch_blau', 'geschirrtuch_rot']], foen: [['foehn']], kaffeemaschine: [['kaffeemaschine']], toaster: [['toaster']], wecker: [['wecker']], taschenlampe: [['taschenlampe']], lupe: [['lupe']],
  auto: [['kleinwagen', 'kleinwagen_rot', 'kleinwagen_blau'], { l: 4.05, auf: false, wagen: 1 }], bus: [['reisebus'], { l: 11.8, auf: false, wagen: 1 }], feuerwehrauto: [['feuerwehrauto'], { l: 9.4, auf: false, wagen: 1 }], krankenwagen: [['krankenwagen'], { l: 6.3, auf: false, wagen: 1 }], hydrant: [['hydrant'], { l: 0.86, auf: false }], klettergeruest: [['spielplatz'], { l: 8.8, auf: false }],
  messerblock: [['messerblock']], schraubenzieher: [['schraubendreher']], schere: [['schere']], pfannenwender: [['pfannenwender']],
};
/** Gibt vorhandenen Dingen ihre echte Gestalt. R: alle Rezepte */
export function gibEcht(R) { for (const [k, [K, o = {}]] of Object.entries(STATT)) { const r = R[k]; if (!r) continue; const alt = r.f, neu = o.wagen ? wagen(K, o.l) : null; r.f = neu ? (S, G) => { const n = S.K.p.length; neu(S, G); if (S.K.p.length === n) alt(S, G); } : zeichneEcht(K, o, alt); r.echt = K; const l = (typeof o.l === 'number' && o.l) || Math.max(...K.map(steht)), m = Math.max(...K.map((q) => (ECHT[q].m[1] * l) / Math.max(...ECHT[q].m))); r.h = m + ((o.auf ?? l < 0.95) ? 0.63 : 0) + (o.dazu ? 0.6 : 0); } }
