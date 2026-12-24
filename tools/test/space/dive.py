# Vom Orbit-Globus an einen Ort: Auswahl, Abtauchen (globe.dive), Ankunft in der Welt – und zurück in den Orbit.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
STEPS = READY + [TEX, run(6, 0.1),
  # tippen wie ein Finger: der Globus liefert den Ort unter dem Punkt (pick)
  js("(() => { const a = __terra, g = a.globe; g.setView(47.37, 8.54); g.zoom = 1; g.idle = 0; a.step(0.05); const p = g.project(47.3703, 8.5446), hit = p && g.pick(p.x, p.y); return { project: p && { x: Math.round(p.x), y: Math.round(p.y), visible: p.visible }, pick: hit && { lat: +hit.lat.toFixed(2), lon: +hit.lon.toFixed(2) } }; })()"),
  js("(async () => { const a = __terra; a.travelTo({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); for (let k = 0; k < 9; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 110)); } return { state: a.state, zoom: +a.globe.zoom.toFixed(3), near: a.globe.camera ? +a.globe.camera.near.toFixed(5) : null }; })()"),
  shot(f'dive-{Q}-1-dive'),
  js("(async () => { const a = __terra; let n = 0; while (a.state !== 'world' && n++ < 600) { a.step(0.08); await new Promise(r => setTimeout(r, 50)); } return { state: a.state, frames: n }; })()"),
  run(8, 0.1), shot(f'dive-{Q}-2-world'),
  js("(async () => { const a = __terra; await a.returnToOrbit(); for (let k = 0; k < 12 && a.state !== 'orbit'; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 60)); } for (let k = 0; k < 10; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 40)); } return { state: a.state, lat: +a.globe.lat.toFixed(2), lon: +a.globe.lon.toFixed(2), zoom: +a.globe.zoom.toFixed(2) }; })()"),
  shot(f'dive-{Q}-3-orbit'), BAD,
]
