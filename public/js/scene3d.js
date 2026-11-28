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
  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  scene.add(ambient);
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
  // The campus dress code specifies one entire rubber duck per foot.
  for (const leg of [legL, legR]) {
    const slipper = box(0.54, 0.32, 0.95, 0xffce18);
    slipper.position.set(0, -0.75, 0.23);
    const duckHead = box(0.43, 0.38, 0.38, 0xffe63b);
    duckHead.position.set(0, -0.55, 0.59);
    const bill = box(0.38, 0.11, 0.27, 0xff681f);
    bill.position.set(0, -0.57, 0.85);
    leg.add(slipper, duckHead, bill);
    for (const side of [-1, 1]) {
      const eye = box(0.05, 0.09, 0.09, 0x251a20);
      eye.position.set(side * 0.22, -0.49, 0.65);
      leg.add(eye);
    }
  }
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
    hat.position.set(Math.sin(i) * 0.08, 2.9 + i * 0.5, 0);
    hat.rotation.z = (Math.random() - 0.5) * 0.3;
    body.add(hat); hats.push(hat);
  }

  scene.add(player);

  // ---------- capsules ----------
  const capsuleGeo = new THREE.CapsuleGeometry(0.6, 1, 4, 10);
  const lockedMat = mat(0x9a9a9a);
  const archivedMat = new THREE.MeshLambertMaterial({ color: 0x6b5a4a, transparent: true, opacity: 0.55 }); // dusty, see-through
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
      entry.mesh.material = c.locked ? lockedMat : c.archived ? archivedMat : openMat;
      entry.el.textContent = c.locked ? `🥚 incubating… ${fmt(c.msLeft)} or never`
        : c.archived ? `🗄️ archived · back in ${fmt(c.archivedMsLeft)}` : '📦 open me';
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
  const foot = new THREE.Shape();
  foot.moveTo(-0.45, -0.6);
  foot.lineTo(-1.25, 0.95);
  foot.lineTo(-0.35, 0.55);
  foot.lineTo(0, 1.45);
  foot.lineTo(0.35, 0.55);
  foot.lineTo(1.25, 0.95);
  foot.lineTo(0.45, -0.6);
  foot.closePath();
  const printGeo = new THREE.ShapeGeometry(foot);
  printGeo.rotateX(-Math.PI / 2);
  const ink = new THREE.MeshBasicMaterial({ color: 0xff721a });
  const prints = Array.from({ length: 8 }, () => {
    const print = new THREE.Mesh(printGeo, ink);
    print.visible = false;
    scene.add(print);
    return print;
  });
  let lastStep, step = 0;
  function setPlayer(lngLat, heading = 0) {
    const p = toLocal(lngLat);
    if (!lastStep) lastStep = p;
    const stride = Math.hypot(p.x - lastStep.x, p.z - lastStep.z);
    if (stride >= 3) {
      if (stride < 15) {
        const print = prints[step % prints.length];
        const side = step % 2 ? 1.6 : -1.6;
        print.position.set(lastStep.x + side * Math.cos(heading), 0.15, lastStep.z + side * Math.sin(heading));
        print.rotation.y = -heading;
        print.visible = true;
        step++;
      } else {
        for (const print of prints) print.visible = false;
      }
      lastStep = p;
    }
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
    animateExtras(now, t);
    animateWeather(now);
    animateDance(now, t);
    animateOthers(now, t);
  }

  // ---------- other players: clones of the dude, each in their own shirt colour ----------
  const others = new Map(); // id -> { group, body, limbs, target, heading, lastMoveT }
  const SHIRTS = [0xff4fd8, 0x9dfcff, 0xb6ff3b, 0xff7b00, 0x7a00ff, 0xff2b2b, 0x00d084, 0xffffff];
  const limbIdx = [legL, legR, armL, armR].map((l) => body.children.indexOf(l));
  const baseKids = body.children.length; // hats added later are not cloned
  function makeOther(id) {
    const shirt = mat(SHIRTS[[...id].reduce((h, c) => h + c.charCodeAt(0), 0) % SHIRTS.length]);
    const b = new THREE.Group();
    b.scale.copy(body.scale);
    for (const kid of body.children.slice(0, baseKids)) b.add(kid.clone());
    b.traverse((o) => { if (o.isMesh && o.material.color?.getHex() === 0xfff36b) o.material = shirt; });
    const g = new THREE.Group(); g.add(b); scene.add(g);
    return { group: g, body: b, limbs: limbIdx.map((i) => b.children[i]), target: null, lastMoveT: 0 };
  }
  function setOthers(list) {
    const seen = new Set();
    for (const { id, lat, lng, heading = 0 } of list) {
      seen.add(id);
      let o = others.get(id);
      if (!o) others.set(id, (o = makeOther(id)));
      const p = toLocal({ lat, lng });
      if (!o.target) o.group.position.set(p.x, 0, p.z);
      else if (Math.hypot(p.x - o.target.x, p.z - o.target.z) > 0.3) o.lastMoveT = performance.now();
      o.target = p;
      o.group.rotation.y = Math.PI - heading;
    }
    for (const [id, o] of others) if (!seen.has(id)) { scene.remove(o.group); others.delete(id); }
  }
  function animateOthers(now, t) {
    for (const o of others.values()) {
      const { x, z } = o.group.position;
      o.group.position.set(x + (o.target.x - x) * 0.08, 0, z + (o.target.z - z) * 0.08);
      const moving = now - o.lastMoveT < 2200;
      const swing = moving ? Math.sin(t * 12) * 0.7 : 0;
      const [lL, lR, aL, aR] = o.limbs;
      lL.rotation.x = swing; lR.rotation.x = -swing; aL.rotation.x = -swing; aR.rotation.x = swing;
      o.body.rotation.z = moving ? Math.sin(t * 12) * 0.12 : 0;
    }
  }

  // ---------- Task 10: e-scooter hit-and-runs ----------
  const LIME = 0x8ee000;
  function makeRider() {
    const g = new THREE.Group();
    const deck = box(0.5, 0.12, 1.6, 0x2b2b2b); deck.position.y = 0.3; g.add(deck);
    for (const z of [-0.7, 0.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), mat(0x111111));
      w.rotation.z = Math.PI / 2; w.position.set(0, 0.2, z); g.add(w);
    }
    const stem = box(0.12, 1.6, 0.12, LIME); stem.position.set(0, 1.1, 0.72); stem.rotation.x = -0.12; g.add(stem);
    const bar = box(1.0, 0.1, 0.1, 0x111111); bar.position.set(0, 1.88, 0.62); g.add(bar);
    // the rider: hoodie, jeans, earbuds in, zero awareness
    for (const x of [-0.18, 0.18]) { const l = box(0.3, 0.9, 0.3, 0x3355aa); l.position.set(x, 0.81, -0.1); g.add(l); }
    const hoodie = box(0.9, 1, 0.5, 0x333333); hoodie.position.set(0, 1.75, 0); hoodie.rotation.x = 0.25; g.add(hoodie);
    const h = box(0.7, 0.7, 0.7, 0xc98b5a); h.position.set(0, 2.6, 0.2); g.add(h);
    const hood = box(0.78, 0.4, 0.78, 0x333333); hood.position.set(0, 2.9, 0.15); g.add(hood);
    for (const x of [-0.3, 0.3]) { const a = box(0.25, 0.9, 0.25, 0x333333); a.position.set(x, 1.9, 0.4); a.rotation.x = -1.1; g.add(a); }
    g.scale.setScalar(CHAR_SCALE);
    return g;
  }

  const riders = []; // { mesh, from, to, start, dur, hitAt, hit, onHit }
  let knockUntil = 0, knockSide = 1;
  const stars = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const st = box(0.18, 0.18, 0.18, 0xffe600); st.position.set(Math.cos(i * 1.57) * 0.6, 0, Math.sin(i * 1.57) * 0.6); stars.add(st);
  }
  stars.visible = false; body.add(stars);

  function scooterHit(onHit) {
    const ang = Math.random() * Math.PI * 2;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    const from = { x: player.position.x - dx * 90, z: player.position.z - dz * 90 };
    const to = { x: player.position.x + dx * 90, z: player.position.z + dz * 90 };
    const mesh = makeRider();
    mesh.rotation.y = ang;
    mesh.position.set(from.x, 0, from.z);
    scene.add(mesh);
    riders.push({ mesh, from, to, start: performance.now(), dur: 2400, hit: false, onHit });
  }

  function animateExtras(now, t) {
    for (let i = riders.length - 1; i >= 0; i--) {
      const r = riders[i];
      const k = (now - r.start) / r.dur;
      // aim at wherever the player is now, so walking doesn't dodge it (it's a gag)
      if (!r.hit) {
        r.to = { x: player.position.x * 2 - r.from.x, z: player.position.z * 2 - r.from.z };
      }
      r.mesh.position.set(r.from.x + (r.to.x - r.from.x) * k, 0, r.from.z + (r.to.z - r.from.z) * k);
      r.mesh.rotation.z = Math.sin(t * 20) * 0.05;
      if (!r.hit && k >= 0.5) {
        r.hit = true;
        knockUntil = now + 2800; knockSide = Math.random() < 0.5 ? 1 : -1;
        r.onHit?.();
      }
      if (k >= 1) { scene.remove(r.mesh); riders.splice(i, 1); }
    }
    if (now < knockUntil) {
      // slam to the ground sideways, lie there seeing stars, get back up
      const k = Math.min(1, (now - (knockUntil - 2800)) / 120, (knockUntil - now) / 400);
      body.rotation.z = knockSide * (Math.PI / 2) * k;
      legL.rotation.x = legR.rotation.x = armL.rotation.x = armR.rotation.x = 0;
      stars.visible = k > 0.9; stars.position.y = 2.9; stars.rotation.y = t * 6;
    } else stars.visible = false;

    if (npc) {
      for (const [b, arm] of [[npc.body, npc.armR], [npc.ghost, npc.ghostArm]]) {
        arm.rotation.z = 2.4 + Math.sin(t * 4) * 0.4; // friendly wave
        b.position.y = Math.abs(Math.sin(t * 2)) * 0.3;
      }
      npc.beam.material.opacity = 0.5 + Math.sin(t * 3) * 0.15;
    }
  }

  // ---------- Task 15: capsule-found dance ----------
  const DANCES = ['disco', 'wiggle', 'spin', 'robot'];
  let danceUntil = 0, danceStyle = 'disco', wasDancing = false;
  function dance(ms, style = DANCES[Math.floor(Math.random() * DANCES.length)]) {
    danceUntil = performance.now() + ms; danceStyle = style;
    return style;
  }
  const stopDance = () => { danceUntil = 0; };
  function animateDance(now, t) {
    if (now >= danceUntil) {
      if (wasDancing) { body.position.y = 0; body.rotation.y = 0; wasDancing = false; }
      return;
    }
    wasDancing = true;
    const beat = t * Math.PI * 2 * 2; // ~120 bpm
    legL.rotation.z = legR.rotation.z = 0;
    if (danceStyle === 'disco') {
      armR.rotation.z = 2.6 + Math.sin(beat / 2) * 0.5; armR.rotation.x = 0;
      armL.rotation.z = -0.4; armL.rotation.x = Math.sin(beat) * 0.6;
      body.rotation.z = Math.sin(beat / 2) * 0.2;
      body.position.y = Math.abs(Math.sin(beat)) * 1.2;
      legL.rotation.x = Math.sin(beat / 2) * 0.4; legR.rotation.x = -legL.rotation.x;
    } else if (danceStyle === 'wiggle') {
      armL.rotation.z = -2.8 + Math.sin(beat) * 0.4; armR.rotation.z = 2.8 - Math.sin(beat) * 0.4;
      armL.rotation.x = armR.rotation.x = 0;
      body.rotation.z = Math.sin(beat) * 0.3;
      body.position.y = Math.abs(Math.sin(beat)) * 0.8;
    } else if (danceStyle === 'spin') {
      body.rotation.y = t * 8;
      armL.rotation.z = -1.5; armR.rotation.z = 1.5; armL.rotation.x = armR.rotation.x = 0;
      body.position.y = Math.abs(Math.sin(beat)) * 2;
    } else { // robot: snap between poses on the beat
      const step = Math.floor(t * 4) % 4;
      const poses = [[-1.57, 0, 0, 1.57], [0, -1.57, 1.57, 0], [-1.57, -1.57, 0, 0], [0, 0, 1.57, 1.57]];
      const [lx, rx, lz, rz] = poses[step];
      armL.rotation.x = lx; armR.rotation.x = rx; armL.rotation.z = -lz * 0.5; armR.rotation.z = rz * 0.5;
      body.rotation.y = (step % 2 ? 0.4 : -0.4);
      body.position.y = 0;
      legL.rotation.x = legR.rotation.x = 0;
    }
  }

  // ---------- Task 12: weather particles + lighting ----------
  const DROPS = 900, SPREAD = 160, CEIL = 90;
  const dummy = new THREE.Object3D();
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 5, 0.35),
    new THREE.MeshBasicMaterial({ color: 0x2f6bff, transparent: true, opacity: 0.85 }), DROPS);
  const snow = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.1, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }), DROPS);
  rain.frustumCulled = snow.frustumCulled = false;
  rain.visible = snow.visible = false;
  scene.add(rain, snow);
  const drops = Array.from({ length: DROPS }, () => ({
    x: (Math.random() - 0.5) * SPREAD, y: Math.random() * CEIL, z: (Math.random() - 0.5) * SPREAD,
    phase: Math.random() * 6,
  }));
  const LIGHT = { // ambient, sun
    sun: [1.0, 1.6], clouds: [0.75, 0.6], rain: [0.6, 0.45], storm: [0.45, 0.3], snow: [0.95, 0.7], fog: [0.8, 0.4],
  };
  let weather = 'sun', lastW = performance.now();
  function setWeather(kind) {
    weather = kind;
    rain.visible = kind === 'rain' || kind === 'storm';
    snow.visible = kind === 'snow';
    const [a, d] = LIGHT[kind] ?? LIGHT.sun;
    ambient.intensity = a; sun.intensity = d;
  }
  function animateWeather(now) {
    const dt = Math.min(0.1, (now - lastW) / 1000); lastW = now;
    const mesh = rain.visible ? rain : snow.visible ? snow : null;
    if (!mesh) return;
    const fall = mesh === rain ? (weather === 'storm' ? 90 : 60) : 6;
    const px = player.position.x, pz = player.position.z;
    for (let i = 0; i < DROPS; i++) {
      const d = drops[i];
      d.y -= fall * dt;
      if (d.y < 0) { d.y += CEIL; d.x = (Math.random() - 0.5) * SPREAD; d.z = (Math.random() - 0.5) * SPREAD; }
      const sway = mesh === snow ? Math.sin(now / 700 + d.phase) * 2 : (weather === 'storm' ? d.y * 0.15 : 0);
      dummy.position.set(px + d.x + sway, d.y, pz + d.z);
      dummy.rotation.set(0, 0, weather === 'storm' && mesh === rain ? 0.15 : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- Task 11: Uncle Dale (beach-dad NPC) ----------
  let npc = null;
  function addNpc(lngLat) {
    const g = new THREE.Group();
    const b = new THREE.Group(); g.add(b);
    const skin = 0xff9f8f, beard = 0x6b3f1d;
    const flop = (x) => { const f = box(0.42, 0.06, 0.7, 0x2fb5a5); f.position.set(x, 0.03, 0.05); b.add(f); };
    flop(-0.3); flop(0.3);
    for (const x of [-0.3, 0.3]) { const l = box(0.34, 0.6, 0.34, skin); l.position.set(x, 0.36, 0); b.add(l); }
    const shorts = box(1.3, 0.55, 0.9, 0x5a6470); shorts.position.y = 0.9; b.add(shorts);
    const belly = box(1.4, 1.1, 1.0, 0xffffff); belly.position.y = 1.7; b.add(belly);
    const gut = box(1.1, 0.7, 0.3, 0xffffff); gut.position.set(0, 1.55, 0.6); b.add(gut);
    const armL = new THREE.Group(); armL.position.set(-0.85, 2.15, 0); b.add(armL);
    const al = box(0.32, 1.0, 0.32, skin); al.position.y = -0.5; armL.add(al); armL.rotation.z = -0.25;
    const armR = new THREE.Group(); armR.position.set(0.85, 2.15, 0); b.add(armR);
    const ar = box(0.32, 1.0, 0.32, skin); ar.position.y = -0.5; armR.add(ar);
    const head = box(0.85, 0.85, 0.85, skin); head.position.y = 2.7; b.add(head);
    const backHair = box(0.9, 0.5, 0.25, beard); backHair.position.set(0, 2.6, -0.45); b.add(backHair);
    const tail = box(0.3, 0.9, 0.2, beard); tail.position.set(0, 2.1, -0.5); b.add(tail);
    for (const x of [-0.45, 0.45]) { const side = box(0.08, 0.45, 0.6, beard); side.position.set(x, 2.65, -0.1); b.add(side); }
    const bd = box(0.86, 0.35, 0.3, beard); bd.position.set(0, 2.38, 0.33); b.add(bd);
    const mouth = box(0.3, 0.1, 0.05, 0x8a1f1f); mouth.position.set(0, 2.5, 0.48); b.add(mouth);
    for (const x of [-0.18, 0.18]) { const e = box(0.1, 0.12, 0.05, 0x000000); e.position.set(x, 2.85, 0.43); b.add(e); }
    const brow = box(0.6, 0.06, 0.05, beard); brow.position.set(0, 2.98, 0.43); b.add(brow);
    // stand out from the buildings: x-ray silhouette that shows through walls
    const ghost = b.clone();
    const ghostMat = new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.6, depthFunc: THREE.GreaterDepth, depthWrite: false }); // only where something is in front of him
    ghost.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.renderOrder = 998; } });
    g.add(ghost);
    const ghostArm = ghost.children[b.children.indexOf(armR)];
    // ...and a pink beam of light straight up, visible from across campus
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.4, 40, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.y = 3.5 + 20; beam.renderOrder = 997;
    g.add(beam);

    g.scale.setScalar(CHAR_SCALE * 1.5);
    const p = toLocal(lngLat);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = 0; // faces south, toward campus (π would be north)
    scene.add(g);
    npc = { group: g, body: b, armR, ghost, ghostArm, beam };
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

  return { setPlayer, setCapsules, addHat, duckRain, trip, panic, onCapsuleTap, toLocal, scooterHit, addNpc, setOthers, setWeather, dance, stopDance, dude: body };
}
