# TERRA

**Die Erde, jetzt.** Ein Open-World-Erlebnis der Erde für Smartphone und Tablet.

Du drehst einen Globus, der so beleuchtet ist wie die Erde in diesem Moment, tippst auf einen
Ort und tauchst ab. Unten fliegst du als große Krake von einem anderen Stern über echte Dächer, landest in echten
Straßen und gehst los. Die Sonne steht dort, wo sie an diesem Ort gerade wirklich steht. Es ist
dort so spät, wie es dort gerade ist. Wenn es in Lissabon regnet, regnet es auch in TERRA.

## Was TERRA besonders macht

- **Echtzeit-Erde.** Sonnenstand, Mondphase, Sternhimmel, Ortszeit und (optional) Wetter sind die
  des Ortes im Augenblick. Abends gehen in den Häusern die Fenster an.
- **Eine Bewegung von der Gasse bis zum Orbit.** Gehen, springen, das Segel öffnen. Die Höhenleiste
  am rechten Rand ist Anzeige und Regler zugleich: je höher, desto schneller trägt der Wind. Ganz
  oben wartet wieder der Globus.
- **Der Sonne nach.** „Sonnenaufgang“, „Goldene Stunde“, „Blaue Stunde“, „Nacht“ bringen dich an
  einen Ort, an dem genau das gerade geschieht.
- **Deine Erde.** Wo du gegangen bist, bleibt eine Lichtspur. Du kannst an jedem Ort ein Licht mit
  einer Notiz zurücklassen. Besuchte Orte leuchten auf deinem Globus und stehen im Tagebuch.
  Alles Persönliche bleibt auf dem Gerät.
- **Touren.** Neun ruhige Reisen über Land, durch die Luft, unter Wasser und ins All. TERRA fliegt von selbst, und die
  Landschaft macht die Musik.
- **GENESIS.** Eine Welt, die sich ein Algorithmus selbst ausdenkt und die weiterwächst, mit besonderen Orten, Bewohnern, die
  sprechen, Spielen, einer Unterwelt und einer Familie von Geistern, die baut, was man sich wünscht.
- **Postkarten.** Ein Tipp macht aus dem Blick eine Ansichtskarte mit Ort, Koordinaten und Ortszeit.
- **Jeder Ort hat seinen Klang.** Die leise Klanglandschaft wird erzeugt; ihre Tonart ergibt sich
  aus den Koordinaten.

## Grundsatz: jeder Ort der Erde

TERRA wird für **alle Orte** gebaut, nicht für einen. Jede Regel – welcher Boden wo liegt, welches Fenster ein Haus
trägt, wann ein Vogel singt, wie eine Gasse hallt – leitet sich aus Kartendaten, Weltregion, Tageszeit, Jahreszeit
und Wetter ab und gilt überall gleich. **Kein Ort hat eine eigene Regel, kein Ort ein eigenes Bild.**

Zürich kommt in dieser Doku oft vor, aus einem einzigen Grund: Das mitgelieferte Offline-Paket (`app/packs/zurich`)
ist der einzige Kartenausschnitt, den die Prüfumgebung ohne Netz laden kann. Es ist ein Prüfstück, kein Schwerpunkt.
Damit die Regeln trotzdem nicht nur an einem Stil gesehen werden, zeigt `?style=na` (oder `ea`, `med`, `mena`, `sa`,
`latam` … alle 14 stehen in `app/src/data/build/styles.js`) denselben Kartenausschnitt im Baustil einer anderen
Weltregion. Das ersetzt keine echten Kacheln aus Tokio oder Lagos, aber es prüft jede Regel in jedem Stil.

## Neu in Fassung 14: ein Kern, der auf eigenen Erfindungen aufbaut

**Ein lernender Kern.** GENESIS löst kleine Aufgaben aus Zahlen und Reihen, findet Teilstücke, die in mehreren Lösungen wiederkehren, und macht
daraus eigene Werkzeuge. Neue Werkzeuge bauen auf älteren auf. Im Versuch löste der Kern damit gut 60 statt 47 % von 2 600 neuen Aufgaben; bei
ganz fremden Aufgabenarten half das Gelernte nicht. Er rechnet auf dem Gerät, ohne Netz, ohne Konto und ohne fremde KI. Seine Bibliothek mit 594
Einträgen liegt der App bei.

**Drei gelernte Regeln arbeiten im Spiel.** Jede musste Anforderungen erfüllen, die vor der Messung in der App feststanden. Zwei weitere sind daran
gescheitert und bleiben draußen.

- **Ankommen.** Welches Bauwerk zuerst? Sichtbare Fläche mal Fehler, geteilt durch Dauer; die Dauer misst die App auf dem eigenen Gerät mit. In den
  ersten vier Sekunden ist der sichtbare Fehler 51 bis 55 % kleiner. Das vorderste Bauwerk bekommt seine feinen Details dafür etwas später. Die
  Bildzeit ändert sich nicht.
- **Erfinder.** Ein Entwurf wird nur noch hingestellt und vermessen, wenn er den besten schlagen kann: 36 % weniger Zeit je Wunsch, gleich gute
  Ergebnisse.
- **Gespräch.** Weniger unbekannte Wörter werden für Vertipper gehalten: 9,1 statt 14,6 %.

**Was der Kern noch nicht tut.** Beim Spielen lernt er nicht weiter; im gewöhnlichen Spiel arbeiten nur die drei Regeln. `?kern=aus` an der Adresse
schaltet sie ab, `await __terra.genesis.lernkern()` in der Konsole öffnet den ganzen Kern.

Gemessen wurde am Rechner, nicht auf einem Telefon. Bericht: `docs/kern/bericht.md`. Was geprüft ist und was nicht: `docs/pruefbericht-14.md`.

## Neu in Fassung 13: Sag es, und es steht in der Welt

**GENESIS erschafft, was man sagt.** Getippt oder gesprochen, in ganzen Sätzen: „Bau mir ein Haus auf Stelzen am See“, „Ein Drache mit drei
Köpfen, der einen Schatz bewacht“, „Der Ritter soll einen roten Schal tragen“, „Mach ein Portal in eine Welt aus Süßigkeiten“. Es kennt 676
Dinge, Wesen und Gebäude und setzt sie frei zusammen: auf-, an- und ineinander, aus anderem Stoff, in anderer Farbe und Größe, mit Beinen,
Flügeln oder Rädern. Menschen und Tiere tragen und halten rund 200 Kleidungsstücke und Dinge. Was es nicht kennt, kann man ihm beibringen („Ein
Wuschel ist ein kleiner blauer Hund mit Hut“), und was es noch nie gab, erfindet es selbst: „Erfinde etwas, das mit Wind Wasser den Hügel hinauf
bringt“ wird ein Segelrad, das eine Kupferschnecke dreht. Der Erfinder verkettet Wind, Wasser, Licht, Dampf und Bewegung zu Bauwerken, die
funktionieren.

**Die Welt baut sich weiter, während man spielt.** GENESIS legt von selbst neue Orte an: 71 Baupläne in 32 Themen, vom Pilzmarkt bis zum
Drachenlager, dazu Tore in frisch erfundene Welten, Abstiege in die Unterwelt, Riesentiere, die eine Stadt tragen, Rennstrecken und Ringbahnen.
Bewohner haben Bedürfnisse, und daraus entstehen Aufgaben mit mehreren Lösungen. Orte wachsen, wenn man sich um sie kümmert. Der Schalter
dafür steht im Menü.

**Die Kalkküste.** Eine Region, die aus Gelände, Wasser und Gestein gerechnet ist: Dorf, Hafenstadt mit Vierteln, Höhle, Siedlung im Meer, eine
wandernde Schildkröte mit einer Stadt auf dem Rücken, die man betreten kann. Ihre Geschichte beginnt an einem versiegten Brunnen. Man kann
selbst herausfinden, was geschehen ist; zwei Lösungen verändern Wege, Arbeit und Riff auf Dauer.

**Tauchen, wo Wasser ist.** An jeder Stelle hinein und heraus, auch in Teiche und Seen, die man sich gewünscht hat. Im Meer liegen Riffe, Tang,
Schwärme, Wracks und Ruinen.

**Licht, Stoff und Himmel.** Kalkstein, Holz, Eisen, Horn und feuchte Haut verhalten sich im Licht verschieden, trocken wie nass. Wiesen aus Halmen,
Bäume aus Blättern, durchsichtiges Wasser, Wolken mit Volumen. In der Ferne zeichnet TERRA Burgen mit rund 1 400 statt 113 000 Dreiecken,
und was hinter anderem liegt, darf der Grafikchip im iPhone jetzt weglassen.

**Musik und Klang.** Ein aufgenommenes Orchester aus 36 Instrumenten statt gerechneter Töne; die Unterwelt hat eigene Aufnahmen, die sich nach
dem Geschehen richten.

**Es lernt.** Der Erfinder beginnt jede Suche mit dem, was sich bewährt hat, und wandelt es ab. Bei gleicher Rechenzeit sind seine Entwürfe damit
rund 20 % besser bewertet als beim Würfeln. Alle Zahlen zum Nachrechnen: `docs/messlatte.md`.

