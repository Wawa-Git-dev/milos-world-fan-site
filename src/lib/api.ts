export class ApiError extends Error {}

/** GET JSON from our own backend, with a timeout. */
export async function getJson<T>(path: string, timeoutMs = 10_000, signal?: AbortSignal): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    // no-cache: always ask our server (cheap; it serves from its own cache), so a poll timed for a fresh refresh isn't answered from the browser's HTTP cache
    const res = await fetch(path, { signal: ctrl.signal, cache: 'no-cache', headers: { Accept: 'application/json' } });
    const type = res.headers.get('content-type') ?? '';
    // a non-JSON answer comes from a proxy or host in front of us, not from our data server
    if (!type.includes('application/json')) throw new ApiError('Data server not reachable');
    if (!res.ok) throw new ApiError(`Data server error (${res.status})`);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError((err as Error).name === 'AbortError' ? 'Request timed out' : 'Network error');
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
