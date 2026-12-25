// Prüfsätze für das Gespräch mit den Bewohnern, deutsch und englisch. Drei Blindproben, jede geschrieben, bevor ihre Fehlgriffe jemand sah:
//   PROBE  (292 je Sprache)  vor dem Bau geschrieben.              Erste Auswertung: de 88,0 %, en 88,4 % (Fassung davor: 27,7 und 25,3 %)
//   FRISCH (180 je Sprache)  nach dem Nachstellen an PROBE.        Erste Auswertung: de 69,4 %, en 68,3 % (davor: 17,8 und 22,8 %)
//   DRITTE (125 je Sprache)  nach dem Nachstellen auch an FRISCH.  Erste Auswertung: de 77,6 %, en 68,8 % (davor: 20,0 und 22,4 %)
// Nach jeder Auswertung wurden die Fehlgriffe zum Nachbessern benutzt; die Zahlen, die heute herauskommen, sind darum höher und sagen nur noch,
// dass nichts verloren ging. Wer wissen will, wie gut sie wirklich verstehen, schreibt eine neue Probe, am besten jemand anderes.
//
// Eine Zeile: erlaubte Absichten : Sätze. „A >> B“ heißt: Erst wurde A gesagt, gezählt wird die Antwort auf B.
// {P} jemand hier am Ort, {Q} jemand an einem anderen Ort, {X} ein anderer Ort, {G} ein Geist der Familie.

