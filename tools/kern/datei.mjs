// Ablage in einer Datei. Angehängt wird Zeile für Zeile; ersetzt wird, indem die neue Fassung erst ganz daneben steht und dann den Namen bekommt.
import fs from 'node:fs';
export class Datei {
  constructor(pfad) { this.pfad = pfad; }
  async lies() { try { return fs.readFileSync(this.pfad, 'utf8'); } catch { return ''; } }
  async haenge(z) { fs.appendFileSync(this.pfad, z); }
  async ersetze(t) { const neben = `${this.pfad}.neu`, f = fs.openSync(neben, 'w'); fs.writeSync(f, t); fs.fsyncSync(f); fs.closeSync(f); fs.renameSync(neben, this.pfad); }
}
