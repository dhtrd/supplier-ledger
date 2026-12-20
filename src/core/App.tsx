import { VersionWatcher } from './VersionWatcher';
import { Suspense, useEffect, type ReactNode } from 'react';
import { lazyPage } from './lazyPage';
import { PageErrorBoundary } from './PageErrorBoundary';
import { reportError } from './errors';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoginPage } from '../features/auth/ui/LoginPage';
import { AccountsPage } from '../features/accounts/ui/AccountsPage';
import { ToastProvider } from '../shared/ui/Toast';
import { firebase } from './firebase';
import { logout, SessionProvider, useSession, type ReadySession } from './session';
import { LockScreen } from '../features/quickUnlock/ui/LockScreen';
import { useIdleLock } from '../features/quickUnlock/ui/useIdleLock';
import { IdleGuard } from './IdleGuard';
import { NotificationsProvider } from '../features/notifications/ui/NotificationsProvider';
import { Loading, Shell } from './Shell';

// Less-used screens load on demand to keep the first load small on phones.
// The public signing page too: suppliers open it from WhatsApp on mobile data,
// and staff never need its code (performance audit 2026-12-20, rule 15).
const SignPage = lazyPage(() => import('../features/signing/ui/SignPage'), 'SignPage');
// The statement is the main working screen, but not needed to sign in or show
// the accounts list: it downloads on demand and is fetched ahead once signed in.
const loadStatement = () => import('../features/ledger/ui/StatementPage');
const StatementPage = lazyPage(loadStatement, 'StatementPage');
const TrashPage = lazyPage(() => import('../features/trash/ui/TrashPage'), 'TrashPage');
const NotificationsPage = lazyPage(
  () => import('../features/notifications/ui/NotificationsPage'),
  'NotificationsPage',
);
const AccountFormPage = lazyPage(
  () => import('../features/accounts/ui/AccountFormPage'),
  'AccountFormPage',
);
const EntryFormPage = lazyPage(
  () => import('../features/ledger/ui/EntryFormPage'),
  'EntryFormPage',
);
const UsersPage = lazyPage(() => import('../features/users/ui/UsersPage'), 'UsersPage');
const SettingsPage = lazyPage(() => import('../features/settings/ui/SettingsPage'), 'SettingsPage');
const TemplateEditorPage = lazyPage(
  () => import('../features/templates/ui/TemplateEditorPage'),
  'TemplateEditorPage',
);
const AuditPage = lazyPage(() => import('../features/settings/ui/AuditPage'), 'AuditPage');
const VoucherPrintPage = lazyPage(
  () => import('../features/vouchers/ui/VoucherPrintPage'),
  'VoucherPrintPage',
);
const StatementPrintPage = lazyPage(
  () => import('../features/vouchers/ui/StatementPrintPage'),
  'StatementPrintPage',
);

