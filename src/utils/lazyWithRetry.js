import { lazy } from 'react';

const RELOAD_STORAGE_KEY = 'croftu_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 10_000;

export function isChunkLoadError(error) {
  const name = String(error?.name || '');
  const message = String(error?.message || '');
  return (
    name === 'ChunkLoadError'
    || message.includes('Failed to fetch dynamically imported module')
    || message.includes('Importing a module script failed')
    || message.includes('error loading dynamically imported module')
  );
}

export function reloadOnceForChunkError() {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0);
    const now = Date.now();
    if (lastReload && now - lastReload < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Ignore sessionStorage restrictions
  }
  window.location.reload();
  return true;
}

export default function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((error) => {
      if (isChunkLoadError(error) && reloadOnceForChunkError()) {
        return new Promise(() => {});
      }
      throw error;
    })
  );
}
