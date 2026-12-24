// Rastert Dreiecke im Texturraum: je Bildpunkt die interpolierten Werte (z. B. Lage im Raum) und die Nummer des Dreiecks.
// Bildpunkte knapp außerhalb (bis pad Bildpunkte) werden mitgefüllt; ein Dreieck, das die Mitte wirklich enthält, gewinnt.
#include <math.h>
#include <stdlib.h>
void raster(const float* uv, const float* attr, int T, int C, int W, int H, float* out, int* tri, float* best, float pad) {
  for (int i = 0; i < W * H; i++) { tri[i] = -1; best[i] = -1e9f; }
  for (int t = 0; t < T; t++) {
    const float* p = uv + t * 6; const float* a = attr + (size_t)t * 3 * C;
    float x0 = p[0], y0 = p[1], x1 = p[2], y1 = p[3], x2 = p[4], y2 = p[5];
    float area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (fabsf(area) < 1e-9f) continue;
    float minx = fminf(x0, fminf(x1, x2)) - pad, maxx = fmaxf(x0, fmaxf(x1, x2)) + pad;
    float miny = fminf(y0, fminf(y1, y2)) - pad, maxy = fmaxf(y0, fmaxf(y1, y2)) + pad;
    int ix0 = (int)floorf(minx), ix1 = (int)ceilf(maxx), iy0 = (int)floorf(miny), iy1 = (int)ceilf(maxy);
    if (ix0 < 0) ix0 = 0; if (iy0 < 0) iy0 = 0; if (ix1 > W - 1) ix1 = W - 1; if (iy1 > H - 1) iy1 = H - 1;
    // Abstand zu den Kanten in Bildpunkten (für die Randzugabe)
    float l0 = hypotf(x2 - x1, y2 - y1), l1 = hypotf(x0 - x2, y0 - y2), l2 = hypotf(x1 - x0, y1 - y0);
    float inv = 1.0f / area;
    for (int y = iy0; y <= iy1; y++) for (int x = ix0; x <= ix1; x++) {
      float px = x + 0.5f, py = y + 0.5f;
      float e0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * inv;   // Gewicht von Ecke 0
      float e1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * inv;
      float e2 = 1.0f - e0 - e1;
      float d0 = e0 * fabsf(area) / (l0 + 1e-9f), d1 = e1 * fabsf(area) / (l1 + 1e-9f), d2 = e2 * fabsf(area) / (l2 + 1e-9f);
      float dmin = fminf(d0, fminf(d1, d2));
      if (dmin < -pad) continue;
      int k = y * W + x;
      if (dmin <= best[k]) continue;
      best[k] = dmin; tri[k] = t;
      if (dmin < 0) { if (e0 < 0) e0 = 0; if (e1 < 0) e1 = 0; if (e2 < 0) e2 = 0; float sm = e0 + e1 + e2; e0 /= sm; e1 /= sm; e2 /= sm; }
      float* o = out + (size_t)k * C;
      for (int c = 0; c < C; c++) o[c] = e0 * a[c] + e1 * a[C + c] + e2 * a[2 * C + c];
    }
  }
}
