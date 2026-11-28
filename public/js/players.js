// Other players: post our position every 2 s, draw everyone else as a 3D dude with a name tag.

export function startPlayers({ map, scene, getPos, getHeading, device }) {
  const markers = new Map(); // id -> maplibregl.Marker

  function marker(id) {
    let m = markers.get(id);
    if (m) return m;
    const el = document.createElement('div');
    el.className = 'cap-label';
    el.style.cssText = 'font-size: 11px; padding: 1px 6px; opacity: 0.85;';
    el.title = `player ${id}`;
    el.textContent = `player ${id.slice(0, 4)}`;
    m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -70] });
    markers.set(id, m);
    return m;
  }

  async function tick() {
    try {
      const res = await fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device, ...getPos(), heading: getHeading() }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return;
      const others = await res.json();
      scene.setOthers(others);
      const seen = new Set();
      for (const p of others) {
        seen.add(p.id);
        marker(p.id).setLngLat([p.lng, p.lat]).addTo(map);
      }
      for (const [id, m] of markers) if (!seen.has(id)) { m.remove(); markers.delete(id); }
      const count = document.getElementById('players-online');
      if (count) count.textContent = `👥 ${others.length + 1} online`;
    } catch { /* offline: keep last markers */ }
  }

  tick();
  setInterval(tick, 2000);
  return { get count() { return markers.size; } };
}
