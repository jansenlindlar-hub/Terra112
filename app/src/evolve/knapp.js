// Knapp aufschreiben: ein Programm als kurzer Text statt als Liste von Zahlenlisten. Verlustfrei, rund ein Drittel so lang –
// im selben Speicher haben damit fast dreimal so viele Werke Platz.
//
// Jeder Schritt: ein Zeichen für den Befehl, dann je Verweis der Abstand nach hinten (die meisten Verweise zeigen auf etwas
// kurz davor, das ist ein Zeichen). Zahlen stehen als Zahl da und enden mit einem Leerzeichen.

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-./:;<=>?@[]^_`{|', N = ABC.length, AT = new Map([...ABC].map((c, i) => [c, i]));   // 90 Zeichen, die in JSON keinen Schrägstrich brauchen
const put = (x) => { let s = ''; while (x >= N) { s += `~${ABC[x % N]}`; x = Math.floor(x / N); } return s + ABC[x]; };       // „~“: es folgt noch eine Stelle

/** @param {object} p Programm (n: Schritte, o: Ausgänge), B: Zahl der Eingänge und Speicherzellen */
export function knapp(p) {
  const B = p.sig.B; let s = '';
  p.nodes.forEach((q, i) => { s += put(q[0]); if (q[0] <= 1) for (let j = 1; j < q.length; j++) s += `${q[j]} `; else { s += put(q.length - 1); for (let j = 1; j < q.length; j++) s += put(B + i - 1 - q[j]); } });
  return `${s}}${p.outs.map((r) => put(B + p.nodes.length - 1 - r)).join('')}`;
}
/** @returns {{n:Array, o:Array}|null} Rohform für fromJSON (lang.js); dort wird alles geprüft */
export function lang(s, B) {
  if (typeof s !== 'string' || s.length > 20000) return null;
  let at = 0; const n = [], o = [], get = () => { let x = 0, m = 1; for (;;) { const more = s[at] === '~'; if (more) at++; const v = AT.get(s[at++]); if (v === undefined) return -1; x += v * m; if (!more) return x; m *= N; if (m > 1e9) return -1; } };
  while (at < s.length && s[at] !== '}') {
    const op = get(); if (op < 0 || n.length > 400) return null; const q = [op];
    if (op <= 1) for (let j = 0; j < (op ? 3 : 1); j++) { const e = s.indexOf(' ', at); if (e < 0) return null; q.push(Number(s.slice(at, e))); at = e + 1; }
    else { const k = get(); if (k < 0 || k > 6) return null; for (let j = 0; j < k; j++) { const d = get(); if (d < 0) return null; q.push(B + n.length - 1 - d); } }
    n.push(q);
  }
  if (s[at++] !== '}') return null; while (at < s.length) { const d = get(); if (d < 0 || o.length > 64) return null; o.push(B + n.length - 1 - d); }
  return { n, o };
}
