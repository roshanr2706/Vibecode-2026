async function request(path, payload) {
  const options = { signal: AbortSignal.timeout(10000) };
  if (payload !== undefined) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(payload);
  }

  const response = await fetch(`/api/capsules${path}`, options);
  if (response.ok) return response.json();

  const body = await response.json().catch(() => null);
  throw Object.assign(new Error(body?.error || response.statusText || 'Request failed'), {
    status: response.status,
  });
}

export function listCapsules() {
  return request('');
}

// one capsule including photos (the list leaves them out)
// archives it for everyone for 5 min; 423 if someone opened it recently
export function openCapsuleRequest(id) {
  return request(`/${encodeURIComponent(id)}/open`, {});
}

export function getCapsule(id) {
  return request(`/${encodeURIComponent(id)}`);
}

export function createCapsule({ lat, lng, owner, text, photo }) {
  return request('', { lat, lng, owner, text, photo });
}

export function addNote(id, { author, text, photo }) {
  return request(`/${encodeURIComponent(id)}/notes`, { author, text, photo });
}

export function voteNote(id, noteId, device, delta) {
  return request(`/${encodeURIComponent(id)}/notes/${encodeURIComponent(noteId)}/vote`, { device, delta });
}