Was gemessen ist und was nicht: `docs/pruefbericht-13.md`.

## Neu in Fassung 12: eine Welt über der Erde und eine darunter

**Der Auftakt.** Wer TERRA öffnet, sieht zuerst einen Funken. Aus ihm wächst eine Welt, die Musik setzt ein, und man fliegt über
das Meer auf ein Tor zu, das sich im Takt aus Steinen zusammensetzt. Beim ersten Mal dauert das rund 50 Sekunden, danach nur noch
kurz. Antippen überspringt es; im Menü lässt es sich abschalten.

**Die Krake.** Die Figur ist jetzt eine große außerirdische Krake. Sie geht, schwimmt und fliegt, ihre Größe ist einstellbar, und
wenn sie stillsteht, nimmt sie die Farben ihrer Umgebung an. GENESIS erfindet in seiner Werkstatt laufend neue Wesen und Kleider,
die man im Menü wählen kann.

**Besondere Orte.** Über die Welt verteilt liegen kleine Welten in allen Stimmungen: Fantasie, Zukunft, Fiebertraum, Eis, Samt,
Horror und Mischungen daraus. Jeder Ort hat eigenes Licht, eigene Luft, eigene Musik, Rätsel und Ereignisse. Wer sie löst, weckt
den Ort und schaltet Fähigkeiten frei. Nichts davon muss man tun: Einfach nur gehen geht immer noch.

**Bewohner.** Sie führen ein eigenes Leben, das niemand vorgibt, und daraus entstehen Geschichten und Bitten. Sie sprechen Deutsch
und Englisch, mit Stimmen, die auf dem Gerät gerechnet werden, und man kann mit ihnen reden, tippend oder sprechend: über die Welt,
über andere, über sich. Sie merken sich, was man erzählt. Verstehen und Antworten laufen ohne Netz und ohne Sprachmodell.

**„Bau mir eine Burg.“** Man sagt oder schreibt, was man haben möchte, und die Familie baut es Stein für Stein, oben wie unten. Jeder
bringt einen Entwurf, sie stimmen ab. Man kann mittendrin sagen „höher“ oder „aus Eis“. Gebaut wird auch weiter, wenn man weggeht
oder die App schließt, und Bewohner lernen dabei mitzuhelfen.

**Die Unterwelt (ab 18).** Unter der ganzen Welt liegen endlose Stollen, Höhlen und versunkene Häuser. Dort lebt eine zweite
Familie mit denselben Fähigkeiten wie die oben, nur aus der anderen Richtung: Sie baut Häuser, erfindet Schrecken und merkt sich, was
wirkt. Schrecken entsteht aus Licht, Klang und dem, was man nicht sieht, ohne Blut. Es gibt verschlossene Zimmer, Tresore,
Aufzeichnungen und drei Enden. Hinunter geht es im alten Förderkorb. Nachts kommen sie herauf. Vor dem ersten Abstieg steht eine Warnung, auch vor Lichtblitzen;
Blitze und Schreckmomente lassen sich abschalten. Mehr als drei Blitze in einer Sekunde gibt es nie.

**Spiele.** Kartrennen durch die Dörfer, Ringflug, Tauchen nach versunkenen Dingen und Spiele, die sich GENESIS selbst ausdenkt,
durchspielt und nach jedem zweiten Sieg verändert. Dazu eine Lorenfahrt durch die Stollen und
das Brettspiel „Zwölf Lichter“: oben gegen einen Geist der Familie, unten gegen den Ersten.

**Abenteuer.** Über manchen Bewohnern kreisen zwei kleine Lichter. Wer zuhört, erlebt eine Geschichte in mehreren Schritten, die
GENESIS aus Anlässen, echten Bewohnern und Dingen des Orts zusammensetzt und vorher selbst durchspielt. Am Ende entscheidet man,
und der Ort bleibt verändert.

**Musik.** 115 mitgelieferte Stücke in 23 Klangsprachen, dazu 40 für die Touren, und der Komponist schreibt auf dem Gerät weitere.

**Der Algorithmus.** Die Familie rechnet auf mehreren Kernen, stimmt über jede Veränderung ab, erfindet eigene Gattungen und
schreibt sich eigene Funktionen mit Schleifen. Das Gehirn kann wachsen, wenn ihm sein Platz nicht mehr reicht. Man kann es
besuchen: Hinter dem Tor nach innen steht man mitten darin. Bei gleicher Rechenzeit findet es jetzt rund 9 % mehr Gutes.

**Die Bibliothek.** Alles, was je entstand, bleibt: Werke, Orte, Wesen, Kleider, Musik, Bauten, Spiele. Man kann blättern, anhören und
markieren, und manches kehrt eines Tages als Vorlage zurück. „Meine Welt“ sichert alles in eine Datei und holt es zurück.

GENESIS bleibt auf dem Gerät: kein Netz, kein Vervielfältigen nach außen, ein Schalter zum Abstellen, und an seinen eigenen Prüfer
kommt es nicht heran. Was gemessen ist und was nicht: `docs/pruefbericht-12.md`.

## Neu in Fassung 11: GENESIS bekommt ein Gehirn, eine Familie und Geschmack

Diese Fassung gilt ganz dem Algorithmus. Der Rest der App ist unverändert.

**Ein Gehirn.** Kleine neuronale Netze sagen GENESIS voraus, was aus einem Entwurf wird, bevor es ihn baut. Es zeugt mehrere
Entwürfe und baut nur den besten. Es lernt aus jedem Werk weiter und behält das Gelernte. Mitgeliefert ist die Erfahrung aus
rund 2,2 Millionen Werken.

**Ein Sinn für Schönheit.** GENESIS darf bauen, was es will. In die Welt stellt es, was ihm am besten gefällt: schön,
unheimlich oder sinnlich. Gelernt hat es das an 1120 benoteten Werken; Herzen und Ablehnungen wiegen mehr und verschieben
seinen Geschmack nach und nach.

**Eine Familie.** GENESIS ist nicht mehr allein. Es bekommt Nachkommen mit eigenem Namen, eigenem Geschmack und eigener Art zu
suchen; manche entstehen ganz neu. Sie arbeiten zusammen, lernen voneinander, und wer besser ist als das Oberhaupt, kann es
ablösen. Man kann ihnen in der Welt begegnen. Höchstens sieben leben zugleich, alle nur in dieser App.

**Dörfer.** Häuser aus Klötzen, die man betreten kann, mit Plätzen, Treppen, Dächern und Lichtern in der Nacht, dazu Menschen,
die dort wohnen. Manche Gegenden sind unheimlich: Dort zieht Nebel auf und die Farben werden fahl.

Was gemessen ist und was nicht: `docs/evolution.md` und `docs/pruefbericht-11.md`.

## Neu in Fassung 10: Touren, GENESIS, Tauchen und neues Licht

**Touren.** Zurücklehnen, TERRA fliegt. Neun Meditationstouren über Land, durch die Luft, unter Wasser und ins All, von fünf
Minuten bis endlos: Spaziergang, Über den Dächern, Tauchgang, Über dem Nebelmeer, Umlaufbahn, Weit draußen, Der große
Atemzug (von den Dächern bis zum Rand des Sichtbaren und zurück an denselben Ort), Dem Abend nach (überall geht gerade
wirklich die Sonne unter) und Regen hören (TERRA sucht einen Ort, an dem es jetzt regnet).

- Die Route steht nirgends. Ein **Pilot** liest das Land, während er fliegt: Er folgt Ufern, Tälern und Dächern, regelt sein
  Tempo danach, wie schnell der Boden durchs Auge zieht, und geht zu Fuß auf echten Wegen.
- Die **Landschaft komponiert**: Dächer und Hügel werden zur Melodie, Wasser klingt nach Glas, Häuser nach Filzklavier, Wald
  nach Holz. Im All summen die Himmelskörper in den Tönen ihrer echten Umlaufzeiten.
- Auf Wunsch mit Atemring und Einschlafen: Am Ende wird es langsam still und dunkel. Das ist ruhige Musik, keine Therapie.

**GENESIS.** Ein Algorithmus, der Programme schreibt, misst, was sie taugen, und die guten weiterschreibt. Daraus entsteht
seine eigene Welt mit Land, Farben, Pflanzen, Tieren und Klängen, die man vom Startbild aus betritt. Er stellt auch die
Bildqualität auf dem Gerät ein, hat einen Rechenkern der Wolken und die Filmkurve neu geschrieben und arbeitet im Wechsel eine
Runde an sich selbst und eine an Welt und App. Kein Sprachmodell, kein Netz, kein Konto. **Er schreibt auch am Quelltext der App,
am eigenen eingeschlossen:** Ab dem zweiten Start läuft TERRA umgebaut, und ein Tipp auf „Zum Original“ führt zurück. Der erste
gemessene Gewinn: Die Stadt baut sich 9,6 % schneller auf (Node; 4,2 % in WebKit). Was er kann und was nicht, mit
Messwerten: `docs/evolution.md` und `docs/umbau.md`. Seine Seite im Menü zeigt Kurve, Tagebuch und Code; dort lässt er sich abschalten und
zurücksetzen.

