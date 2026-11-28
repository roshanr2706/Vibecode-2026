// Movement: WASD / arrows, on-screen joystick, and real GPS.
// Keys and stick move relative to the camera (W = up the screen).
// GPS is paused for 15 s after manual input, and ignored if > 5 km from start
// (so a laptop at home doesn't teleport you off campus).
const SPEED = 6;              // metres per second (fast walk, it's a game)
const GPS_PAUSE_MS = 15000;
const GPS_MAX_KM = 5;

export function createControls({ start, getBearing, onMove }) {
  let pos = { ...start };
  let heading = 0;
  const keys = new Set();
  const stick = { x: 0, y: 0 };
  let lastManual = 0;
  let gpsOn = true;
  let speedMult = 1; // debug speed button
  let raf;

  const onKey = (e, down) => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (e.target.closest?.('input, textarea')) return;
      e.preventDefault();
      down ? keys.add(k) : keys.delete(k);
    }
  };
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);

  // joystick
  const el = document.getElementById('stick');
  const knob = document.getElementById('knob');
  let stickId = null;
  const R = 50;
  const setStick = (e) => {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
    stick.x = dx / R; stick.y = -dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  el?.addEventListener('pointerdown', (e) => { stickId = e.pointerId; el.setPointerCapture(e.pointerId); setStick(e); });
  el?.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) setStick(e); });
  const release = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null; stick.x = stick.y = 0; knob.style.transform = '';
  };
  el?.addEventListener('pointerup', release);
  el?.addEventListener('pointercancel', release);

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let fx = stick.x, fy = stick.y; // right, forward in screen space
    if (keys.has('w') || keys.has('arrowup')) fy += 1;
    if (keys.has('s') || keys.has('arrowdown')) fy -= 1;
    if (keys.has('d') || keys.has('arrowright')) fx += 1;
    if (keys.has('a') || keys.has('arrowleft')) fx -= 1;
    const mag = Math.hypot(fx, fy);
    if (mag > 0.05) {
      if (mag > 1) { fx /= mag; fy /= mag; }
      const b = (getBearing() * Math.PI) / 180;
      // rotate screen vector into world (east, north)
      const east = fx * Math.cos(b) + fy * Math.sin(b);
      const north = -fx * Math.sin(b) + fy * Math.cos(b);
      const dist = SPEED * speedMult * dt;
      pos = {
        lat: pos.lat + (north * dist) / 111320,
        lng: pos.lng + (east * dist) / (111320 * Math.cos((pos.lat * Math.PI) / 180)),
      };
      heading = Math.atan2(east, north);
      lastManual = now;
      onMove(pos, heading, stickId !== null ? 'stick' : 'keys');
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  // GPS
  let watchId = null;
  const kmFrom = (a, b) => {
    const dLat = (b.lat - a.lat) * 111.32;
    const dLng = (b.lng - a.lng) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
    return Math.hypot(dLat, dLng);
  };
  function startGps() {
    if (!navigator.geolocation || watchId !== null) return;
    watchId = navigator.geolocation.watchPosition(
      (p) => {
        if (!gpsOn || performance.now() - lastManual < GPS_PAUSE_MS) return;
        const next = { lat: p.coords.latitude, lng: p.coords.longitude };
        if (kmFrom(start, next) > GPS_MAX_KM) return;
        const dE = (next.lng - pos.lng) * 111320 * Math.cos((pos.lat * Math.PI) / 180);
        const dN = (next.lat - pos.lat) * 111320;
        if (Math.hypot(dE, dN) > 0.5) heading = Math.atan2(dE, dN);
        pos = next;
        onMove(pos, heading, 'gps');
      },
      () => {}, // denied / unavailable: joystick still works
      { enableHighAccuracy: true, maximumAge: 2000 },
    );
  }
  startGps();

  return {
    get pos() { return pos; },
    setGps(on) { gpsOn = on; if (on) startGps(); },
    get gps() { return gpsOn; },
    get speed() { return speedMult; },
    setSpeed(mult) { speedMult = mult; },
    teleport(to, h = heading) { pos = { ...to }; heading = h; lastManual = performance.now(); onMove(pos, heading, 'teleport'); },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    },
  };
}
