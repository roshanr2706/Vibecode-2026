// Opened-capsule sheet: notes, votes, crown, "add yours".
// showCapsule(capsule, { device, onAdd: () => Promise<capsule|null>,
//                        onVote: (noteId, delta) => Promise<{votes, counted}> })

// Stable fake age per note, so re-renders don't reshuffle it.
function yearsAgo(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return 1 + (Math.abs(h) % 90);
}

const who = (author, device) =>
  author === device ? 'you (allegedly)' : author === 'year-2087' ? 'year-2087' : `stranger #${String(author).slice(0, 4)}`;

export function showCapsule(capsule, { device, onAdd, onVote, side = false, onClose }) {
  const overlay = document.getElementById('overlay');
  const dialog = document.createElement('dialog');
  dialog.className = 'fixed inset-0 m-auto w-[min(28rem,calc(100%-2rem))] max-h-[85dvh] overflow-y-auto touch-pan-y rounded-2xl border-4 border-black bg-yellow-200 p-5 shadow-[6px_6px_0_#ff4fd8] backdrop:bg-black/60';
  dialog.setAttribute('aria-label', 'Capsule notes');
  if (side) dialog.classList.add('cap-side'); // party layout: notes on the right, dancer on the left
  overlay.append(dialog);
  overlay.classList.remove('hidden');
  overlay.style.zIndex = '';

  let cap = capsule;
  let busy = false;

  function render() {
    const notes = [...cap.notes].sort((a, b) => a.createdAt - b.createdAt);
    const max = Math.max(0, ...notes.map(n => n.votes));
    dialog.innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-3">
        <h2 class="text-xl font-black">🪱 Worm Archives</h2>
        <button class="goofy-btn text-sm" data-close>close</button>
      </div>
      <ol class="grid gap-3"></ol>
      <button class="goofy-btn mt-4 w-full" data-add>➕ File another fossil</button>`;
    const list = dialog.querySelector('ol');
    for (const n of notes) {
      const li = document.createElement('li');
      li.className = 'rounded-xl border-2 border-black bg-white p-3 grid gap-2';
      li.innerHTML = `
        <img class="w-full rounded-lg" alt="a photo from the past" hidden>
        <p class="font-bold break-words" hidden></p>
        <div class="text-xs opacity-70"></div>
        <div class="flex items-center gap-2">
          <button class="goofy-btn text-sm" data-delta="1">👍</button>
          <button class="goofy-btn text-sm" data-delta="3">👎 downvote</button>
          <span class="font-black" data-count></span>
        </div>`;
      if (n.photo) Object.assign(li.querySelector('img'), { src: n.photo, hidden: false });
      if (n.text) Object.assign(li.querySelector('p'), { textContent: n.text, hidden: false });
      li.querySelector('.text-xs').textContent = `${who(n.author, device)} · ${yearsAgo(n.id)} years ago`;
      li.querySelector('[data-count]').textContent = `${n.votes}${max > 0 && n.votes === max ? ' 👑' : ''}`;
      for (const btn of li.querySelectorAll('[data-delta]')) {
        btn.addEventListener('click', () => vote(n, Number(btn.dataset.delta)));
      }
      list.append(li);
    }
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-add]').addEventListener('click', add);
  }

  async function vote(note, delta) {
    if (busy) return;
    busy = true;
    try {
      const { votes, counted } = await onVote(note.id, delta);
      note.votes = votes;
      render();
      if (!counted) flash('one vote per device. democracy!');
    } catch {
      flash('the vote fell into a time hole');
    } finally {
      busy = false;
    }
  }

  async function add() {
    if (busy) return;
    busy = true;
    try {
      const updated = await onAdd();
      if (updated) { cap = updated; render(); }
    } catch (e) {
      flash(e.message || 'the future is busy. try again?');
    } finally {
      busy = false;
    }
  }

  function flash(msg) {
    const el = document.createElement('p');
    el.className = 'goofy-chip mt-3 text-center';
    el.textContent = msg;
    dialog.append(el);
    setTimeout(() => el.remove(), 2000);
  }

  render();
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!overlay.childElementCount) overlay.classList.add('hidden');
    onClose?.();
  }, { once: true });
  dialog.showModal();
}