**Tauchen.** Über tiefem Wasser die Höhenleiste nach unten ziehen. Unter der Oberfläche gelten andere Regeln: Das Rot
verschwindet zuerst, das Sonnenlicht zeichnet wandernde Netze auf den Grund, und von unten sieht man den ganzen Himmel in
einem hellen Kreis. Im Meer kommt die Tiefe aus dem Höhenmodell, in Seen wächst sie mit dem Abstand zum Ufer. **Die
Lebewesen am Grund sind erfunden**, sie stammen von GENESIS.

**Licht.** Himmel und Dämmerung sind jetzt gerechnet (Lufthülle nach Hillaire, mit Ozon und Mehrfachstreuung), Wolken haben
Volumen: Man fliegt hindurch, sie werfen Schatten, und Berge ragen aus dem Nebelmeer. Nasse Straßen spiegeln, was wirklich
dahinter steht. Nachts leuchten alle Laternen und Schaufenster einer Stadt statt einiger weniger. In schattigen Gassen kommt
das Licht von den besonnten Wänden gegenüber, und das Bild gewöhnt sich örtlich an Hell und Dunkel, wie ein Auge.

**Mit dem Gerät steuern** (Menü, Einstellungen): „Neigen“ macht das Telefon zum Steuerknüppel, „Umsehen“ zum Fenster.

**Für Telefone.** TERRA zeichnet nur einen Teil der Bildpunkte und baut das scharfe Bild über die Zeit auf. Eine Karte mit
allem Laternenlicht je Kachel ersetzt Hunderte einzelner Lichter. In der Welt von GENESIS gibt es jede Art in drei Fassungen,
fern nur als Bild. Und GENESIS lernt auf dem Gerät, welche Einstellung dort wie viel kostet. Gemessen wurde all das nur am
Computer, siehe `docs/pruefbericht-10.md`.

## Neu in Fassung 9: Nova – die Figur nach Vorlage

Fassung 9 dreht sich nur um die Figur. **Nova** (`human-f4`) ist nach einer Entwurfsvorlage gebaut und jetzt die Hauptfigur:

- **Kleidung als echte Schalen.** Top, Leggings, Gürtel, Knieschoner, Handschuhe, Stulpen und Halsband sind aus dem
  Körpernetz geschnitten – entlang gerechneter Linien, nicht entlang zufälliger Netzkanten – und liegen mit Stoffdicke auf.
  Haut unter der Kleidung gibt es nicht, weder im Netz noch in der Textur.
- **Texturen aus der 3D-Lage.** Tarnmuster, Goldpaspeln, cremefarbene Einsätze, Nähte, die Tattoos an beiden Armen und am
  Bauch, Sommersprossen und Make-up sind gerechnet; das Muster läuft ohne Bruch über alle Nähte der Abwicklung.
- **Tarn-Kappe, Pferdeschwanz, Sonnenbrille.** Die Kappe hat sechs Bahnen, Knopf, Luftösen und einen gebogenen Schirm; der
  Pferdeschwanz kommt hinten durch die Öffnung und fällt über das Jetpack; im Nacken und vor den Ohren liegen Strähnen.
  Die Pilotenbrille hat eine schmale goldene Fassung und leicht getönte, durchsichtige Gläser – die Augen bleiben zu
  sehen. Im Menü unter „Aussehen“ lässt sie sich abnehmen.
- **Gebrauchsspuren.** Stoff und Kappe sind ausgeblichen und abgerieben, Säume fransen aus, an Oberschenkeln, Schienbein
  und Wade sitzen Risse mit Fäden, die Stiefel sind staubig.
- **Zwei Modelle.** Das feine (rund 128 000 Dreiecke) für die eigene Figur auf mittleren und hohen Stufen, ein leichtes
  (rund 42 000) für die niedrige Stufe und für fremde Figuren.

**Dazu, weil es gemeldet wurde: „plötzlich keine Menschen, Autos und Details“.** Ursache war der Absturzschutz: Auf
Telefonen rechnete er mit der falschen Stufe und fiel nach einem einzigen Vorfall (Überlast, verlorener Grafikspeicher,
App-Wechsel) von „Hoch“ direkt auf „Sparsam“ – und „Sparsam“ hatte weder Passanten noch Autos noch Ausstattung. Der
Deckel verfiel nie, das Menü zeigte weiter „Automatisch“. Jetzt: eine Stufe je Vorfall, kein Absenken beim App-Wechsel
oder während des Ladens, Verfall nach drei Tagen, alter Deckel wird verworfen, sichtbarer Hinweis im Menü. „Sparsam“ hat
jetzt ebenfalls Leben (3 Passanten, 12 Autos, Ausstattung im Nahbereich).

**Mehr Details an jedem Ort.** Ausstattung ist weiter sichtbar (Faktor auf die Sichtweiten 14/48/150 m: „Ausgewogen“
1,2, Telefon-„Hoch“ 1,4, „Hoch“ 1,7), dazu mehr Bäume, Passanten und Autos je Stufe. Das kostet Zeichenzeit, aber keinen
zusätzlichen Speicher – der ist auf Telefonen der Engpass.

Ehrlich gesagt: Nova ist ein Echtzeit-Modell, kein Gemälde – sie trifft Aufbau, Farben und Details der Vorlage, nicht
deren gemalte Weichheit. Das Gesicht ist ein ähnlicher Typ, keine Kopie; die Figur ist erfunden und erwachsen. Das Haar
ist starr (keine Haarphysik), die Risse sind gemalt, nicht ausgeschnitten. Auf einem echten iPhone ist Fassung 9 nicht
gemessen. Bau und Werkzeuge: `tools/assets/scripts/avatar-mh/fig/`, Einzelheiten in `docs/avatar.md`, Prüfung in
`docs/pruefbericht-9.md`.

## Neu in Fassung 8: Lia, Mars und Merkur aus NASA-Daten, Küste und Stadt im Ohr, Helm im All

**Die Figur** (`avatar/`, Bibliothek `avatar/human-f3`, Werkzeuge `tools/assets/scripts/avatar-mh/`).
- *Lia* ist die neue Hauptfigur: eine erfundene erwachsene Frau, gebaut mit MakeHuman (MPFB2 in Blender) – eigenes
  Gesicht mit Lidschatten und gemalten Brauen, langes welliges Haar, kurzes Top, Jeans-Shorts, Turnschuhe. 38 000 Dreiecke
  statt 9 300, Haut und Kleidung in 2048 × 2048 statt 1024 × 1024, Nähte, Fingernägel, Schnürsenkel.
- *Dasselbe Skelett.* Lia sitzt auf den 81 Biped-Knochen der bisherigen Figuren (gleiche Namen, gleiche Achsen). Gehen,
  Laufen, Flughaltungen, Lidschlag, Blick und die Jetpack-Gurte laufen deshalb ohne eine geänderte Zeile Bewegungscode.
- *Jetpack und langes Haar.* Das Gerät liegt am Rücken an; das Haar wird darunter flachgedrückt statt es wegzuschieben.
- Mara, Henrik, Elif und Samir bleiben wählbar (Menü → Figur). Wer noch die alte Vorgabe gespeichert hat, bekommt Lia
  einmal vorgeschlagen; Passanten bleiben die leichten Figuren.

**Weltall** (`cosmos/bodies.js`, Bibliothek `space/mars`, `space/mercury`, `tools/assets/scripts/space-trek.py`).
- *Mars:* Einzelheiten aus dem Viking-Mosaik der NASA/USGS (4096 × 2048 statt 2048 × 1024) und ein Relief aus der
  Laser-Höhenmessung MOLA – Olympus Mons, die Tharsis-Vulkane und die Valles Marineris werfen im Streiflicht Schatten.
- *Merkur:* das MESSENGER-Mosaik (Krater, Strahlensysteme) mit Relief aus dem USGS-Höhenmodell. Beide Karten tragen
  jetzt die Angabe „Aufnahme“ statt „Rekonstruktion“.
- *Helm:* Im Raumflug hört man den Anzug – Gebläse, den eigenen Atem (schneller nach Schub) und dumpf die Düsen
  (`audio/helmet.js`, erzeugt). Sonst bleibt es still, wie es im Vakuum ist.

**Klang der Erde** (`audio/ambience.js`, Bibliothek `sound/`, fünf neue Aufnahmen, alle CC0 von BigSoundBank).
- *Stadt:* ferner Verkehr als Aufnahme statt Rauschen, tags lauter, bis in mittlere Höhe.
- *Belebter Platz:* Stimmen und Schritte – nur am Boden, in dichter Bebauung, zu wachen Stunden, nicht im Regen.
- *Meer:* Brandung und Möwen, sobald das Meer näher als etwa 500 m ist. Die Kacheln merken sich dafür, wo Meer ist
  (`oceanDistance()` in `world/tile-manager.js`) – an jeder Küste der Erde, nicht an Seen und Flüssen.
- *Frösche* in warmen Nächten am Süßwasser.

