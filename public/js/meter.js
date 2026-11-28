const meter = document.getElementById('meter');
meter.classList.add('shake-1', 'pointer-events-none');
meter.innerHTML = `
  <div class="relative mx-auto h-12 w-24 overflow-hidden rounded-t-full border-4 border-black"
    style="background: conic-gradient(from 270deg at 50% 100%, #b6ff3b 0deg 60deg, #fff36b 60deg 120deg, #ff4fd8 120deg 180deg)"
    aria-hidden="true">
    <div class="absolute bottom-0 left-1/2 h-1 w-[45%] origin-left rounded bg-black transition-transform"></div>
  </div>
  <div class="goofy-chip max-w-36 text-center text-xs" role="status"></div>`;

const needle = meter.querySelector('.origin-left');
const label = meter.querySelector('[role="status"]');
let lastCount;
let lastLie;
let nearbyCount = 0;
let showingJoke = false;

export function renderMeter(count, { lie = false } = {}) {
  if (!lie) {
    nearbyCount = count;
    if (showingJoke) return;
  }
  if (lastCount === count && lastLie === lie) return;
  lastCount = count;
  lastLie = lie;
  needle.style.transform = `rotate(${Math.min(count, 10) * 18 - 180}deg)`;
  label.textContent = `${count} capsules sniffing you`;
  label.classList.toggle('text-fuchsia-900', lie);
}

export function showMeterJoke() {
  if (showingJoke) return;
  showingJoke = true;
  renderMeter(9999, { lie: true });
  setTimeout(() => { label.textContent = 'jk'; }, 1500);
  setTimeout(() => {
    showingJoke = false;
    renderMeter(nearbyCount);
  }, 2500);
}
