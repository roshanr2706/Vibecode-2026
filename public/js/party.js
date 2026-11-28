// Capsule party: after HUSS, the capsule blows open, then the notes open on the
// right while the dude dances on the left to a building clip, background blurred.
import * as THREE from 'three';

const CLIPS = ['bldg-2', 'bldg-3', 'bldg-4', 'bldg-5', 'bldg-6', 'bldg-7', 'bldg-bank'];
const CONFETTI = ['#ff4fd8', '#9dfcff', '#b6ff3b', '#fff36b', '#ff7b00', '#7a00ff'];

// ---------- 1. blow the capsule open ----------
export function blowOpen() {
  const fx = document.createElement('div');
  fx.style.cssText = 'position:fixed;inset:0;z-index:55;pointer-events:none;overflow:hidden;';
  const half = (side) => `<div style="position:absolute;left:50%;top:50%;font-size:34vmin;line-height:1;
      margin:-17vmin 0 0 -17vmin;clip-path:inset(0 ${side === 'l' ? '50%' : '0'} 0 ${side === 'l' ? '0' : '50%'});
      animation:cap-half-${side} .9s cubic-bezier(.2,.7,.3,1) forwards;">💊</div>`;
  fx.innerHTML = `
    <div style="position:absolute;inset:0;background:#fff;animation:cap-flash .5s ease-out forwards;"></div>
    <div style="position:absolute;left:50%;top:50%;width:40vmin;height:40vmin;margin:-20vmin 0 0 -20vmin;border-radius:50%;
      border:6vmin solid #ff4fd8;animation:cap-ring .7s ease-out forwards;"></div>
    ${half('l')}${half('r')}
    <div style="position:absolute;left:50%;top:50%;width:60vmin;margin:-15vmin 0 0 -30vmin;text-align:center;font-size:30vmin;line-height:1;
      animation:cap-boom .9s ease-out forwards;">💥</div>`;
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('div');
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60, s = 6 + Math.random() * 12;
    c.style.cssText = `position:absolute;left:50%;top:50%;width:${s}px;height:${s * 0.6}px;background:${CONFETTI[i % CONFETTI.length]};
      border:2px solid #000;`;
    c.animate([
      { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}vmax), calc(-50% + ${Math.sin(a) * d}vmax)) rotate(${Math.random() * 900}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
    fx.append(c);
  }
  document.body.append(fx);
  navigator.vibrate?.([30, 30, 120]);
  return new Promise((r) => setTimeout(() => { fx.remove(); r(); }, 1100));
}

// ---------- 2. the party view ----------
// Copies the real dude (hats and all) into a small three.js stage on the left,
// mirroring his dance pose every frame.
export function startParty({ scene }) {
  const stage = document.createElement('div');
  stage.className = 'cap-party';
  stage.style.cssText = `position:fixed;inset:0;z-index:40;pointer-events:none;
    backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);
    background:radial-gradient(circle at 25% 60%, rgba(255,79,216,.35), rgba(30,0,60,.45) 70%);
    opacity:0;transition:opacity .4s;`;
  const narrow = matchMedia('(max-width: 640px)').matches;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = narrow
    ? 'position:absolute;left:0;top:0;width:100vw;height:46dvh;'
    : 'position:absolute;left:0;top:0;width:50vw;height:100dvh;';
  stage.append(canvas);
  document.body.append(stage);
  requestAnimationFrame(() => (stage.style.opacity = '1'));

  // mini three.js stage
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const mini = new THREE.Scene();
  mini.add(new THREE.AmbientLight(0xffffff, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(3, 6, 5); mini.add(key);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 2.6, 11.5); camera.lookAt(0, 2.2, 0); // room for a tall hat stack

  const src = scene.dude;
  const dude = src.clone(true);
  dude.scale.setScalar(1);
  mini.add(dude);
  const srcParts = [], dstParts = [];
  src.traverse((o) => srcParts.push(o));
  dude.traverse((o) => dstParts.push(o));

  // disco floor: spinning colour tiles
  const floor = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const tile = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.08, 12, 1, false, (i / 12) * Math.PI * 2, Math.PI * 2 / 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(CONFETTI[i % CONFETTI.length]) }));
    floor.add(tile);
  }
  floor.position.y = -0.05; mini.add(floor);

  // music: a random building clip, looped until the sheet closes
  const audio = new Audio(`/sfx/${CLIPS[Math.floor(Math.random() * CLIPS.length)]}.mp3`);
  audio.loop = true; audio.volume = 0.9;
  audio.play().catch(() => {});
  scene.dance(60 * 60 * 1000); // dances until we stop it

  let raf, alive = true;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize(); addEventListener('resize', resize);
  const tick = (now) => {
    if (!alive) return;
    // copy the live pose (same tree shape) — hats added mid-party are ignored
    for (let i = 1; i < Math.min(srcParts.length, dstParts.length); i++) {
      dstParts[i].position.copy(srcParts[i].position);
      dstParts[i].rotation.copy(srcParts[i].rotation);
    }
    dude.position.set(0, src.position.y / src.scale.y, 0);
    dude.rotation.set(src.rotation.x, src.rotation.y + Math.sin(now / 1500) * 0.3, src.rotation.z);
    floor.rotation.y = now / 800;
    renderer.render(mini, camera);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return function stop() {
    alive = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    audio.pause();
    scene.stopDance();
    stage.style.opacity = '0';
    setTimeout(() => { renderer.dispose(); stage.remove(); }, 400);
  };
}