**Nicht in dieser Fassung:** Fotos echter Fenster an Wohnhäusern. Die frei nutzbaren Fassadenfotos (ambientCG) zeigen
Glasfronten von Hochhäusern – die sind seit Fassung 6 im Einsatz; für Fenster und Türen von Wohnhäusern aus aller Welt
fehlt noch eine Quelle mit klarer Lizenz. Die Fensterrahmen bleiben vorerst die gebackenen aus Fassung 7.

## Neu in Fassung 7: Licht, Fototapeten, Wasser, Klang

**Licht** (`render/engine.js`, `render/atmosphere.js`, `world/environment.js`).
- *Nahschatten.* Eine zweite, enge Schattenkarte um die Figur (52 bis 192 m breit statt 380 m und mehr). Stuhlbeine,
  Geländer, Menschen und Fensterbänke werfen jetzt scharfe Schatten; vorher lagen sie 35 cm neben dem Gegenstand oder
  fehlten. Die weite Karte deckt wie bisher ganze Straßenzüge ab, beide wechseln sich Bild für Bild ab.
- *Kontaktschatten am Telefon.* Die Umgebungsverdeckung läuft jetzt auch auf der Telefon-Stufe „Hoch“.
- *Kein Blaustich mehr im Schatten.* Spiegelungen zeigen den Himmel so blau, wie er ist; das Streulicht im Schatten
  wird entsättigt, und der besonnte Boden strahlt warm zurück (Wandfüße, Dachuntersichten).
- *Neuere iPhones* (ab iPhone 12, erkannt an Bildschirmmaß und Dichte) starten auf „Hoch“ statt „Ausgewogen“.

**Fototapeten für Fassaden** (`assets/library/facade`, `render/materials/facade-library.js`). 20 Bilder – acht
Fensterarten, vier Vorhänge, acht Türen und Tore – liegen in den Fensteröffnungen und auf den Türblättern, die der
Shader bisher selbst gezeichnet hat: Rahmen mit Maserung, Sprossen mit Relief, Stoff mit Falten, eine echte
Eichentür. Welche Bauart ein Haus bekommt, bestimmt die Weltregion (Schiebefenster in Nordamerika und Großbritannien,
schmale Aluprofile in Ostasien und Nahost, Rolltore, wo sie üblich sind). Dazu: Tageslicht fällt ins Zimmer, Läden
haben Licht an, und Scheiben auf der Schattenseite spiegeln die besonnte Straßenseite gegenüber.
**Was das ist und was nicht:** Zwei Bilder sind Aufnahmen ganzer Bauteile (Tür, Garagentor). Die anderen sind aus Fotos
echter Oberflächen zusammengesetzt (Holz, Metall, Stoff, Stein) und mit dem Relief der Bauform gebacken – keine Fotos
einzelner Fenster. Mehr echte Bauteilfotos brauchen Quellen, die diese Arbeitsumgebung nicht erreicht (siehe unten).

**Boden und Wasser** (`data/build/ground.js`, `render/materials/ground.js`).
- *Dichte Bebauung ist befestigt.* Wo viele Häuser stehen, liegt zwischen ihnen Pflaster – auch wenn die Karte dort
  keine Nutzung verzeichnet, wie in vielen Innenstädten der Welt. Vorher lag dort Kies oder Wiese.
- *Kaikante.* In bebautem Gebiet endet das Land am Wasser mit einer Mauerkrone aus Stein (Annahme für dicht bebaute Ufer).
- *Wasser.* Im Flachen scheint der Kiesgrund durch, in der Tiefe wird es dunkel; der Himmel spiegelt sich kräftiger.
- *Regen.* Pfützen stehen in flachen Senken, jeder Tropfen schlägt einen Ring.

**Klang** (`audio/`, Einzelheiten in [docs/klang.md](docs/klang.md)).
- *Richtungshören über die Kopfform (HRTF):* mit Kopfhörern liegen Klänge vorn, hinten und oben, nicht nur links und rechts.
- *Hall nach Umgebung:* Gasse, Straße, Platz, Wald, Tal, freies Feld – bestimmt aus den Häusern der Karte ringsum.
  Schritte und Donner hallen mit.
- *Aufnahmen echter Orte* (`assets/library/sound`, 20 Einträge, 2,8 MB): Wind, Regen auf Stein und im Wald, fließendes
  Wasser; Vögel, Krähen, Grillen, Hund, Hahn, Vieh, Kirchenglocken.
- *Der Ort klingt nach seiner Zeit:* morgens singen im Grünen viele Vögel, im Regen keine; Grillen in warmen Nächten;
  Glocken zur vollen und halben Stunde der Ortszeit, wo Kirchen zum Ortsbild gehören.

**Bibliothek.** 108 Einträge, 61,5 MB (vorher 68 Einträge, 57,9 MB) in sieben Bereichen; neu: `facade` und `sound`. Jede Datei
steht mit Urheber und Lizenz in [docs/CREDITS.md](docs/CREDITS.md) und im Menü unter „Über TERRA“.

**Was nicht erreicht ist.** Das ist ein deutlicher Schritt, kein GTA 6. Häuser bleiben Quader mit Dach; es gibt keine
modellierten Erker, Balkongeländer aus Schmiedeeisen, Leuchtreklamen oder Innenräume zum Betreten. Spiegelungen zeigen
den Himmel und eine geschätzte Gegenseite, nicht die wirkliche Szene. Und: **Kein Test auf einem echten Telefon** –
Bildrate, Wärme und Speicher auf dem iPhone sind unbekannt, der Ton wurde gerechnet, nie gehört. Einzelheiten:
[docs/pruefbericht-7.md](docs/pruefbericht-7.md).

## Neu in Fassung 6: die Straße auf Augenhöhe

Bisher stimmte die Welt aus der Luft und blieb aus der Nähe leer. Jetzt steht etwas vor den Häusern.

**Ausstattung nach Regeln** (`src/data/build/props.js`, `src/world/props.js`). Vor Lokalen stehen Bistrotische mit
zwei verschieden gedrehten Stühlen, Tasse, Zeitung und Menütafel, über Läden hängen Markisen unter dem
Ladenschild, an Haltestellen eine Plakatvitrine mit Bank, am Ufer Bänke mit Blick aufs Wasser und Festmacher, am
freien Ufer Schilf und Steine, im Wald Holz am Wegrand, im Wohnviertel Kübel neben der Tür. Alles hängt an einem
Karteneintrag (Laden, Haltestelle, Wand, Ufer, Weg, Tür) – es gibt keinen Sonderfall für einen Ort oder eine
Kamera. Fahrbahnen, Gleise, Türen und Gehbereiche bleiben frei; wo der Platz fehlt, bleibt die Stelle leer. Die
Verteilung ist stabil: Sprache, Stufe, Tageszeit und Wetter würfeln nichts neu.

**Plakate.** Zwölf fiktive Kulturplakate im Eisenrahmen, deutsch und englisch, an Wandpfeilern und fensterlosen
Wänden – nie über Türen, Fenstern oder Schildern, nie zwei gleiche nebeneinander. Papier altert je Plakat anders,
der Leuchtkasten an der Haltestelle glimmt nachts.

**Menschen mit Tätigkeit.** Ein Teil der Passanten wartet an der Haltestelle, liest die Plakatwand oder steht zu
zweit am Wasser. Wer geht, weicht Tischen und Bänken aus.

**Räumlicher Ton** (`src/audio/spatial.js`). Wasser plätschert dort, wo das Ufer ist; Geschirr klirrt am Tisch des
Cafés; die Tram rollt heran und wieder fort, ihre Glocke schlägt nur, wenn sie wirklich kommt. Dreht man sich,
wandern die Klänge mit. Schritte klingen nach dem Untergrund – Pflaster, Asphalt, Kies, Gras, Waldboden – und
nass anders als trocken.

**Kosten.** Höchstens 15 Zeichenaufrufe für alle Gegenstände zusammen (ein InstancedMesh je Vorlage, gefüllt um
die Kamera), ein gemeinsames Plakatbild, keine neue Datei und keine Tonquelle je Haus. Die Ausstattung ist schon
auf der Grundstufe der Telefone voll da (eigener Schalter `tier.props`), nicht erst im Schreibtisch-Profil.

Was fehlt und wo die Grenzen liegen (keine sitzenden Menschen, keine Kaimauer, Fassaden und Licht unverändert,
Höreindruck ungeprüft): [docs/street.md](docs/street.md) und der Abschnitt „Stand der Prüfung“.

## Neu in Fassung 5: der nahtlose Flug

Vom Pflaster einer Gasse bis in die Umlaufbahn und zurück – ohne Schnitt, ohne Schleier, ohne Ladebild.

**Die Welt steht auf dem Globus** (`src/world/planet-below.js`). Unter den Kacheln liegt dieselbe Erde, die
man aus dem All sieht (NASA Blue Marble), als Kugel in wahrer Größe. Ab gut einem Kilometer Höhe schaut man
über den Rand der Kacheln hinaus auf sie; mit der Höhe löst sich das Kachel-Land zum Rand hin auf, bis nur
noch die Kugel bleibt. Der Horizont krümmt sich von selbst, weil er wirklich einer ist.

