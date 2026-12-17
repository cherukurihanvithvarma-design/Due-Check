/** One fetch wrapper, so every request handles errors the same way. */
export async function request(path, { method = 'GET', body } = {}) {
  if (import.meta.env.VITE_DEMO) {
    const { demoRequest } = await import('../demo/fake.js'); // only loaded by the demo website
    return demoRequest(path, { method, body });
  }

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error?.message ?? 'Cannot reach the server. Is it running?');
    error.details = data?.error?.details;
    throw error;
  }
  return data;
}
