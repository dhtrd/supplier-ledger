import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useDesktop } from '../../../shared/ui/hooks';
import { useFormShortcuts } from '../../../shared/ui/useFormShortcuts';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage, reportError } from '../../../core/errors';
import { fb } from '../../../core/firebase';
import { useReady } from '../../../core/session';
import { ErrorBox, Loading } from '../../../core/Shell';
import { IMAGE_ACCEPT, prepareLogo } from '../../../shared/lib/image';
import { Icon } from '../../../shared/ui/Icon';
import { Logo } from '../../../shared/ui/Logo';
import { useToast } from '../../../shared/ui/Toast';
import { can } from '../../users/domain/types';
import { createAccount, getAccounts, updateAccount, type LogoChange } from '../data/accountsRepo';
import { ArchiveCard } from './ArchiveCard';
import {
  GROUP_LABEL,
  LOGO_MAX_BYTES,
  LOGO_SMALL_MAX_BYTES,
  LOGO_SMALL_SIDE,
  validateAccountForm,
  type AccountForm,
  type AccountGroup,
} from '../domain/types';

export function AccountFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const { user, profile } = useReady();
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<AccountForm>({ name: '', phone: '', group: 'suppliers' });
  const [logo, setLogo] = useState<Uint8Array | null>(null);
  /** The original of a newly picked logo (undefined = unchanged, null = removed). */
  const [logoFull, setLogoFull] = useState<Uint8Array | null | undefined>(undefined);
  const [archived, setArchivedFlag] = useState(false);
  const [loaded, setLoaded] = useState(isNew);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof AccountForm, string>>>({});
  const [busy, setBusy] = useState(false);
  /** The logo is still being compressed: saving now would drop it. */
  const [logoBusy, setLogoBusy] = useState(false);
  const [initial, setInitial] = useState('');
  /** Running balance from the account doc (spares the archive card a server sum). */
  const [balance, setBalance] = useState<number | undefined>(undefined);
  const desktop = useDesktop();

  useEffect(() => {
    if (!id) return;
    getAccounts(fb().db, [id])
      .then(([a]) => {
        if (!a) return setLoadError('الحساب غير موجود.');
        const f = { name: a.name, phone: a.phone, group: a.group };
        setForm(f);
        setLogo(a.logo);
        setArchivedFlag(a.archived);
        setBalance(a.totals?.balance);
        setInitial(fingerprint(f, a.logo));
        setLoaded(true);
      })
      .catch((e) => {
        reportError('account-load', e);
        setLoadError(errorMessage(e));
      });
  }, [id]);

  const backTo = id ? `/a/${id}` : '/';
  const dirty = isNew
    ? !!form.name.trim() || !!form.phone.trim() || !!logo
    : fingerprint(form, logo) !== initial;
  const formRef = useRef<HTMLFormElement>(null);
  const onKeyDown = useFormShortcuts({
    onSave: () => formRef.current?.requestSubmit(),
    onCancel: () => navigate(backTo),
    dirty,
  });

  if (!can.manageAccounts(profile.role))
    return <ErrorBox message="إضافة الحسابات وتعديلها للمالك والإدارة فقط." />;
  if (loadError) return <ErrorBox message={loadError} />;
  if (!loaded) return <Loading />;

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoBusy(true);
    try {
      const img = await prepareLogo(file, {
        full: { maxBytes: LOGO_MAX_BYTES - 1024, maxSide: 400 },
        small: { maxBytes: LOGO_SMALL_MAX_BYTES - 256, maxSide: LOGO_SMALL_SIDE },
      });
      setLogo(img.small.data);
      setLogoFull(img.full.data);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLogoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Ctrl+Enter submits even while the button is disabled: guard here too.
    if (busy || logoBusy) return;
    const errs = validateAccountForm(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { db } = fb();
      const change: LogoChange | null = logo
        ? { small: logo, ...(logoFull ? { full: logoFull } : {}) }
        : null;
      if (id) {
        await updateAccount(db, user.uid, id, form, change);
        toast.info('حُفظت بيانات الحساب.');
        navigate(`/a/${id}`, { replace: true });
      } else {
        const newId = await createAccount(db, user.uid, form, change);
        toast.info('أُضيف الحساب.');
        navigate(`/a/${newId}`, { replace: true });
      }
    } catch (err) {
      reportError('account-save', err);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const archiveCard = id ? (
    <ArchiveCard
      id={id}
      name={form.name}
      archived={archived}
      balance={balance}
      onChange={setArchivedFlag}
    />
  ) : null;

  const logoBlock = (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Logo data={logoFull ?? logo} size={88} placeholder="شعار الحساب" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            {logo ? 'تغيير الشعار' : 'إضافة شعار'}
          </button>
          {logo && (
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => {
                setLogo(null);
                setLogoFull(null);
              }}
            >
              إزالة الشعار
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            onChange={(e) => void pickLogo(e.target.files?.[0])}
          />
        </div>
      </div>
      <p className="hint" style={{ margin: 0 }}>
        الشعار والاسم يظهران على سندات الدفع وصفحة التوقيع لهذا الحساب.
      </p>
    </>
  );

  return (
    <form ref={formRef} onSubmit={submit} onKeyDown={onKeyDown} noValidate>
      <div
        className="row-between no-print form-head"
        style={{
          padding: '8px 8px 12px',
          borderBottom: '2px solid var(--ink)',
          justifyContent: 'flex-start',
        }}
      >
        <Link to={backTo} className="icon-btn" aria-label="رجوع">
          <Icon name="back" />
        </Link>
        <h1 className="serif" style={{ margin: 0, fontSize: 22 }}>
          {isNew ? 'حساب جديد' : 'تعديل الحساب'}
        </h1>
      </div>
      <div className="entry-layout">
        <div className="pad stack entry-main">
          {!desktop && logoBlock}
          <div className="amt-date">
            <div className="field">
              <label htmlFor="a-name">اسم العرض</label>
              <input
                id="a-name"
                className="input"
                value={form.name}
                maxLength={120}
                aria-invalid={!!errors.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              {errors.name && <div className="error-text">{errors.name}</div>}
            </div>
            <div className="field">
              <label htmlFor="a-phone">الجوال (لإرسال رابط التوقيع عبر واتساب)</label>
              <input
                id="a-phone"
                className="input ltr num"
                style={{ textAlign: 'right' }}
                inputMode="tel"
                value={form.phone}
                maxLength={20}
                aria-invalid={!!errors.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="05XXXXXXXX"
              />
              {errors.phone && <div className="error-text">{errors.phone}</div>}
            </div>
          </div>
          <div className="field">
            <span className="label">المجموعة</span>
            <div className="seg" role="group" aria-label="المجموعة">
              {(Object.keys(GROUP_LABEL) as AccountGroup[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={form.group === g}
                  onClick={() => setForm({ ...form, group: g })}
                >
                  {GROUP_LABEL[g]}
                </button>
              ))}
            </div>
          </div>
          {!desktop && archiveCard}
          {desktop && (
            <div className="desk-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy || logoBusy}
                style={{ minHeight: 52 }}
              >
                {busy ? 'جارٍ الحفظ…' : logoBusy ? 'جارٍ تجهيز الشعار…' : 'حفظ'}
                {!busy && <kbd className="kbd">Ctrl+Enter</kbd>}
              </button>
              <Link to={backTo} className="btn btn-quiet" style={{ minHeight: 52 }}>
                إلغاء <kbd className="kbd">Esc</kbd>
              </Link>
            </div>
          )}
        </div>
        {desktop && (
          <aside className="entry-aside" aria-label="الشعار">
            <div className="ctx-card">{logoBlock}</div>
            {archiveCard && <div className="ctx-card">{archiveCard}</div>}
          </aside>
        )}
      </div>
      {!desktop && (
        <div className="bottom-actions">
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={busy || logoBusy}
            style={{ maxWidth: 640 }}
          >
            {busy ? 'جارٍ الحفظ…' : logoBusy ? 'جارٍ تجهيز الشعار…' : 'حفظ'}
          </button>
        </div>
      )}
    </form>
  );
}

/** Compares the form with what was loaded (unsaved-changes check). */
function fingerprint(f: AccountForm, logo: Uint8Array | null): string {
  return JSON.stringify([
    f.name,
    f.phone,
    f.group,
    logo?.byteLength ?? 0,
    logo?.slice(0, 32).join(',') ?? '',
  ]);
}
