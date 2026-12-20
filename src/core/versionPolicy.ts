/**
 * Pure rules of the automatic reload (no DOM types, so the unit tests compile
 * in the Node project too). See appVersion.ts.
 */

/** After one reload for a version, do not try again for it within this window (CDN cache). */
export const RETRY_AFTER_MS = 15 * 60_000;

/** Screens where a reload would throw away typing: forms, sign-in, the public signing page. */
const HOLD = /^\/(login|s\/|users|settings|a\/new$|a\/[^/]+\/edit$|a\/[^/]+\/entry\/)/;

export function canReloadOn(pathname: string): boolean {
  return !HOLD.test(pathname);
}

/** Same page and screen, new URL: the query makes the browser fetch a fresh index.html. */
export function freshUrl(loc: { pathname: string; hash: string }, id: string): string {
  return `${loc.pathname}?v=${encodeURIComponent(id)}${loc.hash}`;
}

/** True unless we already reloaded for `id` recently (avoids a loop on a stale CDN copy). */
export function shouldReloadFor(id: string, now: number, guard: string | null): boolean {
  if (!guard) return true;
  const [gid, at] = guard.split('@');
  return gid !== id || now - Number(at) > RETRY_AFTER_MS;
}

/** Guard id of the reload made when a screen's code could not be downloaded. */
export const CHUNK_RELOAD_ID = 'chunk';

/**
 * A screen's code failed to download — after a new version the old file names
 * are gone. Reload once (online) to get the new index.html; never loop.
 */
export function shouldReloadForChunk(online: boolean, guard: string | null, now: number): boolean {
  return online && shouldReloadFor(CHUNK_RELOAD_ID, now, guard);
}