**Aufstieg.** Über 3,2 km trägt der Schub immer schneller (die Höhe wächst exponentiell): durch die
Wolkendecke, der Himmel wird dunkelblau, dann schwarz, die Sterne kommen heraus, am Horizont bleibt der
leuchtende Saum der Lufthülle. Wer die Leiste loslässt, schwebt dort, wo er ist – auch in 30 km Höhe; wer
sie nach unten zieht, kommt zurück. In 60 km übernimmt der Kosmos: Er zeichnet dieselbe Kugel aus derselben
Kamera, und beide Bilder blenden für knapp zwei Sekunden ineinander, während die Figur weitersteigt. Bei
100 km schließt sich der Raumanzug, bei 420 km ist die Umlaufbahn erreicht. Von 3 km bis dorthin dauert es
rund 30 Sekunden – gerafft, ein echter Aufstieg braucht gut acht Minuten.

**Wiedereintritt.** „Hier landen“ im Kosmos: Die Figur schwenkt über den Ort und sinkt, zwischen 130 und
65 km glüht die Luft. Währenddessen lädt die Welt im Hintergrund. In 60 km blenden beide Bilder wieder
ineinander, die Figur hält einen Atemzug lang inne, der Ortsname erscheint – dann der Sturz durch den
dunklen Himmel ins Blau, durch die Wolken, bis der Anflug sanft über den Dächern endet. Jede Berührung
übernimmt die Steuerung.

Auf der einfachen Qualitätsstufe (ohne Nachbearbeitung) wechselt das Bild in der Mitte der Übergabe hart;
es zeigt auf beiden Seiten dieselbe Kugel aus derselben Kamera.

## Neu in Fassung 4: Immersion, Gewitter, Menschen, Reisebegleiter

**Stabil unter Last** (`src/core/guard.js`). TERRA hinterlässt alle paar Sekunden ein Lebenszeichen.
Beendet das Gerät die Seite mitten im Bild (meist wegen vollem Speicher), startet sie beim nächsten
Mal eine Stufe sparsamer und bringt dich an denselben Ort zurück. Nimmt das Gerät nur den
Grafikspeicher weg, lädt TERRA sofort sparsamer neu. Ruckelt es trotz kleinster Auflösung über
Sekunden, sinkt die Stufe von selbst – seit Fassung 9 immer nur um eine Stufe, nie während des Kachelladens, und der
Deckel verfällt nach drei Tagen. Solange er gilt, steht es in den Einstellungen unter „Bildqualität“; eine Stufe
antippen hebt ihn sofort auf. Auf Telefonen und Tablets nutzt „Hoch“ die Texturgrößen von
„Ausgewogen“ – mehr Schärfe und Schatten, aber kein Speicherrisiko.

**Immersion.** Wer unterwegs ist, sieht nur die Welt: Die Anzeige tritt nach ein paar Sekunden
Bewegung zurück und kommt wieder, sobald du stehen bleibst oder sie antippst (abschaltbar in den
Einstellungen). Die Kamera federt beim Aufsetzen nach, wippt im Gehen und bebt bei nahem Donner.
Ganz herangezoomt steht sie 1,2 m vor der Figur und nimmt eine Porträtbrennweite – noch weiter
hinein geht es in ihre Augen.

**Wolken und Gewitter** (`src/world/storm.js`). Wolken ziehen nicht nur, sie quellen und zerfallen,
und ihre Schatten wandern über das Land. Im Gewitter wird es dunkel, der Regen fällt dichter und
treibt mit dem Wind, Erdblitze schlagen mit gezacktem Kanal ein, Wolkenblitze lassen die Wolken von
innen leuchten, und der Donner kommt mit der Laufzeit des Schalls nach – rund drei Sekunden je
Kilometer. Ob es gewittert, sagt das echte Wetter am Ort; unter **Menü → Licht & Zeit → Wetter
ausprobieren** lässt sich jedes Wetter wählen. Die Anzeige nennt gewähltes Wetter „gespielt“.

**Menschen auf den Straßen** (`src/life/pedestrians.js`). Passanten gehen auf Gehwegen, Fußwegen
und in Fußgängerzonen, bleiben stehen, kehren um und warten, wenn du im Weg stehst. Bei Regen gehen
sie schneller, im Gewitter rennen sie, nachts sind weniger unterwegs. Es sind wenige (6 bis 12 je
nach Stufe), dafür dieselben Figuren wie dein Avatar.

**Reisebegleiter** (`src/features/companion/`). Der Sprechblasen-Knopf erklärt in ein paar Sätzen,
wo du stehst – aus dem, was TERRA über den Ort weiß (Viertel, Straße, benannte Dinge ringsum mit
Richtung und Entfernung, Ortszeit, Sonnenstand, Wetter). Wer spricht, hängt davon ab, wo TERRA läuft:

| Wo | Quelle | Was sie kann |
|---|---|---|
| Vorschau in der Claude-App | Claude | erzählt, beantwortet Fragen, prüft auf Wunsch mit Websuche und nennt Quellen, liest mit Claude-Stimme vor |
| gehostet, mit eigenem Dienst | `CONFIG.companion.endpoint` | wie oben, soweit dein Dienst es kann (POST `{ prompt, lang }` → `{ text }`) |
| gehostet, ohne Dienst | Wikipedia | Artikel rund um den Standpunkt, mit Link (CC BY-SA 4.0) |
| ohne Netz | Kartendaten | ein paar Sätze aus den OpenStreetMap-Namen, ohne KI |

Der Begleiter redet nie von selbst und kennt nur den Ort deiner Figur, nie deinen echten Standort.
KI-Texte können sich irren; die Karte sagt das unter jeder Antwort dazu.

## Neu in Fassung 3: Bibliotheken, Jetpack, Weltraumflug, echte Daten

**Bibliothek.** TERRA hat jetzt eine Foto- und Modellbibliothek (`app/assets/library/`, 67 Einträge,
57 MB, vier Bereiche): Bodenmaterialien, Fassaden und Dächer, Menschen und Raumanzug, Aufnahmen der
Himmelskörper. Jeder Eintrag steht mit Urheber, Lizenz und Quelle in einem Manifest; neue Einträge
holt `npm run assets` aus einer Quellenliste, prüft die Lizenz und rechnet die Größen für die drei
Qualitätsstufen. Alle Quellen: [`docs/CREDITS.md`](docs/CREDITS.md) und im Menü unter „Über TERRA“.

**Boden und Landschaft** ([`docs/ground.md`](docs/ground.md)). 14 fotografierte Bodenmaterialien
(Asphalt, Pflaster, Rasen, Wiese, Waldboden, Fels, Schnee …), gemischt nach der Landnutzung aus
OpenStreetMap. Sechs Baumarten als 3D-Modelle in der Nähe und als Bilder in der Ferne, Wasser mit
Wellen, Grasbüschel auf der hohen Stufe, eine Fernsicht mit Siedlungen und Nachtlichtern. Optional
eine Luftbild-Ebene (Sentinel-2 cloudless 2016 von EOX, in den Einstellungen einschaltbar, braucht Netz).

**Stadt** ([`docs/city.md`](docs/city.md)). Fassaden und Dächer tragen Fotos echter Materialien
(19 Stück), Dächer haben Formen, Kamine und Gauben, Häuser Balkone und Türen. Brücken sind begehbar,
es gibt Tramgleise mit Fahrdraht, Ampeln, Zebrastreifen, acht Fahrzeugarten, die an Ampeln halten,
und Schilder mit den echten Straßen- und Ladennamen.

**Mensch, Jetpack, Raumanzug** ([`docs/avatar.md`](docs/avatar.md)). Vier Menschen (Microsoft
Rocketbox, MIT) mit Geh-, Lauf- und Flugbewegung, ein Jetpack mit Flammen, Staub und Brustlampe,
Ich-Perspektive, und für den Kosmos der Raumanzug der NASA (EMU, gemeinfrei).

**Weltraum** ([`docs/space.md`](docs/space.md)). Erde, Mond, Planeten, Sonne, die fünf großen Monde
und die Milchstraße tragen Aufnahmen und Karten statt erzeugter Muster. Schiebst du die Höhenleiste
über die Obergrenze, steigst du aus Zürich durch die Atmosphäre in den Orbit. Im Kosmos schaltest du
zwischen Karte und Flug um: Im Flug steuerst du den Raumfahrer frei, die Leiste rechts regelt das
Tempo von Metern pro Sekunde bis weit über Lichtgeschwindigkeit (TERRA sagt dazu, dass das nicht
geht), nahe an einem Körper bremst der Flug von selbst, „Flieg zu …“ bringt dich ans Ziel.

**Echte Daten** ([`docs/live.md`](docs/live.md)). Sonnenflecken und Flares, Sonnenwind, Kp-Index,
koronale Massenauswürfe mit Ankunftszeit, Polarlicht-Oval, ISS-Bahn und Erdbeben kommen von NOAA,
NASA, USGS und CelesTrak, sobald diese Dienste erreichbar sind. Ohne Netz zeigt TERRA den großen
Sonnensturm vom Mai 2024 aus einem mitgelieferten Archiv, jede Zahl darin ist belegt.

