import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Users, Search, RefreshCw, Loader2, AlertCircle, ArrowLeft, ArrowRight, History, Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { adminApi } from '../lib/api-client.ts';
import type { AdminAuditRow, AdminOverview, AdminPageOf, AdminUserRow } from '../lib/api-client.ts';

interface AdminPageProps {
  navigate: (path: string) => void;
}

type Tab = 'overview' | 'users' | 'audit';
type Notice = { type: 'ok' | 'error'; text: string } | null;

const STATS: { key: keyof AdminOverview; label: string }[] = [
  { key: 'users', label: 'Accounts' },
  { key: 'newUsersLast7Days', label: 'New in 7 days' },
  { key: 'suspendedUsers', label: 'Suspended' },
  { key: 'administrators', label: 'Administrators' },
  { key: 'projects', label: 'Projects' },
  { key: 'publishedProjects', label: 'Published sites' },
  { key: 'teams', label: 'Teams' },
  { key: 'auditEntries', label: 'Audit log entries' }
];

const ACTION_TEXT: Record<string, string> = {
  'user.suspended': 'Suspended an account',
  'user.unsuspended': 'Reinstated an account',
  'admin.provisioned': 'Administrator account set up'
};

const when = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const inputCls =
  'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg transition-colors shadow-sm';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

const Pager: React.FC<{ page: number; total: number; pageSize: number; onPage: (p: number) => void; busy?: boolean }> = ({
  page,
  total,
  pageSize,
  onPage,
  busy
}) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between gap-3 mt-4" data-pager>
      <button type="button" className={ghostBtn} disabled={page <= 1 || busy} onClick={() => onPage(page - 1)} data-pager-prev>
        <ArrowLeft className="w-3.5 h-3.5" /> Previous
      </button>
      <span className="text-xs text-gray-500" data-pager-text>
        Page {Math.min(page, pages)} of {pages}
      </span>
      <button type="button" className={ghostBtn} disabled={page >= pages || busy} onClick={() => onPage(page + 1)} data-pager-next>
        Next <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

