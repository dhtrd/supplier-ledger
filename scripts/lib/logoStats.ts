/**
 * Sizes of the account logos, printed in the nightly backup log so phase 2 of
 * the speed audit (logos out of the account document) is measured on the real
 * data. Numbers only: the Actions logs are public.
 */
export interface LogoStats {
  accounts: number;
  live: number;
  logos: number;
  bytes: number;
  largest: number;
  over6k: number;
}

export function logoStats(docs: { logo?: unknown; deleted?: unknown }[]): LogoStats {
  const s: LogoStats = { accounts: 0, live: 0, logos: 0, bytes: 0, largest: 0, over6k: 0 };
  for (const d of docs) {
    s.accounts++;
    if (d.deleted !== true) s.live++;
    const n = d.logo instanceof Uint8Array ? d.logo.byteLength : 0;
    if (!n) continue;
    s.logos++;
    s.bytes += n;
    s.largest = Math.max(s.largest, n);
    if (n > 6144) s.over6k++;
  }
  return s;
}

export function logoStatsLine(s: LogoStats): string {
  const kb = (n: number) => `${Math.round(n / 1024)} KB`;
  return `logos: ${s.accounts} accounts (${s.live} live), ${s.logos} logos, ${kb(s.bytes)} total, largest ${kb(s.largest)}, ${s.over6k} over 6 KB`;
}
