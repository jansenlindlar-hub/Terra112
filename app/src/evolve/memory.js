// Gedächtnis: versioniert, geprüft, in zwei Ständen. Geschrieben wird immer der ältere der beiden; erst wenn er ganz
// steht, ist er durch seine höhere Laufnummer der gültige. Bricht das Schreiben ab, gilt der andere weiter.
//
// Die Prüfsumme erkennt Beschädigung, nicht Absicht. Vor manipulierten Inhalten schützt etwas anderes: Jeder Leser im
// System prüft und begrenzt jeden Wert selbst (Programme durch die Sprache, Zahlen durch ihre Grenzen).
//
// GENESIS fasst ausschließlich Schlüssel an, die mit „evolve.“ beginnen.

export const VERSION = 1, LIMIT_SMALL = 60000, LIMIT_WORLD = 1.8e6, LIMIT_HIRN = 9e5;

/** Prüfsumme mit 53 Bit (cyrb53, gemeinfrei) */
export function checksum(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const seal = (data, seq = 1) => { const body = JSON.stringify(data); return `TERRA-GENESIS|${VERSION}|${seq}|${checksum(`${seq}|${body}`)}|${body}`; };

/** Namen, mit denen ein Objekt die Umwandlung in Text oder Zahl zum Absturz bringen könnte – auch verschlüsselt geschrieben (\\u…) */
const BAD = /"(?:toString|valueOf|toJSON|constructor|__proto__)"|\\u00/;
/** Öffnet einen Stand. @returns {{seq:number, data:object}|null} null: fehlt, beschädigt, fremd oder zu neu */
export function unseal(s) {
  try {
    if (typeof s !== 'string' || s.length > LIMIT_WORLD + LIMIT_HIRN * 1.4 || !s.startsWith('TERRA-GENESIS|')) return null;
    const p = []; let at = 0; for (let i = 0; i < 4; i++) { const j = s.indexOf('|', at); if (j < 0) return null; p.push(s.slice(at, j)); at = j + 1; }
    const body = s.slice(at), seq = Number(p[2]); if (Number(p[1]) !== VERSION || !Number.isSafeInteger(seq) || seq < 0 || p[3] !== checksum(`${seq}|${body}`)) return null;
    const data = BAD.test(body) ? JSON.parse(body, (k, v) => (/^(?:toString|valueOf|toJSON|constructor|__proto__)$/.test(k) ? undefined : v)) : JSON.parse(body);
    return data && typeof data === 'object' && !Array.isArray(data) ? { seq, data } : null;
  } catch { return null; }
}

/** Ein Fach mit zwei Ständen: name.a und name.b */
export class Slot {
  constructor(store, name, limit) { this.store = store; this.keys = [`evolve.${name}.a`, `evolve.${name}.b`]; this.limit = limit; this.seq = 0; this.next = 0; this.damaged = 0; this.bytes = 0; this.busy = null; }

  async load() {
    let best = null;
    for (let i = 0; i < 2; i++) {
      let raw = null; try { raw = await this.store?.get(this.keys[i], null); } catch { /* kein Speicher: kein Gedächtnis */ }
      const o = unseal(raw); if (raw !== null && raw !== undefined && !o) this.damaged++;
      if (o && (!best || o.seq > best.seq)) { best = o; this.next = 1 - i; this.bytes = raw.length; }
    }
    this.seq = best?.seq || 0;
    return best?.data || null;
  }

  /** Schreibt in den älteren Stand. @returns {Promise<boolean>} false: zu groß oder kein Speicher */
  async save(data) {
    if (!this.store) return false;
    await this.busy;
    const text = seal(data, this.seq + 1); if (text.length > this.limit) return false;
    this.seq++; const key = this.keys[this.next]; this.next = 1 - this.next; this.bytes = text.length;
    this.busy = (async () => { try { await this.store.set(key, text); } catch { /* beim nächsten Mal */ } })();
    await this.busy;
    return true;
  }
  async clear() { await this.busy; for (const k of this.keys) { try { await this.store?.del(k); } catch { /* war nicht da */ } } this.seq = 0; this.next = 0; this.bytes = 0; }
}