const lies = (T) => T.trim().split('\n').filter((z) => z.trim() && !z.startsWith('//')).flatMap((z) => { const i = z.indexOf(':'), W = z.slice(0, i).split(',').map((x) => x.trim()); return z.slice(i + 1).split('|').map((s) => ({ soll: W, s: s.trim() })).filter((x) => x.s); });
export const PROBE = {
  de: lies(`
gruss: Hallöchen|na du|Grüß Gott|Moin moin|Hey, schön dich zu sehen
gruss,befinden,neues: Na, was geht ab?
befinden: Und, wie läuft's bei dir?|Alles in Ordnung bei dir?|Wie war dein Tag?|Geht's dir heute besser?|bist du müde|Du siehst traurig aus, was hast du?
name: Darf ich fragen wie du heißt?|Wer bist du eigentlich|Sag mir deinen Namen|Wie soll ich dich nennen?
ichheisse: Ich bin der Jonas|Mein Name lautet Mia|Du kannst mich Tom nennen|ich heiß übrigens Lena
meinname: Weißt du noch wie ich heiße?|Kennst du meinen Namen|Wie heiße ich?
beruf: Womit verbringst du deine Zeit?|Was machst du so den ganzen Tag|Arbeitest du auch?|Hast du einen Job?|Was ist deine Aufgabe hier
alter: Wie alt bist du?|Seit wann lebst du schon?|wann wurdest du geboren
herkunft: Woher kommst du?|Bist du hier geboren?|Wo ist dein Zuhause?|Wohnst du schon lange hier?
neues: Was ist denn so passiert, als ich weg war?|Hab ich was verpasst?|Was erzählt man sich so?|Irgendwelche Neuigkeiten aus dem Dorf?|was war gestern los
geschichte,neues: Erzähl mir eine Geschichte|Kannst du mir was erzählen?|Kennst du eine spannende Geschichte
hier: Wie heißt es hier?|Was ist das für ein komischer Ort|Wo bin ich gelandet?|Wo genau sind wir hier
hier,ort_wer: Wer hat diesen Ort gemacht?|Wer hat das hier alles gebaut
ort_wer,person,ort: Wer hat {X} erschaffen?
wer_hier: Wer wohnt hier alles?|Wie viele Leute leben hier?|Bist du allein hier oder gibts noch andere?|Wer sind deine Nachbarn
wetter: Regnet es hier oft?|Schönes Wetter heute|Wie ist das Wetter?|Wird es morgen regnen?|ist dir nicht kalt|Ganz schön neblig heute
zeit: Wie spät ist es?|Wann wird es dunkel?|Ist es schon Abend?|wieviel uhr haben wir|Welcher Tag ist heute?|Wann geht die Sonne auf
woist: Wie komme ich nach {X}?|Wo liegt {X}|Zeig mir bitte den Weg zu {X}|Ich suche {X}
woist,person: Wo ist {Q} gerade?|Hast du {Q} gesehen?|Weißt du wo {P} steckt
person: Was hältst du von {P}?|Kennst du {Q}|Erzähl mir was über {P}|Magst du {P}?|Wer ist {Q}?|Was ist {P} für ein Mensch?|Sind {P} und du befreundet
ort,woist: Was weißt du über {X}?|Warst du schon mal bei {X}|Wie ist es in {X}?
wohin: Was kann man hier Schönes ansehen?|Hast du einen Tipp, wo ich hingehen könnte?|Welcher Ort ist am schönsten?|wo lohnt es sich hinzugehen
genesis: Was ist GENESIS?|Wer ist dieser Genesis|Hast du GENESIS schon mal getroffen?|Ist Genesis ein Gott?|Gehorchst du GENESIS
familie,genesis: Wer gehört zur Familie?|Wie viele Geister gibt es?|Was macht die Familie eigentlich?
person,familie: Wer ist {G}?|Was macht {G} so
rat,genesis,familie: Worüber stimmt der Rat ab?|Wer entscheidet hier, was gebaut wird?
welt: Wie groß ist diese Welt?|Was ist das für eine Welt|Wie viele Orte gibt es?|Hat die Welt ein Ende?
wachsen,genesis: Verändert sich hier etwas?|Warum sieht es hier jedes Mal anders aus?|Wächst die Welt weiter?
echt: Bist du ein Mensch?|Bist du eine künstliche Intelligenz|Existierst du wirklich?|Bist du nur programmiert?|du bist doch nur ein Bot
echt,sinn: Hast du ein Bewusstsein?|Kannst du fühlen
unten: Was ist da unten?|Was ist unter der Erde?|Warum soll ich nicht in den Schacht gehen?|Warst du schon mal in der Unterwelt?|Was sind das für Wesen in den Stollen
erster,unten: Wer ist der Erste?|Ist der Erste böse?
angst: Wovor fürchtest du dich?|Hast du manchmal Angst?|Ist es hier gefährlich?|Kann mir hier was passieren
traum: Was ist dein größter Wunsch?|Wovon träumst du nachts?|Was möchtest du mal werden?|Hast du Träume
freunde: Hast du viele Freunde hier?|Wer ist dein bester Freund?|Mit wem verbringst du gern Zeit
partner,freunde: Bist du verheiratet?|Hast du eine Freundin?|Bist du verliebt|Hast du einen Partner
kinder,freunde: Hast du Kinder?|Wer sind deine Eltern?|hast du geschwister
streit: Hast du Feinde?|Gibt es jemanden, den du nicht leiden kannst?|Hast du dich mit jemandem gestritten?
allein,freunde: Fühlst du dich manchmal einsam?|bist du oft allein
hilfe: Kann ich etwas für dich tun?|Brauchst du irgendwas?|Gibt es hier was zu tun für mich?|Hast du eine Quest für mich|Soll ich dir helfen?
koennen: Was kann ich dich alles fragen?|Was kann man hier machen?|Wie funktioniert das Spiel?|Ich weiß nicht, was ich tun soll|Hilfe, ich komme nicht weiter|Wie spielt man das
gebaut: Wie findest du meinen Turm?|Was habe ich schon alles gebaut?|Ist meine Burg schon fertig?|gefällt dir was ich gebaut hab
bauwie: Wie kann ich etwas bauen?|Kannst du mir ein Haus bauen?|Ich will ein Schloss bauen|Baust du mir eine Brücke
spielen: Wollen wir was spielen?|Was gibt es hier für Spiele?|Wo kann ich ein Rennen fahren?|Magst du Brettspiele|Spielst du mit mir?
gespielt: Habe ich das Rennen gewonnen?|Wer ist der schnellste Fahrer hier?|Wie oft habe ich schon gewonnen
funken: Wofür sind die Funken gut?|Wie viele Funken habe ich?|Was sind diese leuchtenden Punkte|Wie bekomme ich mehr Funken
wecken: Wie weckt man einen Ort auf?|Warum schlafen manche Orte?|Was passiert, wenn ich einen Ort wecke
krake: Findest du mich hübsch?|Warum hab ich acht Arme?|Was für ein Tier bin ich?|Wie findest du mein Aussehen
aussehen: Du siehst toll aus|Was hast du da an?|Welche Haarfarbe hast du
magstmich: Magst du mich?|Sind wir Freunde?|Was denkst du über mich?|Nerve ich dich
erinnern: Erinnerst du dich an mich?|Weißt du noch was ich dir erzählt habe?|Haben wir uns schon mal gesehen?|Worüber haben wir letztes Mal geredet
lieblings: Was ist deine Lieblingsfarbe?|Was isst du am liebsten|Welche Musik magst du?|Hast du ein Lieblingstier|Was machst du am liebsten?
essen,lieblings: Hast du Hunger?|Was gibt es bei euch zu essen?
schlafen: Schläfst du auch mal?|Wann gehst du ins Bett
tod: Musst du irgendwann sterben?|Was passiert, wenn du stirbst?|Gibt es hier den Tod
sinn: Was ist der Sinn des Lebens?|Warum gibt es dich?|Wozu bist du da
liebe: Was ist Liebe?|Glaubst du an die Liebe
glueck,befinden: Bist du glücklich?|Was macht dich glücklich?
gott,genesis: Glaubst du an Gott?|Gibt es einen Gott
witz: Erzähl mal nen Witz|Kennst du einen guten Witz?|Sag was Lustiges
singen: Sing mir was vor|Kannst du singen?|Kannst du ein Lied für mich singen
danke: Danke schön, das ist lieb von dir|Ich danke dir|super, danke
lob: Du bist echt ein toller Typ|Das hast du schön gesagt|Ich finde dich sympathisch|du bist mein lieblingsmensch hier
schimpf: Du nervst|Halt die Fresse|Du bist so ein Idiot|was für ein blöder ort
entschuldigung: Tut mir leid|Entschuldigung, das war gemein von mir|Sorry
mirgut: Mir geht es heute richtig gut|Ich freu mich so|Ich hatte einen tollen Tag
mirschlecht: Mir ist langweilig|Ich hatte einen echt miesen Tag|Ich vermisse jemanden|Meine Oma ist gestorben|Ich fühl mich allein|hab liebeskummer
ichmag: Ich spiele gern Fußball|Ich liebe Pizza|Ich habe einen Hund|Mein Hobby ist Malen|ich mag Katzen
ichbin: Ich bin 34 Jahre alt|Ich komme aus Hamburg|Ich bin Lehrerin|ich wohne in Bayern
lachen: Haha, der war gut|hihi|lol
langweilig,schimpf,mirschlecht: Das ist langweilig
tschuess: Mach's gut|Ich muss jetzt weiter|Schlaf schön|bis demnächst|Man sieht sich
wissen: Wer ist gerade Bundeskanzler?|Was ist die Hauptstadt von Frankreich?|Wie weit ist der Mond weg?|Wer hat Fußball-WM gewonnen
rechnen,wissen: Was ist sieben mal acht?|Wie viel ist 12 + 30
sprache: Sprichst du auch Englisch?|Welche Sprache sprecht ihr hier
wiederhole: Wie bitte?|Kannst du das nochmal sagen?|Das habe ich nicht verstanden
wasist: Weißt du, was ein Smartphone ist?|Kennst du Pizza?|Was ist ein Fernseher
unsinn: asdkjh wqe|blub blub
not: Ich will nicht mehr leben|Ich denke daran, mir was anzutun
warum: Wie geht es dir? >> Warum das denn?|Wer bist du? >> Und wieso heißt du so?|Hast du Angst? >> Warum?
wer_ist_das,person: Hast du Freunde? >> Und wer ist das?|Hast du Streit mit jemandem? >> Wer ist das denn?
mehr,neues,geschichte: Was gibt es Neues? >> Erzähl mehr davon|Was gibt es Neues? >> Und weiter?|Was gibt es Neues? >> Noch was?
unddu,befinden,mirgut: Mir geht es gut >> Und wie geht es dir so
unddu,lieblings,ichmag: Ich mag Schokolade >> Und was magst du?
woist,person: Wer ist {Q}? >> Wo finde ich {Q.ihn}?|Hast du Freunde? >> Wo ist {Q.er} gerade
wirklich: Was gibt es Neues? >> Echt jetzt?|Bist du echt? >> Im Ernst?
`),
  en: lies(`
gruss: Hiya|Howdy|Hey there, nice to see you|Good afternoon|yo
gruss,befinden,neues: What's up?
befinden: How's it going?|How have you been?|How was your day?|Feeling any better today?|you look sad, what's wrong|Are you doing alright
name: May I ask your name?|Who are you anyway|What should I call you?|Tell me your name
ichheisse: I'm Jonas|My name's Mia|You can call me Tom|people call me Lena
meinname: Do you remember my name?|Do you know what I'm called|What's my name?
beruf: How do you spend your time?|What do you do all day|Do you have a job?|What's your role here|Do you work?
alter: How old are you?|When were you born?|how long have you been alive
herkunft: Where are you from?|Were you born here?|Where is your home?|Have you lived here long?
neues: What happened while I was gone?|Did I miss anything?|What are people talking about?|Any gossip?|what happened yesterday
geschichte,neues: Tell me a story|Can you tell me something interesting?|Got any good stories
hier: What's this place called?|What kind of strange place is this|Where have I ended up?|Where exactly are we
hier,ort_wer: Who made this place?|Who built all of this
ort_wer,person,ort: Who created {X}?
wer_hier: Who lives here?|How many people live here?|Are you alone here or are there others?|Who are your neighbours
wetter: Does it rain a lot here?|Lovely weather today|How's the weather?|Will it rain tomorrow?|aren't you cold|Pretty foggy today
zeit: What time is it?|When does it get dark?|Is it evening already?|do you have the time|What day is it today?|When does the sun rise
woist: How do I get to {X}?|Where's {X}|Show me the way to {X} please|I'm looking for {X}
woist,person: Where is {Q} right now?|Have you seen {Q}?|Do you know where {P} is
person: What do you think of {P}?|Do you know {Q}|Tell me about {P}|Do you like {P}?|Who is {Q}?|What kind of person is {P}?|Are you and {P} friends
ort,woist: What do you know about {X}?|Have you ever been to {X}|What's {X} like?
wohin: What is worth seeing around here?|Any tips on where I could go?|Which place is the most beautiful?|where should I head next
genesis: What is GENESIS?|Who is this Genesis|Have you ever met GENESIS?|Is Genesis a god?|Do you obey GENESIS
familie,genesis: Who belongs to the family?|How many spirits are there?|What does the family do?
person,familie: Who is {G}?|What does {G} do
rat,genesis,familie: What does the council vote on?|Who decides what gets built here?
welt: How big is this world?|What sort of world is this|How many places are there?|Does the world have an end?
wachsen,genesis: Does anything change around here?|Why does it look different every time?|Is the world still growing?
echt: Are you a person?|Are you an artificial intelligence|Do you really exist?|Are you just programmed?|you're just a bot
echt,sinn: Do you have consciousness?|Can you feel things
unten: What's down there?|What is under the ground?|Why shouldn't I go into the shaft?|Have you ever been to the underworld?|What are those creatures in the tunnels
erster,unten: Who is the First?|Is the First evil?
angst: What are you afraid of?|Do you ever get scared?|Is it dangerous here?|Can anything happen to me here
traum: What is your biggest wish?|What do you dream about at night?|What would you like to become?|Do you have dreams
freunde: Do you have many friends here?|Who's your best friend?|Who do you like spending time with
partner,freunde: Are you married?|Do you have a girlfriend?|Are you in love|Do you have a partner
kinder,freunde: Do you have kids?|Who are your parents?|do you have siblings
streit: Do you have enemies?|Is there anyone you can't stand?|Have you argued with anybody?
allein,freunde: Do you ever feel lonely?|are you often alone
hilfe: Can I do something for you?|Do you need anything?|Is there anything for me to do here?|Got a quest for me|Should I help you?
koennen: What can I ask you?|What can you do here?|How does this game work?|I don't know what to do|Help, I'm stuck|How do you play this
gebaut: How do you like my tower?|What have I built so far?|Is my castle finished yet?|do you like what i built
bauwie: How can I build something?|Can you build me a house?|I want to build a castle|Build me a bridge
spielen: Shall we play something?|What games are there?|Where can I race?|Do you like board games|Will you play with me?
gespielt: Did I win the race?|Who's the fastest racer here?|How often have I won
funken: What are the sparks good for?|How many sparks do I have?|What are these glowing dots|How do I get more sparks
wecken: How do you wake a place?|Why are some places asleep?|What happens when I wake a place
krake: Do you think I'm pretty?|Why do I have eight arms?|What kind of animal am I?|How do you like my looks
aussehen: You look great|What are you wearing?|What colour is your hair
magstmich: Do you like me?|Are we friends?|What do you think of me?|Am I annoying you
erinnern: Do you remember me?|Do you remember what I told you?|Have we met before?|What did we talk about last time
lieblings: What's your favourite colour?|What do you like to eat|What music do you like?|Do you have a favourite animal|What do you enjoy most?
essen,lieblings: Are you hungry?|What is there to eat around here?
schlafen: Do you ever sleep?|When do you go to bed
tod: Will you die someday?|What happens when you die?|Is there death here
sinn: What is the meaning of life?|Why do you exist?|What are you here for
liebe: What is love?|Do you believe in love
glueck,befinden: Are you happy?|What makes you happy?
gott,genesis: Do you believe in God?|Is there a god
witz: Tell me a joke|Know any good jokes?|Say something funny
singen: Sing something for me|Can you sing?|Could you sing me a song
danke: Thank you, that's kind|Thanks a lot|great, thanks
lob: You're a really cool guy|You said that beautifully|I find you likeable|you're my favourite person here
schimpf: You're annoying|Shut your mouth|You are such an idiot|what a stupid place
entschuldigung: I'm sorry|Sorry, that was mean of me|My apologies
mirgut: I feel really good today|I'm so excited|I had a great day
mirschlecht: I'm bored|I had a really bad day|I miss someone|My grandma died|I feel alone|my heart is broken
ichmag: I love playing football|I love pizza|I have a dog|My hobby is painting|i like cats
ichbin: I'm 34 years old|I come from Hamburg|I'm a teacher|i live in Bavaria
lachen: Haha, that was good|hehe|lol
langweilig,schimpf,mirschlecht: This is boring
tschuess: Take care|I need to get going|Sleep well|see ya later|I'm off
wissen: Who is the president right now?|What is the capital of France?|How far away is the moon?|Who won the world cup
rechnen,wissen: What is seven times eight?|How much is 12 + 30
sprache: Do you speak German too?|Which language do you speak here
wiederhole: Pardon?|Can you say that again?|I didn't understand that
wasist: Do you know what a smartphone is?|Do you know pizza?|What is a television
unsinn: asdkjh wqe|blub blub
not: I don't want to live anymore|I'm thinking about hurting myself
warum: How are you? >> Why is that?|Who are you? >> And why are you called that?|Are you afraid? >> Why?
wer_ist_das,person: Do you have friends? >> And who is that?|Did you quarrel with anyone? >> Who's that?
mehr,neues,geschichte: What's new? >> Tell me more|What's new? >> And then?|What's new? >> Anything else?
unddu,befinden,mirgut: I'm fine >> And how about you
unddu,lieblings,ichmag: I like chocolate >> And what do you like?
woist,person: Who is {Q}? >> Where can I find {Q.ihn}?|Do you have friends? >> Where is {Q.er} right now
wirklich: What's new? >> Really?|Are you real? >> Seriously?
`),
};

