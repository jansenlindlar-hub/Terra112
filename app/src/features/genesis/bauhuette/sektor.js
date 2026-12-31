// Offene Ringstücke (Bogen, Tor, Wendeltreppe). Für sich, weil werkzeug.js und infinity/formen.js es beide brauchen und einander sonst im Kreis bräuchten
/** Liegt der Punkt (von der Mitte aus) im offenen Ringstück? */
export function imSektor([r0, r1, a0, a1], dx, dz) { const r = Math.hypot(dx, dz); if (r < r0 || r > r1) return false; const w = ((Math.atan2(dx, dz) - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return w < a1 - a0; }
