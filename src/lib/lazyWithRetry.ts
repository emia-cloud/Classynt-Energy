import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'classynt_chunk_reload_at';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|loading chunk|failed to fetch|importing a module script failed/i.test(
    msg,
  );
}

/**
 * Wraps React.lazy imports so transient mobile network drops retry automatically,
 * and stale cPanel/cached chunk hashes trigger at most one safe hard reload.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (firstError) {
      if (!isChunkLoadError(firstError)) throw firstError;

      // Retry once after a short delay for brief cellular hiccups
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      try {
        return await factory();
      } catch (secondError) {
        try {
          const lastReload = Number(window.sessionStorage.getItem(RELOAD_KEY) || '0');
          const now = Date.now();
          if (now - lastReload > 15000) {
            window.sessionStorage.setItem(RELOAD_KEY, String(now));
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        } catch {
          // sessionStorage blocked; fall through to error boundary
        }
        throw secondError;
      }
    }
  });
}
