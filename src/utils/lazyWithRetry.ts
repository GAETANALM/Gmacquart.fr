import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RELOAD_STORAGE_KEY = 'gm-atelier-chunk-reload-ts';
const RELOAD_COOLDOWN_MS = 15_000;

export const isDynamicImportError = (error: unknown): boolean => {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk|chunkloaderror|outdated optimize dep/i.test(
    message
  );
};

const waitMs = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const lazyWithRetry = <T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  _moduleName?: string
): LazyExoticComponent<T> =>
  lazy(async () => {
    const delays = [250, 600];
    let lastError: unknown;

    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === delays.length) {
          break;
        }
        await waitMs(delays[attempt]);
      }
    }

    if (typeof window !== 'undefined' && isDynamicImportError(lastError)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY);
        const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
        const now = Date.now();
        if (!lastReloadAt || Number.isNaN(lastReloadAt) || now - lastReloadAt > RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
          window.location.reload();
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Ignore sessionStorage restrictions and fall back to ErrorBoundary.
      }
    }

    throw lastError;
  });
