// Von tools/kern/freigeben.mjs aus der Bibliothek geschrieben. Nicht von Hand ändern: Jede Zeile gehört zu einem Eintrag mit seinen Belegen.
// regel: Ausdruck (sprache.js), x0, x1 … sind die Merkmale des Orts in einsatz.js · stand: nur „erprobt“ arbeitet im Betrieb
export const FREIGABEN = {
  // (sichtbare Fläche · (Fehler jetzt / Dauer))
  'bauhuette.reihenfolge': {"regel":["mal","x0",["durch","x1","x3"]],"stand":"erprobt","id":"regel:bauhuette.reihenfolge@1","grund":"Sichtbarer Fehler beim Aufbau sinkt um 54,7 % (60 Bilder/s, besser in 12 von 12 Paaren) und 51,3 % (30 Bilder/s, 12 von 12), bei 773 ms je Bild um 17,5 %; Speicher +0,0 %"},
  // ((Höhe / Bildpunkte je Meter) < (2 + (2 + 2)))
  'bauhuette.nahstufe': {"regel":["kleiner",["durch","x3","x0"],["plus",2,["plus",2,2]]],"stand":"verworfen","id":"regel:bauhuette.nahstufe@1","grund":"Bildzeit im besten Fall 0,4 % kürzer, im schlechtesten 0,1 % länger; sichtbarer Unterschied bis 1,6 Stufen über dem bei 250 m (erlaubt 1,5), Lücken bis 7,2 % (erlaubt 1 %)"},
  // ((Bestes bisher − steht fest) < 1)
  'erfinder.hinstellen': {"regel":["kleiner",["minus","x1","x0"],1],"stand":"erprobt","id":"regel:erfinder.hinstellen@1","grund":"Zeit je Wunsch 35,5 % kürzer in Node, 35,9 % im Browser; Wert des Entwurfs +0,0 %, merklich schlechter in 0 von 200 Wünschen"},
  // (Dauer · (steht fest − Aussicht))
  'erfinder.reihenfolge': {"regel":["mal","x1",["minus","x2","x0"]],"stand":"verworfen","id":"regel:erfinder.reihenfolge@1","grund":"zusätzlich zur ersten Regel: Zeit −2,1 %, Wert +0,1 %"},
  // ((Tippfehler − Vorsprung) < 1)
  'gespraech.tippfehler': {"regel":["kleiner",["minus","x0","x4"],1],"stand":"erprobt","id":"regel:gespraech.tippfehler@1","grund":"richtige Wörter verdreht 14,6 % → 9,1 %, Vertipper erkannt 91,9 % → 92,8 % (6000 fremde Wörter)"},
  // ((2,1 − (Merker davor / sichtbare Fläche)) − ((nötig in, dorthin wo er hinsieht + Rang) · 0,022)), Merker: größte Rang der letzten Zeit; Fertiges wird erst gezeigt, wenn es nötig ist oder niemand hinsieht
  'bauhuette.voraus': {"regel":{"regel":["minus",["minus",2.1,["durch","x6","x3"]],["mal",["plus","x11","x0"],0.022]],"merker":{"g":["gross2","x1",["mal","x0",0.8]],"s":"e"},"strom":0,"zahl":null,"haelt":1,"davor":{"langsam":{"regel":["minus",0,1],"merker":null,"strom":0,"zahl":null},"schnell":{"regel":["minus",1,["durch","x2","x3"]],"merker":null,"strom":0,"zahl":null},"ab":0.3}},"stand":"erprobt","id":"regel:bauhuette.voraus@4","grund":"Nachgespielt an 120 unabhängigen Sitzungen gegen die Regel aus 0.15: Sprünge 65 %, ihr Gewicht 89 %, fehlende Feinheit 8 %, Berechnungen 126 %. Im echten Spiel, Chromium, 10 Wege: Sprünge 17 → 6 (0.14: 24), fehlende Feinheit 2087 → 91, Berechnungen 60 → 67. WebKit, 5 Wege: Sprünge 8 → 2, fehlende Feinheit 2153 → 0, Berechnungen 26 → 33. Alle vorher festgelegten Grenzen gehalten. Auf einem iPhone wurde nicht gemessen."},
};
