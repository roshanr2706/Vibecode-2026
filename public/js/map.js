// 3D UBC map: MapLibre + OpenFreeMap tiles (no API key), goofy pastel buildings.
export const UBC = { lng: -123.2460, lat: 49.2606 };

export function createMap(container) {
  const map = new maplibregl.Map({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [UBC.lng, UBC.lat],
    zoom: 17.5,
    pitch: 60,
    maxPitch: 75,
    bearing: -20,
    antialias: true,
    preserveDrawingBuffer: true, // lets Task 7 record the canvas
    attributionControl: { compact: true },
  });

  return new Promise((resolve, reject) => {
    map.once('error', (e) => console.warn('map error', e?.error || e));
    map.on('load', () => {
      // Hide the style's own building layers; ours replaces them.
      for (const layer of map.getStyle().layers) {
        if (layer.id.startsWith('building')) map.setLayoutProperty(layer.id, 'visibility', 'none');
      }
      map.addLayer({
        id: 'goofy-buildings',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': [
            'match',
            ['%', ['floor', ['*', ['coalesce', ['get', 'render_height'], 10], 3.7]], 5],
            0, '#ff9de2',
            1, '#9dfcff',
            2, '#fff36b',
            3, '#b6ff9d',
            '#c9a6ff',
          ],
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.92,
        },
      });
      resolve(map);
    });
    setTimeout(() => (map.loaded() ? resolve(map) : null), 15000);
    map.once('error', (e) => (!map.loaded() ? reject(e) : null));
  });
}
