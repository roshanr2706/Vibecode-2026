// HUSS HUSS HUSS — tap 3 times to open a capsule.
import { play } from './sfx.js';

const COLORS = ['#ff4fd8', '#9dfcff', '#b6ff3b', '#fff36b', '#ff7b00'];

export function hussOpen() {
  const overlay = document.getElementById('overlay');
  overlay.innerHTML = `
    <div class="absolute inset-0" style="background: repeating-conic-gradient(#fff36b 0 15deg, #ff9de2 15deg 30deg);"></div>
    <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
      <div id="huss-cap" class="wobble" style="font-size: 38vmin; line-height: 1; transition: transform .3s, opacity .3s;">💊</div>
      <div class="goofy-chip mt-6 text-2xl" id="huss-hint">TAP TAP TAP</div>
    </div>`;
  overlay.classList.remove('hidden');
  overlay.style.zIndex = 50;
  const cap = overlay.querySelector('#huss-cap');
  const hint = overlay.querySelector('#huss-hint');

  return new Promise((resolve) => {
    let taps = 0;
    const onTap = (e) => {
      e.preventDefault();
      if (taps >= 3) return;
      taps++;
      const slam = document.createElement('div');
      slam.className = 'slam absolute pointer-events-none';
      slam.textContent = taps < 3 ? 'HUSS' : 'HUSS!';
      const r = (Math.random() - 0.5) * 40;
      slam.style.cssText += `--r:${r}deg; left:${10 + Math.random() * 40}vw; top:${10 + (taps - 1) * 25 + Math.random() * 8}vh;
        font-size:20vw; font-weight:900; color:${COLORS[taps % COLORS.length]};
        -webkit-text-stroke: 4px #000; text-shadow: 8px 8px 0 #000;`;
      overlay.appendChild(slam);

      cap.classList.remove('wobble', 'shake-1', 'shake-2', 'shake-3');
      cap.classList.add(`shake-${taps}`);
      navigator.vibrate?.(80 * taps);
      play('huss', { segment: [taps - 1, 3] });
      hint.textContent = ['TAP TAP TAP', 'AGAIN', 'ONE MORE', 'HUSS!!!'][taps];

      if (taps === 3) {
        play('airhorn');
        cap.style.transform = 'scale(3)';
        cap.style.opacity = '0';
        setTimeout(() => {
          overlay.removeEventListener('pointerdown', onTap);
          overlay.classList.add('hidden');
          overlay.innerHTML = '';
          resolve();
        }, 700);
      }
    };
    overlay.addEventListener('pointerdown', onTap);
  });
}

// Task 5a test hook: open /?huss to try it without a capsule.
if (new URLSearchParams(location.search).has('huss')) {
  const go = () => hussOpen().then(() => console.log('HUSS done'));
  setTimeout(go, 800);
}
