// Namen: Straßen, Orte, Gewässer, Gipfel.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

export function pickName(props, lang) {
  return props['name:' + lang] || props['name_' + lang] || props['name:latin'] || props.name || props.name_int || props.name_en || null;
}

export function collectLabels(layers, T, lang, far) {
  const out = { streets: [], places: [], pois: [], peaks: [] };
  const inside = (x, y, ext) => x >= 0 && y >= 0 && x < ext && y < ext;

  const tn = layers.transportation_name;
  if (tn && !far) {
    const k = T / tn.extent;
    for (const f of tn.features) {
      if (f.type !== 2) continue;
      const name = pickName(f.props, lang);
      if (!name) continue;
      for (const line of f.geom) {
        if (line.length < 4) continue;
        const pts = new Float32Array(line.length);
        for (let i = 0; i < line.length; i++) pts[i] = line[i] * k;
        out.streets.push({ name, cls: f.props.class || '', pts });
      }
    }
  }
  const pl = layers.place;
  if (pl) {
    const k = T / pl.extent;
    for (const f of pl.features) {
      if (f.type !== 1 || !inside(f.geom[0], f.geom[1], pl.extent)) continue;
      const name = pickName(f.props, lang);
      if (name) out.places.push({ name, cls: f.props.class || '', rank: f.props.rank ?? 99, x: f.geom[0] * k, z: f.geom[1] * k });
    }
  }
  const wn = layers.water_name;
  if (wn) {
    const k = T / wn.extent;
    for (const f of wn.features) {
      if (f.type !== 1 || !inside(f.geom[0], f.geom[1], wn.extent)) continue;
      const name = pickName(f.props, lang);
      if (name) out.places.push({ name, cls: 'water', rank: 50, x: f.geom[0] * k, z: f.geom[1] * k });
    }
  }
  const mp = layers.mountain_peak;
  if (mp) {
    const k = T / mp.extent;
    for (const f of mp.features) {
      if (f.type !== 1 || !inside(f.geom[0], f.geom[1], mp.extent)) continue;
      const name = pickName(f.props, lang);
      if (name) out.peaks.push({ name, ele: +f.props.ele || 0, rank: f.props.rank ?? 9, x: f.geom[0] * k, z: f.geom[1] * k });
    }
  }
  const poi = layers.poi;
  if (poi && !far) {
    const k = T / poi.extent;
    const list = [];
    for (const f of poi.features) {
      if (f.type !== 1 || !inside(f.geom[0], f.geom[1], poi.extent)) continue;
      const name = pickName(f.props, lang);
      if (name) list.push({ name, cls: f.props.class || '', sub: f.props.subclass || '', rank: f.props.rank ?? 99, x: f.geom[0] * k, z: f.geom[1] * k });
    }
    list.sort((a, b) => a.rank - b.rank);
    out.pois = list.slice(0, 140);
  }
  return out;
}
