import { describe, expect, it } from 'vitest';
import {
  canReloadOn,
  freshUrl,
  RETRY_AFTER_MS,
  shouldReloadFor,
  shouldReloadForChunk,
  CHUNK_RELOAD_ID,
} from '../../src/core/versionPolicy';

describe('automatic reload onto a new version', () => {
  it('waits on screens where something is being typed', () => {
    for (const p of ['/', '/a/badr', '/notifications', '/trash', '/audit', '/print/voucher/a/b'])
      expect(canReloadOn(p)).toBe(true);
    for (const p of [
      '/login',
      '/s/abcdefghijklmnopqrstuv',
      '/users',
      '/settings',
      '/a/new',
      '/a/badr/edit',
      '/a/badr/entry/new',
      '/a/badr/entry/e1',
    ])
      expect(canReloadOn(p)).toBe(false);
  });
  it('keeps the screen and busts the cached index.html', () => {
    expect(freshUrl({ pathname: '/supplier-ledger/', hash: '#/a/badr?e=1' }, 'abc123')).toBe(
      '/supplier-ledger/?v=abc123#/a/badr?e=1',
    );
  });
  it('does not loop when the CDN still serves the old page', () => {
    const now = 1_000_000_000;
    expect(shouldReloadFor('v2', now, null)).toBe(true);
    expect(shouldReloadFor('v2', now, `v2@${now - 1000}`)).toBe(false);
    expect(shouldReloadFor('v2', now, `v2@${now - RETRY_AFTER_MS - 1}`)).toBe(true);
    expect(shouldReloadFor('v3', now, `v2@${now - 1000}`)).toBe(true);
  });
});

describe('a screen whose code is gone after a new version (performance audit 2026-12-20)', () => {
  it('reloads once when online, then shows the error instead of looping', () => {
    const now = 1_000_000;
    expect(shouldReloadForChunk(true, null, now)).toBe(true);
    expect(shouldReloadForChunk(true, `${CHUNK_RELOAD_ID}@${now - 1000}`, now)).toBe(false);
    expect(shouldReloadForChunk(true, `${CHUNK_RELOAD_ID}@${now - RETRY_AFTER_MS - 1}`, now)).toBe(
      true,
    );
    // A version reload does not block the chunk reload, and the reverse.
    expect(shouldReloadForChunk(true, `abc123@${now - 1000}`, now)).toBe(true);
  });
  it('never reloads while offline (the error stays visible with a retry button)', () => {
    expect(shouldReloadForChunk(false, null, 1)).toBe(false);
  });
});
