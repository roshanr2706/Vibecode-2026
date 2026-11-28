export async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
  } finally {
    bitmap.close();
  }
}

export function openCompose({ title, onSubmit }) {
  const overlay = document.getElementById('overlay');
  const dialog = document.createElement('dialog');
  dialog.className = 'fixed inset-0 m-auto w-[min(26rem,calc(100%-2rem))] max-h-[85dvh] overflow-y-auto touch-pan-y rounded-2xl border-4 border-black bg-yellow-200 p-5 shadow-[6px_6px_0_#ff4fd8] backdrop:bg-black/60';
  dialog.setAttribute('aria-labelledby', 'compose-title');
  dialog.innerHTML = `
    <form class="grid gap-3">
      <h2 id="compose-title" class="text-xl font-black"></h2>
      <textarea class="w-full select-text rounded-lg border-2 border-black bg-white p-2"
        rows="3" placeholder="say something to the future…" aria-label="Message" autofocus></textarea>
      <label class="grid gap-1 font-bold">
        Photo
        <input class="w-full text-sm" type="file" accept="image/*" capture="environment">
      </label>
      <img alt="Photo preview" class="max-h-40 w-full rounded-lg object-contain" hidden>
      <p class="text-sm font-bold text-red-900 empty:hidden" role="alert"></p>
      <div class="flex flex-wrap gap-3">
        <button class="goofy-btn disabled:opacity-50" type="submit">BURY IT</button>
        <button class="goofy-btn disabled:opacity-50" type="button">nvm</button>
      </div>
    </form>`;
  dialog.querySelector('h2').textContent = title;

  const form = dialog.querySelector('form');
  const message = dialog.querySelector('textarea');
  const input = dialog.querySelector('input');
  const preview = dialog.querySelector('img');
  const error = dialog.querySelector('[role="alert"]');
  const submit = dialog.querySelector('[type="submit"]');
  const cancel = dialog.querySelector('[type="button"]');
  let photo = null;
  let result = null;
  let submitting = false;

  function showError(text) {
    error.textContent = text;
    form.animate([{ translate: '-4px 0' }, { translate: '4px 0' }], {
      duration: 65, iterations: 4, direction: 'alternate',
    });
  }

  input.addEventListener('change', async () => {
    const file = input.files[0];
    photo = null;
    preview.hidden = true;
    preview.removeAttribute('src');
    error.textContent = '';
    submit.disabled = Boolean(file);
    if (!file) return;

    try {
      const jpeg = await compressImage(file);
      if (input.files[0] !== file) return;
      photo = jpeg;
      preview.src = photo;
      preview.hidden = false;
    } catch {
      if (input.files[0] !== file) return;
      showError('the future could not read that photo');
    } finally {
      if (input.files[0] === file) submit.disabled = false;
    }
  });

  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    if (submitting) event.preventDefault();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const text = message.value.trim();
    if (!text && !photo) {
      showError('the future demands SOMETHING');
      message.focus();
      return;
    }

    const draft = { text, photo };
    submitting = true;
    submit.disabled = cancel.disabled = input.disabled = true;
    message.readOnly = true;
    error.textContent = '';
    try {
      await onSubmit?.(draft);
      result = draft;
      dialog.close();
    } catch (cause) {
      showError(cause.status === 400 && cause.message === 'empty'
        ? 'the future demands SOMETHING'
        : 'the future is busy. try again?');
    } finally {
      submitting = false;
      submit.disabled = cancel.disabled = input.disabled = false;
      message.readOnly = false;
    }
  });

  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!overlay.childElementCount) overlay.classList.add('hidden');
      resolve(result);
    }, { once: true });
    overlay.append(dialog);
    overlay.classList.remove('hidden');
    dialog.showModal();
  });
}