**Hosten und offline.** [`docs/HOSTING.md`](docs/HOSTING.md) beschreibt das Hosten als statische
Seite und einen kleinen Proxy für die Datendienste. In den Einstellungen holt „Für offline
speichern“ die ganze Bibliothek auf das Gerät. Mitbauen: [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).

## Neu in Fassung 2: Kino-Bild und Kosmos

**Bild.** Die Welt wird jetzt wie in aktuellen Spielen gerechnet: HDR-Zwischenbild, Bloom,
Kontaktschatten (Umgebungsverdeckung), Lichtstrahlen, Filmkurve und Farblook je Tageszeit
(`render/post.js`). Der Himmel streut das Licht physikalisch, zeigt über 9000 echte Sterne und die
Milchstraße, und er spiegelt sich in Glas, Wasser, Lack und nassem Asphalt (`render/sky.js`).

**Stadt.** Fassaden haben Tiefe: Fensterlaibungen, Rahmen, Vorhänge und Innenräume hinter dem Glas,
die sich mit dem Blickwinkel verschieben; dazu Ladenzeilen, Ziegel, Beton und spiegelnde Glasfronten.
Dächer bekommen Ziegelreihen, Mansarden, Attiken und Technikaufbauten. Auf der Straße liegen
Markierungen (in Amerika gelb), Gehwege mit Bordstein, Laternen mit Lichtkegeln. Autos fahren auf
den echten Straßen, auf der richtigen Seite, bremsen für dich und parken am Rand
(`life/traffic.js`). Bäume sind gemalte Kronen im Wind, im Winter kahl. Regen macht den Asphalt
spiegelnd; liegt am Ort wirklich Schnee, liegt er auch in TERRA.

**Kosmos.** Wer den Globus weiter wegzieht, verlässt die Erde: Mond, Planeten an ihrem heutigen Ort
(mit Zeitraffer), echte Nachbarsterne, die Milchstraße, die Lokale Gruppe, Galaxienhaufen und der
Rand des beobachtbaren Universums – eine einzige stufenlose Bewegung über 20 Größenordnungen
(`cosmos/`). Was davon gemessen und was gebaut ist, steht unten.

**Ehrlich zum Anspruch.** Das ist ein großer Schritt weg vom „billigen Computerspiel“, aber kein
GTA 6: Dort stecken Tausende handgebauter Modelle und Texturen. TERRA erzeugt jede Stadt der Erde aus
offenen Daten – ohne ein einziges Bild. Fotorealismus für jeden Ort bräuchte Luftbild-3D-Daten
(z. B. Googles „Photorealistic 3D Tiles“, kostenpflichtig und nur online) oder eine native Engine.
Die Architektur lässt beides zu (siehe `docs/ARCHITECTURE.md`).

## Schnellstart

Voraussetzung: Node.js 18 oder neuer. Es gibt keinen Build-Schritt und keine Laufzeit-Abhängigkeiten.

```bash
npm run dev          # startet http://localhost:8080
```

Der Server zeigt auch eine Adresse im lokalen Netz, die du auf dem Telefon öffnen kannst.

### Als App aufs Telefon (PWA)

1. Den Ordner `app/` auf einen beliebigen statischen Webspace mit HTTPS legen
   (GitHub Pages, Netlify, Cloudflare Pages, eigener Server). Es ist nur dieser Ordner nötig.
2. Die Adresse auf dem Telefon öffnen.
3. **iPhone/iPad:** in Safari „Teilen“, dann „Zum Home-Bildschirm“.
   **Android:** in Chrome „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.

Danach startet TERRA im Vollbild wie eine App, auch ohne Netz. Besuchte Orte bleiben auf dem
Gerät gespeichert und funktionieren offline.

Nach Änderungen am Code einmal `npm run shell` ausführen. Das erneuert die Dateiliste des
Service Workers (`app/sw-files.js`) und die Kennung in `app/sw.js`, damit installierte Apps die neue Version laden. Sie laden sie
nebenbei als Ganzes und zeigen am Globus „Eine neue Fassung ist da“; bis zum Neustart läuft die alte unverändert weiter.

### Als native App (iOS/Android) mit Capacitor

