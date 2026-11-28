// HUSS HUSS HUSS (or ALMOST ×3, or I GOT THIS ×3) — tap 3 times to open a capsule.
// Each open randomly picks a chant; each mp3 holds three takes, one per tap.
import { play } from './sfx.js';

const COLORS = ['#ff4fd8', '#9dfcff', '#b6ff3b', '#fff36b', '#ff7b00', '#ff2b2b', '#7a00ff'];
const CHANTS = [
  { sound: 'huss', word: 'HUSS', hints: ['TAP TAP TAP', 'AGAIN', 'ONE MORE', 'HUSS!!!'] },
  { sound: 'almost', word: 'ALMOST', hints: ['TAP TAP TAP', 'ahhh…', 'almost…', 'ALMOST!!!'] },
  { sound: 'gotthis', word: 'I GOT THIS', hints: ['TAP TAP TAP', 'i got this', 'I GOT THIS', 'I GOT THIS!!!'] },
];
const rand = (a, b) => a + Math.random() * (b - a);

export function hussOpen(force) {
  const chant = CHANTS.find((c) => c.sound === force) || CHANTS[Math.floor(Math.random() * CHANTS.length)];
  const overlay = document.getElementById('overlay');
  overlay.innerHTML = `
    <div class="absolute inset-0" style="background: repeating-conic-gradient(#fff36b 0 15deg, #ff9de2 15deg 30deg);"></div>
    <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
      <div id="huss-cap" class="wobble" style="font-size: 38vmin; line-height: 1; transition: transform .3s, opacity .3s;">💊</div>
      <div class="goofy-chip mt-6 text-2xl" id="huss-hint">${chant.hints[0]}</div>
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

      // Splay the word anywhere on screen, at any wild angle and size.
      const slam = document.createElement('div');
      slam.className = 'slam absolute pointer-events-none whitespace-nowrap';
      slam.textContent = taps < 3 ? chant.word : `${chant.word}!`;
      const size = rand(10, 22) / (chant.word.length > 6 ? 2.6 : chant.word.length > 4 ? 1.6 : 1); // vw
      slam.style.cssText += `--r:${rand(-75, 75)}deg;
        translate:-50% -50%; z-index:2;
        font-size:${size}vw; font-weight:900; line-height:1;
        color:${COLORS[Math.floor(Math.random() * COLORS.length)]};
        -webkit-text-stroke: ${Math.max(2, size / 5)}px #000;
        text-shadow: ${rand(-10, 10)}px ${rand(4, 12)}px 0 #000;`;
      // Mostly random, but keep the word's centre on screen (long phrases nearer the middle).
      const edge = chant.word.length > 6 ? 25 : 8;
      slam.style.left = `${rand(edge, 100 - edge)}vw`;
      slam.style.top = `${rand(edge, 100 - edge)}vh`;
      overlay.appendChild(slam);

      cap.classList.remove('wobble', 'shake-1', 'shake-2', 'shake-3');
      cap.classList.add(`shake-${taps}`);
      navigator.vibrate?.(80 * taps);
      play(chant.sound, { segment: [taps - 1, 3] });
      hint.textContent = chant.hints[taps];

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

// Test hook: /?huss (random chant), /?huss=huss, =almost or =gotthis to force one.
const testParam = new URLSearchParams(location.search).get('huss');
if (testParam !== null) {
  setTimeout(() => hussOpen(testParam || undefined).then(() => console.log('HUSS done')), 800);
}
