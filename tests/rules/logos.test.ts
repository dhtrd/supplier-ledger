/** Logos out of the account document (speed audit phase 2, owner sheet 2026-12-20). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, Bytes, type Firestore } from 'firebase/firestore';
import { ACC_A, ACC_B, createEnv, seed } from './setup';
import {
  createAccount,
  getAccounts,
  getFullLogo,
  updateAccount,
} from '../../src/features/accounts/data/accountsRepo';
import { exportSnapshot } from '../../src/features/backup/data/backupRepo';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const form = { name: 'مورد', phone: '', group: 'suppliers' as const };

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await seed(env);
});

describe('account logo: small copy on the account, original in logos/{id}', () => {
  it('saving a new logo writes both; an unchanged logo leaves the original alone', async () => {
    const small = new Uint8Array(5000).fill(1);
    const full = new Uint8Array(70_000).fill(2);
    await assertSucceeds(updateAccount(as('admin'), 'admin', ACC_A, form, { small, full }));
    const [a] = await getAccounts(as('owner'), [ACC_A]);
    expect(a!.logo!.byteLength).toBe(5000);
    expect((await getFullLogo(as('entry'), ACC_A))!.byteLength).toBe(70_000);
    // A name change keeps the original.
    await assertSucceeds(
      updateAccount(as('owner'), 'owner', ACC_A, { ...form, name: 'جديد' }, { small }),
    );
    expect((await getFullLogo(as('owner'), ACC_A))!.byteLength).toBe(70_000);
    // Removing the logo empties both.
    await assertSucceeds(updateAccount(as('owner'), 'owner', ACC_A, form, null));
    expect(await getFullLogo(as('owner'), ACC_A)).toBeNull();
    expect((await getAccounts(as('owner'), [ACC_A]))[0]!.logo).toBeNull();
  });

  it('a new account saves its logo too', async () => {
    const id = await createAccount(as('admin'), 'admin', form, {
      small: new Uint8Array(3000),
      full: new Uint8Array(40_000),
    });
    expect((await getFullLogo(as('admin'), id))!.byteLength).toBe(40_000);
  });

  it('only managers write it; whoever may open the account reads it', async () => {
    const put = (db: Firestore, uid: string, id: string, data: unknown) =>
      setDoc(doc(db, 'logos', id), { data, updatedAt: serverTimestamp(), updatedBy: uid });
    await assertFails(put(as('entry'), 'entry', ACC_A, Bytes.fromUint8Array(new Uint8Array(10))));
    await assertSucceeds(
      put(as('owner'), 'owner', ACC_B, Bytes.fromUint8Array(new Uint8Array(10))),
    );
    await assertFails(getFullLogo(as('entry'), ACC_B)); // not assigned
    await assertSucceeds(getFullLogo(as('entry'), ACC_A)); // assigned (no doc yet)
  });

  it('refuses an original over 80 KB, a non-image value and extra fields', async () => {
    const owner = as('owner');
    const base = { updatedAt: serverTimestamp(), updatedBy: 'owner' };
    await assertFails(
      setDoc(doc(owner, 'logos', ACC_A), {
        ...base,
        data: Bytes.fromUint8Array(new Uint8Array(81_921)),
      }),
    );
    await assertFails(setDoc(doc(owner, 'logos', ACC_A), { ...base, data: 'x' }));
    await assertFails(setDoc(doc(owner, 'logos', ACC_A), { ...base, data: null, extra: 1 }));
    await assertFails(
      setDoc(doc(owner, 'logos', ACC_A), {
        data: null,
        updatedAt: serverTimestamp(),
        updatedBy: 'admin',
      }),
    );
    await assertSucceeds(
      setDoc(doc(owner, 'logos', ACC_A), {
        ...base,
        data: Bytes.fromUint8Array(new Uint8Array(81_920)),
      }),
    );
  });
});

describe('on-demand snapshot (managers) includes logos and templates', () => {
  it('reads every collection the nightly backup has, for owner and admin', async () => {
    await updateAccount(as('admin'), 'admin', ACC_A, form, {
      small: new Uint8Array(100),
      full: new Uint8Array(2000),
    });
    for (const uid of ['owner', 'admin']) {
      const s = await exportSnapshot(as(uid), { includeMeta: uid === 'owner' });
      expect(Object.keys(s.docs)).toEqual(
        expect.arrayContaining([`logos/${ACC_A}`, `accounts/${ACC_A}`, 'settings/app']),
      );
    }
    await assertFails(exportSnapshot(as('entry'), { includeMeta: false }));
  });
});
