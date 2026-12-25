// Die Worte der lebenden Welt (leben.js): was die Bewohner sagen und was in der Chronik steht, deutsch und englisch.
// Nichts davon ist eine fertige Geschichte. Jeder Satz gehört zu einem Vorgang, der in der Simulation wirklich geschieht;
// eingesetzt werden die, die es betrifft.
//
// Platzhalter: {a} Name · {a.er} er/sie · {a.ihn} · {a.ihm} · {a.sein} (sein/ihr, unverändert) · {x} Ort, {x.am} {x.zum} {x.vom}
// {x.den} {x.dem} {x.der} gebeugt, groß geschrieben am Satzanfang · {d} Ding

const FORM = { de: { er: ['sie', 'er'], ihn: ['sie', 'ihn'], ihm: ['ihr', 'ihm'], sein: ['ihr', 'sein'], Er: ['Sie', 'Er'], Sein: ['Ihr', 'Sein'] }, en: { er: ['she', 'he'], ihn: ['her', 'him'], ihm: ['her', 'him'], sein: ['her', 'his'], Er: ['She', 'He'], Sein: ['Her', 'His'] } };
// Ortsnamen richtig gebeugt: „Der verzauberte Kreis“ → am verzauberten Kreis, zur klaren Kathedrale, vom fernen Nest
const ART = { Der: ['der', 'den', 'dem', 'am', 'zum', 'vom'], Die: ['die', 'die', 'der', 'an der', 'zur', 'von der'], Das: ['das', 'das', 'dem', 'am', 'zum', 'vom'] };
function beuge(x, f, lang) {
  const gross = f[0] !== f[0].toLowerCase(), k = f.toLowerCase(), name = x[lang] || x.de || '', cap = (s) => (gross ? s[0].toUpperCase() + s.slice(1) : s);
  if (lang === 'en') { const n = name.replace(/^The /, 'the '); return cap({ der: n, den: n, dem: n, am: `at ${n}`, zum: `to ${n}`, vom: `from ${n}` }[k] || n); }
  const m = /^(Der|Die|Das) (\S+) (.+)$/.exec(name); if (!m) return cap({ am: `bei „${name}“`, zum: `zu „${name}“`, vom: `von „${name}“` }[k] || `„${name}“`);
  const i = ['der', 'den', 'dem', 'am', 'zum', 'vom'].indexOf(k), schwach = i > 1 || (i === 1 && m[1] === 'Der'); return cap(`${ART[m[1]][i]} ${m[2]}${schwach ? 'n' : ''} ${m[3]}`);
}
/** Setzt ein: V: { a: { n: Name, g: 0 sie | 1 er }, x: { de, en } oder Text … }, nr: welche der Fassungen */
export function sag(key, V = {}, lang = 'de', nr = 0) {
  const T = TEXT[key]; if (!T) return ''; const L = T[lang] || T.de, s = L[((nr % L.length) + L.length) % L.length];
  return s.replace(/\{(\w+)(?:\.(\w+))?\}/g, (m, k, f) => { const v = V[k]; if (v === undefined || v === null) return ''; if (typeof v === 'object') { if (v.satz) return sag(v.satz, v.V, lang, nr); if (f && v.de !== undefined && /^(der|den|dem|am|zum|vom)$/i.test(f)) return beuge(v, f, lang); if (f) return FORM[lang]?.[f]?.[v.g ? 1 : 0] ?? ''; return v.n ?? v[lang] ?? v.de ?? ''; } return String(v); });
}

