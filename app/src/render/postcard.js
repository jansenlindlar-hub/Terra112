// Postkarte: das aktuelle Bild der Welt, gerahmt wie eine Ansichtskarte, mit
// Ort, Koordinaten, Ortszeit und Wetter. Entsteht vollständig auf dem Gerät.

/**
 * @param {HTMLCanvasElement} source  die WebGL-Leinwand, direkt nach einem Zeichnen
 * @param {object} info { title, coords, line, note }
 * @returns {Promise<Blob>} JPEG
 */
export async function composePostcard(source, info) {
  try { await Promise.all([document.fonts.load('48px Marcellus'), document.fonts.load('500 20px "Hanken Grotesk"')]); } catch { /* Ersatzschrift */ }

  const landscape = source.width >= source.height;
  const W = landscape ? 1800 : 1200, H = landscape ? 1200 : 1600;
  const pad = Math.round(W * 0.03), band = Math.round(H * (landscape ? 0.15 : 0.13));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Papier
  ctx.fillStyle = '#f6f3ea';
  ctx.fillRect(0, 0, W, H);

  // Bild: mittig auf das Kartenformat beschnitten
  const iw = W - pad * 2, ih = H - pad - band;
  const scale = Math.max(iw / source.width, ih / source.height);
  const sw = iw / scale, sh = ih / scale;
  ctx.drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, pad, pad, iw, ih);

  // Beschriftung
  const baseY = pad + ih;
  ctx.fillStyle = '#14283f';
  ctx.textBaseline = 'alphabetic';
  let size = Math.round(band * 0.4);
  ctx.font = `400 ${size}px Marcellus, Georgia, serif`;
  const maxTitle = iw * 0.62;
  while (ctx.measureText(info.title).width > maxTitle && size > 22) { size -= 2; ctx.font = `400 ${size}px Marcellus, Georgia, serif`; }
  ctx.fillText(info.title, pad + 4, baseY + band * 0.52);
  ctx.font = `500 ${Math.round(band * 0.15)}px "Hanken Grotesk", system-ui, sans-serif`;
  ctx.fillStyle = '#4c5d6e';
  ctx.fillText([info.coords, info.line].filter(Boolean).join('     '), pad + 6, baseY + band * 0.8);

  // Wortmarke rechts
  ctx.textAlign = 'right';
  ctx.fillStyle = '#14283f';
  ctx.font = `400 ${Math.round(band * 0.2)}px Marcellus, Georgia, serif`;
  try { ctx.letterSpacing = `${Math.round(band * 0.07)}px`; } catch { /* ältere Browser */ }
  ctx.fillText('TERRA', W - pad - 4, baseY + band * 0.52);
  try { ctx.letterSpacing = '0px'; } catch { /* ältere Browser */ }
  ctx.font = `400 ${Math.round(band * 0.13)}px "Hanken Grotesk", system-ui, sans-serif`;
  ctx.fillStyle = '#7b8794';
  ctx.fillText('© OpenStreetMap', W - pad - 6, baseY + band * 0.8);

  return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.9));
}
