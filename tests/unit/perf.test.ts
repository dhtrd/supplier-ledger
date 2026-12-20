import { describe, expect, it } from 'vitest';
import { keepUnchanged } from '../../src/shared/lib/firestore';
import { needsSmallLogo, shrinkLogo } from '../../scripts/lib/logoShrink';
import { logoStats, logoStatsLine } from '../../scripts/lib/logoStats';

describe('keepUnchanged (performance audit 2026-12-20, rule 11)', () => {
  it('reuses the objects of documents that did not change, in the new order', () => {
    const a = { id: 'a', v: 1 };
    const b = { id: 'b', v: 1 };
    let built = 0;
    const build = (id: string) => ({ id, v: ++built + 1 });
    const prev = new Map([
      ['a', a],
      ['b', b],
    ]);
    const { list, map } = keepUnchanged(prev, ['b', 'a', 'c'], new Set(['c']), build);
    expect(list[0]).toBe(b); // same object: the logo is not decoded again
    expect(list[1]).toBe(a);
    expect(list[2]).toEqual({ id: 'c', v: 2 });
    expect(built).toBe(1);
    expect([...map.keys()]).toEqual(['b', 'a', 'c']);
  });

  it('rebuilds changed documents and forgets removed ones', () => {
    const prev = new Map([
      ['a', { id: 'a', v: 1 }],
      ['b', { id: 'b', v: 1 }],
    ]);
    const { list, map } = keepUnchanged(prev, ['a'], new Set(['a']), (id) => ({ id, v: 9 }));
    expect(list).toEqual([{ id: 'a', v: 9 }]);
    expect(map.has('b')).toBe(false);
  });

  it('builds a document missing from the previous map even if not reported changed', () => {
    const { list } = keepUnchanged(new Map(), ['x'], new Set(), (id) => ({ id }));
    expect(list).toEqual([{ id: 'x' }]);
  });
});

describe('shrinkLogo (phase 2 migration)', () => {
  it('turns a 400 px logo into a WebP of 128 px or less within 6 KB', async () => {
    const sharp = (await import('sharp')).default;
    // A busy picture (noise) is the hard case for the size limit.
    const raw = Buffer.alloc(400 * 400 * 3);
    for (let i = 0; i < raw.length; i++) raw[i] = (i * 7919) % 251;
    const big = await sharp(raw, { raw: { width: 400, height: 400, channels: 3 } })
      .webp({ quality: 90 })
      .toBuffer();
    expect(big.byteLength).toBeGreaterThan(6144);
    const small = await shrinkLogo(new Uint8Array(big));
    expect(small.byteLength).toBeLessThanOrEqual(6144);
    const meta = await sharp(Buffer.from(small)).metadata();
    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(128);
  });
  it('knows which accounts need it', () => {
    expect(needsSmallLogo(new Uint8Array(6145))).toBe(true);
    expect(needsSmallLogo(new Uint8Array(6144))).toBe(false);
    expect(needsSmallLogo(null)).toBe(false);
  });
});

describe('logoStats (phase 2 sizing, numbers only for the public log)', () => {
  it('counts accounts, logos, total and largest size; trashed accounts too', () => {
    const s = logoStats([
      { logo: new Uint8Array(40_000) },
      { logo: new Uint8Array(1_000), deleted: true },
      { logo: null },
      {},
      { logo: 'not bytes' },
    ]);
    expect(s).toEqual({
      accounts: 5,
      live: 4,
      logos: 2,
      bytes: 41_000,
      largest: 40_000,
      over6k: 1,
    });
    expect(logoStatsLine(s)).toBe(
      'logos: 5 accounts (4 live), 2 logos, 40 KB total, largest 39 KB, 1 over 6 KB',
    );
  });
});
