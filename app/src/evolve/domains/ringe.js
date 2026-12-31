// Fernstufe von Körpern und Quallen: Welche Höhen eines Profils muss man behalten, damit Scheiben, Taillen und Stufen auch
// mit wenigen Dreiecken sichtbar bleiben? Beginnt mit den Enden und nimmt immer die Stelle dazu, an der die gerade
// Verbindung am weitesten danebenliegt (Douglas und Peucker, gierig bis zur gewünschten Zahl).

/** @param {ArrayLike<number>} f Profil in gleichen Abständen, @param {number} n Zahl der Abschnitte @returns {number[]} n + 1 Stellen als Index */
export function keepRows(f, n) {
  const last = f.length - 1, on = [0, last];
  while (on.length < Math.min(n, last) + 1) {
    let best = -1, bd = 1e-9, at = 1, gap = 0;
    for (let k = 1; k < on.length; k++) { const a = on[k - 1], b = on[k]; if (b - a > gap) { gap = b - a; at = k; } for (let i = a + 1; i < b; i++) { const d = Math.abs(f[i] - f[a] - ((f[b] - f[a]) * (i - a)) / (b - a)); if (d > bd) { bd = d; best = i; } } }
    if (best < 0) best = (on[at - 1] + on[at]) >> 1;                                      // gerade Strecke: die längste Lücke halbieren
    on.push(best); on.sort((a, b) => a - b);
  }
  return on;
}
