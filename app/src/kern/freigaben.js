// Von tools/kern/freigeben.mjs aus der Bibliothek geschrieben. Nicht von Hand ändern: Jede Zeile gehört zu einem Eintrag mit seinen Belegen.
// regel: Ausdruck (sprache.js), x0, x1 … sind die Merkmale des Orts in einsatz.js · stand: nur „erprobt“ arbeitet im Betrieb
export const FREIGABEN = {
  // (sichtbare Fläche · (Fehler jetzt / Dauer))
  'bauhuette.reihenfolge': {"regel":["mal","x0",["durch","x1","x3"]],"stand":"experimentell","id":"regel:bauhuette.reihenfolge@1"},
  // (Höhe < (Bildpunkte je Meter · (Bildpunkte je Meter · Bildpunkte je Meter)))
  'bauhuette.nahstufe': {"regel":["kleiner","x3",["mal","x0",["mal","x0","x0"]]],"stand":"experimentell","id":"regel:bauhuette.nahstufe@1"},
  // ((Bestes bisher − steht fest) < 1)
  'erfinder.hinstellen': {"regel":["kleiner",["minus","x1","x0"],1],"stand":"experimentell","id":"regel:erfinder.hinstellen@1"},
  // (steht fest − (Aussicht + Dauer))
  'erfinder.reihenfolge': {"regel":["minus","x2",["plus","x0","x1"]],"stand":"experimentell","id":"regel:erfinder.reihenfolge@1"},
};