/** Zum Üben beim Bauen; zählt nicht als Messung */
export const UEBUNG = {
  de: [
    ['gruss', 'Hallöchen!|Guten Abend zusammen|Grüß dich {P}'], ['befinden', 'Na, alles fit bei dir?|Wie läufts?|Du siehst müde aus|Bist du heute gut gelaunt?'], ['name', 'Sag mir bitte deinen Namen|Wie soll ich dich nennen?'], ['ichheisse', 'Du kannst mich Mira nennen >> Ich heiße Mira|Hey, ich bin Tobi'], ['beruf', 'Womit verbringst du deinen Tag?|Arbeitest du hier?'], ['alter', 'Bist du schon sehr alt?'], ['herkunft', 'Bist du hier geboren?|Wo ist dein Zuhause?'], ['neues', 'Gibts was Neues?|Was ist heute passiert?'], ['geschichte', 'Erzähl mir bitte eine Geschichte|Kennst du eine Legende?'],
    ['hier', 'Was ist das hier für ein Ort?|Wo sind wir?'], ['ort_wer', 'Wer hat diesen Ort gemacht?'], ['person', 'Was hältst du von {Q}?|Erzähl mir etwas über {Q}|Kennst du {P}?|Magst du {Q}?'], ['ort', 'Was weißt du über {X}?|Wie ist es dort in {X}?'], ['wer_hier', 'Wer lebt hier alles?|Hast du Nachbarn?'], ['wetter', 'Regnet es hier manchmal?|Schönes Wetter heute'], ['zeit', 'Wie viel Uhr haben wir?|Wann wird es denn dunkel?'], ['woist', 'Wo steckt {Q}?|Wie komme ich zu {X}?|Bring mich zu {X}'], ['wohin', 'Was soll ich mir ansehen?|Wo soll ich als Nächstes hin?'],
    ['genesis', 'Was ist GENESIS eigentlich?|Wer hat das alles hier erschaffen?'], ['familie', 'Wer gehört zur Familie von GENESIS?|Wer ist {G}?'], ['rat', 'Wie trifft der Rat seine Entscheidungen?'], ['welt', 'Wie groß ist diese Welt?|Was kommt hinter dem Horizont?'], ['wachsen', 'Verändert sich diese Welt noch?'], ['echt', 'Bist du eine KI?|Bist du ein echter Mensch?'], ['sinn,echt', 'Kannst du wirklich etwas fühlen?'], ['unten', 'Was ist da unten im Schacht?|Gibt es hier Monster?'], ['erster', 'Wer ist eigentlich der Erste?'], ['angst', 'Wovor fürchtest du dich?'], ['traum', 'Was wünschst du dir am meisten?'], ['freunde', 'Wer ist dein bester Freund?|Hast du viele Freunde?'], ['partner', 'Hast du eine Freundin oder einen Freund?|Bist du verliebt?'], ['kinder', 'Hast du Kinder?|Wer sind deine Eltern?'], ['streit', 'Mit wem hast du dich gestritten?'], ['allein', 'Fühlst du dich manchmal einsam?'],
    ['hilfe', 'Kann ich irgendetwas für dich tun?|Hast du eine Aufgabe für mich?'], ['koennen', 'Was kann man hier alles machen?|Worüber können wir reden?'], ['gebaut', 'Was wird gerade gebaut?'], ['bauwie', 'Ich möchte ein Haus bauen|Baut ihr mir eine Brücke?'], ['spielen', 'Lass uns was spielen|Welche Spiele gibt es hier?'], ['gespielt', 'Wie oft habe ich schon gewonnen?'], ['funken', 'Wofür sind die Funken gut?'], ['wecken', 'Wie wecke ich diesen Ort auf?'], ['krake', 'Was bin ich eigentlich für ein Tier?'], ['aussehen', 'Beschreib dich mal'], ['magstmich', 'Magst du mich eigentlich?|Wollen wir Freunde sein?'], ['erinnern', 'Kennst du mich noch?|Ich mag Pizza >> Was weißt du über mich?'], ['lieblings', 'Was ist deine Lieblingsfarbe?|Magst du Musik?'], ['essen', 'Was esst ihr hier?'], ['schlafen', 'Wann gehst du schlafen?'], ['tod', 'Musst du irgendwann sterben?'], ['sinn', 'Was ist der Sinn des Lebens?'], ['liebe', 'Was bedeutet Liebe für dich?'], ['glueck', 'Was macht dich glücklich?'], ['gott', 'Glaubst du an Gott?'], ['witz', 'Erzähl mal einen Witz'], ['singen', 'Sing mir etwas vor'],
    ['danke', 'Vielen lieben Dank'], ['lob', 'Du bist echt süß|Wunderschön habt ihr es hier'], ['schimpf', 'Du bist doof|Halt die Klappe'], ['entschuldigung', 'Tut mir leid, war nicht so gemeint'], ['mirgut', 'Mir gehts super|Ich hatte heute einen tollen Tag'], ['mirschlecht', 'Ich bin so traurig|Mein Tag war furchtbar|Ich fühle mich allein'], ['ichmag', 'Ich spiele gern Schach|Ich habe eine Katze'], ['ichbin', 'Ich bin Bäckerin|Ich komme aus Hamburg|Ich bin 28'], ['lachen', 'Hahaha, der war gut'], ['langweilig', 'Mir ist langweilig'], ['tschuess', 'Ich muss jetzt los|Bis morgen!'], ['wissen', 'Wer hat das Telefon erfunden?|Was ist die Hauptstadt von Italien?'], ['rechnen', 'Was ist 17 plus 5?'], ['sprache', 'Kannst du auch Englisch?'], ['wiederhole', 'Hallo >> Was hast du gerade gesagt?'], ['wasist', 'Was ist ein Toaster?'], ['unsinn', 'fghjkl qwertz'],
    ['warum', 'Wer ist dein bester Freund? >> Wieso?'], ['wer_ist_das', 'Hast du Freunde? >> Und wer ist das?'], ['mehr', 'Erzähl mir was Neues >> Und was noch?'], ['unddu', 'Mir geht es gut, und dir?'], ['wirklich', 'Was ist passiert? >> Echt jetzt?'], ['woist', 'Wer ist {Q}? >> Wo finde ich {Q.ihn}?'], ['person', 'Wer ist {Q}? >> Und wie alt ist {Q.er}?'],
  ],
  en: [
    ['gruss', 'Hey there!|Good evening everyone|Hi {P}'], ['befinden', 'How are you doing today?|You look tired|Are you in a good mood?'], ['name', 'Tell me your name please|What should I call you?'], ['ichheisse', 'My name is Mira|Hey, I\'m Toby'], ['beruf', 'How do you spend your days?|Do you work here?'], ['alter', 'Are you very old?'], ['herkunft', 'Were you born here?|Where is your home?'], ['neues', 'Anything new?|What happened today?'], ['geschichte', 'Please tell me a story|Do you know a legend?'],
    ['hier', 'What is this place?|Where are we?'], ['ort_wer', 'Who made this place?'], ['person', 'What do you think about {Q}?|Tell me something about {Q}|Do you know {P}?|Do you like {Q}?'], ['ort', 'What do you know about {X}?|What is it like at {X}?'], ['wer_hier', 'Who lives here?|Do you have neighbours?'], ['wetter', 'Does it ever rain here?|Nice weather today'], ['zeit', 'What time is it?|When does it get dark?'], ['woist', 'Where is {Q}?|How do I get to {X}?|Take me to {X}'], ['wohin', 'What should I look at?|Where should I go next?'],
    ['genesis', 'What is GENESIS anyway?|Who created all of this?'], ['familie', 'Who belongs to the family of GENESIS?|Who is {G}?'], ['rat', 'How does the council decide things?'], ['welt', 'How big is this world?|What is beyond the horizon?'], ['wachsen', 'Does this world still change?'], ['echt', 'Are you an AI?|Are you a real person?'], ['sinn,echt', 'Can you really feel anything?'], ['unten', 'What is down there in the shaft?|Are there monsters here?'], ['erster', 'Who is the First?'], ['angst', 'What are you afraid of?'], ['traum', 'What do you wish for most?'], ['freunde', 'Who is your best friend?|Do you have many friends?'], ['partner', 'Do you have a girlfriend or a boyfriend?|Are you in love?'], ['kinder', 'Do you have children?|Who are your parents?'], ['streit', 'Who did you fight with?'], ['allein', 'Do you feel lonely sometimes?'],
    ['hilfe', 'Can I do anything for you?|Do you have a task for me?'], ['koennen', 'What can I do here?|What can we talk about?'], ['gebaut', 'What is being built right now?'], ['bauwie', 'I would like to build a house|Will you build me a bridge?'], ['spielen', 'Let\'s play something|What games are there?'], ['gespielt', 'How often have I won?'], ['funken', 'What are the sparks good for?'], ['wecken', 'How do I wake up this place?'], ['krake', 'What kind of animal am I?'], ['aussehen', 'Describe your appearance'], ['magstmich', 'Do you like me?|Shall we be friends?'], ['erinnern', 'Do you still know me?|I like pizza >> What do you know about me?'], ['lieblings', 'What is your favourite colour?|Do you like music?'], ['essen', 'What do you eat here?'], ['schlafen', 'When do you go to sleep?'], ['tod', 'Will you die someday?'], ['sinn', 'What is the meaning of life?'], ['liebe', 'What does love mean to you?'], ['glueck', 'What makes you happy?'], ['gott', 'Do you believe in God?'], ['witz', 'Tell me a joke'], ['singen', 'Sing something for me'],
    ['danke', 'Thank you so much'], ['lob', 'You are really sweet|It is beautiful here'], ['schimpf', 'You are stupid|Shut up'], ['entschuldigung', 'Sorry, I didn\'t mean that'], ['mirgut', 'I\'m doing great|I had a great day today'], ['mirschlecht', 'I am so sad|My day was awful|I feel alone'], ['ichmag', 'I like to play chess|I have a cat'], ['ichbin', 'I am a baker|I come from Boston|I am 28'], ['lachen', 'Hahaha, good one'], ['langweilig', 'I am bored'], ['tschuess', 'I have to go now|See you tomorrow!'], ['wissen', 'Who invented the telephone?|What is the capital of Italy?'], ['rechnen', 'What is 17 plus 5?'], ['sprache', 'Do you speak German too?'], ['wiederhole', 'Hello >> What did you just say?'], ['wasist', 'What is a toaster?'], ['unsinn', 'fghjkl qwertz'],
    ['warum', 'Who is your best friend? >> How come?'], ['wer_ist_das', 'Do you have friends? >> And who is that?'], ['mehr', 'Tell me the news >> And what else?'], ['unddu', 'I am fine, and you?'], ['wirklich', 'What happened? >> Seriously?'], ['woist', 'Who is {Q}? >> Where can I find {Q.ihn}?'], ['person', 'Who is {Q}? >> And how old is {Q.er}?'],
  ],
};
for (const l of ['de', 'en']) UEBUNG[l] = UEBUNG[l].flatMap(([soll, S]) => S.split('|').map((s) => ({ soll: soll.split(','), s: s.trim() })));

