import { Bytes, Timestamp, type DocumentData } from 'firebase/firestore';

/** Defensive readers: Firestore data is external input until proven otherwise. */
export const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
export const int = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : fallback;
export const bool = (v: unknown, fallback = false): boolean =>
  typeof v === 'boolean' ? v : fallback;
export const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
export const millis = (v: unknown, fallback = 0): number =>
  v instanceof Timestamp ? v.toMillis() : fallback;
export const bytes = (v: unknown): Uint8Array | null =>
  v instanceof Bytes ? v.toUint8Array() : null;

export type Raw = DocumentData;

/**
 * Rebuilds only the documents a snapshot reports as changed (or new) and
 * reuses the previous objects for the rest, so unchanged rows keep their
 * identity — e.g. a logo is not decoded again when another account's totals
 * change (performance audit 2026-12-20, rule 11).
 */
export function keepUnchanged<T>(
  prev: Map<string, T>,
  ids: string[],
  changed: Set<string>,
  build: (id: string) => T,
): { list: T[]; map: Map<string, T> } {
  const map = new Map<string, T>();
  for (const id of ids) {
    const old = prev.get(id);
    map.set(id, old !== undefined && !changed.has(id) ? old : build(id));
  }
  return { list: [...map.values()], map };
}
