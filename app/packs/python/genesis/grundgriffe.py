# Kleine Handgriffe auf Werten, vorgegeben von Hand: etwas herausgreifen, umdrehen, zählen. Aufgabenlösungen stehen hier nicht
def erstes(x): return x[0]
def zweites(x): return x[1]
def letztes(x): return x[-1]
def vorletztes(x): return x[-2]
def rest(x): return x[1:]
def ohne_letztes(x): return x[:-1]
def umgedreht(x): return x[::-1]
def jedes_zweite(x): return x[::2]
def spalte_eins(m): return m[:, 0]
def spalte_zwei(m): return m[:, 1]
def ecke(m): return m[0, -1]
def anzahl(x): return len(x)
def schluessel(d): return list(d.keys())
def eintraege(d): return list(d.values())
def groesstes_paar(d): return max(d, key=d.get)
def buchstaben(t): return list(t)
def codes(t): return [ord(c) for c in t]
def stelle(x, i): return x[int(i)]
def fenster(x, n): return [x[i:i + int(n)] for i in range(0, len(x) - int(n) + 1)]
def bloecke(x, n): return [x[i:i + int(n)] for i in range(0, len(x), int(n))]
