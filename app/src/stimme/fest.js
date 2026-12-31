// Sätze der Tiefe, die immer gleich lauten: einmal mit denselben Stimmen gesprochen und als kleine Tondateien abgelegt (assets/library/stimme/fest,
// tools/stimme/fest_bauen.py). Dafür muss auf dem Telefon kein Stimmenmodell geladen werden, das 140 MB belegt – vor allem nicht während der Fahrt nach unten.
// Der Dateiname ist die Streuzahl des Schlüssels aus stimme.js (_schluessel): Ändert sich ein Satz oder sein Klang, passt er nicht mehr, und das Modell spricht wie bisher.

export const FEST = new Set(`6548ee7e bd701550 9d6ea063 c5cfb2a4 fb2fe894 e1c39e0c b4192ffb c4ea791a b0ccfc28 63dde34d cfcece10 8392e149 89fc22f8 fa5164c9 5af3feac f762f6ae b00f7a53 d1abc05e 4b6cd936 5ffbc554
fd6cbf63 ba6b010e 9bbfc265 66892681 1c8276b1 e30b2690 2b914d03 f205f77a 999c3ed7 bcc386ae 071cc01d e5d30020 78299736 24c7c96f dbd696c8 878c3f2b bc19fc24 b9b70584 394a91d7 16d78942
8eccd051 9a4bf419 e5bbcbf9 f52983b1 f9796745 44693c03 f99e547d 46f0da71 e1517568 cda95755 95c4f9de 156719f1 1f4b35fd 6a235aac 90433dd9 2b4e5a40 24c9495f e40a45bf cb676035 25193205`.split(/\s+/));
export function streu(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = Math.imul(h ^ (c & 255), 0x01000193); h = Math.imul(h ^ (c >>> 8), 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
