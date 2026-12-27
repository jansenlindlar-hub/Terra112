# Die Idee

## Drei Hypothesen

| | Wo steckt die Erfahrung? | Was ändert sich beim Lernen? | Wie entsteht daraus Neues? | Woran sie scheitern könnte |
|---|---|---|---|---|
| **1 Worte** | in der Sprache | Teilstücke, die in mehreren Lösungen gleich sind, werden ein neuer Schritt | Was vorher sechs Schritte tief lag, liegt jetzt drei tief | Fremde Aufgaben teilen keine Stücke; jedes weitere Wort macht die Suche nur breiter |
| **2 Gewohnheit** | in Zahlen | Reihenfolge und Preis der Schritte | Derselbe Raum, aber das Wahrscheinliche zuerst | Der Vorteil verschwindet, sobald andere Aufgaben kommen |
| **3 Das Vergebliche** | in Verboten | Aus nutzlosen Versuchen werden Gesetze: „Die Summe der umgedrehten Reihe ist die Summe der Reihe“ | Der Raum wird kleiner, das Übrige rückt näher | Das Nachsehen kostet mehr, als es spart |

Die erste ist bekannt (DreamCoder, Stitch); die vorhandene GENESIS-Bibliothek der Evolution beruht darauf. Die zweite ist das, was neuronale Netze tun. Die dritte ist meine eigene. Ob anderswo schon jemand so vorgeht, habe ich nicht geprüft; eine Neuheit behaupte ich nicht.

**Was ich beim Entwickeln sah:** 58 bis 62 % aller Vorschläge der Suche waren vergeblich. Aus 1.481 Fragen an die eigene Sprache wurden 473 Gesetze. Bei gleicher Schrittzahl brachten sie zwei bis drei Aufgaben mehr, an der Uhr aber nichts: Das Nachsehen fraß den Gewinn. Genau die Beobachtung, an der die Hypothese scheitern konnte. Verbote sparen einen Faktor, Worte sparen ganze Stufen.

Umgesetzt ist die Verbindung: Worte als Grundlage, Verbote und Reihenfolge als Teil der Methode, die GENESIS selbst umbauen darf.

## Das Band

Deine Vermutung war, dass eine einzige einfache Beziehung mehrere Aufgaben zugleich übernehmen kann. Hier hat sie drei Stellen:

    von —weg→ nach

| leer ist | dann ist es | Beispiel |
|---|---|---|
| nichts | eine Erinnerung | [3, 7, 2] —Summe→ 12 |
| nach | eine Vorhersage | [3, 7, 2] —Summe→ ? |
| von | eine Handlung | ? —Summe→ 12 |
| weg | eine Erfindung | [3, 7, 2] —?→ 12 |

Der Weg ist selbst ein Ausdruck und kann darum an der Stelle „von“ oder „nach“ eines anderen Bands stehen. Zwei Wege mit einem gemeinsamen Stück ergeben ein Werkzeug. Zwei Wege mit immer gleichem Ergebnis ergeben ein Gesetz. Zwei Arten zu suchen, an denselben Aufgaben gemessen, ergeben eine bessere Methode.

Daraus folgt der Satz, nach dem der Kern gebaut ist: **Ein Vorgang, drei Gegenstände.** Dieselbe Suche füllt leere Wege in Aufgaben, in der eigenen Sprache und in der eigenen Art zu suchen.

Ob das die Sache wirklich einfacher macht, prüft ein kleiner Versuch (Ergebnisse, Abschnitt „Eine Beziehung, vier Fragen“).

## Ein Lernschritt, durchgerechnet

`node tools/kern/beispiel.mjs` rechnet ihn im laufenden Kern vor.

**Zustand davor.** Drei gelöste Aufgaben, kein Werkzeug:

    größter Sprung            groesstes(ohne_erstes(a) − ohne_letztes(a))
    kleinster Sprung          kleinstes(ohne_erstes(a) − ohne_letztes(a))
    Sprünge der Größe nach    sortiere(ohne_erstes(a) − ohne_letztes(a))

**Regel der Veränderung.**

1. Je zwei Teilstücke übereinanderlegen. Gleiches bleibt stehen, Verschiedenes wird ein Eingang ◻.
2. Nutzen = (Quellen − 1) · (feste Schritte − 1) − 0,6 · Eingänge − 0,15 · feste Schritte. Zehn Lösungen derselben Aufgabe sind eine Quelle.
3. Liegt der Nutzen über 2,5, bekommt das Stück einen Namen, und alle Lösungen werden mit ihm geschrieben.

Hier: (3 − 1) · (3 − 1) − 0,6 · 1 − 0,15 · 3 = 2,95.

**Zustand danach.** Ein Werkzeug, dieselben Lösungen halb so groß:

    Rikalo(◻) = ohne_erstes(◻) − ohne_letztes(◻)
    größter Sprung            groesstes(Rikalo(a))
    kleinster Sprung          kleinstes(Rikalo(a))
    Sprünge der Größe nach    sortiere(Rikalo(a))

**Die nächste Aufgabe**, „Anstiege zählen“: ohne Rikalo 4.193.137 Schritte, mit Rikalo 697.922. Der Name entsteht aus dem Inhalt; dieselbe Erfindung heißt überall gleich.

## Auslese

Jedes Wort wird in jeder Suche mit ausprobiert. Darum kostet ein Werkzeug auch dann, wenn es nichts nützt. Alle hundert Aufgaben fragt GENESIS an fremden Entwicklungsfällen bei jedem Werkzeug: Was wäre ohne dich gewesen? Wer mehr kostet, als er spart, wird in neuen Suchen nicht mehr ausprobiert. In alten Lösungen und in anderen Werkzeugen rechnet er weiter.

Beim Entwickeln zeigte sich etwas, das ich nicht erwartet hatte: Liest GENESIS nach ihren **eigenen alten** Aufgaben aus, wird sie auf Neuem schlechter (156 → 135 von 200). Nach **selbst erfundenen** Übungsaufgaben bleibt es gleich. Erst **fremde** Fälle machen sie besser (146 bis 156 → 146 bis 160, mit bis zu einem Viertel weniger Schritten). Wer sich nur an der eigenen Vergangenheit misst, wirft das Falsche weg.

## Bausteine von mir, Ergebnisse von GENESIS

| Von mir | Erst im Lauf entstanden |
|---|---|
| 32 Rechenschritte über Zahlen und Reihen | jedes Werkzeug, sein Inhalt, sein Name |
| fünf Suchzüge und ihre anfängliche Folge | die neue Folge, die Rangregel, die Gesetze |
| das Übereinanderlegen, die Nutzenformel, die Auslese | welche Werkzeuge bleiben |
| der Prüfstand für Geräte und die acht Teile | die Geräte, ihre Baugruppen, die Festigkeitsregel |
| die Liste der Einsatzorte, ihre Merkmale und Grenzen | die Regel an jedem Ort |
| wie eine Frage aussieht (gleich?, wann gleich?) | die Fragen, die Erwartungen, die Bedingungen |