const Badge: React.FC<{ kind: string; children: React.ReactNode; tone: string }> = ({ kind, children, tone }) => (
  <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-full border ${tone}`} data-badge={kind}>
    {children}
  </span>
);

export const AdminPage: React.FC<AdminPageProps> = ({ navigate }) => {
  const { user, isLoading } = useAuth();
  const isAdmin = user?.role === 'administrator';

  const [tab, setTab] = useState<Tab>('overview');
  const [denied, setDenied] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState('');
  const [words, setWords] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [users, setUsers] = useState<AdminPageOf<AdminUserRow> | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState(false);

  const [auditPage, setAuditPage] = useState(1);
  const [audit, setAudit] = useState<AdminPageOf<AdminAuditRow> | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);

  const [suspendTarget, setSuspendTarget] = useState<AdminUserRow | null>(null);
  const [reason, setReason] = useState('');
  const [reinstateTarget, setReinstateTarget] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) navigate('/login?redirect=/admin');
  }, [user, isLoading, navigate]);

  const fromServer = useCallback((status?: number) => {
    if (status === 403) setDenied(true);
  }, []);

  const loadOverview = useCallback(async () => {
    const res = await adminApi.overview();
    if (!res.ok) {
      fromServer(res.status);
      setOverviewError(res.error);
      return;
    }
    setOverviewError(null);
    setOverview(res.data);
  }, [fromServer]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    const res = await adminApi.users(words, userPage);
    setUsersLoading(false);
    if (!res.ok) {
      fromServer(res.status);
      setUsersError(res.error);
      return;
    }
    setUsersError(null);
    setUsers(res.data);
  }, [words, userPage, fromServer]);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    const res = await adminApi.audit(auditPage);
    setAuditLoading(false);
    if (!res.ok) {
      fromServer(res.status);
      setAuditError(res.error);
      return;
    }
    setAuditError(null);
    setAudit(res.data);
  }, [auditPage, fromServer]);

  useEffect(() => {
    if (isAdmin && tab === 'overview') loadOverview();
  }, [isAdmin, tab, loadOverview]);

  useEffect(() => {
    if (isAdmin && tab === 'users') loadUsers();
  }, [isAdmin, tab, loadUsers]);

  useEffect(() => {
    if (isAdmin && tab === 'audit') loadAudit();
  }, [isAdmin, tab, loadAudit]);

  // Esc closes the suspend window
  useEffect(() => {
    if (!suspendTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSuspendTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [suspendTarget]);

  const refresh = () => {
    if (tab === 'overview') loadOverview();
    else if (tab === 'users') loadUsers();
    else loadAudit();
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setUserPage(1);
    setWords(searchText.replace(/\s+/g, ' ').trim());
  };

  const clearSearch = () => {
    setSearchText('');
    setWords('');
    setUserPage(1);
  };

  const patchRow = (id: number, status: 'active' | 'suspended') =>
    setUsers((prev) => (prev ? { ...prev, items: prev.items.map((u) => (u.id === id ? { ...u, status } : u)) } : prev));

  const doSuspend = async () => {
    if (!suspendTarget) return;
    setBusy(true);
    const res = await adminApi.suspend(suspendTarget.id, reason);
    setBusy(false);
    if (!res.ok) {
      fromServer(res.status);
      setNotice({ type: 'error', text: res.error });
      setSuspendTarget(null);
      return;
    }
    patchRow(suspendTarget.id, 'suspended');
    setNotice({ type: 'ok', text: `${suspendTarget.name} (@${suspendTarget.userId}) is suspended.` });
    setSuspendTarget(null);
    setReason('');
  };

  const doReinstate = async () => {
    if (!reinstateTarget) return;
    const target = reinstateTarget;
    setReinstateTarget(null);
    setBusy(true);
    const res = await adminApi.unsuspend(target.id);
    setBusy(false);
    if (!res.ok) {
      fromServer(res.status);
      setNotice({ type: 'error', text: res.error });
      return;
    }
    patchRow(target.id, 'active');
    setNotice({ type: 'ok', text: `${target.name} (@${target.userId}) can log in again.` });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-sm text-gray-500" data-admin-state="loading">
        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading...
      </div>
    );
  }
  if (!user) return null;

  if (!isAdmin || denied) {
    return (
      <div className="flex-1 flex items-center justify-center p-6" data-admin-state="denied">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-gray-900">Administrators only</h1>
          <p className="mt-2 text-sm text-gray-600 leading-relaxed">This page is only for the administrators of BuildIt.</p>
          <button type="button" className={`${primaryBtn} mt-6`} onClick={() => navigate('/dashboard')}>
            Back to your dashboard
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'audit', label: 'Audit log' }
  ];

  return (
    <div className="flex-1 w-full bg-slate-50 py-8 px-4" data-admin-state="ready">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 leading-tight">Admin panel</h1>
              <p className="text-xs text-gray-500">
                Signed in as {user.name} (@{user.userId})
              </p>
            </div>
          </div>
          <button type="button" className={ghostBtn} onClick={refresh} data-refresh>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {notice && (
          <div
            className={`mt-4 flex items-start gap-2 px-3.5 py-2.5 rounded-lg border text-sm ${
              notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
            }`}
            role={notice.type === 'ok' ? 'status' : 'alert'}
            data-notice={notice.type}
          >
            <span className="flex-1">{notice.text}</span>
            <button type="button" aria-label="Close message" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="mt-6 border-b border-gray-200 flex gap-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${
                tab === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ------------------------------------------------------------ overview */}
        {tab === 'overview' && (
          <section className="mt-6" data-panel="overview">
            {overviewError && (
              <p className="flex items-center gap-2 text-sm text-red-700" role="alert">
                <AlertCircle className="w-4 h-4" /> {overviewError}
              </p>
            )}
            {!overview && !overviewError && (
              <p className="text-sm text-gray-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
              </p>
            )}
            {overview && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {STATS.map((s) => (
                  <div key={s.key} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm" data-stat={s.key}>
                    <div className="text-2xl font-bold text-gray-900" data-stat-value>
                      {overview[s.key] === null ? '-' : String(overview[s.key])}
                    </div>
                    <div className="mt-1 text-xs font-medium text-gray-500">{s.label}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ------------------------------------------------------------ users */}
        {tab === 'users' && (
          <section className="mt-6" data-panel="users">
            <form onSubmit={submitSearch} className="flex flex-wrap gap-2" role="search">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-search"
                  type="search"
                  value={searchText}
                  maxLength={60}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search by name, User ID or email"
                  aria-label="Search accounts"
                  className={`${inputCls} pl-9`}
                />
              </div>
              <button type="submit" className={primaryBtn} data-search-go>
                Search
              </button>
              {words && (
                <button type="button" className={ghostBtn} onClick={clearSearch} data-search-clear>
                  Clear
                </button>
              )}
            </form>

            {usersError && (
              <p className="mt-4 flex items-center gap-2 text-sm text-red-700" role="alert">
                <AlertCircle className="w-4 h-4" /> {usersError}
              </p>
            )}

            {users && (
              <>
                <p className="mt-4 text-xs text-gray-500" data-user-count>
                  {users.total} {users.total === 1 ? 'account' : 'accounts'}
                  {words ? ` matching "${words}"` : ''}
                </p>
                <div className="mt-2 bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-gray-500 bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Person</th>
                        <th className="px-4 py-2.5 font-semibold">Email</th>
                        <th className="px-4 py-2.5 font-semibold">Role</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 font-semibold">Projects</th>
                        <th className="px-4 py-2.5 font-semibold">Joined</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {users.items.map((u) => (
                        <tr key={u.id} data-user-row={u.userId}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{u.name}</div>
                            <div className="text-xs text-gray-500">@{u.userId}</div>
                          </td>
                          <td className="px-4 py-3 text-gray-700 break-all">{u.email}</td>
                          <td className="px-4 py-3">
                            {u.role === 'administrator' ? (
                              <Badge kind="administrator" tone="bg-blue-50 text-blue-700 border-blue-200">
                                Administrator
                              </Badge>
                            ) : (
                              <Badge kind="user" tone="bg-slate-100 text-slate-600 border-slate-200">
                                User
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {u.status === 'suspended' ? (
                              <Badge kind="suspended" tone="bg-red-50 text-red-700 border-red-200">
                                Suspended
                              </Badge>
                            ) : (
                              <Badge kind="active" tone="bg-emerald-50 text-emerald-700 border-emerald-200">
                                Active
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-700">{u.projectCount}</td>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{when(u.createdAt)}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {u.role === 'administrator' || u.id === Number(user.id) ? (
                              <span className="text-xs text-gray-400">-</span>
                            ) : u.status === 'suspended' ? (
                              <button
                                type="button"
                                className={ghostBtn}
                                disabled={busy}
                                onClick={() => setReinstateTarget(u)}
                                data-action="reinstate"
                              >
                                Reinstate
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`${ghostBtn} text-red-700 hover:bg-red-50`}
                                disabled={busy}
                                onClick={() => {
                                  setReason('');
                                  setSuspendTarget(u);
                                }}
                                data-action="suspend"
                              >
                                Suspend
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {users.items.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-gray-500" data-empty>
                            <Users className="w-5 h-5 mx-auto mb-2 text-gray-400" />
                            No accounts found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pager page={users.page} total={users.total} pageSize={users.pageSize} onPage={setUserPage} busy={usersLoading} />
              </>
            )}
            {!users && !usersError && (
              <p className="mt-4 text-sm text-gray-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
              </p>
            )}
          </section>
        )}

        {/* ------------------------------------------------------------ audit log */}
        {tab === 'audit' && (
          <section className="mt-6" data-panel="audit">
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Every change made by an administrator is written here. It cannot be edited.
            </p>
            {auditError && (
              <p className="mt-4 flex items-center gap-2 text-sm text-red-700" role="alert">
                <AlertCircle className="w-4 h-4" /> {auditError}
              </p>
            )}
            {audit && (
              <>
                <div className="mt-3 bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-gray-500 bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">When</th>
                        <th className="px-4 py-2.5 font-semibold">Done by</th>
                        <th className="px-4 py-2.5 font-semibold">What</th>
                        <th className="px-4 py-2.5 font-semibold">Account</th>
                        <th className="px-4 py-2.5 font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {audit.items.map((a) => (
                        <tr key={a.id} data-audit-row={a.action}>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{when(a.createdAt)}</td>
                          <td className="px-4 py-3 text-gray-900">{a.actor === 'system' ? 'System' : `@${a.actor}`}</td>
                          <td className="px-4 py-3 text-gray-900">{ACTION_TEXT[a.action] || a.action}</td>
                          <td className="px-4 py-3 text-gray-700">{a.target ? `@${a.target}` : '-'}</td>
                          <td className="px-4 py-3 text-gray-600">{a.detail || '-'}</td>
                        </tr>
                      ))}
                      {audit.items.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-gray-500" data-empty>
                            Nothing has been logged yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pager page={audit.page} total={audit.total} pageSize={audit.pageSize} onPage={setAuditPage} busy={auditLoading} />
              </>
            )}
            {!audit && !auditError && (
              <p className="mt-4 text-sm text-gray-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
              </p>
            )}
          </section>
        )}
      </div>

      {/* ------------------------------------------------------------ suspend window */}
      {suspendTarget && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-title"
          onClick={() => setSuspendTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="suspend-title" className="text-base font-bold text-gray-900">
              Suspend {suspendTarget.name}?
            </h3>
            <p className="mt-2 text-sm text-gray-600 leading-relaxed">
              @{suspendTarget.userId} cannot log in or use BuildIt until you reinstate the account. Their projects are kept.
            </p>
            <label htmlFor="suspend-reason" className="block mt-4 text-sm font-medium text-gray-700">
              Reason (optional, saved in the audit log)
            </label>
            <textarea
              id="suspend-reason"
              value={reason}
              maxLength={200}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
              className={`${inputCls} mt-1 resize-none`}
              autoFocus
            />
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="flex-1 py-2.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={doSuspend}
                disabled={busy}
                className="flex-1 py-2.5 px-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                data-confirm-suspend
              >
                Suspend account
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(reinstateTarget)}
        title={reinstateTarget ? `Reinstate ${reinstateTarget.name}?` : ''}
        message="They will be able to log in and use BuildIt again."
        confirmLabel="Reinstate"
        tone="primary"
        icon="warning"
        onConfirm={doReinstate}
        onCancel={() => setReinstateTarget(null)}
      />
    </div>
  );
};
