// Wie die Himmelskörper klingen: ihre Umlaufzeit, um viele Oktaven nach oben versetzt (Ton = 2^n / Umlaufzeit, die Oktave ist frei gewählt).
// Die Zahlen sind echt; hören kann man sie im All natürlich nicht.

/** Umlaufzeiten in Tagen (siderisch; NASA Planetary Fact Sheet) – beim Mond um die Erde, sonst um die Sonne. */
const PERIOD = { mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.98, jupiter: 4332.589, saturn: 10759.22, uranus: 30685.4, neptune: 60189, moon: 27.3217, io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.689, titan: 15.945 };
/** Ton eines Himmelskörpers im Bereich lo … 2·lo Hz. */
export function planetTone(key, lo = 98) {
  const p = PERIOD[key]; if (!p) return null;
  let f = 1 / (p * 86400); while (f < lo) f *= 2;
  return f;
}
