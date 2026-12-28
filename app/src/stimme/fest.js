// Sätze der Tiefe, die immer gleich lauten: einmal mit denselben Stimmen gesprochen und als kleine Tondateien abgelegt (assets/library/stimme/fest,
// tools/stimme/fest_bauen.py). Dafür muss auf dem Telefon kein Stimmenmodell geladen werden, das 140 MB belegt – vor allem nicht während der Fahrt nach unten.
// Der Dateiname ist die Streuzahl des Schlüssels aus stimme.js (_schluessel): Ändert sich ein Satz oder sein Klang, passt er nicht mehr, und das Modell spricht wie bisher.

export const FEST = new Set(`797e51e1 1171474f b3f4d99c 87b2fe83 4972be6b 4437b13b ee776bdc 80f7fe3d 5857d77f a167c72a 02ab4b57 06c1a23e 57c3f6a7 c6fb7088 c80f2d2d 951c7247 565da93a 8f3f060f 68964a87 e054f59d
e038fd82 325d29d7 d14390cc 2c119158 c21719b6 5853b14a 582d2c8f 64d2dbe8 4a108475 01071538 071cc01d e5d30020 78299736 24c7c96f dbd696c8 878c3f2b bc19fc24 b9b70584 394a91d7 16d78942
8eccd051 9a4bf419 e5bbcbf9 f52983b1 f9796745 44693c03 f99e547d 46f0da71 e1517568 cda95755 95c4f9de 156719f1 1f4b35fd 6a235aac 90433dd9 2b4e5a40 24c9495f e40a45bf cb676035 25193205`.split(/\s+/));
export function streu(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = Math.imul(h ^ (c & 255), 0x01000193); h = Math.imul(h ^ (c >>> 8), 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
