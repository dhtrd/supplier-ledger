import { letterText } from '../../confirmations/domain/confirmation';
import { DEFAULT_BODY, type DocKind, type DocTemplate } from './template';

/**
 * The text a signed document prints with. Signed documents take the
 * supplier's current layout, colour and font (owner 2026-10-17), but keep the
 * WORDS the signer agreed to (owner 2026-12-20): the text of the template the
 * signing link carried, or — signed without a template — the default wording
 * the signer saw. null = not signed: the current template text applies.
 */
export function signedBody(
  kind: Exclude<DocKind, 'statement'>,
  s: { signed: boolean; linkTemplate: DocTemplate | null },
  v: { accountName: string; payerName: string; date: string; balance: number },
): string | null {
  if (!s.signed) return null;
  if (s.linkTemplate) return s.linkTemplate.body;
  return kind === 'confirm' ? letterText(v) : DEFAULT_BODY.voucher;
}
