import { lazy, type ComponentType } from 'react';
import { readGuard, reloadTo } from './appVersion';
import { reportError } from './errors';
import { shouldReloadForChunk } from './versionPolicy';

/**
 * Downloads a screen's code; if it fails (a new version replaced the files,
 * or the network dropped), reloads the tab once onto the current version.
 * Otherwise the error reaches PageErrorBoundary, which shows it with a retry.
 */
export function loadChunk<T>(load: () => Promise<T>): Promise<T> {
  return load().catch((e: unknown) => {
    reportError('chunk-load', e);
    if (shouldReloadForChunk(navigator.onLine, readGuard(), Date.now())) {
      reloadTo('chunk');
      return new Promise<T>(() => {}); // the page is reloading
    }
    throw e;
  });
}

export function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(() =>
    loadChunk(load).then((m) => ({ default: m[name] as unknown as ComponentType })),
  );
}
