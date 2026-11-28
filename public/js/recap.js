// End-of-day recap: the camera rewinds your route (the dude moonwalks it
// backwards), capsule cards pop up where you opened them, and a clock spins
// back in time. Map + overlay are composited onto one canvas and recorded.
const DURATION_MS = 15000;
const MAX_W = 720;

function pickMime() {
  const opts = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  return opts.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
}

const loadImg = (src) => new Promise((r) => {
  if (!src) return r(null);
  const img = new Image();
  img.onload = () => r(img); img.onerror = () => r(null); img.src = src;
  setTimeout(() => r(null), 1500); // never let a bad photo stall the recap
});

const fmtClock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxW && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/**
 * @param {{ map: maplibregl.Map, scene: { setPlayer(lngLat, heading): void },
 *           trail: {lng:number,lat:number,t:number}[],
 *           opened: {id:string,text?:string|null,photo?:string|null,t:number}[] }} opts
 * @returns {Promise<{ blob: Blob|null, ext: string }>}
 */
export async function playRecap({ map, scene, trail, opened }) {
  const src = map.getCanvas();
  const scale = Math.min(1, MAX_W / src.width);
  const out = document.createElement('canvas');
  out.width = Math.round(src.width * scale);
  out.height = Math.round(src.height * scale);
  const ctx = out.getContext('2d');

  // Visible overlay so the person watching sees the same thing as the video.
  const shown = document.createElement('div');
  shown.className = 'fixed inset-0 flex items-center justify-center';
  shown.style.cssText += 'z-index:60;background:#000c;';
  out.style.cssText = 'max-width:100vw;max-height:100vh;border:6px solid #ff4fd8;box-shadow:8px 8px 0 #000;';
  shown.appendChild(out);
  document.body.appendChild(shown);

  const cards = await Promise.all(opened.map(async (o) => ({ ...o, img: await loadImg(o.photo) })));
  const path = trail.slice().reverse();
  const tStart = path[0].t, tEnd = path[path.length - 1].t;
  const startBearing = map.getBearing();

  // Recorder
  const mime = pickMime();
  let rec = null; const chunks = [];
  try {
    rec = new MediaRecorder(out.captureStream(30), mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(250);
  } catch (e) { console.warn('recording unavailable', e); rec = null; }

  await new Promise((done) => {
    const t0 = performance.now();
    let card = null, cardUntilP = 0;
    const shownCards = new Set();
    function frame(now) { try { drawFrame(now); } catch (e) { console.error("recap frame", e); done(); } }
    function drawFrame(now) {
      const p = Math.min(1, (now - t0) / DURATION_MS);
      const f = p * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), k = f - i;
      const a = path[i], b = path[i + 1] || a;
      const pos = { lng: a.lng + (b.lng - a.lng) * k, lat: a.lat + (b.lat - a.lat) * k };
      // face the original walking direction (b -> a) so he moonwalks backwards
      const heading = Math.atan2(
        (a.lng - b.lng) * Math.cos((pos.lat * Math.PI) / 180), a.lat - b.lat) || 0;
      scene.setPlayer(pos, heading);
      map.jumpTo({ center: [pos.lng, pos.lat], bearing: startBearing - p * 120 });
      const clockT = tStart + (tEnd - tStart) * p;

      for (const c of cards) {
        if (!shownCards.has(c.id) && c.t >= clockT) { shownCards.add(c.id); card = c; cardUntilP = p + 0.12; }
      }
      if (p > cardUntilP) card = null;

      // composite
      ctx.drawImage(src, 0, 0, out.width, out.height);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = (now / 20) % 4; y < out.height; y += 4) ctx.fillRect(0, y, out.width, 1); // VHS lines
      ctx.font = `900 ${Math.round(out.width / 16)}px "Comic Sans MS", "Comic Neue", sans-serif`;
      ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff36b';
      const y1 = out.height * 0.12;
      ctx.strokeText('⏪ REWINDING YOUR DAY ⏪', out.width / 2, y1);
      ctx.fillText('⏪ REWINDING YOUR DAY ⏪', out.width / 2, y1);
      ctx.font = `700 ${Math.round(out.width / 26)}px "Comic Sans MS", "Comic Neue", sans-serif`;
      ctx.fillStyle = '#9dfcff';
      ctx.strokeText(fmtClock(clockT), out.width / 2, y1 + out.width / 18);
      ctx.fillText(fmtClock(clockT), out.width / 2, y1 + out.width / 18);

      if (card) {
        const w = out.width * 0.6, x = (out.width - w) / 2, h = card.img ? w * 0.75 : out.width * 0.22;
        const y = out.height * 0.55 - h / 2;
        ctx.save(); ctx.translate(out.width / 2, y + h / 2); ctx.rotate(Math.sin(now / 150) * 0.05);
        ctx.translate(-out.width / 2, -(y + h / 2));
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
        ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
        const pad = 12;
        let textY = y + pad + 24;
        if (card.img) {
          const ih = h - 80;
          ctx.drawImage(card.img, x + pad, y + pad, w - pad * 2, ih);
          textY = y + pad + ih + 30;
        }
        ctx.fillStyle = '#000'; ctx.font = `700 ${Math.round(out.width / 34)}px "Comic Sans MS", "Comic Neue", sans-serif`;
        for (const [n, line] of wrap(ctx, card.text || '📦 a capsule', w - pad * 2).entries()) {
          ctx.fillText(line, out.width / 2, textY + n * (out.width / 30));
        }
        ctx.restore();
      }

      if (p < 1) requestAnimationFrame(frame); else done();
    }
    requestAnimationFrame(frame);
  });

  let blob = null;
  if (rec) {
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
  }
  shown.remove();
  return { blob, ext: (rec?.mimeType || '').includes('mp4') ? 'mp4' : 'webm' };
}