`capacitor.config.json` ist vorbereitet (`webDir: app`). Mit installiertem Xcode bzw. Android Studio:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap add ios && npx cap add android
npx cap sync
npx cap open ios      # oder: npx cap open android
```

Das ist nicht von mir gebaut und getestet worden (dafür braucht es Xcode und das Android SDK).
Bekannte Einschränkung: Im iOS-WebView steht der Cache-Speicher des Browsers nicht immer zur
Verfügung. Für dauerhaftes Offline-Speichern in der nativen Hülle wäre ein Dateisystem-Adapter
in `src/data/tile-io.js` der nächste Schritt.

## Steuerung

| | Touch | Tastatur und Maus |
|---|---|---|
| Gehen | linke Bildschirmhälfte ziehen | W A S D oder Pfeiltasten, Umschalt = schneller |
| Umsehen | rechts ziehen | ziehen |
| Zoomen | zwei Finger | Mausrad |
| Springen, Jetpack zünden, landen | runder Knopf unten rechts | Leertaste |
| Steigen und sinken | Höhenleiste rechts schieben | E und Q |
| Globus drehen, Ort wählen | ziehen, tippen | ziehen, klicken |
| Nah an die Figur, in ihre Augen | zwei Finger zusammenziehen, am Anschlag weiter | Mausrad |
| Reisebegleiter fragen | Sprechblasen-Knopf unten rechts | ebenso |
| Ins All steigen | Höhenleiste oben halten: ab 3 km geht es ohne Halt bis in die Umlaufbahn | E halten |
| Unterwegs schweben oder umkehren | Leiste loslassen oder nach unten ziehen | Q |
| Aus dem All landen | im Flug über der Erde „Hier landen“ | ebenso |
| Tour starten, beenden | „Touren“ auf dem Startbild oder der Knopf mit den Wellen; antippen zeigt die Steuerung, ziehen heißt umsehen | ebenso |
| Tauchen, auftauchen | über tiefem Wasser die Höhenleiste nach unten, zum Auftauchen nach oben | Q und E |
| Mit dem Gerät steuern | Menü → Einstellungen: „Neigen“ oder „Umsehen“ | |
| Im Kosmos fliegen | unten „Flug“ wählen, dann steuern wie am Boden; Tempo an der Leiste rechts | ebenso |

## Woher die Welt kommt

| Was | Quelle | Hinweis |
|---|---|---|
| Gebäude, Straßen, Wasser, Landnutzung, Namen | OpenStreetMap im OpenMapTiles-Schema, Kacheln von OpenFreeMap | kein Schlüssel nötig |
| Relief | Terrain Tiles (Mapzen) aus der Registry of Open Data on AWS, Terrarium-Format | kein Schlüssel nötig |
| Wetter, Zeitzone | Open-Meteo | abschaltbar |
| Ortssuche | Photon (komoot), nur beim Absenden | der eingebaute Atlas mit rund 130 Orten sucht offline |
| Küstenlinien des Globus | Natural Earth | liegt bei |

Alle Adressen stehen in `app/src/config.js`. TERRA hat kein eigenes Backend und kein Konto.
Kacheln werden beim ersten Besuch geladen und danach vom Gerät gelesen.

**Was echt ist und was geschätzt:** Grundrisse, Straßenverläufe, Gewässer, Wälder, Parks und alle
Namen sind Daten. Gebäudehöhen stammen aus OpenStreetMap, wo sie eingetragen sind; sonst schätzt
TERRA sie aus der Grundfläche. Dachformen kleiner Häuser, Fenster und die lockeren Bäume in
Wohngebieten sind ergänzt. Fassaden und Texturen gibt es bewusst nicht: TERRA zeigt die Erde als
ruhiges, leuchtendes Modell.

### Welt-Pakete

Unter `app/packs/` können Orte komplett mitgeliefert werden; sie funktionieren ohne Netz. Enthalten
ist `zurich` (Vektordaten: OpenMapTiles-Beispieldatensatz Zürich, © OpenStreetMap-Mitwirkende).
**Das Relief dieses Pakets ist schematisch:** Es ist aus den Gipfelhöhen in OpenStreetMap
interpoliert, weil ich in meiner Arbeitsumgebung kein vermessenes Höhenmodell laden konnte. Mit
Netz lädt die App für Zürich wie für jeden anderen Ort das echte Relief; dazu den Ordner
`app/packs/zurich/t/` löschen und den Abschnitt `terrain` aus `pack.json` entfernen.

Eigene Pakete baut `tools/build-pack.py` aus einer MBTiles-Datei im OpenMapTiles-Schema.

## Was echt ist – und was nicht

| Echt (gemessen, gerechnet, fotografiert) | Gebaut (plausibel, nicht gemessen) |
|---|---|
| Grundrisse, Straßen, Wasser, Namen, Landnutzung (OpenStreetMap), Relief (offene Höhenmodelle) | Gebäudehöhen, wo OpenStreetMap keine kennt; Dachformen, Fenster, Balkone, Türen |
| Materialfotos auf Böden, Fassaden und Dächern | Welches Material ein Haus trägt: aus Gebäudeart und Region geschätzt, es sind nicht die Fotos der Häuser selbst |
| Straßen- und Ladennamen auf Schildern | Bäume außerhalb erfasster Flächen, Laternen, Verkehr, Fahrzeuge |
| Ort von Erde, Mond, Planeten und den fünf großen Monden zum gewählten Zeitpunkt (JPL-Bahnelemente), Neigung und Drehung nach IAU | Ringe und Wolken im Detail |
| Erde: NASA Blue Marble; Mond: Lunar Reconnaissance Orbiter; Io, Europa, Ganymed, Kallisto, Titan: Mosaike von USGS und NASA | Planeten und Sonne: Karten von Solar System Scope (CC BY 4.0), laut Anbieter nach NASA-Daten gestaltet – bearbeitete Karten, keine Rohaufnahmen |
| Milchstraße am Himmel: Panorama von ESO/S. Brunier; 9230 Sterne aus dem HYG-Katalog | Die Milchstraße von außen, das kosmische Netz und die Hintergrundstrahlung als Bild der Struktur |
| Sonnenwind, Kp, Flares, Massenauswürfe, Erdbeben, ISS-Bahn: Messwerte der Dienste oder des Archivs vom Mai 2024 | Gestalt der Sturmfronten, der Parker-Spirale und der Magnetosphäre: Modelle, die von den Messwerten angetrieben werden |
| Meeresboden, grob (aus dem Höhenmodell) | Grund von Seen und Flüssen; alles, was dort wächst und schwimmt (GENESIS) |
| Regen, Sonnenuntergang und Umlaufzeiten in den Touren | Nebelmeer und gestelltes Licht (die App schreibt „gestellt“ dazu); die ganze Welt von GENESIS |

## Stand der Prüfung

Fassung 14: siehe `docs/pruefbericht-14.md` und `docs/kern/bericht.md`. Fassung 13: `docs/pruefbericht-13.md`, dazu `docs/messlatte.md` (was GENESIS kann) und `docs/messung.md` (Last). Fassung 12: `docs/pruefbericht-12.md`,
Fassung 11: `docs/pruefbericht-11.md`, Fassung 10: `docs/pruefbericht-10.md`.

Fassung 8 geprüft (dieselbe Umgebung: Headless-Chrome mit Software-WebGL, 390 × 844, Touch-Emulation, Zürich-Paket):

- **Figur** auf der Figurenbühne (`tools/test/avatar/stage.html`): Stand von vorn und hinten, Gesicht, Gehen, Laufen,
  Flug, Schweben, Rücken mit Jetpack, Hand, Füße; dazu drei Weltszenen (Kai, Café, Flug über den Dächern). Bilder in
  `docs/bilder-8/`.
- **Alle drei Stufen** im Rauchtest (Tag, Nacht, Kosmos) ohne Shader- oder Seitenfehler.
- **Mars und Merkur** im Kosmos, vorher/nachher (`tools/test/space/bodies.py`).
- **Klang** (`klang8-check.py`) – die Rechnung, nicht der Höreindruck: fünf neue Aufnahmen laden; Pegel der Betten in
  sieben Lagen (Platz nur tags, Meer nur an der Küste, Frösche nur nachts am Süßwasser); Helm aus in der Welt, an im
  Raumflug; Ausgang höchstens −4,8 dB Spitze. Die Tonprüfung aus Fassung 6 liefert dieselben Werte wie zuvor.
- **Aufwand der neuen Figur** (Software-Renderer): 13 000 bis 80 000 Dreiecke mehr je Bild, Bildzeit 5 bis 12 % länger
  als mit Mara.

**Nicht geprüft in Fassung 8:** echte Geräte (das iPhone 13 ist das Ziel, gelaufen ist dort nichts – Bildrate, Wärme
und Speicher mit der größeren Figur sind offen); der Ton aus Lautsprecher oder Kopfhörer; Brandung an einer echten
Küste (im Zürich-Paket gibt es kein Meer – geprüft ist die Entfernungsrechnung an einer gesetzten Maske); Stufe „Hoch“
am Schreibtisch mit den 4096er-Karten von Mars und Merkur (der Software-Renderer bleibt auf der mittleren Stufe).

Fassung 7 geprüft (dieselbe Umgebung wie bisher: Headless-Chrome mit Software-WebGL, 390 × 844, Touch-Emulation,
Zürich-Paket; Szenarien unter `tools/test/`):

- **Vergleichsbilder** vorher/nachher an sechs Stellen (Kai am Abend, Gasse am Morgen, Café aus der Nähe, Haltestelle im
  Regen, Wohnviertel bei Nacht, 120 m über Dächern und See), Telefon-Stufe „Hoch“.
- **Baustile anderer Regionen** über `?style=`: Nordamerika und Ostasien an zwei Stellen gesehen (Ziegel und Schiebefenster
  bzw. Fliesen, Beton und Aluprofile, Flachdächer). Die übrigen zwölf Stile sind nicht einzeln angesehen worden.
- **Alle drei Stufen** („Sparsam“, „Ausgewogen“, Telefon-„Hoch“) ohne Shader-Fehler, bei Tag und Nacht.
- **Klang** (`klang-check.py`) – geprüft ist die Rechnung, nicht der Höreindruck: alle 20 Aufnahmen lassen sich laden;
  die Abtastung erkennt Straße, Wald und freie Lage; 45 Vogelrufe in zwei gerechneten Minuten morgens im Wald, keiner im
  Regen und in der Gasse; drei Glockenklänge zur vollen Stunde; Pegel am Ausgang zwischen −37 dB (Sommernacht) und
  −23 dB (Flug, Gewitter), keine Übersteuerung.

**Nicht geprüft in Fassung 7:** echte Geräte (Bildrate, Wärme, Speicher – das iPhone 13 ist das Ziel, gelaufen ist dort
nichts); der Ton aus Lautsprecher oder Kopfhörer; ob die nach Messwerten gewählten Aufnahmen gut klingen; Orte außerhalb
des Zürich-Pakets (die Prüfumgebung erreicht die Kartenserver nicht); Stufe „Hoch“ am Schreibtisch; Winter.

Fassung 6 geprüft (Headless-Chrome mit Software-WebGL, 390 × 844, Touch-Emulation, Zürich-Paket, Stufe
„Ausgewogen“ = Grundstufe auf Telefonen; Szenarien unter `tools/test/`):

- **Vergleichsansichten** (`vergleich.py`): 13 Orte, je Blickrichtung und Gegenrichtung, drei davon zusätzlich im
  Querformat und aus der Ich-Kamera – 40 Bilder vorher (Fassung 5), 40 nachher, feste Uhr (21. Juni), gestelltes
  Wetter, fester Zufall. Deutlich verändert: Café, Plakatwand, Haltestelle, Ufer. Wenig verändert: der Limmatquai an der
  gewählten Stelle (Festmacher, Bank, Stehende; das nächste Café liegt abseits). Unverändert oder fast:
  die Gasse, Landstraße, Wald, Berg, Blick über die Dächer. Einzelheiten: [docs/pruefbericht-6.md](docs/pruefbericht-6.md).
- **Ausstattung** (`props-check.py`, `props-stable.py`): gleiche Verteilung bei Deutsch/Englisch, bei Stufe
  „Ausgewogen“/„Hoch“ und zu verschiedenen Tageszeiten (identische Prüfwerte je Kachel); in vier Kacheln mit 3148
  Gegenständen nichts außerhalb der eigenen Kachel, nichts im Wasser, nichts auf der Fahrbahn, nichts doppelt,
  nichts schwebend – ein Gegenstand steht laut Kollisionsabfrage in einem Haus (wird beim Zeichnen ausgelassen).
- **Bewegung** (`walk-check.py`): Ein Cafétisch hält die Figur auf (nächster Abstand 0,75 m), ein Gully nicht.
- **Ton** (`sound-check.py`) – geprüft ist die Rechnung, nicht der Höreindruck: Wasser rechts (Stereo-Lage +0,46),
  nach einer halben Drehung links (−0,56); Geschirr des Cafés voraus (0,03), nach einer Vierteldrehung links
  (−0,78); eine Tram wird von 45 m auf 12 m lauter (Pegel 0,029 → 0,103) und danach leiser, die Glocke schlägt
  einmal; 80 m über dem Ufer ist das Wasser still; Trittschall: Gasse Pflaster, Fahrbahn Asphalt, Ufer Gras.
- **Offline-Start in Zürich** (`offline-start.py`): zweimal mit Netz geladen, Netz getrennt, neu geladen – die
  Welt steht, die Ausstattung ist da, keine Seitenfehler (Hülle 175 Dateien, das Modell der Ausstattung gehört dazu).
- **Kosten** (`perf.py`, vier Orte): 68–74 → 80–88 Zeichenaufrufe; die Ausstattung bringt 7 000–22 000 Dreiecke
  zu rund 1 Mio.; Geometrien 106–109 → 123–131, JavaScript-Speicher 181–182 → 183–185 MB. Die Bildzeit ohne Grafikkarte liegt
  vorher wie nachher bei 0,36–0,47 s und sagt über ein Telefon nichts.
- Dazu Rauchtest (Stufen „Sparsam“ und „Ausgewogen“) und Steigflug bis 58 km ohne Fehler.

**Nicht geprüft:** echte Geräte (Bildrate, Wärme, Speicher – das Ziel von 30 Bildern je Sekunde ist nicht
belegt), Ton aus einem Lautsprecher, ein zweiter Ort außerhalb Zürichs (die Prüfumgebung erreicht die
Kartenserver nicht; die Regeln kennen keinen Ort, gesehen wurden sie aber nur im Zürich-Paket), Winter
(die Regeln sind geschrieben, Bilder gibt es nur vom Sommer), Stufe „Hoch“ am Schreibtisch.
**Nicht gemacht:** Fassaden gliedern, Material-Überlagerungen aus der Nähe, Pfützen und Spiegelungen, Blattlicht,
Übergang zur Fernlandschaft, ein genaues Gelände- und Wahrzeichen-Paket, sitzende Menschen.

Fassung 5 geprüft (dieselbe Umgebung): der Aufstieg aus 3 km bis in die Umlaufbahn als Bildfolge
(`ascent-check`, Stufen „Ausgewogen“ und „Sparsam“) und der Wiedereintritt aus 420 km bis zum Anflug über
Zürich (`descent-check`) – beides ohne Schleier, die Höhe von Welt und Kosmos stimmt bei der Übergabe auf
unter einen Kilometer überein. **Nicht geprüft:** wie flüssig die Übergabe auf einem Telefon läuft (für knapp
zwei Sekunden werden zwei Szenen gezeichnet); der Wiedereintritt über einem Ort, dessen Kacheln erst aus dem
Netz kommen (in der Prüfung lag Zürich bereit; ist das Land nach zwölf Sekunden nicht da, übernimmt die Welt
trotzdem).

Fassung 4 geprüft (dieselbe Umgebung, eigene Szenarien unter `tools/test/`): Wiederanlauf nach
weggenommenem Grafikspeicher im echten Lauf (`gfx-check`), Absturzschutz als Ablauf mit
nachgestelltem Speicher, Porträt-Zoom und zurücktretende Anzeige (`close-check`), Gewitter bei Tag
und Nacht mit Blitz und ankommendem Donner (`storm-check`), Passanten in der Altstadt
(`people-check`), Reisebegleiter mit Kartendaten sowie nachgestelltem Wikipedia und Claude
(`guide-check`).

**Nicht geprüft in Fassung 4:** ein echter Absturz auf einem echten Telefon (der Schutz ist gebaut,
aber ob er dein Gerät rettet, zeigt erst dein Test); Donner, Regen und die Stimme des Begleiters
wurden nie gehört; der Begleiter lief nie gegen das echte Claude und nie gegen das echte Wikipedia;
die Stufe „Hoch“ lief in den Prüfungen nur in der Telefon-Variante.

Fassung 3 geprüft (Headless-Chrome, Software-WebGL, 390 × 844, Zürich aus dem Paket), nach dem
Zusammenführen aller Teile: alle drei Qualitätsstufen bei Tag, Nacht und im Kosmos ohne Fehlermeldung;
Stadt, Park, See und Altstadtgasse; Flug zum Mond, zum Saturn und zurück; der Sonnensturm vom Mai 2024
aus dem Archiv; Menü mit Quellenangaben; „Für offline speichern“ mit echtem Service Worker
(218 Dateien im Speicher). Die fünf Teilbereiche haben eigene Prüfszenarien unter `tools/test/`.

**Nicht geprüft in Fassung 3:**

- Kein einziger echter Server: Karten, Wetter, Luftbild und alle Datendienste liefen nur gegen
  nachgestellte Antworten im selben Format. Ob die Datendienste Anfragen aus dem Browser zulassen
  (CORS), ist offen; `docs/HOSTING.md` hat dafür den Proxy.
- Kein echtes Gerät: Bildrate, Speicherbedarf der Fotos und Ladezeiten auf Telefonen sind unbekannt,
  ebenso Safari auf iOS. Wenn es ruckelt: Einstellungen → Qualität → „Sparsam“.
- Der Klang (Jetpack, Umgebung) wurde nie gehört, nur gestartet.
- Orte außerhalb von Zürich: Von 14 regionalen Baustilen ist nur der mitteleuropäische gesehen worden.
- Fenster sind gezeichnet, nicht fotografiert.

Fassung 2 zusätzlich geprüft (Headless-Chrome, Software-WebGL, 390 × 844): alle drei
Qualitätsstufen ohne Shader-Fehler; Tag, goldene Stunde, Nacht, Regen in der Dämmerung;
Hauptstraße mit Markierungen, Laternen und Verkehr; die ganze Kosmos-Reise über die Maßstabsleiter,
Hinausziehen vom Globus und Rückkehr. **Nicht geprüft:** die Bildrate der neuen Pipeline auf
echten Telefonen – sie ist deutlich aufwendiger als Fassung 1. TERRA regelt die Auflösung selbst
nach; wenn es ruckelt, im Menü unter Einstellungen die Qualität auf „Niedrig“ stellen.

Geprüft in Headless-Chrome mit Software-WebGL, Hochformat 390 × 844, dazu der Start und die
Landung in Zürich in der eingebetteten Ansicht (Desktop-Breite):

- Start, Globus, Suche, Stimmungs-Reisen, Abtauchen, Ankunft, Rückkehr in den Orbit
- Zürich aus dem Paket und über nachgestellte Netz-Quellen mit denselben Formaten
  (TileJSON, gzip-komprimierte Vektor-Kacheln, Terrarium-PNG, Wetter-JSON), inklusive Cache
- Gehen mit Kollision, Landen auf Dächern, Schweben über Wasser, Aufstieg bis zum Orbit
- Touch-Eingabe (Stick, Umsehen, Höhenleiste), Licht setzen, Postkarte, Menüs
- Tag, goldene Stunde, Nacht, Regen

**Nicht geprüft:** der Abruf von den echten Servern (meine Umgebung lässt keine Verbindung zu
ihnen zu), die Bildrate auf echten Telefonen und Safari auf iOS. Der Code hält sich an das, was
aktuelle Mobil-Browser unterstützen (WebGL 2, Modul-Worker, OffscreenCanvas); sollte ein Gerät
keine Worker starten können, rechnet dieselbe Pipeline im Hauptthread.

## Architektur in einem Absatz

Kein Single-File: rund 530 ES-Module mit rund 68 000 Zeilen in klar getrennten Schichten, verdrahtet an
genau einer Stelle (`src/app.js`). Geodaten werden in Workern zu fertiger Geometrie; das Rendering
kennt keine Kartendaten, das Gameplay kein three.js-Material, die Oberfläche liest nur. Neues hängt
sich an drei Stellen ein, ohne den Kern anzufassen: Erweiterungen (`src/features.js`), Ebenen im
Kosmos (`cosmos.addLayer`) und Einträge der Bibliothek (`src/library/library.js`). Avatare sind
reine Zustände in Erdkoordinaten, die über austauschbare Transporte laufen. Details, Ereignisse und
Erweiterungspunkte: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Lizenzen

Kartendaten © OpenStreetMap-Mitwirkende (ODbL). Schema © OpenMapTiles (CC BY). Sterne: HYG-Datenbank
v3.8 von David Nash (astronexus.com), CC BY-SA 4.0 – `app/assets/data/stars.json` ist ein daraus
gefilterter Auszug und steht unter derselben Lizenz. Bibliotheken und
Schriften: siehe `app/vendor/LICENSES.txt` und `app/assets/fonts/LICENSES.txt`.

Fotos, Modelle und Aufnahmen der Bibliothek: ambientCG, Poly Haven und TextureCan (CC0), Texturen
aus dem OpenStreetMap-Wiki (gemeinfrei), Microsoft Rocketbox und EZ-Tree (MIT), NASA und USGS
(gemeinfrei), Solar System Scope, ESO/S. Brunier und Babylon.js (CC BY 4.0). Daten zum Sonnensturm:
NASA, NOAA, GFZ Potsdam und Hayakawa et al. 2025 (CC BY 4.0). Die vollständige Liste mit jedem
einzelnen Eintrag steht in [`docs/CREDITS.md`](docs/CREDITS.md). Luftbild-Ebene: Sentinel-2 cloudless
von EOX, die Nennung erscheint im Bild, sobald die Ebene eingeschaltet ist. Der Wortschatz von GENESIS
(`app/assets/library/wortschatz.json`) ist aus OdeNet und wordfreq (CC BY-SA 4.0), WordNet (© Princeton University) und
CILI (CC BY 4.0) abgeleitet und steht unter CC BY-SA 4.0.
