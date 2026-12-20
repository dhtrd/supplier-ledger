import { useEffect, useState } from 'react';
import { reportError } from '../../../core/errors';
import { fb } from '../../../core/firebase';
import { sharedWatch } from '../../../shared/lib/sharedWatch';
import { watchFullLogo } from '../data/accountsRepo';

/**
 * The account's logo for printing: the stored original (`logos/{id}`), or the
 * account's own copy while it loads or when no original is stored (accounts
 * saved before speed-audit phase 2). One shared listener per account.
 */
export function useFullLogo(accountId: string, fallback: Uint8Array | null): Uint8Array | null {
  const [state, setState] = useState<{ id: string; logo: Uint8Array | null } | null>(null);
  useEffect(() => {
    return sharedWatch<Uint8Array | null>(
      `logo:${accountId}`,
      (n, f) => watchFullLogo(fb().db, accountId, n, f),
      (logo) => setState({ id: accountId, logo }),
      // Printing still works with the small copy; the error is reported.
      (e) => reportError('full-logo', e),
    );
  }, [accountId]);
  return (state?.id === accountId ? state.logo : null) ?? fallback;
}
