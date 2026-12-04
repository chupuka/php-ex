/**
 * Client-side in-memory cache for GET JSON responses.
 *
 * Keeping responses here lets tabs/pages switch without re-downloading the same
 * data. This module never touches `window`, `document` or any other browser API
 * at module scope, so it is SSR-safe to import: the server renders with its own
 * module instance (no shared state, no double-render risk), while the browser
 * keeps one cache for the lifetime of the page session. Consumers should treat
 * it as a client-side convenience only — it is not a persistence layer.
 */

export interface CacheOptions {
  /** Time to live in milliseconds. Defaults to 15 seconds. */
  ttlMs?: number;
  /** Bypass both the cached value and any in-flight request for this call. */
  force?: boolean;
  /** AbortSignal forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

interface CacheEntry {
  value: unknown;
  expires: number;
}

const DEFAULT_TTL_MS = 15_000;

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

export function apiGetJson<T>(url: string, options?: CacheOptions): Promise<T> {
  const force = options?.force === true;
  const now = Date.now();

  if (!force) {
    const cached = cache.get(url);
    if (cached && cached.expires > now) {
      return Promise.resolve(cached.value as T);
    }

    const pending = inFlight.get(url);
    if (pending) return pending as Promise<T>;
  }

  const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
  const request = (async (): Promise<T> => {
    const response = await fetch(url, {
      cache: "no-store", // server data is dynamic; never reuse the HTTP cache
      headers: { Accept: "application/json" },
      signal: options?.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const value: unknown = await response.json();
    cache.set(url, { value, expires: Date.now() + ttlMs });
    return value as T;
  })();

  // Always drop the in-flight marker (success or failure) so aborted/failed
  // requests can be retried. The identity check keeps a newer forced request
  // from being removed by an older one that happens to settle later.
  const tracked: Promise<T> = request.then(
    (value) => {
      if (inFlight.get(url) === tracked) inFlight.delete(url);
      return value;
    },
    (error: unknown) => {
      if (inFlight.get(url) === tracked) inFlight.delete(url);
      throw error;
    },
  );

  inFlight.set(url, tracked);
  return tracked;
}

/** Read a still-fresh value without starting a request. Never throws. */
export function peekApiCache<T>(url: string): T | undefined {
  const entry = cache.get(url);
  if (!entry) return undefined;
  if (entry.expires <= Date.now()) {
    cache.delete(url);
    return undefined;
  }
  return entry.value as T;
}

/** Invalidate cached entries (and in-flight markers) by URL prefix. */
export function clearApiCache(prefix?: string): void {
  if (prefix === undefined) {
    cache.clear();
    inFlight.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(prefix)) inFlight.delete(key);
  }
}

/** Fire-and-forget warm-up, e.g. on hover of /api/tasks or /api/rating. */
export function prefetchApiJson(url: string, options?: { ttlMs?: number }): void {
  void apiGetJson<unknown>(url, { ttlMs: options?.ttlMs }).catch(() => {});
}

const revalidating = new Set<string>();

/**
 * Fetch JSON, but on GitHub Pages (where /api/* returns the SPA 404 page) or a
 * network failure transparently call the local fallback. Static export keeps
 * the exact same call sites — the difference is invisible to the UI.
 */
export async function apiGetJsonWithFallback<T>(url: string, fallback: () => T | Promise<T>, options?: CacheOptions): Promise<T> {
  try {
    return await apiGetJson<T>(url, options);
  } catch {
    return fallback();
  }
}

/**
 * Stale-while-revalidate: returning a cached value is synchronous-fast even when
 * it is old; a background fetch refreshes it for the NEXT navigation. This is the
 * read path for immutable reference data (catalog / modules / theory titles),
 * whose snapshot changes only on deploy. Per-user progress uses a separate,
 * short-TTL endpoint and must never be mixed into this long-lived cache.
 */
export function apiGetJsonSWR<T>(url: string, options?: { ttlMs?: number }): Promise<T> {
  const ttlMs = options?.ttlMs ?? 24 * 60 * 60 * 1000; // long TTL for reference data
  const now = Date.now();
  const cached = cache.get(url);
  if (cached && cached.expires > now) return Promise.resolve(cached.value as T);

  if (cached && !revalidating.has(url)) {
    revalidating.add(url);
    void apiGetJson<T>(url, { ttlMs, force: true })
      .catch(() => {})
      .finally(() => revalidating.delete(url));
    return Promise.resolve(cached.value as T);
  }

  return apiGetJson<T>(url, { ttlMs });
}
