// Task 14: fake "Midterm grade released" push notification.
// Looks like a real iOS or Android banner depending on the device, slides in at
// the top, then the grade turns out to be a joke. System font on purpose so it
// looks real for a second (the one place we break the Comic Sans rule).
const FAST = new URLSearchParams(location.search).has('fast');
const IS_APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

const COURSES = ['CPSC 110', 'MATH 100', 'PHYS 117', 'CHEM 121', 'ECON 101', 'PSYC 102', 'BIOL 112', 'ENGL 110'];
const GRADES = [
  '🥚/100. still incubating.',
  '-4/100. you owe the prof points now.',
  'B+ for "Bold attempt".',
  'π/100. irrational, like your study plan.',
  '100/100 (the prof graded the wrong exam).',
  'grade: vibes. letter: unclear.',
  '73/100. same as everyone. the curve is a flat line.',
  'your grade is in a time capsule. go find it.',
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const ICON = `<img src="/img/canvas-logo.png" alt="" style="width:100%;height:100%;border-radius:22%;background:#fff;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.08);">`;

function iosBanner({ app, title, body }) {
  return `
    <div style="display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:22px;
      background:rgba(245,245,245,.82);backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);
      box-shadow:0 8px 30px rgba(0,0,0,.18);color:#000;">
      <div style="width:38px;height:38px;flex:none;font-size:38px;line-height:1">${ICON}</div>
      <div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;gap:8px;font-size:15px">
          <b style="font-weight:600">${esc(app)}</b><span style="color:#8a8a8e;font-size:13px">now</span>
        </div>
        <div style="font-size:15px;line-height:1.3;color:#111"><b style="font-weight:600">${esc(title)}</b><br>${esc(body)}</div>
      </div>
    </div>`;
}

function androidBanner({ app, title, body }) {
  return `
    <div style="padding:14px 16px;border-radius:24px;background:#f3f0f6;color:#1c1b1f;
      box-shadow:0 2px 6px rgba(0,0,0,.2),0 8px 24px rgba(0,0,0,.14);">
      <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:#49454f">
        <div style="width:18px;height:18px;font-size:18px;line-height:1">${ICON}</div>
        <span>${esc(app)}</span><span>•</span><span>now</span>
        <span style="margin-left:auto">⌄</span>
      </div>
      <div style="margin-top:8px;font-size:15px;font-weight:500">${esc(title)}</div>
      <div style="font-size:14px;color:#49454f;margin-top:2px">${esc(body)}</div>
    </div>`;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

let current = null;
export function fakeNotification({ app, title, body, onTap, ms = 6000 }) {
  current?.dismiss();
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.style.cssText = `position:fixed;left:50%;top:max(10px, env(safe-area-inset-top));z-index:60;
    width:min(${IS_APPLE ? 370 : 400}px, calc(100% - 16px));transform:translate(-50%, -140%);
    transition:transform .45s cubic-bezier(.2,1.25,.4,1);cursor:pointer;
    font-family:${IS_APPLE ? '-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif' : 'Roboto,"Google Sans",system-ui,sans-serif'};`;
  el.innerHTML = (IS_APPLE ? iosBanner : androidBanner)({ app, title, body });
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => (el.style.transform = 'translate(-50%, 0)')));

  let gone = false;
  const dismiss = () => {
    if (gone) return; gone = true;
    el.style.transition = 'transform .3s ease-in';
    el.style.transform = 'translate(-50%, -140%)';
    setTimeout(() => el.remove(), 350);
    if (current?.el === el) current = null;
  };
  const timer = setTimeout(dismiss, ms);
  // tap to "open", or swipe up to dismiss
  let startY = null;
  el.addEventListener('pointerdown', (e) => { startY = e.clientY; });
  el.addEventListener('pointerup', (e) => {
    const swipedUp = startY !== null && startY - e.clientY > 25;
    startY = null;
    clearTimeout(timer);
    dismiss();
    if (!swipedUp) onTap?.();
  });
  current = { el, dismiss };
  navigator.vibrate?.(IS_APPLE ? 0 : [40, 60, 40]);
  return current;
}

export function gradeNotification({ toast }) {
  const course = pick(COURSES);
  fakeNotification({
    app: 'Canvas',
    title: 'Midterm grade released',
    body: `${course}: Your Midterm Exam grade has been posted. Tap to view.`,
    onTap: () => toast(`📝 ${course} midterm: ${pick(GRADES)}`, 4000),
  });
}

// every 2-5 minutes (10x faster with ?fast)
export function startGradeNotifications({ toast }) {
  const next = () => setTimeout(() => { gradeNotification({ toast }); next(); },
    (120000 + Math.random() * 180000) / (FAST ? 10 : 1));
  next();
}
