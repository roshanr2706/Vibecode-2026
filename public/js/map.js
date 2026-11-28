// 3D UBC map: MapLibre + OpenFreeMap tiles (no API key), goofy pastel buildings.
export const UBC = { lng: -123.2460, lat: 49.2606 };

// Buildings are drawn taller than real life (and never stubby) so campus reads as a toy city.
const SCALE = 1.8;
const MIN_HEIGHT = 9;
const ROOF = 2.5;
const RAW_HEIGHT = ['max', ['coalesce', ['get', 'render_height'], 10], MIN_HEIGHT];
const BASE = ['*', ['coalesce', ['get', 'render_min_height'], 0], SCALE];
const PALETTE_KEY = ['%', ['floor', ['*', ['coalesce', ['get', 'render_height'], 10], 3.7]], 5];
const WALLS = ['#ffa8e4', '#a6f4ff', '#fff07a', '#bfffa6', '#d2b4ff'];
const ROOFS = ['#e0559f', '#3fb8d4', '#f0b429', '#5fcf6a', '#8a5cf0'];

const paletteOf = (cols) =>
  ['match', PALETTE_KEY, ...cols.slice(0, -1).flatMap((c, i) => [i, c]), cols.at(-1)];

const wallTop = (mult) => ['*', RAW_HEIGHT, SCALE * mult];
const roofTop = (mult) => ['+', wallTop(mult), ROOF];

// Used by the dancing-buildings gag: stretches walls and roofs together.
export function setBuildingStretch(map, mult) {
  map.setPaintProperty('goofy-buildings', 'fill-extrusion-height', wallTop(mult));
  map.setPaintProperty('goofy-roofs', 'fill-extrusion-base', wallTop(mult));
  map.setPaintProperty('goofy-roofs', 'fill-extrusion-height', roofTop(mult));
}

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
      // Soft warm sun from the north-west so the walls get real shading.
      map.setLight({ anchor: 'map', position: [1.4, 300, 35], color: '#fff4e0', intensity: 0.3 });

      // Footprint outline grounds the buildings so they don't float.
      map.addLayer({
        id: 'goofy-buildings-outline',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: { 'line-color': '#5b3a8a', 'line-width': 2, 'line-opacity': 0.35, 'line-blur': 1 },
      });

      map.addLayer({
        id: 'goofy-buildings',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': paletteOf(WALLS),
          'fill-extrusion-height': wallTop(1),
          'fill-extrusion-base': BASE,
          'fill-extrusion-opacity': 0.95,
          'fill-extrusion-vertical-gradient': false,
        },
      });

      // Contrasting roof slab on top of every building.
      map.addLayer({
        id: 'goofy-roofs',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': paletteOf(ROOFS),
          'fill-extrusion-base': wallTop(1),
          'fill-extrusion-height': roofTop(1),
          'fill-extrusion-opacity': 0.95,
        },
      });
      resolve(map);
    });
    setTimeout(() => (map.loaded() ? resolve(map) : null), 15000);
    map.once('error', (e) => (!map.loaded() ? reject(e) : null));
  });
}