export function App() {
  const fbState = firebase();
  if (!('app' in fbState)) return <ConfigMissing missing={fbState.missing} />;
  return (
    <ToastProvider>
      <HashRouter>
        <VersionWatcher />
        <Routes>
          {/* Public: opened by the recipient from WhatsApp, no login. */}
          <Route
            path="/s/:token"
            element={
              <PageErrorBoundary>
                <Suspense
                  fallback={
                    <Centered>
                      <Loading label="جارٍ فتح الرابط…" />
                    </Centered>
                  }
                >
                  <SignPage />
                </Suspense>
              </PageErrorBoundary>
            }
          />
          <Route
            path="*"
            element={
              <SessionProvider>
                <Private />
              </SessionProvider>
            }
          />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
}

function Private() {
  const s = useSession();
  const loc = useLocation();
  if (s.status === 'loading')
    return (
      <Centered>
        <Loading />
      </Centered>
    );
  if (s.status === 'signedOut')
    return loc.pathname === '/login' ? <LoginPage /> : <Navigate to="/login" replace />;
  if (s.status === 'error')
    return (
      <Blocked title="تعذّر تحميل حسابك" text={s.message}>
        <button type="button" className="btn" onClick={() => location.reload()}>
          إعادة المحاولة
        </button>
      </Blocked>
    );
  if (s.status === 'noProfile')
    return (
      <Blocked
        title="لا توجد صلاحيات لهذا الحساب"
        text={`سجّلت الدخول بالبريد ${s.user.email ?? ''} لكن لم تُنشأ له صلاحيات. راجع المالك أو الإدارة.`}
      />
    );
  if (s.status === 'lockedOut')
    return (
      <Blocked
        title="الحساب مقفل"
        text="أُقفل الحساب بعد 5 محاولات دخول فاشلة. يُفتح تلقائياً بعد 15 دقيقة من آخر محاولة (سجّل الدخول من جديد عندها)، أو يفكّه المالك من صفحة المستخدمين."
      />
    );
  if (s.status === 'inactive')
    return (
      <Blocked title="الحساب موقوف" text="أوقفت الإدارة هذا الحساب. راجع المالك أو الإدارة." />
    );

  // Quick-unlock lock: nothing of the app is mounted (and the rules refuse
  // its data) until the PIN / fingerprint / a fresh sign-in unlocks.
  if (s.status === 'screenLocked') return <LockScreen session={s} />;

  if (s.status !== 'ready') return null; // unreachable; narrows the type

  return <SignedIn s={s} />;
}

function SignedIn({ s }: { s: ReadySession }) {
  const idle = useIdleLock(s);
  const { pathname } = useLocation();
  // Fetch the statement screen ahead while the user looks at the list, so
  // opening an account does not wait for it.
  useEffect(() => {
    const t = setTimeout(() => {
      loadStatement().catch((e) => reportError('prefetch-statement', e));
    }, 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <IdleGuard
      idleMinutes={s.settings.idleMinutes}
      countdownSeconds={s.settings.idleCountdownSeconds}
      mode={idle.mode}
      onExpire={idle.onExpire}
      onActivity={idle.onActivity}
    >
      {/* Above every route: going to a print page and back keeps the listener. */}
      <NotificationsProvider>
        <PageErrorBoundary resetKey={pathname}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="/print/voucher/:accountId/:entryId" element={<VoucherPrintPage />} />
              <Route path="/print/statement/:accountId" element={<StatementPrintPage />} />
              <Route element={<Shell />}>
                <Route index element={<AccountsPage />} />
                <Route path="/a/new" element={<AccountFormPage />} />
                <Route path="/a/:id" element={<StatementPage />} />
                <Route path="/a/:id/edit" element={<AccountFormPage />} />
                <Route path="/a/:id/templates" element={<TemplateEditorPage />} />
                <Route path="/a/:id/entry/new" element={<EntryFormPage />} />
                <Route path="/a/:id/entry/:entryId" element={<EntryFormPage />} />
                <Route path="/users" element={<UsersPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/audit" element={<AuditPage />} />
                <Route path="/trash" element={<TrashPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </PageErrorBoundary>
      </NotificationsProvider>
    </IdleGuard>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="center-page">{children}</div>;
}

function Blocked({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Centered>
      <div className="card" role="alert">
        <div className="serif" style={{ fontSize: 24 }}>
          {title}
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>
          {text}
        </p>
        {children}
        <button type="button" className="btn btn-danger" onClick={() => void logout()}>
          تسجيل الخروج
        </button>
      </div>
    </Centered>
  );
}

function ConfigMissing({ missing }: { missing: string[] }) {
  return (
    <Centered>
      <div className="card" role="alert">
        <div className="serif" style={{ fontSize: 24 }}>
          إعداد Firebase غير مكتمل
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>
          أضف هذه المتغيرات في GitHub (Settings ← Secrets and variables ← Actions ← Variables) ثم
          أعد النشر:
        </p>
        <ul className="ltr num" style={{ margin: 0, textAlign: 'left', fontSize: 13 }}>
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
    </Centered>
  );
}
