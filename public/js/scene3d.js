// three.js inside the MapLibre map (custom layer).
// Local scene units = metres. x = east, y = up, z = south, origin = UBC centre.
import * as THREE from 'three';
import { UBC } from './map.js';

const CHAR_SCALE = 7;     // blocky dude is 7x human size so he reads from the sky
const CAPSULE_SCALE = 5;

export function createScene(map) {
  const origin = maplibregl.MercatorCoordinate.fromLngLat([UBC.lng, UBC.lat], 0);
  const metre = origin.meterInMercatorCoordinateUnits();

  const toLocal = ({ lng, lat }) => {
    const m = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return { x: (m.x - origin.x) / metre, z: (m.y - origin.y) / metre };
  };

  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(40, 120, 60);
  scene.add(sun);

  // ---------- blocky town dude ----------
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));

  const player = new THREE.Group();       // positioned on the map
  const body = new THREE.Group();         // tilts for waddle / trip
  player.add(body);
  body.scale.setScalar(CHAR_SCALE);

  const torso = box(1, 1, 0.5, 0xfff36b); torso.position.y = 1.4; body.add(torso);
  const head = box(0.8, 0.8, 0.8, 0xffd27f); head.position.y = 2.3; body.add(head);
  for (const ex of [-0.18, 0.18]) {
    const eye = box(0.12, 0.16, 0.05, 0x000000); eye.position.set(ex, 2.4, 0.41); body.add(eye);
  }
  const mouth = box(0.35, 0.06, 0.05, 0x000000); mouth.position.set(0, 2.12, 0.41); body.add(mouth);

  const limb = (w, h, c, x, y) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const m = box(w, h, w, c); m.position.y = -h / 2; pivot.add(m);
    body.add(pivot); return pivot;
  };
  const legL = limb(0.42, 0.9, 0x2b6bff, -0.25, 0.9);
  const legR = limb(0.42, 0.9, 0x2b6bff, 0.25, 0.9);
  const armL = limb(0.3, 0.9, 0xfff36b, -0.66, 1.85);
  const armR = limb(0.3, 0.9, 0xfff36b, 0.66, 1.85);

  const hats = [];
  const hatColors = [0xff4fd8, 0x9dfcff, 0xb6ff3b, 0xff7b00, 0x7a00ff, 0xff2b2b];
  function addHat(color) {
    const i = hats.length;
    const c = color ?? hatColors[i % hatColors.length];
    const hat = i % 2
      ? new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 8), mat(c))
      : new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.4, 12), mat(c));
    hat.position.set(Math.sin(i) * 0.08, 2.9 + i * 0.5 + (helmet?.visible ? 0.35 : 0), 0);
    hat.rotation.z = (Math.random() - 0.5) * 0.3;
    body.add(hat); hats.push(hat);
  }

  scene.add(player);

  // ---------- capsules ----------
  const capsuleGeo = new THREE.CapsuleGeometry(0.6, 1, 4, 10);
  const lockedMat = mat(0x9a9a9a);
  const openMat = new THREE.MeshNormalMaterial();
  const capsules = new Map(); // id -> { mesh, marker, data }

  function setCapsules(list) {
    const seen = new Set();
    for (const c of list) {
      seen.add(c.id);
      let entry = capsules.get(c.id);
      if (!entry) {
        const mesh = new THREE.Mesh(capsuleGeo, lockedMat);
        mesh.scale.setScalar(CAPSULE_SCALE);
        const el = document.createElement('div');
        el.className = 'cap-label';
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -40] })
          .setLngLat([c.lng, c.lat]).addTo(map);
        scene.add(mesh);
        entry = { mesh, marker, el, data: c, phase: Math.random() * 6 };
        capsules.set(c.id, entry);
      }
      entry.data = c;
      const p = toLocal(c);
      entry.mesh.position.set(p.x, 0, p.z);
      entry.mesh.material = c.locked ? lockedMat : openMat;
      entry.el.textContent = c.locked ? `🥚 incubating… ${fmt(c.msLeft)} or never` : '📦 open me';
    }
    for (const [id, entry] of capsules) {
      if (!seen.has(id)) { scene.remove(entry.mesh); entry.marker.remove(); capsules.delete(id); }
    }
  }
  const fmt = (ms = 0) => {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  // tap a capsule: nearest one within 50 px on screen
  const tapHandlers = [];
  function onCapsuleTap(cb) { tapHandlers.push(cb); }
  map.on('click', (e) => {
    let best = null, bestD = 50;
    for (const { data } of capsules.values()) {
      const pt = map.project([data.lng, data.lat]);
      const d = Math.hypot(pt.x - e.point.x, pt.y - e.point.y);
      if (d < bestD) { best = data; bestD = d; }
    }
    if (best) tapHandlers.forEach((cb) => cb(best));
  });

  // ---------- ducks ----------
  const ducks = [];
  function duckRain(count = 40) {
    for (let i = 0; i < count; i++) {
      const duck = new THREE.Group();
      const b = box(1, 0.7, 1.4, 0xffe600); duck.add(b);
      const h = box(0.6, 0.6, 0.6, 0xffe600); h.position.set(0, 0.6, 0.6); duck.add(h);
      const beak = box(0.4, 0.15, 0.4, 0xff7b00); beak.position.set(0, 0.55, 1.0); duck.add(beak);
      duck.scale.setScalar(2.5);
      duck.position.set(
        player.position.x + (Math.random() - 0.5) * 160,
        60 + Math.random() * 60,
        player.position.z + (Math.random() - 0.5) * 160,
      );
      duck.userData = { vy: 0, landed: 0, spin: (Math.random() - 0.5) * 4 };
      scene.add(duck); ducks.push(duck);
    }
  }

  // ---------- player state + gags ----------
  let moving = false, lastMoveT = 0, tripUntil = 0, panicUntil = 0;
  function setPlayer(lngLat, heading = 0) {
    const p = toLocal(lngLat);
    player.position.set(p.x, 0, p.z);
    player.rotation.y = Math.PI - heading; // heading: radians clockwise from north
    moving = true; lastMoveT = performance.now();
  }
  const trip = () => { tripUntil = performance.now() + 1600; };
  const panic = () => { panicUntil = performance.now() + 2000; };

  function animate(now) {
    const t = now / 1000;
    if (now - lastMoveT > 150) moving = false;
    const swing = moving ? Math.sin(t * 12) * 0.7 : 0;
    legL.rotation.x = swing; legR.rotation.x = -swing;
    armL.rotation.x = -swing; armR.rotation.x = swing;
    body.rotation.z = moving ? Math.sin(t * 12) * 0.12 : 0;

    if (now < tripUntil) {
      const k = Math.min(1, (tripUntil - now) / 300, (now - (tripUntil - 1600)) / 300);
      body.rotation.x = (Math.PI / 2) * Math.max(0, k);
    } else body.rotation.x = 0;

    if (now < panicUntil) {
      body.rotation.y = t * 20;
      armL.rotation.z = -2.5; armR.rotation.z = 2.5;
    } else { body.rotation.y = 0; armL.rotation.z = 0; armR.rotation.z = 0; }

    for (const { mesh, phase } of capsules.values()) {
      mesh.position.y = CAPSULE_SCALE * 1.2 + Math.sin(t * 3 + phase) * 1.5;
      mesh.rotation.z = Math.sin(t * 2 + phase) * 0.3;
    }

    for (let i = ducks.length - 1; i >= 0; i--) {
      const d = ducks[i], u = d.userData;
      if (d.position.y > 0) {
        u.vy -= 0.04; d.position.y = Math.max(0, d.position.y + u.vy);
        d.rotation.y += u.spin * 0.02;
        if (d.position.y === 0) u.landed = now;
      } else if (now - u.landed > 3000) { scene.remove(d); ducks.splice(i, 1); }
    }
    animateScooters(t);
  }

  // ---------- Task 9: lime scooters + helmet ----------
  const LIME = 0x8ee000;
  function makeScooter() {
    const g = new THREE.Group();
    const deck = box(0.5, 0.12, 1.6, 0x2b2b2b); deck.position.y = 0.3; g.add(deck);
    const stripe = box(0.52, 0.04, 1.3, LIME); stripe.position.y = 0.37; g.add(stripe);
    const wheels = [];
    for (const z of [-0.7, 0.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), mat(0x111111));
      w.rotation.z = Math.PI / 2; w.position.set(0, 0.2, z);
      g.add(w); wheels.push(w);
    }
    const stem = box(0.12, 1.6, 0.12, LIME); stem.position.set(0, 1.1, 0.72); stem.rotation.x = -0.12; g.add(stem);
    const bar = box(1.0, 0.1, 0.1, 0x111111); bar.position.set(0, 1.88, 0.62); g.add(bar);
    const lamp = box(0.2, 0.14, 0.06, 0xffffaa); lamp.position.set(0, 1.55, 0.8); g.add(lamp);
    g.userData.wheels = wheels;
    g.scale.setScalar(CHAR_SCALE);
    return g;
  }

  // parked scooters: id -> mesh
  const parked = new Map();
  function setScooters(list) {
    const keep = new Set(list.map((s) => s.id));
    for (const [id, m] of parked) if (!keep.has(id)) { scene.remove(m); parked.delete(id); }
    for (const s of list) {
      let m = parked.get(s.id);
      if (!m) { m = makeScooter(); m.rotation.z = 0.12; scene.add(m); parked.set(s.id, m); }
      const p = toLocal(s);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = s.rot ?? 0;
    }
  }

  // the one being ridden lives under the player
  const ride = makeScooter(); ride.visible = false; player.add(ride);
  const helmet = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(LIME));
  shell.position.y = 2.6; helmet.add(shell);
  const rim = box(1.04, 0.1, 1.04, LIME); rim.position.y = 2.6; helmet.add(rim);
  const visor = box(0.8, 0.08, 0.3, 0x2b2b2b); visor.position.set(0, 2.62, 0.6); helmet.add(visor);
  const helmetStripe = box(0.12, 0.08, 1.0, 0xffffff); helmetStripe.position.y = 3.08; helmet.add(helmetStripe);
  helmet.visible = false; body.add(helmet);
  let riding = false;
  function setRiding(on) {
    riding = on; ride.visible = on; helmet.visible = on;
    // hats ride on top of the helmet
    hats.forEach((h, i) => { h.position.y = 2.9 + i * 0.5 + (on ? 0.35 : 0); });
  }

  function animateScooters(t) {
    if (!riding) { body.position.y = 0; return; }
    body.position.y = 0.36 * CHAR_SCALE;              // standing on the deck
    legL.rotation.x = 0.15; legR.rotation.x = -0.25;  // one foot forward
    armL.rotation.x = armR.rotation.x = -1.2;         // hands on the bar
    body.rotation.z = 0;                              // stand still on the deck, no sway
    if (moving) for (const w of ride.userData.wheels) w.rotation.x += 0.7;
  }

  // ---------- MapLibre custom layer ----------
  let renderer;
  const layer = {
    id: 'three',
    type: 'custom',
    renderingMode: '3d',
    onAdd(_map, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      // MapLibre v4 passes the matrix; v5 passes an object.
      const m = args?.defaultProjectionData?.mainMatrix ?? args;
      const l = new THREE.Matrix4()
        .makeTranslation(origin.x, origin.y, origin.z)
        .scale(new THREE.Vector3(metre, -metre, metre))
        .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2));
      camera.projectionMatrix = new THREE.Matrix4().fromArray(m).multiply(l);
      animate(performance.now());
      renderer.resetState();
      renderer.render(scene, camera);
      map.triggerRepaint();
    },
  };
  map.addLayer(layer);

  return { setPlayer, setCapsules, addHat, duckRain, trip, panic, onCapsuleTap, toLocal, setScooters, setRiding };
}
