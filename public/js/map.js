// 3D UBC map: MapLibre + OpenFreeMap tiles (no API key), goofy pastel buildings.
export const UBC = { lng: -123.2460, lat: 49.2606 };
export const BUILDING_LABELS = 'campus-building-labels';
const BUILDING_NAME = ['get', 'name'];
const BUILDING_PRIORITY = ['get', 'priority'];
const LABEL_COLOR = '#29163e';

// Buildings are drawn taller than real life (and never stubby) so campus reads as a toy city.
const SCALE = 1.8;
const MIN_HEIGHT = 9;
const ROOF = 2.5;
const RAW_HEIGHT = ['max', ['coalesce', ['get', 'render_height'], 10], MIN_HEIGHT];
const BASE = ['*', ['coalesce', ['get', 'render_min_height'], 0], SCALE];
const WALLS = ['#ffa8e4', '#a6f4ff', '#fff07a', '#bfffa6', '#d2b4ff',
  '#ffb59e', '#9effd8', '#ffd59e', '#b0c4ff', '#e4ff8f', '#ff9ec2', '#c9f0ff'];
const ROOFS = ['#e0559f', '#3fb8d4', '#f0b429', '#5fcf6a', '#8a5cf0',
  '#ef6a4a', '#1fbf94', '#e88a1a', '#4a6cf0', '#8fbf1f', '#d6336c', '#2f8fd8'];
// Trim (brass bands) and window glass also vary per building.
const TRIMS = ['#ffc252', '#ff6fb5', '#7a5cff', '#ff8a3d', '#3ddc97', '#ffe14d',
  '#c04dff', '#4dc9ff', '#ff5e7a', '#ffd23d', '#6be0ff', '#ff9f1c'];
const GLASS = [['#9edbd4', '#72a4bc'], ['#ffd6f2', '#e39acb'], ['#d6f5ff', '#8cc8e8'],
  ['#fff2b3', '#e0c36a'], ['#e6d6ff', '#a88be0'], ['#c8ffd9', '#7fcf9c']];
// Pseudo-random colour per building: hash its OSM feature id (sin-hash), so
// neighbours differ but each building keeps the same colour across reloads.
const PALETTE_KEY = ['%', ['floor', ['*', ['abs', ['sin', ['floor', ['/', ['coalesce', ['id'], 0], 10]]]], 10000]], WALLS.length];

const paletteOf = (cols) =>
  ['match', PALETTE_KEY, ...cols.slice(0, -1).flatMap((c, i) => [i, c]), cols.at(-1)];

const wallTop = (mult) => ['*', RAW_HEIGHT, SCALE * mult];
const roofTop = (mult) => ['+', wallTop(mult), ROOF];

// Each tile is one storey of a very self-important campus palace.
function registerBuildingTiles(map) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const arch = (color, x, y, radius, sill) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, Math.PI, 2 * Math.PI);
    ctx.lineTo(x + radius, sill);
    ctx.lineTo(x - radius, sill);
    ctx.closePath();
    ctx.fill();
  };
  const save = (id) => map.addImage(id, ctx.getImageData(0, 0, 64, 64), { pixelRatio: 2 });
  const stone = '#fff3cb', ink = '#4b355a';

  WALLS.forEach((wall, i) => {
    const brass = TRIMS[i % TRIMS.length];
    const [glassA, glassB] = GLASS[i % GLASS.length];
    rect(wall, 0, 0, 64, 64);
    // Paired arcade windows, fluted piers and a stepped cornice.
    for (const x of [16, 48]) {
      arch(stone, x, 29, 13, 54);
      arch(ink, x, 29, 10, 51);
      rect(glassA, x - 7, 30, 6, 17);
      rect(glassB, x + 2, 30, 5, 17);
      rect(brass, x - 9, 36, 18, 2);
      rect(ROOFS[i], x - 14, 54, 28, 3);
      rect(stone, x - 2, 14, 4, 6);
    }
    rect(stone, 30, 10, 4, 50);
    rect(ROOFS[i], 0, 0, 64, 10);
    rect(stone, 0, 1, 64, 3);
    for (let x = 2; x < 64; x += 8) rect(brass, x, 5, 4, 3);
    rect(stone, 0, 60, 64, 4);
    save('arcade-' + i);

    // A custom parquet roof with a gilded rubber duck in every medallion.
    rect(ROOFS[i], 0, 0, 64, 64);
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(Math.PI / 4);
    rect(wall, -22, -22, 44, 44);
    rect(ROOFS[i], -19, -19, 38, 38);
    rect(wall, -15, -15, 30, 30);
    ctx.restore();
    rect(brass, 20, 32, 22, 7);
    rect(brass, 18, 29, 5, 5);
    rect(brass, 32, 24, 10, 12);
    rect(ink, 38, 26, 2, 2);
    rect('#e87a36', 42, 29, 5, 3);
    save('duck-parquet-' + i);
  });
}

// Used by the dancing-buildings gag: stretches walls and roofs together.
export function setBuildingStretch(map, mult) {
  map.setPaintProperty('goofy-buildings', 'fill-extrusion-height', wallTop(mult));
  map.setPaintProperty('goofy-roofs', 'fill-extrusion-base', wallTop(mult));
  map.setPaintProperty('goofy-roofs', 'fill-extrusion-height', roofTop(mult));
}

export function setBuildingNickname(map, buildingId, nickname) {
  const selected = ['==', ['get', 'buildingId'], buildingId];
  map.setLayoutProperty(BUILDING_LABELS, 'text-field', nickname
    ? ['case', selected, nickname, BUILDING_NAME] : BUILDING_NAME);
  map.setLayoutProperty(BUILDING_LABELS, 'symbol-sort-key', nickname
    ? ['case', selected, 0, BUILDING_PRIORITY] : BUILDING_PRIORITY);
  map.setPaintProperty(BUILDING_LABELS, 'text-color', nickname
    ? ['case', selected, '#8b177b', LABEL_COLOR] : LABEL_COLOR);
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
      registerBuildingTiles(map);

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
          'fill-extrusion-pattern': paletteOf(WALLS.map((_, i) => 'arcade-' + i)),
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
          'fill-extrusion-pattern': paletteOf(ROOFS.map((_, i) => 'duck-parquet-' + i)),
          'fill-extrusion-base': wallTop(1),
          'fill-extrusion-height': roofTop(1),
          'fill-extrusion-opacity': 0.95,
        },
      });

      map.addSource(BUILDING_LABELS, {
        type: 'geojson',
        data: '/ubc-building-labels.geojson',
        attribution: '<a href="https://planning.ubc.ca/about-us/campus-maps" target="_blank" rel="noopener">UBC Campus + Community Planning</a>',
      });
      map.addLayer({
        id: BUILDING_LABELS,
        type: 'symbol',
        source: BUILDING_LABELS,
        minzoom: 15.5,
        layout: {
          'text-field': BUILDING_NAME,
          'text-font': ['Noto Sans Regular'],
          'text-size': 12,
          'text-max-width': 12,
          'text-variable-anchor': ['center', 'top', 'bottom'],
          'text-radial-offset': 0.5,
          'symbol-sort-key': BUILDING_PRIORITY,
        },
        paint: {
          'text-color': LABEL_COLOR,
          'text-halo-color': '#fff9e8',
          'text-halo-width': 2,
        },
      });
      resolve(map);
    });
    setTimeout(() => (map.loaded() ? resolve(map) : null), 15000);
    map.once('error', (e) => (!map.loaded() ? reject(e) : null));
  });
}
