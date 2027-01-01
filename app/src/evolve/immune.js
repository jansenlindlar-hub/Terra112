// Immunsystem: Was TERRA zum Absturz brachte, kommt mit Verfallsdatum in Quarantäne.
//
// Zwei Arten von Verdächtigen: Einstellungen (eine Schraube über einer Höhe) und Programme (ein Organ in einer bestimmten
// Fassung). Verdächtig ist zuerst, was kurz vorher geändert wurde – darum wird jede heikle Änderung notiert, BEVOR sie
// geschieht. Findet sich nichts Bestimmtes, gelten alle erhöhten Schrauben als verdächtig und dürfen erst nacheinander
// wieder steigen, damit sich der Schuldige verrät.

const DAY = 24 * 3600e3, MAX_TTL = 60 * DAY;
const num = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);

export class Immune {
  constructor(j = null, wall = Date.now()) {
    this.caps = []; this.progs = new Map(); this.crashes = num(j?.crashes, 0, 1e6, 0) | 0;
    // Eine verstellte Uhr darf niemanden für immer sperren: Fristen werden auf ihre Höchstdauer begrenzt
    // Deckel aus der Zeit vor 0.24 gelten nicht mehr: Sie machten nach jedem Abbruch das Bild schlechter, auch wo es am Speicher gar nichts änderte
    for (const c of j?.v === 24 && Array.isArray(j?.caps) ? j.caps.slice(0, 40) : []) if (c && typeof c.id === 'string' && c.id.length < 60) this.caps.push({ id: c.id, u: num(c.u, 0, 1, 1), until: Math.min(num(c.until, 0, 1e15, 0), wall + MAX_TTL), strikes: num(c.strikes, 1, 8, 1) | 0 });
    for (const p of Array.isArray(j?.progs) ? j.progs.slice(0, 200) : []) if (Array.isArray(p) && /^[0-9a-z]{6,16}$/.test(p[0])) this.progs.set(p[0], { until: Math.min(num(p[1], 0, 1e15, 0), wall + MAX_TTL), why: String(p[2] || '').slice(0, 60) });
  }

  /**
   * Die letzte Sitzung ist abgestürzt oder hat den Grafikspeicher verloren.
   * @param {object} o { risk: zuletzt notierte heikle Änderung {id, from, to, t}|null, raised: [[id, u jetzt, u bewährt]…], organs: [hash…] zuletzt eingesetzte }
   */
  blame({ risk = null, raised = [], organs = [] }, wall) {
    this.crashes++;
    const lock = (id, u, days) => { const o = this.caps.find((c) => c.id === id); if (o) { o.strikes = Math.min(8, o.strikes + 1); o.u = Math.min(o.u, u); o.until = Math.min(wall + MAX_TTL, wall + days * DAY * 2 ** (o.strikes - 1)); } else this.caps.push({ id, u, until: wall + days * DAY, strikes: 1 }); };
    if (risk && typeof risk.id === 'string' && Math.abs(wall - risk.t) < 5 * 60e3) lock(risk.id, num(risk.from, 0, 1, 0.5), 14);
    else raised.slice(0, 32).forEach(([id, now, good], i) => { if (now > good + 0.02) lock(id, num(good, 0, 1, 0.5), 3 + i * 0.5); });      // gestaffelt: so verrät sich der Schuldige
    for (const h of organs) this.ban(h, 'Absturz', wall);
  }
  ban(hash, why, wall, days = 14) { if (hash) { this.progs.set(hash, { until: wall + days * DAY, why }); if (this.progs.size > 200) this.progs.delete(this.progs.keys().next().value); } }
  banned(hash, wall) { const p = this.progs.get(hash); if (!p) return false; if (p.until < wall) { this.progs.delete(hash); return false; } return true; }
  /** Geltende Deckel als Map id → höchste Stellung 0…1; Abgelaufenes fällt weg. */
  limits(wall) { this.caps = this.caps.filter((c) => c.until > wall); return new Map(this.caps.map((c) => [c.id, c.u])); }
  toJSON() { return { v: 24, crashes: this.crashes, caps: this.caps, progs: [...this.progs].map(([h, p]) => [h, p.until, p.why]) }; }
}
