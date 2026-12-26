// Das Land der Küstenregion, als ein Programm in der Sprache des Erbguts (evolve/lang.js). Prozessor (Gehen, Bauen, Bewuchs) und Grafikkarte
// (Wassertiefe) rechnen dieselbe Höhe. x zeigt nach Osten, z nach Süden aufs Meer hinaus, beides in Kilometern; heraus kommt der Anteil an AMP.
//
//   s     Abstand vom Ufer landeinwärts [km], negativ im Meer. Eine Bucht bei x = 0,3 gibt den Hafen.
//   Westen: Kalkklippe mit Karst dahinter. Mitte: Strand und Wiesenterrasse. Osten: flaches Land am Fluss. Norden: Hügel, dann die Hochfläche.
//   Meer: ein flacher Schelf, das Riff als langer Rücken davor, dahinter fällt der Grund ab.

export const AMP_KUESTE = 120;
export const LAND_KUESTE = `
ufer = 0.034 * sin(8.7 * x + 0.6) + 0.013 * sin(25 * x + 2.1) + 0.02 * sin(3.1 * x) - z
bx = x - 0.3
s = ufer - 0.11 * exp(0 - 75 * bx * bx)
strand = smooth(0, 0.03, s)
wiese = smooth(0.02, 0.08, s)
huegel = smooth(0.1, 0.52, s)
kw = smooth(0 - 0.09, 0 - 0.2, x)
klippe = smooth(0 - 0.002, 0.022, s) * kw
xf = 0.62 + 0.05 * sin(7 * z) + 0.02 * sin(19 * z)
df = x - xf
tal = exp(0 - 900 * df * df) * smooth(0 - 0.1, 0.02, s)
wellen = sin(5.2 * x + 1) * sin(4.1 * z + 0.4)
klein = sin(31 * x + 2 * sin(9 * z)) * sin(27 * z + 1.3)
land = 1.7 * strand + 2.6 * wiese + huegel * (30 + 15 * wellen + 2.4 * klein) + 0.5 * klein * wiese + klippe * (21 + 3.5 * sin(17 * x) + 1.2 * klein)
hoch = 46 * smooth(0.62, 0.95, s) * (0.8 + 0.2 * wellen)
raus = min(s, 0)
riff = exp(0 - 420 * (raus + 0.115) * (raus + 0.115)) * (0.6 + 0.4 * sin(14 * x + 1))
boden = 0 - 15 * (1 - exp(13 * raus)) + 5.6 * riff - 26 * smooth(0 - 0.16, 0 - 0.4, raus)
tief = mix(land + hoch, 0 - 0.9, tal * 0.94)
hoehe = (tief * smooth(0 - 0.001, 0.001, s) + boden) / 120
`;
/** Höhe in Metern ohne Übersetzer, nur zum Nachrechnen im Test */
