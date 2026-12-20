import { describe, expect, it } from 'vitest';
import { keepUnchanged } from '../../src/shared/lib/firestore';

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
