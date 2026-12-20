import { useEffect, useState } from 'react';
import { errorMessage, reportError } from '../../../core/errors';
import { fb } from '../../../core/firebase';
import { sharedWatch } from '../../../shared/lib/sharedWatch';
import { watchTemplates } from '../data/templatesRepo';
import type { AccountTemplates, DocKind, DocTemplate } from '../domain/template';

/**
 * The template a document prints with: always the account's current one,
 * signed documents included (owner decision 2026-10-17, replacing «a signed
 * document prints as it was signed»). The signature, amount, balance, number
 * and date still come from the signed entry. null = the default document.
 *
 * One shared live listener per account, started at once (it does not wait
 * for the entry to know the kind) — performance audit 2026-12-20, rules 3/12.
 */
export function useDocTemplate(
  accountId: string,
  kind: DocKind,
): { template: DocTemplate | null | undefined; error: string } {
  const [state, setState] = useState<{
    accountId: string;
    all: AccountTemplates | null;
    error: string;
  } | null>(null);
  useEffect(() => {
    return sharedWatch<AccountTemplates>(
      `templates:${accountId}`,
      (n, f) => watchTemplates(fb().db, accountId, n, f),
      (all) => setState({ accountId, all, error: '' }),
      (e) => {
        reportError('doc-template', e);
        setState({ accountId, all: null, error: errorMessage(e) });
      },
    );
  }, [accountId]);
  if (!state || state.accountId !== accountId) return { template: undefined, error: '' };
  return { template: state.all?.[kind] ?? null, error: state.error };
}
