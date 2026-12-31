import { apiFetch, registerMasterMutationHandler } from './api';

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const masterCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

registerMasterMutationHandler((endpoint) => {
  const parts = endpoint.split('/').filter(Boolean);
  const resourcePrefix = parts.length >= 2 ? `/${parts[0]}/${parts[1]}` : '/master';
  invalidateMasterCache(resourcePrefix);
});

export async function fetchCachedMaster<T>(endpoint: string, ttlMs = DEFAULT_TTL_MS): Promise<T> {
  const now = Date.now();
  const cached = masterCache.get(endpoint);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const pending = inFlightRequests.get(endpoint);
  if (pending) {
    return pending as Promise<T>;
  }

  const request = apiFetch<T>(endpoint)
    .then((result) => {
      masterCache.set(endpoint, { value: result, expiresAt: Date.now() + ttlMs });
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(endpoint);
    });

  inFlightRequests.set(endpoint, request);
  return request;
}

export function invalidateMasterCache(prefix?: string): void {
  if (!prefix) {
    masterCache.clear();
    return;
  }
  for (const key of masterCache.keys()) {
    if (key.startsWith(prefix)) {
      masterCache.delete(key);
    }
  }
}
