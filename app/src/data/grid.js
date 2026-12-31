// Höhenabfrage auf dem Dreiecksnetz des Geländes – exakt dieselbe Fläche wie das
// gerenderte Mesh (gleiche Diagonale), damit Füße, Gebäude und Bäume aufsitzen.

export function gridHeight(heights, N, u, v) {
  const gx = (u < 0 ? 0 : u > 1 ? 1 : u) * N, gz = (v < 0 ? 0 : v > 1 ? 1 : v) * N;
  let i = Math.floor(gx), j = Math.floor(gz);
  if (i >= N) i = N - 1;
  if (j >= N) j = N - 1;
  const fx = gx - i, fz = gz - j, row = N + 1;
  const h00 = heights[j * row + i], h10 = heights[j * row + i + 1];
  const h01 = heights[(j + 1) * row + i], h11 = heights[(j + 1) * row + i + 1];
  return fx + fz <= 1
    ? h00 + (h10 - h00) * fx + (h01 - h00) * fz
    : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
