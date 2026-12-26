// Wer man ist, sieht man an dem, was man trägt: Ein Schmied ist ein Mann mit Lederschürze, Hammer und Bart. Deshalb braucht nicht jeder Beruf einen
// eigenen Bauplan – hier steht in einer Zeile, wer es ist und was er anhat (Schreibweise wie in vorhaben.js · ad: Stück:Farbe:Stoff oder Länge).
// Auch Gestalten aus Märchen und Sagen, die allen gehören. Gelesen von verstand.js, bevor das allgemeine Wort gilt.

const L = '#c79c4c', TEXT = `
schmied hufschmied blacksmith | mann | schuerze::leder hammer bart
jaeger foerster waldhueter | mann | jacke:dunkelgruen cowboyhut:dunkelgruen fernglas stiefel
angler fischer fisherman | mann | angel strohhut stiefel hemd:hellblau
gaertner gardener | mann | strohhut giesskanne hemd:gruen
gaertnerin | frau | strohhut giesskanne hemd:gruen hose:braun
hirte schaefer shepherd | mann | umhang:braun stock cowboyhut:braun
wanderer wandersmann backpacker rucksacktourist hiker | mann | rucksack:rot stock stiefel kappe:gruen
tourist touristen urlauber tourists | mann | kamera kappe:weiss rucksack hose:beige:kurz
fotograf fotografen kameramann photographer | mann | kamera kappe:schwarz
maler kunstmaler painter | mann | kappe:rot stift_ schuerze:weiss
gitarrist guitarist | mann | gitarre haare::lang
geiger geigenspieler violinist | mann | geige anzug
trompeter trumpeter | mann | trompete anzug
trommler schlagzeuger drummer | mann | trommel
dirigent conductor | mann | anzug stab
akkordeonspieler | mann | akkordeon kappe:rot
leibwaechter bodyguard tuersteher bodyguards | mann | anzug:schwarz sonnenbrille
agent agenten geheimagent spion spione spy | mann | anzug:schwarz sonnenbrille koffer
dieb diebe raeuber einbrecher bandit banditen gangster verbrecher thief robber | mann | maske hemd:schwarz hose:schwarz muetze:schwarz koffer
geschaeftsmann manager banker anwalt richter praesident buergermeister chef businessman | mann | anzug koffer
butler diener | mann | anzug fliege tasse
boxer kickboxer | mann | hemd::haut hose:rot:kurz handschuhe:rot
laeufer jogger sportler turner athlet runner | mann | hemd:gelb hose:schwarz:kurz stirnband
sportlerin laeuferin turnerin | frau | hemd:rot hose:schwarz:kurz stirnband:weiss
skifahrer snowboarder skier | mann | jacke:rot taucherbrille muetze:blau handschuhe
schwimmer swimmer | mann | hemd::haut hose:blau:kurz taucherbrille
taucher schnorchler diver | mann | anzug:schwarz taucherbrille
bergsteiger kletterer climber | mann | rucksack:orange bauhelm:rot spitzhacke stiefel
bogenschuetze bogenschuetzen archer | mann | hemd:dunkelgruen bogen koecher
bogenschuetzin | frau | hemd:dunkelgruen hose:braun bogen koecher zopf
nachtwaechter | mann | umhang:schwarz laterne cowboyhut:schwarz
bergmann bergarbeiter minenarbeiter kumpel miner | mann | bauhelm spitzhacke
goldgraeber goldsucher | mann | cowboyhut schaufel bart:grau
holzfaeller holzhacker lumberjack | mann | hemd:rot axt bart muetze:schwarz
baecker baker | mann | kochmuetze schuerze:weiss brot
metzger fleischer butcher | mann | schuerze:weiss dolch
postbote brieftraeger postman mailman | mann | jacke:blau kappe:blau brief
student studentin schulkind schueler schuelerin | kind | rucksack buch
bibliothekarin | frau | brille dutt buch
wissenschaftler professor forscher chemiker scientist | mann | mantel:weiss brille kolben haare:weiss
wissenschaftlerin professorin forscherin | frau | mantel:weiss brille kolben dutt
nonne nonnen nun | frau | kleid:schwarz:lang stirnband:weiss kerze
priester pfarrer pastor bischof papst priest | mann | mantel:schwarz kette buch
scheich sultan sheikh | mann | mantel:weiss stirnband:weiss bart:schwarz
model fotomodell supermodel | frau | kleid:rot sonnenbrille haare:${L}:lang
stewardess flugbegleiterin | frau | kleid:blau kappe:blau halstuch:rot
amazone amazonen kriegerin kriegerinnen | frau | kleid::leder:kurz stirnband speer haare::lang
koenigin kaiserin queen | frau | kleid:lila:lang krone zepter umhang:rot
hippie hippies | mann | haare::lang stirnband:orange sonnenbrille gitarre
punk punks punker | mann | irokese:gruen jacke
rocker biker motorradfahrer | mann | jacke sonnenbrille bart stirnband:schwarz
schiedsrichter schiri referee | mann | hemd:schwarz hose:schwarz:kurz
pfadfinder scout | kind | halstuch:rot hose:beige:kurz rucksack
gladiatorin | frau | ruestung:gold speer
bettler bettlerin | mann | umhang:braun stock bart:grau
kaufmann haendler verkaeufer merchant | mann | schuerze korb_ kappe:braun
gondoliere | mann | strohhut hemd:weiss
hafenarbeiter matrose matrosen seemann sailor | mann | hemd:weiss kappe:weiss hose:blau
imker beekeeper | mann | strohhut honig mantel:weiss
rotkaeppchen redridinghood | kind | kleid:weiss umhang:rot muetze:rot korb_
schneewittchen snowwhite | frau | kleid:gelb:lang haare:schwarz schleife:rot apfel
rapunzel | frau | zopf:${L}:lang kleid:lila:lang
aschenputtel cinderella aschenbroedel | frau | kleid:hellblau:lang krone dutt:${L}
dornroeschen sleepingbeauty | frau | kleid:rosa:lang krone rose
robinhood | mann | hemd:gruen kappe:gruen bogen koecher
haensel | kind | brot kappe:braun
gretel | kind | zopf:${L} kleid:rot
rattenfaenger | mann | hemd:rot kappe:gruen trompete
sherlock meisterdetektiv | mann | mantel:braun kappe:braun pfeife lupe
`;
const TAB = new Map(); for (const z of TEXT.split('\n')) { const [w, r, s] = z.split('|').map((x) => x.trim()); if (!s) continue; const tr = s.split(' ').map((x) => { const [k, fa, a, b] = x.split(':'), q = { w: k }; if (fa) q.fa = fa; for (const y of [a, b]) if (['lang', 'kurz'].includes(y)) q.x = y; else if (y) q.st = y; return q; }); for (const k of w.split(' ')) TAB.set(k, { r, tr }); }
/** „Räubern“, „Schmieds“ → { r, tr, wort }, oder null */
export function rolle(t) { const R = TAB.get(t) || (/[ns]$/.test(t) && TAB.get(t.slice(0, -1))) || (/(en|es)$/.test(t) && TAB.get(t.slice(0, -2))) || null; return R ? { r: R.r, tr: structuredClone(R.tr), wort: t === 'robinhood' ? 'Robin Hood' : t } : null; }
export const ROLLEN = TAB;