const TEXT = {
  // ── Chronik: was geschah
  c_bekannt: { de: ['{a} und {b} haben sich angefreundet.', '{a} und {b} sitzen jetzt oft zusammen.'], en: ['{a} and {b} have become friends.', '{a} and {b} now often sit together.'] },
  c_streit: { de: ['{a} und {b} haben sich zerstritten. Keiner sagt, worum es ging.', 'Zwischen {a} und {b} ist ein lautes Wort gefallen.'], en: ['{a} and {b} have fallen out. Neither says what it was about.', 'Harsh words were spoken between {a} and {b}.'] },
  c_versoehnt: { de: ['{a} und {b} reden wieder miteinander.', '{a} ist auf {b} zugegangen. Es war nicht leicht.'], en: ['{a} and {b} are talking again.', '{a} reached out to {b}. It was not easy.'] },
  c_paar: { de: ['{a} und {b} sind ein Paar.', '{a} und {b} gehen nur noch Hand in Hand.'], en: ['{a} and {b} are a couple.', '{a} and {b} only walk hand in hand now.'] },
  c_fest: { de: ['{x.Am} haben {a} und {b} gefeiert, bis die Lichter ausgingen.', '{x.Am} haben alle mit {a} und {b} getanzt.'], en: ['{x.Am} {a} and {b} celebrated until the lights went out.', 'Everyone {x.am} danced with {a} and {b}.'] },
  c_kind: { de: ['{a} und {b} haben ein Kind bekommen: {c}.', '{c} ist geboren, Kind von {a} und {b}.'], en: ['{a} and {b} have a child: {c}.', '{c} was born, child of {a} and {b}.'] },
  c_reise: { de: ['{a} ist {x.zum} aufgebrochen.', '{a} wollte {x.den} endlich mit eigenen Augen sehen.'], en: ['{a} set out for {x.den}.', '{a} finally wanted to see {x.den} with {a.sein} own eyes.'] },
  c_heim: { de: ['{a} ist {x.vom} zurück und erzählt allen davon.', '{a} ist heimgekehrt. {x.Der} geht {a.ihm} nicht mehr aus dem Kopf.'], en: ['{a} is back {x.vom} and tells everyone about it.', '{a} has come home. {x.Der} will not leave {a.sein} mind.'] },
  c_bleibt: { de: ['{a} ist {x.am} geblieben und lebt jetzt dort.', '{a} hat ein neues Zuhause: „{x}“.'], en: ['{a} stayed {x.am} and lives there now.', '{a} has a new home: “{x}”.'] },
  c_verirrt: { de: ['Von {a} fehlt jede Spur. Zuletzt sah man {a.ihn} auf dem Weg {x.zum}.', '{a} wollte längst zurück sein.'], en: ['There is no trace of {a}. {a.Er} was last seen on the way {x.zum}.', '{a} should have been back long ago.'] },
  c_werk: { de: ['{a} hat „{d}“ vollendet und {b} gewidmet.', 'Neu {x.am}: „{d}“, ein Werk von {a}.'], en: ['{a} finished “{d}” and dedicated it to {b}.', 'New {x.am}: “{d}”, a work by {a}.'] },
  c_verlust: { de: ['{a} hat {a.sein} Andenken verloren: {d}.', '{a} sucht überall nach etwas Kleinem: {d}.'], en: ['{a} lost a keepsake: {d}.', '{a} is looking everywhere for something small: {d}.'] },
  c_traum: { de: ['{a} träumt seit Tagen {x.vom}, obwohl {a.er} nie dort war.', '{a} ist nachts aufgewacht und hat einen Namen gerufen: „{x}“.'], en: ['{a} has been dreaming of {x.den} for days without ever having been there.', '{a} woke at night and called a name: “{x}”.'] },
  c_lied: { de: ['{a} hat ein Lied gemacht. {x.Am} summen es schon alle.', '{x.Am} singt man jetzt ein Lied von {a}.'], en: ['{a} made a song. Everyone {x.am} is humming it.', '{x.Am} they now sing a song by {a}.'] },
  c_geruecht: { de: ['{x.Am} erzählt man sich, der Boden habe nachts geleuchtet.', 'Es heißt, {x.am} antworte jemand, wenn man allein ist.', 'Man sagt, {x.der} sei älter als die Welt darum herum.'], en: ['{x.Am} they say the ground glowed at night.', 'It is said that someone answers {x.am} when you are alone.', 'They say {x.der} is older than the world around it.'] },
  c_rat: { de: ['Der Rat der Familie hat entschieden: {d}. {x.Am} redet man darüber.'], en: ['The family council has decided: {d}. People {x.am} are talking about it.'] },
  c_wach: { de: ['{x.Der} ist erwacht. Man konnte das Licht von weitem sehen.'], en: ['{x.Der} has awakened. The light could be seen from afar.'] },
  c_neu: { de: ['Ein neuer Ort ist entstanden: „{x}“, erträumt von {d}.'], en: ['A new place has come into being: “{x}”, dreamt up by {d}.'] },
  c_stille: { de: ['{a} spricht seit Tagen kein Wort.', '{a} ist verstummt. Niemand weiß, warum.'], en: ['{a} has not said a word for days.', '{a} has fallen silent. Nobody knows why.'] },
  c_stern: { de: ['Über {x.dem} sind heute Nacht Sterne gefallen.', '{x.Am} haben sich alle unter den fallenden Sternen etwas gewünscht.'], en: ['Stars fell over {x.den} last night.', '{x.Am} everyone made a wish under the falling stars.'] },
  c_tausch: { de: ['{x.Der} und {y.der} haben Geschenke getauscht. Das gab es noch nie.', 'Zwischen {x.dem} und {y.dem} wandern jetzt Lieder hin und her.'], en: ['{x.Der} and {y.der} exchanged gifts. That has never happened before.', 'Songs now travel between {x.der} and {y.der}.'] },
  c_du_suche: { de: ['Jemand von weit her hat {b} gefunden und heimgebracht.'], en: ['Someone from far away found {b} and brought {b.ihn} home.'] },
  c_du_bleib: { de: ['{b} wurde gefunden, wollte aber bleiben. {a} hat es verstanden.'], en: ['{b} was found but wanted to stay. {a} understood.'] },
  c_du_ding: { de: ['{D} ist wieder bei {a}. Ein Fremder hat es gebracht.'], en: ['{D} is back with {a}. A stranger brought it.'] },
  c_du_brief: { de: ['Ein Brief von {a} hat {b} erreicht.'], en: ['A letter from {a} reached {b}.'] },
  c_du_frieden: { de: ['{a} und {b} haben sich die Hand gegeben. Ein Fremder stand dabei.'], en: ['{a} and {b} shook hands. A stranger stood by.'] },
  c_du_lied: { de: ['{a} hat {a.sein} Lied gefunden. {x.Am} wurde bis zum Morgen gesungen.'], en: ['{a} found {a.sein} song. {x.Am} they sang until morning.'] },
  c_du_wort: { de: ['{a} spricht wieder. Das erste Wort war ein Danke.'], en: ['{a} is speaking again. The first word was thank you.'] },
  c_du_raetsel: { de: ['{a} hat endlich jemanden gefunden, der die Antwort wusste.'], en: ['{a} finally found someone who knew the answer.'] },

  // ── Gruß und Plaudern
  hallo_neu: { de: ['Oh. Dich kenne ich noch nicht. Ich bin {a}.', 'Acht Arme. Du bist nicht von hier. {a} heiße ich.', 'Guten Tag. {a}. Und du bist also wirklich gekommen.'], en: ['Oh. I don’t know you yet. I am {a}.', 'Eight arms. You are not from here. My name is {a}.', 'Hello. {a}. So you really came.'] },
  hallo_kennt: { de: ['Da bist du ja wieder.', 'Ich habe an dich gedacht, seit du hier warst.', 'Du schon wieder. Das freut mich.'], en: ['There you are again.', 'I have been thinking of you since you were here.', 'You again. That makes me glad.'] },
  beruf: { de: ['Ich {d}. Schon immer, glaube ich.', 'Was ich hier mache? Ich {d}.'], en: ['I {d}. Always have, I think.', 'What do I do here? I {d}.'] },
  froh: { de: ['Heute ist ein guter Tag. Merkst du es auch?', 'Seit {b} hier ist, klingt alles anders.', 'Wenn ich an {b} denke, muss ich lächeln.'], en: ['Today is a good day. Do you feel it too?', 'Since {b} came, everything sounds different.', 'When I think of {b}, I have to smile.'] },
  traurig: { de: ['Es ist gerade nicht leicht.', 'Mit {b} ist es schwierig geworden.', 'Manchmal gehe ich nachts bis an den Rand und wieder zurück.'], en: ['Things are not easy right now.', 'It has become difficult with {b}.', 'Some nights I walk to the edge and back.'] },
  ruhig: { de: ['Setz dich ruhig. Hier drängt dich niemand.', 'Hör mal genau hin. Der Ort atmet.', 'Ich zähle die Lichter. Es werden jede Nacht mehr.', 'Weißt du, wer das alles gebaut hat? Eine Familie. Man sieht sie manchmal.'], en: ['Sit down if you like. Nobody hurries you here.', 'Listen closely. This place is breathing.', 'I count the lights. There are more every night.', 'Do you know who built all this? A family. You see them sometimes.'] },
  reisender: { de: ['Ich bin selbst nur zu Besuch. Ich komme {x.vom}.', '{x.Der} ist mein Zuhause. Aber das hier musste ich sehen.'], en: ['I am only visiting myself. I come {x.vom}.', '{x.Der} is my home. But I had to see this.'] },
  hinweis_ort: { de: ['Warst du schon {x.am}? Dort schläft noch alles.', 'Wenn du {x.den} findest: Geh ganz in die Mitte.', '{x.Am} ist etwas, das man wecken kann. Mir ist es nicht gelungen.'], en: ['Have you been {x.zum}? Everything there is still asleep.', 'If you find {x.den}: go right to the middle.', '{x.Am} there is something that can be woken. I did not manage it.'] },
  neuigkeit: { de: ['Hast du es gehört? {d}'], en: ['Have you heard? {d}'] },
  dank: { de: ['Das vergesse ich dir nicht.', 'Danke. Wirklich.', 'Ich weiß nicht, was ich sagen soll. Danke.'], en: ['I won’t forget this.', 'Thank you. Truly.', 'I don’t know what to say. Thank you.'] },

  // ── Fäden: jemand braucht etwas. suche
  f_suche: { de: ['{b} suchen'], en: ['Look for {b}'] },
  suche_1: { de: ['{b} ist nicht zurückgekommen. {b.Er} wollte nur kurz {x.zum}. Ich kann hier nicht weg. Würdest du nachsehen?', 'Ich warte seit Tagen auf {b}. „{x}“, hat {b.er} gesagt, und dann war {b.er} fort. Hilfst du mir?'], en: ['{b} has not come back. {b.Er} only wanted a quick look {x.am}. I can’t leave here. Would you check?', 'I have been waiting for {b} for days. “{x}”, {b.er} said, and then {b.er} was gone. Will you help me?'] },
  suche_2: { de: ['Hat {a} dich geschickt? Ich wollte ja zurück. Aber sieh dich um. Ich habe noch nie so gut geschlafen wie hier.', 'Ich habe mich nicht verlaufen. Ich habe mich verloren, das ist etwas anderes. Muss ich wirklich heim?'], en: ['Did {a} send you? I did mean to go back. But look around. I have never slept as well as here.', 'I did not get lost. I lost myself, that is different. Do I really have to go home?'] },
  suche_w1: { de: ['{a} wartet auf dich.'], en: ['{a} is waiting for you.'] }, suche_w2: { de: ['Bleib, wenn es dir hier gut geht.'], en: ['Stay, if you are well here.'] },
  suche_r1: { de: ['Du hast recht. Sag {a}, ich bin schon auf dem Weg.'], en: ['You are right. Tell {a} I am already on my way.'] }, suche_r2: { de: ['Danke. Sag {a}, dass ich {a.ihn} nicht vergessen habe.'], en: ['Thank you. Tell {a} I have not forgotten {a.ihn}.'] },
  suche_3: { de: ['{b} ist da! {b.Er} hat mir alles erzählt. Ohne dich säße ich immer noch hier und würde auf den Weg starren.'], en: ['{b} is here! {b.Er} told me everything. Without you I would still be sitting here staring at the path.'] },
  suche_4: { de: ['{b.Er} bleibt also dort. Ich habe es geahnt. Dann besuche ich {b.ihn} eben. Danke, dass du es mir gesagt hast.'], en: ['So {b.er} is staying. I had a feeling. Then I will visit {b.ihn}. Thank you for telling me.'] },
  // finde
  f_finde: { de: ['Finde {d}'], en: ['Find {d}'] },
  finde_1: { de: ['Lach nicht. Ich habe {d} verloren, irgendwo {x.am}. Es ist nichts wert, nur für mich ist es alles. Falls du hinkommst …', 'Du kommst viel herum, oder? {D} muss noch {x.am} liegen. Ein Geschenk von {b}.'], en: ['Don’t laugh. I lost {d}, somewhere {x.am}. It is worth nothing, only to me it is everything. If you get there …', 'You get around, don’t you? {D} must still be {x.am}. A gift from {b}.'] },
  finde_fund: { de: ['Du hast {d} gefunden. Es ist wärmer, als es sein dürfte.'], en: ['You found {d}. It is warmer than it should be.'] },
  finde_3: { de: ['Du hast es wirklich gefunden. Weißt du, was darin ist? Nichts. Nur die Zeit mit {b}.'], en: ['You really found it. Do you know what is inside? Nothing. Only the time with {b}.'] },
  // bote
  f_bote: { de: ['Einen Brief zu {b} bringen'], en: ['Take a letter to {b}'] },
  bote_1: { de: ['Ich habe {b} etwas geschrieben. Es liegt seit Wochen hier, weil ich mich nicht traue. {b} ist {x.am}. Nimmst du es mit?'], en: ['I wrote something to {b}. It has been lying here for weeks because I don’t dare. {b} is {x.am}. Will you take it?'] },
  bote_2l: { de: ['Von {a}? … Ich habe so lange auf ein Wort gewartet. Ich wusste nicht, dass {a.er} genauso wartet.'], en: ['From {a}? … I have waited so long for a word. I did not know {a.er} was waiting too.'] },
  bote_2n: { de: ['Von {a}. … Es ist ein schöner Brief. Aber mein Herz ist woanders. Sagst du es {a.ihm} freundlich?'], en: ['From {a}. … It is a beautiful letter. But my heart is elsewhere. Will you tell {a.ihm} kindly?'] },
  bote_3l: { de: ['{a.Er} hat gelächelt? Du weißt nicht, was du mir da bringst.'], en: ['{b.Er} smiled? You don’t know what you are bringing me.'] },
  bote_3n: { de: ['Ach so. … Dann weiß ich es jetzt. Es tut weh, aber die Warterei war schlimmer. Danke.'], en: ['I see. … Then now I know. It hurts, but the waiting was worse. Thank you.'] },
  // frieden
  f_frieden: { de: ['Zwischen {a} und {b} vermitteln'], en: ['Make peace between {a} and {b}'] },
  frieden_1: { de: ['{b} und ich reden nicht mehr. Und ich fange bestimmt nicht damit an. … Wenn du {b} siehst: Ich bin nicht mehr böse. Aber sag nicht, dass das von mir kommt.'], en: ['{b} and I don’t talk any more. And I am certainly not going to start. … If you see {b}: I am not angry any more. But don’t say it came from me.'] },
  frieden_2: { de: ['{a} hat dich geschickt, stimmt’s? {a.Er} würde sich eher die Zunge abbeißen, als das zuzugeben. Was soll ich deiner Meinung nach tun?'], en: ['{a} sent you, right? {a.Er} would rather bite {a.sein} tongue than admit it. What do you think I should do?'] },
  frieden_w1: { de: ['Geh hin. Einer muss anfangen.'], en: ['Go. Someone has to start.'] }, frieden_w2: { de: ['Lass dir Zeit.'], en: ['Take your time.'] },
  frieden_r1: { de: ['Na gut. Aber nur, weil du gefragt hast.'], en: ['Fine. But only because you asked.'] }, frieden_r2: { de: ['Das ist das Klügste, was seit langem jemand gesagt hat.'], en: ['That is the wisest thing anyone has said in a long time.'] },
  frieden_3: { de: ['{b} stand vor mir und wir haben beide gleichzeitig angefangen zu reden. Dann haben wir gelacht. So einfach war das.'], en: ['{b} stood in front of me and we both started talking at once. Then we laughed. It was that simple.'] },
  frieden_4: { de: ['Zeit also. … Vielleicht hat {b} recht. Ich warte. Ich habe ja nichts anderes gelernt.'], en: ['Time, then. … Maybe {b} is right. I will wait. It is what I am good at.'] },
  // traum
  f_traum: { de: ['{x.Den} wecken, wovon {a} träumt'], en: ['Wake {x.den}, which {a} dreams of'] },
  traum_1: { de: ['Ich träume jede Nacht {x.vom}. Dort schläft etwas in der Mitte, und ich stehe davor und weiß nicht, wie man es weckt. Du siehst aus, als könntest du es.'], en: ['Every night I dream of {x.den}. Something sleeps there in the middle, and I stand before it and don’t know how to wake it. You look as if you could.'] },
  traum_3: { de: ['Letzte Nacht habe ich zum ersten Mal nicht geträumt. Es war hell. Du warst dort, nicht wahr?'], en: ['Last night I did not dream for the first time. There was light. You were there, weren’t you?'] },
  // lied
  f_lied: { de: ['Drei Töne für {a} sammeln'], en: ['Collect three notes for {a}'] },
  lied_1: { de: ['Mein Lied ist fast fertig, aber mir fehlen drei Töne. Ich habe sie gehört, irgendwo {x.am}. Sie leuchten, wenn man nahe kommt. Holst du sie mir?'], en: ['My song is almost finished, but three notes are missing. I heard them, somewhere {x.am}. They glow when you come close. Will you fetch them for me?'] },
  lied_fund: { de: ['Ein Ton. {d} von 3.'], en: ['A note. {d} of 3.'] },
  lied_3: { de: ['Das sind sie. Genau die. Hör zu, jetzt klingt es, wie es immer klingen wollte.'], en: ['That’s them. Exactly those. Listen, now it sounds the way it always wanted to.'] },
  // stille
  f_stille: { de: ['{a} hat die Sprache verloren'], en: ['{a} has lost {a.sein} voice'] },
  stille_1: { de: ['{a} sieht dich an und öffnet den Mund, aber es kommt nichts. {a.Er} zeichnet etwas in den Boden: ein Licht und den Weg {x.zum}.'], en: ['{a} looks at you and opens {a.sein} mouth, but nothing comes. {a.Er} draws something in the ground: a light and the path {x.zum}.'] },
  stille_fund: { de: ['Im Licht liegt eine Stimme. Sie sagt immer wieder denselben Namen: {b}.'], en: ['A voice lies in the light. It keeps saying the same name: {b}.'] },
  stille_3: { de: ['… {b}. Ich hatte Angst, den Namen auszusprechen. Jetzt geht es wieder. Hörst du? Ich rede!'], en: ['… {b}. I was afraid to say the name. Now I can again. Do you hear? I am talking!'] },
  // raetsel
  f_raetsel: { de: ['Eine Frage von {a}'], en: ['A question from {a}'] },
  raetsel_wer: { de: ['Ich streite mich seit Tagen mit mir selbst. Wer hat eigentlich {x.den} erträumt?'], en: ['I have been arguing with myself for days. Who actually dreamt up {x.den}?'] },
  raetsel_zuerst: { de: ['Was gab es zuerst? Alle hier sagen etwas anderes.'], en: ['Which came first? Everyone here says something different.'] },
  raetsel_paar: { de: ['Du kommst doch herum. Mit wem ist {b} zusammen? Ich habe eine Wette laufen.'], en: ['You get around. Who is {b} together with? I have a bet going.'] },
  raetsel_ja: { de: ['Natürlich! Jetzt kann ich wieder schlafen.'], en: ['Of course! Now I can sleep again.'] },
  raetsel_nein: { de: ['Hm. Nein, das kann nicht stimmen. Frag mich ein andermal noch einmal.'], en: ['Hm. No, that can’t be right. Ask me again another time.'] },

  w_ja: { de: ['Ich sehe nach.', 'Ich mache mich auf den Weg.'], en: ['I will look.', 'I am on my way.'] }, w_nein: { de: ['Vielleicht später.'], en: ['Maybe later.'] }, w_tschuess: { de: ['Bis bald.'], en: ['See you.'] }, w_mehr: { de: ['Was gibt es Neues?'], en: ['What is new?'] }, w_wo: { de: ['Wo kann ich hingehen?'], en: ['Where can I go?'] },
  nein_gut: { de: ['Natürlich. Ich bin hier.'], en: ['Of course. I am here.'] },
};
/** Andenken, die verloren gehen können */
export const ANDENKEN = [['die kleine Glocke', 'Die kleine Glocke', 'the little bell'], ['den blauen Knopf', 'Der blaue Knopf', 'the blue button'], ['den Schlüssel ohne Schloss', 'Der Schlüssel ohne Schloss', 'the key without a lock'], ['die Muschel', 'Die Muschel', 'the shell'], ['den Kompass, der nach innen zeigt', 'Der Kompass, der nach innen zeigt', 'the compass that points inward'], ['die halbe Münze', 'Die halbe Münze', 'the half coin'], ['das Glas mit Morgenlicht', 'Das Glas mit Morgenlicht', 'the jar of morning light'], ['den Ring aus Gras', 'Der Ring aus Gras', 'the ring of grass'], ['die Feder', 'Die Feder', 'the feather'], ['den roten Faden', 'Der rote Faden', 'the red thread'], ['die Karte von nirgendwo', 'Die Karte von nirgendwo', 'the map of nowhere'], ['den Stein, der summt', 'Der Stein, der summt', 'the humming stone'], ['das Buch ohne Ende', 'Das Buch ohne Ende', 'the book without an ending'], ['die Laterne aus Papier', 'Die Laterne aus Papier', 'the paper lantern']];          // wen oder was · wer oder was · englisch
/** Was man an einem Ort tut, je Genre: „ich …“ */
export const TUN = {
  eden: [['gieße, was nachts blüht', 'water what blooms at night'], ['zähle die Bienen', 'count the bees'], ['bringe den Blumen Namen bei', 'teach the flowers their names']], fantasie: [['stimme die Kristalle', 'tune the crystals'], ['fange fallende Funken', 'catch falling sparks'], ['schreibe Briefe an die Wolken', 'write letters to the clouds']], zukunft: [['repariere das Licht', 'repair the light'], ['höre dem Netz zu', 'listen to the grid'], ['übersetze Signale', 'translate signals']],
  horror: [['halte die Lampen am Brennen', 'keep the lamps burning'], ['zähle nach, ob noch alle da sind', 'count whether everyone is still here'], ['rede mit dem Wald, damit er ruhig bleibt', 'talk to the wood so it stays calm']], fieber: [['stelle die Uhren falsch', 'set the clocks wrong'], ['male den Himmel nach', 'touch up the sky'], ['sortiere Farben nach Geschmack', 'sort colours by taste']], samt: [['mische Düfte', 'blend scents'], ['nähe Vorhänge aus Abendlicht', 'sew curtains from evening light'], ['spiele, wenn alle schlafen', 'play when everyone sleeps']],
  versunken: [['tauche nach alten Liedern', 'dive for old songs'], ['putze die Fenster zum Meer', 'clean the windows to the sea'], ['füttere, was in der Tiefe wohnt', 'feed what lives in the deep']], eis: [['schleife Eis zu Linsen', 'grind ice into lenses'], ['bewahre Atemwolken auf', 'keep clouds of breath'], ['läute, wenn es schneit', 'ring the bell when it snows']], glut: [['bewache das Feuer', 'guard the fire'], ['schmiede Dinge, die keiner braucht', 'forge things nobody needs'], ['trage Glut von hier nach dort', 'carry embers from here to there']],
  ruine: [['lese die alten Steine', 'read the old stones'], ['fege Sand aus den Hallen', 'sweep sand from the halls'], ['suche den Namen dieser Stadt', 'search for this city’s name']], spielzeug: [['ziehe alles auf, was stehen bleibt', 'wind up whatever stops'], ['backe Fenster', 'bake windows'], ['leite das kleinste Orchester', 'conduct the smallest orchestra']], kosmos: [['zähle die Monde', 'count the moons'], ['putze Sterne', 'polish stars'], ['halte die Umlaufbahn frei', 'keep the orbit clear']],
  uhrwerk: [['öle die Stunden', 'oil the hours'], ['ersetze Zahnräder durch Geduld', 'replace cogs with patience'], ['höre am Ticken, wie es allen geht', 'hear from the ticking how everyone is']], stille: [['höre zu', 'listen'], ['falte Wolken', 'fold clouds'], ['lösche Fußspuren', 'erase footprints']],
};
export const HATS = (k) => Object.hasOwn(TEXT, k);
/** Weitere Sätze (gespraech.js) */
export const dazu = (T) => Object.assign(TEXT, T);
/** Alle Schlüssel – für das Wörterbuch der Stimmen (tools/stimme) */
export const SCHLUESSEL = () => Object.entries(TEXT).map(([k, x]) => [k, x.de.length, x.en.length]);