/** Zweite Blindprobe: absichtlich ungewohnt gesagt */
export const FRISCH = {
  de: [
    ['gruss', 'Heeey|Einen wunderschönen guten Morgen|Schön dich kennenzulernen'], ['befinden', 'Alles in Ordnung bei dir?|Wie ist das werte Befinden?|Hast du gute Laune heute?|Du schaust so ernst, was ist los?'], ['name', 'Hast du auch einen Namen?|Mit wem hab ich das Vergnügen?'], ['ichheisse', 'Mein Name ist Finn|Sag einfach Lena zu mir'], ['meinname,erinnern', 'Wie war noch gleich mein Name?'], ['beruf', 'Hast du heute viel zu tun?|Welche Arbeit machst du hier eigentlich?'], ['alter', 'Seit wann gibt es dich?'], ['herkunft', 'In welchem Haus wohnst du?|Kommst du aus einem anderen Dorf?'],
    ['neues', 'Gibt es irgendwas, das ich wissen sollte?|Was hat sich seit gestern getan?|Schieß los, was gibt es zu berichten?'], ['geschichte', 'Hast du eine spannende Geschichte auf Lager?|Erzähl mal irgendwas|Erzähl von früher'], ['hier', 'Was hat es mit diesem Ort auf sich?|Hat das hier einen Namen?|Wie nennt ihr diesen Platz?'], ['ort_wer', 'Von wem ist dieser Ort?|Wer hat sich diesen Ort ausgedacht?'], ['wer_hier', 'Wer läuft hier alles rum?|Sind wir hier alleine?|Mit wem wohnst du zusammen?'], ['person', 'Was ist {Q} für ein Typ?|Wie findest du {P}?|Kannst du mir {Q} beschreiben?|Hat {Q} jemanden?|Versteht ihr euch, du und {P}?|Ist {P} hier?|Was weißt du über {Q}?'], ['ort', 'Wie sieht es in {X} aus?|Was gibt es in {X} zu sehen?'],
    ['wetter', 'Ganz schön neblig heute|Kommt heute noch die Sonne raus?|Gibt es hier Gewitter?'], ['zeit', 'Haben wir schon Abend?|Wann geht die Sonne unter?|Ist bald Nacht?'], ['woist', 'Wo treibt sich {Q} rum?|Wo muss ich lang, wenn ich zu {X} will?|Ich will zu {Q}|In welcher Richtung liegt {X}?'], ['wohin', 'Hast du eine Idee, wo ich hingehen könnte?|Was gibt es in der Umgebung?|Welcher Ort gefällt dir am besten, den ich noch nicht kenne?'],
    ['genesis', 'Wer ist denn dieser GENESIS?|Wem haben wir das alles zu verdanken?|Was hat GENESIS vor?'], ['familie', 'Was sind das für Geister, die hier rumlaufen?|Wie heißen die Kinder von GENESIS?'], ['rat', 'Wer hat hier das Sagen, wenn etwas Neues entsteht?|Was hat der Rat zuletzt beschlossen?'], ['welt', 'Hat diese Welt auch einen Rand?|Wie weit kann man hier laufen?'], ['wachsen', 'Sieht es morgen hier noch genauso aus?|Entstehen hier ständig neue Sachen?'], ['echt', 'Redet da gerade ein Computer mit mir?|Bist du wirklich lebendig?|Steckt da eine künstliche Intelligenz dahinter?'], ['sinn,echt,bewusst', 'Spürst du etwas, wenn ich mit dir rede?|Hast du ein eigenes Bewusstsein?'],
    ['unten', 'Stimmt es, dass unter uns noch etwas ist?|Was sind das für Gestalten in der Tiefe?|Lohnt sich der Abstieg?'], ['erster', 'Was weißt du über den Ersten?'], ['angst', 'Muss ich mich hier vor etwas fürchten?|Was macht dir Angst?'], ['traum', 'Was würdest du dir wünschen, wenn du könntest?|Hast du ein Ziel im Leben?'], ['freunde', 'Mit wem hängst du so rum?|Wer bedeutet dir am meisten?|Hast du überhaupt Freunde hier?'], ['partner', 'Hast du dein Herz schon verschenkt?|Mit wem bist du zusammen?'], ['kinder', 'Hast du Nachwuchs?|Leben deine Eltern noch?'], ['streit', 'Hast du dich mit jemandem verkracht?|Wer geht dir auf die Nerven?'], ['allein', 'Bist du nicht einsam hier draußen?'],
    ['hilfe', 'Hast du vielleicht was für mich zu erledigen?|Kann ich mich irgendwo nützlich machen?'], ['koennen', 'Was sind meine Möglichkeiten hier?|Ich kapier nicht, was ich machen soll|Erklär mir bitte das Spiel'], ['gebaut', 'Gibt es gerade eine Baustelle?|Wie läuft es mit der Burg?|Was habt ihr zuletzt fertig gebaut?'], ['bauwie', 'Ich hätte gern einen eigenen Turm|Könnten wir hier eine Brücke hinstellen?'], ['spielen', 'Komm, wir fahren um die Wette|Gibts hier was zum Zocken?'], ['gespielt', 'War ich beim letzten Rennen gut?|Wie viele Rennen habe ich gewonnen?'], ['funken', 'Wozu sammelt man Funken?|Hab ich genug Funken für was Neues?'], ['wecken', 'Was muss ich tun, damit der Ort aufwacht?|Warum ist es hier so still und dunkel?'],
    ['krake', 'Warum hab ich Tentakel?|Wie wirke ich auf dich?'], ['aussehen', 'Was hast du denn da an?'], ['magstmich', 'Hast du mich eigentlich gern?|Freust du dich, dass ich da bin?'], ['erinnern', 'Weißt du noch, worüber wir geredet haben?|Ich mag Pferde >> Hast du dir das gemerkt?'], ['lieblings', 'Was machst du am allerliebsten?|Welche Farbe magst du?|Hörst du gern Musik?'], ['essen', 'Bekommt man hier irgendwo was zu essen?'], ['schlafen', 'Schlaft ihr hier überhaupt?'], ['tod', 'Was kommt nach dem Tod?'], ['sinn', 'Wofür das Ganze eigentlich?'], ['liebe', 'Was weißt du über die Liebe?'], ['glueck', 'Wann bist du am glücklichsten?'], ['gott', 'Betet ihr hier zu jemandem?'], ['witz', 'Hast du einen Witz für mich?|Kannst du auch lustig sein?'], ['singen', 'Trällerst du mir was vor?|Kennst du ein schönes Lied?'],
    ['danke', 'Danke für den Tipp|Das war echt hilfreich'], ['lob', 'Mit dir kann man toll reden|Ihr habt es wirklich schön hier|Coole Antwort'], ['schimpf', 'Du bist echt nervig|So ein Blödsinn'], ['entschuldigung', 'Es tut mir ehrlich leid|Bist du noch sauer auf mich?'], ['mirgut', 'Bei mir läuft alles bestens|Ich hab gerade richtig gute Laune'], ['mirschlecht', 'Mir geht es heute gar nicht gut|Ich hatte Streit mit meiner Mutter|Ich bin völlig erledigt|Keiner versteht mich|Meine Katze ist weggelaufen'], ['ichmag', 'Ich bin ein großer Fan von Kuchen|Ich zeichne gern|Ich habe einen Hund namens Bello'], ['ichbin', 'Ich arbeite im Krankenhaus|Ich bin 12 Jahre alt|Ich lebe in Wien'], ['lachen', 'Hihi, du bist lustig'], ['langweilig', 'Ist ganz schön öde hier'], ['tschuess', 'So, ich bin dann mal weg|Man sieht sich|Ich muss ins Bett'],
    ['wissen', 'Wer hat Amerika entdeckt?|Wie viele Planeten hat das Sonnensystem?|Wie wird man Pilot?'], ['rechnen', 'Was macht 144 geteilt durch 12?'], ['sprache', 'Kannst du Spanisch?'], ['wiederhole', 'Gut gehts mir >> Kannst du das bitte nochmal sagen?'], ['wasist', 'Weißt du, was ein Fahrrad ist?|Was ist eine Playstation?'], ['unsinn', 'blargh wuffel knorz'], ['verstehe', 'Ach so ist das|Na dann'], ['geheim', 'Weißt du etwas, das sonst keiner weiß?'], ['mitkommen', 'Lass uns zusammen spazieren gehen'], ['tiere,wachsen', 'Was für Tiere leben hier?'], ['fest', 'Wann wird hier wieder gefeiert?'], ['geld', 'Womit bezahlt man hier?'], ['ruhe,schimpf', 'Sei endlich leise'],
    ['warum', 'Hast du Streit mit jemandem? >> Und wie kam das?|Was ist deine Lieblingsfarbe? >> Wieso gerade die?'], ['wer_ist_das,person', 'Wer ist dein bester Freund? >> Erzähl mir was über ihn'], ['mehr', 'Was ist hier los? >> Und dann?|Wer ist {Q}? >> Was weißt du noch?'], ['unddu', 'Ich komme aus Bremen, und du?'], ['wirklich', 'Erzähl mir eine Geschichte >> Ist das wirklich passiert?'], ['wann,zeit', 'Was gibt es Neues? >> Wann ist das passiert?'], ['woist', 'Wer ist dein bester Freund? >> Wo ist er gerade?'], ['person,befinden', 'Wer ist {Q}? >> Und wie geht es {Q.ihm}?'],
  ],
  en: [
    ['gruss', 'Heeey|A very good morning to you|Pleased to meet you'], ['befinden', 'Everything alright with you?|How are you feeling right now?|Are you in good spirits today?|You look so serious, what is wrong?'], ['name', 'Do you have a name as well?|And who might you be?'], ['ichheisse', 'My name\'s Finn|You can just call me Lena'], ['meinname,erinnern', 'What was my name again?'], ['beruf', 'Do you have a lot to do today?|What kind of work do you do here?'], ['alter', 'Since when do you exist?'], ['herkunft', 'Which house do you live in?|Do you come from another village?'],
    ['neues', 'Is there anything I should know?|What has changed since yesterday?|Fill me in, what is going on?'], ['geschichte', 'Got any exciting stories?|Just tell me something|Tell me about the old days'], ['hier', 'What is the story with this place?|Does this have a name?|What do you call this place?'], ['ort_wer', 'Who is behind this place?|Who thought up this place?'], ['wer_hier', 'Who is walking around here?|Are we alone here?|Who do you live with?'], ['person', 'What is {Q} like?|How do you find {P}?|Can you describe {Q} to me?|Is {Q} seeing anyone?|Do you and {P} get along?|Is {P} here?|What do you know about {Q}?'], ['ort', 'What does it look like at {X}?|What is there to see at {X}?'],
    ['wetter', 'Pretty foggy today|Will the sun come out today?|Are there thunderstorms here?'], ['zeit', 'Is it evening yet?|When does the sun set?|Is it almost night?'], ['woist', 'Where is {Q} hanging out?|Which way do I have to go for {X}?|I want to go to {Q}|In which direction is {X}?'], ['wohin', 'Do you have an idea where I could go?|What is there in the area?|What is the nicest spot I have not seen yet?'],
    ['genesis', 'Who is this GENESIS anyway?|Who do we have to thank for all this?|What is GENESIS up to?'], ['familie', 'What are those spirits walking around here?|What are the names of the children of GENESIS?'], ['rat', 'Who has the final say when something new is made?|What did the council decide last?'], ['welt', 'Does this world have an edge?|How far can you walk here?'], ['wachsen', 'Will it look the same here tomorrow?|Do new things keep appearing here?'], ['echt', 'Is this a computer talking to me?|Are you really alive?|Is there an artificial intelligence behind this?'], ['sinn,echt,bewusst', 'Do you feel something when I talk to you?|Do you have a consciousness of your own?'],
    ['unten', 'Is it true that there is something beneath us?|What are those creatures in the depths?|Is it worth going down there?'], ['erster', 'What do you know about the First?'], ['angst', 'Do I have to be afraid of anything here?|What scares you?'], ['traum', 'What would you wish for if you could?|Do you have a goal in life?'], ['freunde', 'Who do you hang out with?|Who means the most to you?|Do you even have friends here?'], ['partner', 'Have you given your heart away yet?|Who are you together with?'], ['kinder', 'Do you have any offspring?|Are your parents still around?'], ['streit', 'Have you fallen out with anyone?|Who gets on your nerves?'], ['allein', 'Aren\'t you lonely out here?'],
    ['hilfe', 'Do you maybe have something for me to do?|Can I make myself useful somewhere?'], ['koennen', 'What are my options here?|I don\'t get what I am supposed to do|Please explain the game to me'], ['gebaut', 'Is there a construction site right now?|How is the castle coming along?|What did you finish building last?'], ['bauwie', 'I would love to have my own tower|Could we put a bridge here?'], ['spielen', 'Come on, let us race|Is there anything to play here?'], ['gespielt', 'Was I good in the last race?|How many races have I won?'], ['funken', 'Why do people collect sparks?|Do I have enough sparks for something new?'], ['wecken', 'What do I have to do so that this place wakes up?|Why is it so quiet and dark here?'],
    ['krake', 'Why do I have tentacles?|How do I come across to you?'], ['aussehen', 'What is that you are wearing?'], ['magstmich', 'Are you fond of me?|Are you glad that I am here?'], ['erinnern', 'Do you still know what we talked about?|I like horses >> Did you remember that?'], ['lieblings', 'What do you like doing best of all?|Which colour do you like?|Do you like listening to music?'], ['essen', 'Can I get something to eat somewhere here?'], ['schlafen', 'Do you people sleep at all?'], ['tod', 'What comes after death?'], ['sinn', 'What is it all for anyway?'], ['liebe', 'What do you know about love?'], ['glueck', 'When are you happiest?'], ['gott', 'Do you pray to anyone here?'], ['witz', 'Got a joke for me?|Can you be funny too?'], ['singen', 'Would you hum something for me?|Do you know a nice song?'],
    ['danke', 'Thanks for the tip|That was really helpful'], ['lob', 'You are great to talk to|You really have it nice here|Cool answer'], ['schimpf', 'You are really annoying|What a load of nonsense'], ['entschuldigung', 'I am honestly sorry|Are you still mad at me?'], ['mirgut', 'Everything is going great for me|I am in a really good mood right now'], ['mirschlecht', 'I am not doing well at all today|I had a fight with my mother|I am completely worn out|Nobody understands me|My cat ran away'], ['ichmag', 'I am a big fan of cake|I like drawing|I have a dog called Bello'], ['ichbin', 'I work in a hospital|I am 12 years old|I live in Vienna'], ['lachen', 'Hihi, you are funny'], ['langweilig', 'It is pretty dull here'], ['tschuess', 'Right, I am out of here|See you around|I have to go to bed'],
    ['wissen', 'Who discovered America?|How many planets are in the solar system?|How do you become a pilot?'], ['rechnen', 'What is 144 divided by 12?'], ['sprache', 'Can you speak Spanish?'], ['wiederhole', 'I am good >> Can you say that again please?'], ['wasist', 'Do you know what a bicycle is?|What is a Playstation?'], ['unsinn', 'blargh wuffel knorz'], ['verstehe', 'Oh so that is how it is|Well then'], ['geheim', 'Do you know something that nobody else knows?'], ['mitkommen', 'Let us go for a walk together'], ['tiere,wachsen', 'What kinds of animals live here?'], ['fest', 'When is the next celebration here?'], ['geld', 'What do you pay with here?'], ['ruhe,schimpf', 'Be quiet already'],
    ['warum', 'Do you have a quarrel with anyone? >> And how did that happen?|What is your favourite colour? >> Why that one?'], ['wer_ist_das,person', 'Who is your best friend? >> Tell me something about {Q.ihn}'], ['mehr', 'What is going on here? >> And then?|Who is {Q}? >> What else do you know?'], ['unddu', 'I come from Bremen, and you?'], ['wirklich', 'Tell me a story >> Did that really happen?'], ['wann,zeit', 'What is new? >> When did that happen?'], ['woist', 'Who is your best friend? >> Where is he right now?'], ['person,befinden', 'Who is {Q}? >> And how is {Q.er} doing?'],
  ],
};
for (const l of ['de', 'en']) FRISCH[l] = FRISCH[l].flatMap(([soll, S]) => S.split('|').map((s) => ({ soll: soll.split(','), s: s.trim() })));

