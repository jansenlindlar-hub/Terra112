// Was sich die Fahrer zurufen: kurze Sätze, deutsch und englisch, nach Anlass und Wesensart. Jeder Satz kommt in einem Rennen
// höchstens einmal vor, und wer etwas ruft, tut es zu jemandem hin (rennen.js dreht den Kopf und lässt die Stimme von dort kommen).
//
// Anlässe: start (am Start), vor (hat dich überholt), nach (du hast überholt), ramm (du hast gerammt), rammt (hat dich gerammt), extra (hat dich
// mit etwas erwischt), getroffen (du hast erwischt), fuehrt, letzter, runde (letzte Runde), sieg, verloren (du warst vorn), sog (du hängst dran).
// Vor dem Doppelpunkt steht, wer es sagt: m mutig, v vorsichtig, r nachtragend, f freundlich, * jeder. {d}: dein Name bleibt offen, niemand kennt ihn.

const DE = {
  start: ['m:Ich fahr dir gleich davon!', 'm:Bremsen sind für Leute mit Zeit.', 'm:Wer zuletzt kommt, fegt die Bahn!', 'v:Bitte alle ganz vorsichtig!', 'v:Ich hab die Kurven gezählt. Zweimal.', 'v:Hat jemand die Laternen geprüft?', 'r:Dich merk ich mir.', 'r:Ich vergesse nie ein Gesicht. Auch keins mit acht Armen.', 'r:Bleib heute lieber hinter mir.', 'f:Schön, dass du mitfährst!', 'f:Viel Glück, ehrlich!', 'f:Wenn du anhältst, halt ich auch.', '*:Acht Arme? Das ist doch geschummelt!'],
  vor: ['m:Zu langsam!', 'm:Links war frei. Jetzt nicht mehr!', 'm:Winke, winke!', 'v:Entschuldigung, darf ich mal?', 'v:Huch, ich bin ja vorbei!', 'v:Ich wollte gar nicht so schnell!', 'r:So sieht das von hinten aus.', 'r:Das war für letztes Mal.', 'r:Merk dir mein Rücklicht.', 'f:Komm, bleib dran!', 'f:Tut mir leid, die Kurve war so schön!', 'f:Wir sehen uns gleich wieder!'],
  nach: ['m:Na warte!', 'm:Das gilt nicht!', 'm:Genieß es, solange es dauert!', 'v:Fahr nur, fahr nur!', 'v:So schnell? Ist das erlaubt?', 'v:Pass auf die Kurve auf!', 'r:Das bekommst du zurück.', 'r:Ich hab Geduld.', 'r:Eins. Ich zähle mit.', 'f:Schön gefahren!', 'f:Hab ich dich gebremst? Entschuldige!', 'f:Ha, den Schwung will ich auch!'],
  ramm: ['m:Ist das alles?', 'm:Fester kannst du nicht?', 'v:Au! Abstand, bitte!', 'v:Mein Lack! Also, meine Schale!', 'r:Das wirst du bereuen.', 'r:Notiert.', 'r:Noch einmal, und ich dreh um.', 'f:Nichts passiert!', 'f:War bestimmt keine Absicht.', '*:He! Augen nach vorn!', '*:Du hast genug Arme zum Lenken!'],
  rammt: ['m:Platz da!', 'm:Weg frei!', 'm:Ups. Nicht.', 'v:Oh nein, das tut mir leid!', 'v:Ich hab gebremst! Glaub ich.', 'r:Jetzt sind wir quitt.', 'r:Na, wie fühlt sich das an?', 'f:Verzeihung, der Boden ist rutschig!', 'f:Oh! Alles noch dran?'],
  extra: ['m:Volltreffer!', 'm:Schmeckt’s?', 'v:Das war wirklich aus Versehen.', 'v:Ich wusste nicht, dass das so weit fliegt!', 'r:Mit freundlichen Grüßen.', 'r:Darauf hab ich gewartet.', 'f:Tut nicht weh, versprochen!', 'f:Ist gleich wieder vorbei!'],
  getroffen: ['m:Feigling! Fahr doch selbst!', 'm:Das macht mich nur schneller!', 'v:Ich seh nichts! Ich seh nichts!', 'v:Ich hab’s geahnt.', 'r:Oh, das war ein Fehler.', 'r:Das kommt auf die Liste.', 'f:Guter Wurf!', 'f:Ha! Das muss ich mir merken.'],
  fuehrt: ['m:Freie Bahn! Endlich!', 'v:Bin ich etwa vorn? Hilfe!', 'r:Hinter mir ist es am schönsten. Bleibt da.', 'f:Von hier vorn sieht man das ganze Dorf!'],
  letzter: ['m:Ich lass euch nur Vorsprung!', 'v:Lieber heil als schnell.', 'r:Von hinten seh ich euch alle.', 'f:Fahrt ruhig, ich genieß die Aussicht!'],
  runde: ['m:Letzte Runde! Jetzt wird’s ernst!', 'v:Nur noch einmal rum. Nur noch einmal.', 'r:Letzte Runde. Letzte Gelegenheit.', 'f:Schon die letzte Runde? Wie schade!'],
  sieg: ['m:Hab ich’s nicht gesagt?', 'm:Nächstes Mal fahr ich rückwärts!', 'v:Ich? Wirklich ich?', 'v:Darf ich jetzt langsam fahren?', 'r:Alles kommt zurück. Siehst du.', 'r:Ich hab nichts vergessen, und jetzt hab ich gewonnen.', 'f:Das war ein schönes Rennen!', 'f:Den Platz da oben teilen wir uns.'],
  verloren: ['m:Noch mal! Sofort!', 'm:Mein Gefährt hatte Hunger.', 'v:Hauptsache, alle sind heil.', 'v:Ich bin angekommen. Das zählt.', 'r:Genieß ihn, deinen Tag.', 'r:Wir sehen uns wieder.', 'f:Du warst richtig gut!', 'f:Bringst du mir den Drift bei?'],
  sog: ['m:Runter von meinem Rücklicht!', 'v:Da ist jemand hinter mir. Da ist jemand hinter mir!', 'r:Komm ruhig näher.', 'f:Willst du vorbei? Sag Bescheid!'],
  // Erfundene Spiele
  p_start: ['m:Ich hab die Regel zuerst verstanden!', 'm:Das wird kurz. Für dich.', 'v:Wie war das noch mal?', 'v:Darf man hier auch gehen?', 'r:Heute schau ich dir auf die Arme.', 'r:Ich hab geübt. Nachts.', 'f:Egal wer gewinnt, danach setzen wir uns hin.', 'f:Ich mag, wie du guckst, wenn du nachdenkst.', '*:GENESIS sagt, das wird lustig.'],
  p_vor: ['m:Hier vorn ist es schön!', 'm:Schau, wie man das macht!', 'v:Oh. Ich führe. Bitte nicht alle gucken.', 'v:Hab ich falsch gezählt?', 'r:Schau auf die Punkte.', 'r:So fühlt sich das an.', 'f:Nur geliehen, die Führung!', 'f:Hol dir das ruhig zurück!'],
  p_nach: ['m:Reines Glück!', 'm:Das hol ich mir wieder!', 'v:Du bist so schnell, mir wird schwindlig.', 'v:Schon gut, schon gut!', 'r:Merk ich mir.', 'r:Genieß es.', 'f:Gut gemacht!', 'f:Wie machst du das bloß?'],
  p_dieb: ['m:Danke, genau das hat mir gefehlt!', 'v:Entschuldige, die Regel will das so!', 'r:Das stand mir zu.', 'f:Ich pass gut darauf auf!'],
  p_hab: ['m:Hab dich!', 'v:Erwischt! Oh. Wirklich?', 'r:Weglaufen hilft nicht.', 'f:Fang ich dich halt noch mal!'],
  p_weh: ['m:Da waren Dornen!', 'v:Nicht hinsehen. Doch, hinsehen!', 'r:Die haben dich auch nicht vergessen.', 'f:Geht’s? Sonst warten wir.'],
  p_knapp: ['m:Jetzt oder nie!', 'v:Gleich ist es vorbei, gleich!', 'r:Das wird eng für dich.', 'f:Ich halt’s kaum aus!'],
  p_sieg: ['m:Noch ein Spiel, noch ein Sieg!', 'v:Ich hab einfach weitergemacht.', 'r:Siehst du.', 'f:Das war schön. Noch mal?'],
  p_verl: ['m:Das Spiel ist kaputt!', 'v:Hauptsache, die Dinge sind noch ganz.', 'r:Beim nächsten Mal.', 'f:Du bist richtig gut darin!'],
};
const EN = {
  start: ['m:I will be gone before you blink!', 'm:Brakes are for people with time.', 'm:Last one home sweeps the track!', 'v:Everyone, please be careful!', 'v:I counted the bends. Twice.', 'v:Did anyone check the lanterns?', 'r:I will remember you.', 'r:I never forget a face. Not even one with eight arms.', 'r:Better stay behind me today.', 'f:So glad you are racing!', 'f:Good luck, I mean it!', 'f:If you stop, I stop too.', '*:Eight arms? That has to be cheating!'],
  vor: ['m:Too slow!', 'm:The left was free. Not any more!', 'm:Bye bye!', 'v:Excuse me, may I?', 'v:Oh! I am in front of you!', 'v:I did not mean to go this fast!', 'r:This is what it looks like from behind.', 'r:That was for last time.', 'r:Remember my tail light.', 'f:Come on, stay with me!', 'f:Sorry, that bend was just too lovely!', 'f:See you again in a moment!'],
  nach: ['m:Just you wait!', 'm:That does not count!', 'm:Enjoy it while it lasts!', 'v:Go ahead, go ahead!', 'v:That fast? Is that allowed?', 'v:Mind the bend!', 'r:You will get that back.', 'r:I am patient.', 'r:One. I am counting.', 'f:Nicely driven!', 'f:Was I in your way? Sorry!', 'f:Ha, I want that speed too!'],
  ramm: ['m:Is that all you have?', 'm:Can you not push harder?', 'v:Ouch! Keep your distance, please!', 'v:My paint! I mean, my shell!', 'r:You will regret that.', 'r:Noted.', 'r:Once more and I turn around.', 'f:No harm done!', 'f:I am sure that was an accident.', '*:Hey! Eyes on the road!', '*:You have plenty of arms to steer with!'],
  rammt: ['m:Make way!', 'm:Coming through!', 'm:Oops. Not.', 'v:Oh no, I am so sorry!', 'v:I did brake! I think.', 'r:Now we are even.', 'r:Well, how does that feel?', 'f:Pardon me, the ground is slippery!', 'f:Oh! Is everything still attached?'],
  extra: ['m:Bullseye!', 'm:How does that taste?', 'v:That really was an accident.', 'v:I did not know it flies that far!', 'r:With kind regards.', 'r:I have been waiting for this.', 'f:It does not hurt, I promise!', 'f:It will be over in a moment!'],
  getroffen: ['m:Coward! Try driving!', 'm:That only makes me faster!', 'v:I cannot see! I cannot see!', 'v:I knew it.', 'r:Oh, that was a mistake.', 'r:That goes on the list.', 'f:Good throw!', 'f:Ha! I must remember that one.'],
  fuehrt: ['m:Open road! At last!', 'v:Am I in front? Help!', 'r:It is nicest behind me. Stay there.', 'f:You can see the whole village from up here!'],
  letzter: ['m:I am only giving you a head start!', 'v:Better whole than fast.', 'r:From back here I can see you all.', 'f:Go on, I am enjoying the view!'],
  runde: ['m:Final lap! Now it gets serious!', 'v:Just once more around. Just once more.', 'r:Final lap. Final chance.', 'f:The last lap already? What a pity!'],
  sieg: ['m:Did I not tell you?', 'm:Next time I will drive backwards!', 'v:Me? Really me?', 'v:May I drive slowly now?', 'r:Everything comes back around. You see.', 'r:I forgot nothing, and now I have won.', 'f:That was a lovely race!', 'f:Let us share the spot up there.'],
  verloren: ['m:Again! Right now!', 'm:My ride was hungry.', 'v:What matters is that everyone is fine.', 'v:I arrived. That counts.', 'r:Enjoy it, your day.', 'r:We will meet again.', 'f:You were really good!', 'f:Will you teach me to drift?'],
  sog: ['m:Get off my tail light!', 'v:Someone is behind me. Someone is behind me!', 'r:Come closer, please do.', 'f:Do you want to pass? Just say so!'],
  p_start: ['m:I understood the rule first!', 'm:This will be short. For you.', 'v:How did that go again?', 'v:Is walking allowed too?', 'r:Today I am watching your arms.', 'r:I have been practising. At night.', 'f:Whoever wins, we will sit down together after.', 'f:I like how you look when you are thinking.', '*:GENESIS says this will be fun.'],
  p_vor: ['m:It is lovely up front!', 'm:Watch how it is done!', 'v:Oh. I am leading. Please do not all stare.', 'v:Did I count wrong?', 'r:Look at the score.', 'r:This is what it feels like.', 'f:I am only borrowing the lead!', 'f:Go on, take it back!'],
  p_nach: ['m:Pure luck!', 'm:I will get that back!', 'v:You are so fast, I feel dizzy.', 'v:All right, all right!', 'r:I will remember.', 'r:Enjoy it.', 'f:Well done!', 'f:How do you do that?'],
  p_dieb: ['m:Thanks, just what I needed!', 'v:Sorry, the rule wants it that way!', 'r:That was mine anyway.', 'f:I will take good care of it!'],
  p_hab: ['m:Got you!', 'v:Caught! Oh. Really?', 'r:Running does not help.', 'f:Then I will just catch you again!'],
  p_weh: ['m:Those were thorns!', 'v:Do not look. Yes, do look!', 'r:They have not forgotten you either.', 'f:Are you all right? We can wait.'],
  p_knapp: ['m:Now or never!', 'v:It is almost over, almost!', 'r:This is getting tight for you.', 'f:I can hardly stand it!'],
  p_sieg: ['m:Another game, another win!', 'v:I just kept going.', 'r:You see.', 'f:That was lovely. Again?'],
  p_verl: ['m:This game is broken!', 'v:At least nothing got damaged.', 'r:Next time.', 'f:You are really good at this!'],
};
const KURZ = { mutig: 'm', vorsichtig: 'v', rachsuechtig: 'r', freundlich: 'f' };
/** Zahl der Sätze je Sprache */
export const ANZAHL = Object.values(DE).reduce((s, L) => s + L.length, 0);

/** Teilt Rufe aus und merkt sich, was in diesem Rennen schon gefallen ist */
export class Rufer {
  constructor(lang = 'de') { this.W = lang === 'de' ? DE : EN; this.weg = new Set(); }
  /** Ein passender Satz, ohne ihn zu verbrauchen: [Kennung, Text] oder null. zufall 0…1 */
  such(anlass, stil, zufall = Math.random()) { const L = this.W[anlass]; if (!L) return null; const k = KURZ[stil] || 'f', A = []; L.forEach((s, i) => { if (!this.weg.has(anlass + i) && (s[0] === k || s[0] === '*')) A.push([anlass + i, s.slice(2)]); }); return A.length ? A[Math.min(A.length - 1, Math.floor(zufall * A.length))] : null; }
  nimm(k) { this.weg.add(k); }
}
