// Netze ohne Zwilling.
//
// three.js behält von jedem Netz eine zweite Ausfertigung im Hauptspeicher, auch wenn sie längst auf der Grafikkarte liegt. Gebraucht wird sie nur, wenn jemand die Zahlen noch einmal
// liest oder ändert. Bei Bauwerken, Pflanzen, Tieren und Gelände tut das niemand: Worauf man steht und woran man stößt, steht woanders. In einer bebauten Welt waren das gut 50 MB.
// Geht der Grafikspeicher verloren, lädt die App ohnehin neu (app.js: _gfxLost).
//
//   nurKarte(g)   die festen Felder dieses Netzes geben ihre Zahlen her, sobald sie auf der Karte liegen. Felder je Exemplar und alles, was sich ändert, bleiben

const FEST = 35044, fort = function () { this.array = null; };
/** @param {THREE.BufferAttribute} a @returns {THREE.BufferAttribute} */
export const nurFeld = (a) => { if (a && a.array && a.usage === FEST && !a.isInstancedBufferAttribute && !a.isInterleavedBufferAttribute) a.onUpload(fort); return a; };
/** @param {THREE.BufferGeometry} g mit eigenen, nicht geteilten Feldern @param {string[]} [ohne] diese Felder behalten ihre Zahlen */
export function nurKarte(g, ohne = null) { if (!g.boundingSphere && g.attributes.position?.array) g.computeBoundingSphere(); for (const k in g.attributes) if (!ohne?.includes(k)) nurFeld(g.attributes[k]); nurFeld(g.index); return g; }