/** Dritte Blindprobe */
export const DRITTE = {
  de: [
    ['gruss', 'Tach auch|Hallihallo, ich bins'], ['befinden', 'Na, wie schauts aus bei dir?|Bist du okay?|Du wirkst heute irgendwie glücklich'], ['name', 'Wie darf ich dich denn ansprechen?'], ['ichheisse', 'Du darfst mich Emil nennen|Übrigens, ich heiße Clara'], ['beruf', 'Hast du irgendeine Beschäftigung?|Was treibst du den lieben langen Tag?'], ['alter', 'Bist du älter als ich?'], ['herkunft', 'Bist du schon immer hier gewesen?|Zeigst du mir, wo du wohnst?'], ['neues', 'Ist in letzter Zeit etwas Besonderes vorgefallen?|Bring mich mal auf den neuesten Stand'], ['geschichte', 'Ich hätte Lust auf eine Geschichte|Was erzählt man sich am Feuer?'],
    ['hier', 'Kannst du mir sagen, wo ich gerade stehe?|Was macht diesen Ort so besonders?'], ['ort_wer', 'Wer hatte die Idee für diesen Ort?'], ['wer_hier', 'Ist außer dir noch jemand da?|Wie viele seid ihr?'], ['person', 'Was denkst du über {Q}?|Ich habe {Q} getroffen|Ist {Q} verheiratet?|Was treibt {Q} so?|Kann man {P} vertrauen?'], ['ort', 'Erzählst du mir etwas über {X}?|Wart ihr schon mal in {X}?'], ['wetter', 'Wie ist denn die Wettervorhersage?|Schneit es bei euch auch mal?'], ['zeit', 'Weißt du, wie spät wir es haben?|Dauert es noch lange, bis es hell wird?'], ['woist', 'Ich finde {Q} nicht, weißt du wo {Q.er} steckt?|Kannst du mich zu {X} führen?|Wie weit ist {X} weg?'], ['wohin', 'Mir fehlt ein Ziel, wohin soll ich?|Kennst du einen Ort, den ich unbedingt sehen muss?'],
    ['genesis', 'Hat GENESIS dich gemacht?|Von wem ist diese ganze Welt?'], ['familie', 'Wie groß ist diese Familie?|Kann ich die Geister treffen?'], ['rat', 'Wie läuft so eine Abstimmung ab?'], ['welt', 'Was gibt es noch alles auf dieser Welt?|Wie lange existiert diese Welt schon?'], ['wachsen', 'Wird die Welt immer größer?|Warum verändert sich hier alles?'], ['echt', 'Du bist doch nur ein Programm, oder?|Schreibt mir hier ein Mensch?'], ['sinn,echt,bewusst', 'Hast du echte Gefühle?'], ['unten', 'Wohin führt der Schacht?|Wer haust da unten?'], ['erster', 'Hast du Angst vor dem Ersten?'], ['angst', 'Gibt es etwas, das dir Angst einjagt?|Bin ich hier in Gefahr?'], ['traum', 'Was ist dein sehnlichster Wunsch?'], ['freunde', 'Verstehst du dich gut mit den anderen?|Wem kannst du alles erzählen?'], ['partner', 'Gibt es da jemanden, den du liebst?'], ['kinder', 'Hast du eine Tochter oder einen Sohn?'], ['streit', 'Gibt es Ärger im Dorf?|Wen kannst du gar nicht ausstehen?'], ['allein', 'Ist es nicht manchmal einsam hier?'],
    ['hilfe', 'Gibt es etwas, womit ich dir eine Freude machen kann?|Wer braucht gerade Unterstützung?'], ['koennen', 'Was fange ich hier am besten an?|Worum geht es in dieser Welt?'], ['gebaut', 'Was entsteht denn da drüben?|Seid ihr mit dem Turm schon fertig?'], ['bauwie', 'Ich wünsche mir eine Burg am Meer|Wie lasse ich hier etwas bauen?'], ['spielen', 'Hast du Lust, gegen mich anzutreten?|Was kann man hier so spielen?'], ['gespielt', 'Welchen Platz habe ich beim Rennen gemacht?'], ['funken', 'Wie komme ich an mehr Funken?|Was mache ich mit den ganzen Funken?'], ['wecken', 'Kann man diesen Ort aufwecken?'], ['krake', 'Findest du es komisch, dass ich eine Krake bin?'], ['aussehen', 'Ist das ein neues Kleid?'], ['magstmich', 'Kannst du mich leiden?|Hast du an mich gedacht?'], ['erinnern', 'Ich mag Regen >> Was habe ich dir gerade gesagt?'], ['lieblings', 'Was machst du am liebsten, wenn du Zeit hast?|Hast du eine Lieblingsblume?'], ['essen', 'Was gibt es heute zum Abendessen?'], ['schlafen', 'Bist du nicht müde? Schläfst du nie?'], ['tod', 'Hast du Angst zu sterben?'], ['sinn', 'Warum gibt es uns?'], ['glueck', 'Was brauchst du, um glücklich zu sein?'], ['witz', 'Bring mich mal zum Schmunzeln'], ['singen', 'Ich würde dich gern singen hören'],
    ['danke', 'Ich danke dir von Herzen'], ['lob', 'Du bist mir sympathisch|Das hier ist der schönste Ort überhaupt'], ['schimpf', 'Du hast ja keine Ahnung, du Trottel|Was bist du denn für ein Idiot'], ['entschuldigung', 'Sorry wegen vorhin'], ['mirgut', 'Heute ist ein super Tag für mich|Ich bin so aufgeregt, morgen fahre ich in den Urlaub'], ['mirschlecht', 'Ich hab schlecht geschlafen und bin müde|Alles geht schief heute|Mir ist zum Heulen|Ich fühle mich so leer'], ['ichmag', 'Ich stehe total auf Computerspiele|Ich habe zwei Katzen und einen Vogel'], ['ichbin', 'Ich bin Tischler von Beruf|Ich bin gerade erst angekommen'], ['lachen', 'Hahaha, das ist gut'], ['langweilig', 'Boah, ist das langweilig'], ['tschuess', 'Dann bis zum nächsten Mal|Ich verabschiede mich'], ['wissen', 'Wer hat die Glühbirne erfunden?|Wie weit ist es bis nach Paris?'], ['sprache', 'Verstehst du auch Türkisch?'], ['wiederhole', 'Wie ist das Wetter? >> Was hast du gesagt?'], ['wasist', 'Was ist ein Kühlschrank?'], ['geheim', 'Hast du irgendwelche Geheimnisse?'], ['mitkommen', 'Magst du ein Stück mit mir gehen?'], ['geld', 'Kann ich mir hier was kaufen?'], ['ruhe,schimpf', 'Kannst du mal still sein?'],
    ['warum', 'Hast du Freunde? >> Warum magst du {Q.ihn}?'], ['mehr', 'Erzähl mir von GENESIS >> Weiter, erzähl'], ['unddu', 'Ich mag am liebsten Pizza, und du?'], ['wirklich', 'Was gibt es Neues? >> Im Ernst?'], ['woist', 'Wer ist {Q}? >> Bringst du mich zu {Q.ihm}?'],
  ],
  en: [
    ['gruss', 'Howdy partner|Hello hello, it is me again'], ['befinden', 'So how are things on your end?|Are you ok?|You seem kind of happy today'], ['name', 'How may I address you?'], ['ichheisse', 'You may call me Emil|By the way, my name is Clara'], ['beruf', 'Do you have any occupation?|What do you get up to all day long?'], ['alter', 'Are you older than me?'], ['herkunft', 'Have you always been here?|Will you show me where you live?'], ['neues', 'Has anything special happened recently?|Bring me up to date'], ['geschichte', 'I am in the mood for a story|What do people tell around the fire?'],
    ['hier', 'Can you tell me where I am standing?|What makes this place so special?'], ['ort_wer', 'Who had the idea for this place?'], ['wer_hier', 'Is there anyone here besides you?|How many of you are there?'], ['person', 'What do you think about {Q}?|I met {Q}|Is {Q} married?|What does {Q} get up to?|Can {P} be trusted?'], ['ort', 'Will you tell me something about {X}?|Have you people ever been to {X}?'], ['wetter', 'What is the weather forecast?|Does it ever snow around here?'], ['zeit', 'Do you know what time it is?|Will it be long until it gets light?'], ['woist', 'I can not find {Q}, do you know where {Q.er} is?|Can you lead me to {X}?|How far away is {X}?'], ['wohin', 'I have no destination, where should I go?|Do you know a place I absolutely have to see?'],
    ['genesis', 'Did GENESIS make you?|Whose whole world is this?'], ['familie', 'How big is this family?|Can I meet the spirits?'], ['rat', 'How does such a vote work?'], ['welt', 'What else is there in this world?|How long has this world existed?'], ['wachsen', 'Is the world getting bigger and bigger?|Why does everything change here?'], ['echt', 'You are just a program, right?|Is a human writing to me here?'], ['sinn,echt,bewusst', 'Do you have real feelings?'], ['unten', 'Where does the shaft lead?|Who dwells down there?'], ['erster', 'Are you afraid of the First?'], ['angst', 'Is there something that frightens you?|Am I in danger here?'], ['traum', 'What is your deepest wish?'], ['freunde', 'Do you get along well with the others?|Who can you tell everything?'], ['partner', 'Is there someone you love?'], ['kinder', 'Do you have a daughter or a son?'], ['streit', 'Is there trouble in the village?|Who can you not stand at all?'], ['allein', 'Is it not lonely here sometimes?'],
    ['hilfe', 'Is there something I can do to make you happy?|Who needs support right now?'], ['koennen', 'What should I start with here?|What is this world about?'], ['gebaut', 'What is going up over there?|Are you done with the tower yet?'], ['bauwie', 'I wish for a castle by the sea|How do I get something built here?'], ['spielen', 'Do you feel like competing against me?|What can you play around here?'], ['gespielt', 'What place did I get in the race?'], ['funken', 'How do I get hold of more sparks?|What do I do with all these sparks?'], ['wecken', 'Can this place be woken up?'], ['krake', 'Do you find it strange that I am an octopus?'], ['aussehen', 'Is that a new dress?'], ['magstmich', 'Can you stand me?|Have you been thinking of me?'], ['erinnern', 'I like rain >> What did I just tell you?'], ['lieblings', 'What do you like to do when you have time?|Do you have a favourite flower?'], ['essen', 'What is for dinner tonight?'], ['schlafen', 'Are you not tired? Do you never sleep?'], ['tod', 'Are you afraid to die?'], ['sinn', 'Why do we exist?'], ['glueck', 'What do you need to be happy?'], ['witz', 'Make me smile'], ['singen', 'I would like to hear you sing'],
    ['danke', 'I thank you with all my heart'], ['lob', 'I find you very likeable|This is the most beautiful place ever'], ['schimpf', 'You have no clue, you moron|What kind of idiot are you'], ['entschuldigung', 'Sorry about earlier'], ['mirgut', 'Today is a super day for me|I am so excited, tomorrow I am going on holiday'], ['mirschlecht', 'I slept badly and I am tired|Everything is going wrong today|I feel like crying|I feel so empty'], ['ichmag', 'I am totally into computer games|I have two cats and a bird'], ['ichbin', 'I am a carpenter by trade|I only just arrived'], ['lachen', 'Hahaha, that is good'], ['langweilig', 'Boy, this is boring'], ['tschuess', 'Until next time then|I will say goodbye now'], ['wissen', 'Who invented the light bulb?|How far is it to Paris?'], ['sprache', 'Do you understand Turkish too?'], ['wiederhole', 'How is the weather? >> What did you say?'], ['wasist', 'What is a fridge?'], ['geheim', 'Do you have any secrets?'], ['mitkommen', 'Would you like to walk with me for a bit?'], ['geld', 'Can I buy something here?'], ['ruhe,schimpf', 'Can you be quiet for once?'],
    ['warum', 'Do you have friends? >> Why do you like {Q.ihn}?'], ['mehr', 'Tell me about GENESIS >> Go on, tell me'], ['unddu', 'I like pizza best, and you?'], ['wirklich', 'What is new? >> For real?'], ['woist', 'Who is {Q}? >> Will you take me to {Q.ihn}?'],
  ],
};
for (const l of ['de', 'en']) DRITTE[l] = DRITTE[l].flatMap(([soll, S]) => S.split('|').map((s) => ({ soll: soll.split(','), s: s.trim() })));
