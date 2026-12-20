/**
 * Speed audit phase 2 (owner sheet 2026-12-20): moves each account's logo
 * original to `logos/{id}` and keeps a small copy (≤ 6 KB, 128 px) on the
 * account for lists and signing links.
 *
 *   node scripts/maintenance/logos.ts --dry   counts only, writes nothing
 *   node scripts/maintenance/logos.ts         migrate
 *
 * Safe to run again: only accounts whose logo is still over 6 KB are touched,
 * each in one batch (original first, then the small copy). The logo on the
 * account is the newest picture, so it always becomes the stored original.
 * Prints counts only (the Actions logs are public).
 */
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb, flag, runMain } from '../lib/admin.ts';
import { needsSmallLogo, shrinkLogo } from '../lib/logoShrink.ts';

runMain(async () => {
  const db = adminDb();
  const dry = flag('dry');
  const accounts = (await db.collection('accounts').get()).docs;
  let need = 0;
  let done = 0;
  for (const a of accounts) {
    const logo: unknown = a.get('logo');
    if (!(logo instanceof Uint8Array) || !needsSmallLogo(logo)) continue;
    need++;
    if (dry) continue;
    const small = await shrinkLogo(logo);
    const b = db.batch();
    b.set(db.doc(`logos/${a.id}`), {
      data: logo,
      updatedAt: Timestamp.now(),
      updatedBy: 'maintenance',
    });
    b.update(a.ref, { logo: Buffer.from(small) });
    await b.commit();
    done++;
  }
  console.log(
    `logos: ${accounts.length} accounts, ${need} need a small copy` +
      (dry ? ' (dry run: nothing written)' : `, ${done} done`),
  );
});
