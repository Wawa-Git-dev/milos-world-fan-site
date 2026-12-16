import { config, redact } from './config.ts';

export class UpstreamError extends Error {
  status: number;
  reason: string;
  constructor(message: string, status = 0, reason = 'error') {
    super(redact(message));
    this.status = status;
    this.reason = reason;
  }
  get isQuota() {
    return this.reason === 'quotaExceeded' || this.reason === 'rateLimitExceeded' || this.reason === 'dailyLimitExceeded';
  }
}

/** fetch with a timeout; errors never include the request URL (it may contain the key). */
export async function fetchText(url: string, label: string): Promise<{ status: number; body: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.requestTimeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'milos-world-site/1.0', Accept: 'application/json, application/xml;q=0.9, */*;q=0.8' },
    });
    return { status: res.status, body: await res.text() };
  } catch (err) {
    const timedOut = (err as Error).name === 'AbortError';
    throw new UpstreamError(timedOut ? `${label}: request timed out` : `${label}: network error`, 0, timedOut ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBytes(url: string): Promise<{ status: number; type: string; bytes: Buffer }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.requestTimeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    return { status: res.status, type: res.headers.get('content-type') ?? 'image/jpeg', bytes: Buffer.from(await res.arrayBuffer()) };
  } finally {
    clearTimeout(timer);
  }
}

export const log = (scope: string, msg: string) => console.log(`${new Date().toISOString()} [${scope}] ${redact(msg)}`);
export const warn = (scope: string, msg: string) => console.warn(`${new Date().toISOString()} [${scope}] WARN ${redact(msg)}`);
