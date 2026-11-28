// Task 12: weather. Starts with the real current weather at UBC (Open-Meteo,
// no API key; only UBC's fixed coordinates are sent), falls back to random.
// ?weather=rain forces one; tapping the weather chip cycles through them.
const KINDS = ['sun', 'clouds', 'rain', 'storm', 'snow', 'fog'];
const LABEL = {
  sun: '☀️ sunny. suspiciously.',
  clouds: '☁️ cloudy. the sky is buffering.',
  rain: '🌧️ raining. very Vancouver.',
  storm: '⛈️ thunderstorm. touch grass later.',
  snow: '❄️ snowing. campus is a snow globe.',
  fog: '🌫️ foggy. who is anyone.',
};
// screen tint over the map (below the HUD)
const TINT = {
  sun: 'radial-gradient(circle at 88% 8%, rgba(255,236,120,.55), rgba(255,200,80,.12) 35%, transparent 60%)',
  clouds: 'linear-gradient(rgba(110,120,140,.4), rgba(150,160,175,.25))',
  rain: 'linear-gradient(rgba(30,50,95,.5), rgba(60,80,120,.32))',
  storm: 'linear-gradient(rgba(15,15,45,.68), rgba(30,30,70,.5))',
  snow: 'linear-gradient(rgba(235,245,255,.35), rgba(255,255,255,.15))',
  fog: 'linear-gradient(rgba(240,240,245,.35), rgba(240,240,245,.7))',
};

// WMO weather codes -> our kinds
function fromCode(c) {
  if (c <= 1) return 'sun';
  if (c <= 3) return 'clouds';
  if (c === 45 || c === 48) return 'fog';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c >= 95) return 'storm';
  if (c >= 51) return 'rain';
  return 'clouds';
}

async function realWeather() {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=49.26&longitude=-123.25&current=weather_code';
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const j = await r.json();
  return fromCode(j.current.weather_code);
}

export function startWeather({ scene, toast }) {
  const fx = document.createElement('div');
  fx.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;';
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;background:#fff;opacity:0;transition:opacity .08s;';
  const chip = document.createElement('button');
  chip.className = 'hud fixed top-14 right-3 goofy-chip text-xs';
  document.body.append(fx, flash, chip);

  let kind = null, real = false, lightning = null;

  function strike() {
    flash.style.opacity = '0.85';
    setTimeout(() => (flash.style.opacity = '0'), 90);
    setTimeout(() => (flash.style.opacity = '0.6'), 200);
    setTimeout(() => (flash.style.opacity = '0'), 280);
  }

  function set(next, isReal = false) {
    kind = next; real = isReal;
    scene.setWeather(kind);
    fx.style.backgroundImage = TINT[kind];
    chip.textContent = LABEL[kind] + (real ? ' (for real)' : '');
    clearInterval(lightning);
    if (kind === 'storm') lightning = setInterval(() => Math.random() < 0.5 && strike(), 3000);
  }

  chip.addEventListener('click', () => {
    set(KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length]);
    toast('🪄 you changed the weather. with your mind.');
  });

  const forced = new URLSearchParams(location.search).get('weather');
  if (KINDS.includes(forced)) set(forced);
  else {
    set('sun');
    realWeather().then((k) => set(k, true)).catch(() => set(KINDS[Math.floor(Math.random() * KINDS.length)]));
  }
  return { set, get kind() { return kind; } };
}
