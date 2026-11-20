import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Plus,
  Crown,
  Pencil,
  Eye,
  UserPlus,
  FolderOpen,
  Trash2,
  LogOut,
  X,
  RefreshCw,
  ArrowRightLeft,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { fetchProjects, teamsApi } from '../lib/api-client.ts';
import type { TeamDetail, TeamMember, TeamRole, TeamSummary } from '../lib/api-client.ts';

interface TeamsPageProps {
  navigate: (path: string) => void;
}

type Notice = { type: 'ok' | 'error'; text: string } | null;
type Ask =
  | { kind: 'delete' }
  | { kind: 'leave' }
  | { kind: 'remove'; member: TeamMember }
  | { kind: 'host'; member: TeamMember }
  | null;

const ROLE_LABEL: Record<TeamRole, string> = { host: 'Host', editor: 'Editor', viewer: 'Viewer' };
const ROLE_STYLE: Record<TeamRole, string> = {
  host: 'bg-amber-50 text-amber-800 border-amber-200',
  editor: 'bg-blue-50 text-blue-700 border-blue-200',
  viewer: 'bg-slate-100 text-slate-600 border-slate-200'
};

const RoleBadge: React.FC<{ role: TeamRole }> = ({ role }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border ${ROLE_STYLE[role]}`}
    data-role-badge={role}
  >
    {role === 'host' ? <Crown className="w-3 h-3" /> : role === 'editor' ? <Pencil className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
    {ROLE_LABEL[role]}
  </span>
);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

const day = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const inputCls =
  'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg transition-colors shadow-sm';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

export const TeamsPage: React.FC<TeamsPageProps> = ({ navigate }) => {
  const { user, isLoading } = useAuth();

  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [myProjects, setMyProjects] = useState<any[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Create a team
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [createErr, setCreateErr] = useState<{ name?: string; description?: string; general?: string }>({});

  // Add a person / add a project
  const [addUserId, setAddUserId] = useState('');
  const [addRole, setAddRole] = useState<'editor' | 'viewer'>('editor');
  const [addErr, setAddErr] = useState<string | null>(null);
  const [pickProject, setPickProject] = useState('');

  useEffect(() => {
    if (!isLoading && !user) navigate('/login?redirect=/teams');
  }, [user, isLoading, navigate]);

  const rememberSelection = (id: number | null) => {
    try {
      window.history.replaceState(null, '', id ? `/teams?team=${id}` : '/teams');
    } catch {
      // not important
    }
  };

  const loadTeams = useCallback(async (keep?: number | null) => {
    const res = await teamsApi.list();
    if (!res.ok) {
      setListError(res.error);
      return;
    }
    setListError(null);
    setTeams(res.data);
    setSelectedId((current) => {
      const wanted = keep ?? current;
      if (wanted && res.data.some((t) => t.id === wanted)) return wanted;
      return res.data[0]?.id ?? null;
    });
  }, []);

  // First load: the team named in the address (?team=5) is opened first
  useEffect(() => {
    if (!user) return;
    let fromUrl: number | null = null;
    try {
      const n = Number(new URLSearchParams(window.location.search).get('team'));
      fromUrl = Number.isInteger(n) && n > 0 ? n : null;
    } catch {
      fromUrl = null;
    }
    loadTeams(fromUrl);
  }, [user, loadTeams]);

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    const res = await teamsApi.get(id);
    setDetailLoading(false);
    if (!res.ok) {
      setDetail(null);
      setDetailError(res.error);
      return;
    }
    setDetailError(null);
    setDetail(res.data);
  }, []);

  useEffect(() => {
    setNotice(null);
    setAddErr(null);
    setAddUserId('');
    setPickProject('');
    if (!selectedId) {
      setDetail(null);
      return;
    }
    rememberSelection(selectedId);
    loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  // My own projects, to add one of them to the team (only hosts and editors can)
  const myRole = detail?.myRole;
  useEffect(() => {
    if (!detail || (myRole !== 'host' && myRole !== 'editor')) return;
    let alive = true;
    fetchProjects().then((r) => {
      if (alive && r.ok) setMyProjects(r.projects || []);
    });
    return () => {
      alive = false;
    };
  }, [detail?.team.id, myRole]);

  const refresh = async () => {
    if (!selectedId) return;
    await Promise.all([loadDetail(selectedId), loadTeams(selectedId)]);
  };

  const report = (type: 'ok' | 'error', text: string) => setNotice({ type, text });

  /* ------------------------------------------------------------ actions */

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr({});
    setBusy('create');
    const res = await teamsApi.create(newName, newDesc);
    setBusy(null);
    if (!res.ok) {
      if (res.field === 'name' || res.field === 'description') setCreateErr({ [res.field]: res.error });
      else setCreateErr({ general: res.error });
      return;
    }
    setNewName('');
    setNewDesc('');
    setShowCreate(false);
    await loadTeams(res.data.id);
    setSelectedId(res.data.id);
  };

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setAddErr(null);
    setBusy('add-member');
    const res = await teamsApi.addMember(selectedId, addUserId, addRole);
    setBusy(null);
    if (!res.ok) {
      setAddErr(res.error);
      return;
    }
    setAddUserId('');
    report('ok', `${res.data.name} was added as ${ROLE_LABEL[res.data.role].toLowerCase()}.`);
    await refresh();
  };

  const changeRole = async (m: TeamMember, role: 'editor' | 'viewer') => {
    if (!selectedId || m.role === role) return;
    setBusy(`role-${m.id}`);
    const res = await teamsApi.setRole(selectedId, m.id, role);
    setBusy(null);
    if (!res.ok) report('error', res.error);
    else report('ok', `${m.name} is now ${ROLE_LABEL[role].toLowerCase()}.`);
    await refresh();
  };

  const addProject = async () => {
    if (!selectedId || !pickProject) return;
    setBusy('add-project');
    const res = await teamsApi.addProject(selectedId, Number(pickProject));
    setBusy(null);
    if (!res.ok) report('error', res.error);
    else {
      setPickProject('');
      report('ok', 'The project is now in the team.');
    }
    await refresh();
    fetchProjects().then((r) => r.ok && setMyProjects(r.projects || []));
  };

  const takeOutProject = async (projectId: number) => {
    if (!selectedId) return;
    setBusy(`proj-${projectId}`);
    const res = await teamsApi.removeProject(selectedId, projectId);
    setBusy(null);
    if (!res.ok) report('error', res.error);
    else report('ok', 'The project was taken out of the team.');
    await refresh();
  };

  const confirmAsk = async () => {
    const what = ask;
    setAsk(null);
    if (!what || !selectedId || !detail) return;
    setBusy('confirm');
    if (what.kind === 'delete') {
      const res = await teamsApi.remove(selectedId);
      setBusy(null);
      if (!res.ok) return report('error', res.error);
      setSelectedId(null);
      await loadTeams(null);
      return;
    }
    if (what.kind === 'leave') {
      const res = await teamsApi.removeMember(selectedId, Number(user!.id));
      setBusy(null);
      if (!res.ok) return report('error', res.error);
      setSelectedId(null);
      await loadTeams(null);
      return;
    }
    if (what.kind === 'remove') {
      const res = await teamsApi.removeMember(selectedId, what.member.id);
      setBusy(null);
      if (!res.ok) report('error', res.error);
      else report('ok', `${what.member.name} was removed from the team.`);
      await refresh();
      return;
    }
    const res = await teamsApi.transferHost(selectedId, what.member.id);
    setBusy(null);
    if (!res.ok) report('error', res.error);
    else report('ok', `${what.member.name} is now the host. You are an editor.`);
    await refresh();
  };

  /* ------------------------------------------------------------ pieces */

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center text-gray-500 text-sm">
        Starting up, please wait
      </div>
    );
  }
  if (!user) return null;

  const isHost = detail?.myRole === 'host';
  const canAdd = detail?.myRole === 'host' || detail?.myRole === 'editor';
  const inTeamIds = new Set((detail?.projects || []).map((p) => p.id));
  const addable = myProjects.filter((p) => !inTeamIds.has(Number(p.id)));
  const myNumericId = Number(user.id);

  const askText = (() => {
    if (!ask || !detail) return null;
    if (ask.kind === 'delete')
      return {
        title: 'Delete this team?',
        message: `The team "${detail.team.name}" and its member list will be removed. The projects stay with the people who made them.`,
        confirm: 'Delete team',
        tone: 'danger' as const
      };
    if (ask.kind === 'leave')
      return {
        title: 'Leave this team?',
        message: 'You will not be able to open the team\'s projects any more. Your own projects that are in the team are taken out of it. The host can add you again.',
        confirm: 'Leave team',
        tone: 'danger' as const
      };
    if (ask.kind === 'remove')
      return {
        title: `Remove ${ask.member.name}?`,
        message: `${ask.member.name} will not be able to open the team's projects any more. Their own projects are taken out of the team.`,
        confirm: 'Remove',
        tone: 'danger' as const
      };
    return {
      title: `Hand the team over to ${ask.member.name}?`,
      message: `${ask.member.name} becomes the host. You become an editor and cannot manage the team any more.`,
      confirm: 'Hand over',
      tone: 'primary' as const
    };
  })();

  const createForm = (
    <form onSubmit={createTeam} className="space-y-3" data-create-form>
      <div>
        <label htmlFor="team-name" className="block text-xs font-semibold text-gray-700 mb-1">
          Team name
        </label>
        <input
          id="team-name"
          className={inputCls}
          value={newName}
          maxLength={80}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="For example: CSE-322 Group 4"
          autoFocus
        />
        {createErr.name && <p className="mt-1 text-xs text-red-600">{createErr.name}</p>}
      </div>
      <div>
        <label htmlFor="team-desc" className="block text-xs font-semibold text-gray-700 mb-1">
          What is the team for? <span className="font-normal text-gray-400">(optional)</span>
        </label>
        <textarea
          id="team-desc"
          className={`${inputCls} resize-none`}
          rows={2}
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
        />
        {createErr.description && <p className="mt-1 text-xs text-red-600">{createErr.description}</p>}
      </div>
      {createErr.general && <p className="text-xs text-red-600">{createErr.general}</p>}
      <div className="flex items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={busy === 'create'}>
          {busy === 'create' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create team
        </button>
        <button
          type="button"
          className={ghostBtn}
          onClick={() => {
            setShowCreate(false);
            setCreateErr({});
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );

  const list = teams && teams.length > 0 && (
    <div className="space-y-2" data-team-list>
      {teams.map((t) => (
        <button
          key={t.id}
          type="button"
          data-team-id={t.id}
          onClick={() => setSelectedId(t.id)}
          className={`w-full text-left p-3 rounded-xl border transition-colors ${
            t.id === selectedId ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold text-sm text-gray-900 break-words min-w-0">{t.name}</span>
            <RoleBadge role={t.myRole} />
          </div>
          <div className="mt-1 text-xs text-gray-500">
            {t.memberCount} {t.memberCount === 1 ? 'person' : 'people'} · {t.projectCount}{' '}
            {t.projectCount === 1 ? 'project' : 'projects'}
          </div>
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Teams</h1>
            <p className="mt-1 text-sm text-gray-600">Build websites together. The host decides who can edit.</p>
          </div>
          {teams && teams.length > 0 && !showCreate && (
            <button type="button" className={primaryBtn} data-open-create onClick={() => setShowCreate(true)}>
              <Plus className="w-4 h-4" />
              Create a team
            </button>
          )}
        </div>

        {listError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3" role="alert">
            <span>{listError}</span>
            <button type="button" className={ghostBtn} onClick={() => loadTeams()}>
              <RefreshCw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        )}

        {!teams && !listError && (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-12 justify-center">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading your teams
          </div>
        )}

        {teams && teams.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-8 sm:p-12 text-center shadow-sm max-w-xl mx-auto" data-empty>
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
              <Users className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-1">You are not in any team yet.</h2>
            <p className="text-sm text-gray-600 mb-5">
              Create a team, then add your friends with their User ID. You can also wait for a host to add you.
            </p>
            {showCreate ? (
              <div className="text-left">{createForm}</div>
            ) : (
              <button type="button" className={primaryBtn} data-open-create onClick={() => setShowCreate(true)}>
                <Plus className="w-4 h-4" />
                Create a team
              </button>
            )}
          </div>
        )}

        {teams && teams.length > 0 && (
          <div className="grid lg:grid-cols-[18rem_1fr] gap-6 items-start">
            <div className="space-y-3">
              {showCreate && <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">{createForm}</div>}
              {list}
            </div>

            <div className="min-w-0">
              {detailLoading && !detail && (
                <div className="flex items-center gap-2 text-sm text-gray-500 py-12 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" /> Opening the team
                </div>
              )}
              {detailError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
                  {detailError}
                </div>
              )}

              {detail && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm" data-team-detail>
                  <div className="p-5 border-b border-gray-100">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-xl font-bold text-gray-900 break-words" data-team-title>
                          {detail.team.name}
                        </h2>
                        {detail.team.description && (
                          <p className="mt-1 text-sm text-gray-600 whitespace-pre-line break-words">{detail.team.description}</p>
                        )}
                      </div>
                      <RoleBadge role={detail.myRole} />
                    </div>
                    <p className="mt-3 text-xs text-gray-500 leading-relaxed">
                      <strong className="text-gray-700">Host</strong> manages the team. <strong className="text-gray-700">Editor</strong> can
                      change the team's projects. <strong className="text-gray-700">Viewer</strong> can look but cannot save.
                    </p>
                  </div>

                  {notice && (
                    <div
                      role="status"
                      data-notice={notice.type}
                      className={`mx-5 mt-4 p-3 rounded-lg text-sm flex items-start justify-between gap-3 ${
                        notice.type === 'ok'
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border border-red-200 text-red-700'
                      }`}
                    >
                      <span className="flex items-start gap-2">
                        {notice.type === 'error' && <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
                        {notice.text}
                      </span>
                      <button type="button" aria-label="Close this message" onClick={() => setNotice(null)} className="shrink-0 opacity-60 hover:opacity-100">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* People */}
                  <section className="p-5" data-members>
                    <h3 className="text-sm font-bold text-gray-900 mb-3">People ({detail.members.length})</h3>
                    <ul className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
                      {detail.members.map((m) => {
                        const me = m.id === myNumericId;
                        return (
                          <li key={m.id} className="p-3 flex flex-wrap items-center gap-3" data-member={m.userId}>
                            <span className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                              {initials(m.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-gray-900 truncate">
                                {m.name}
                                {me && <span className="ml-1.5 text-[11px] font-medium text-gray-400">(you)</span>}
                              </div>
                              <div className="text-xs text-gray-500 truncate">@{m.userId}</div>
                            </div>
                            {isHost && m.role !== 'host' ? (
                              <>
                                <label className="sr-only" htmlFor={`role-${m.id}`}>
                                  Role of {m.name}
                                </label>
                                <select
                                  id={`role-${m.id}`}
                                  value={m.role}
                                  disabled={busy === `role-${m.id}`}
                                  onChange={(e) => changeRole(m, e.target.value as 'editor' | 'viewer')}
                                  className="px-2 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                                >
                                  <option value="editor">Editor</option>
                                  <option value="viewer">Viewer</option>
                                </select>
                                <button type="button" className={ghostBtn} data-make-host={m.userId} onClick={() => setAsk({ kind: 'host', member: m })}>
                                  <ArrowRightLeft className="w-3.5 h-3.5" /> Make host
                                </button>
                                <button
                                  type="button"
                                  className={`${ghostBtn} text-red-700 hover:bg-red-50`}
                                  data-remove-member={m.userId}
                                  onClick={() => setAsk({ kind: 'remove', member: m })}
                                >
                                  <X className="w-3.5 h-3.5" /> Remove
                                </button>
                              </>
                            ) : (
                              <RoleBadge role={m.role} />
                            )}
                          </li>
                        );
                      })}
                    </ul>

                    {isHost && (
                      <form onSubmit={addMember} className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200" data-add-member>
                        <div className="text-xs font-semibold text-gray-700 mb-2">Add a person</div>
                        <div className="flex flex-wrap items-start gap-2">
                          <div className="flex-1 min-w-[10rem]">
                            <label htmlFor="add-user-id" className="sr-only">
                              User ID of the person
                            </label>
                            <input
                              id="add-user-id"
                              className={inputCls}
                              value={addUserId}
                              onChange={(e) => setAddUserId(e.target.value)}
                              placeholder="Their User ID, for example saifulla_01"
                              autoComplete="off"
                            />
                          </div>
                          <label className="sr-only" htmlFor="add-role">
                            Role
                          </label>
                          <select
                            id="add-role"
                            value={addRole}
                            onChange={(e) => setAddRole(e.target.value as 'editor' | 'viewer')}
                            className="px-2 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button type="submit" className={primaryBtn} disabled={busy === 'add-member'}>
                            {busy === 'add-member' ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                            Add
                          </button>
                        </div>
                        {addErr && (
                          <p className="mt-2 text-xs text-red-600" data-add-error>
                            {addErr}
                          </p>
                        )}
                        <p className="mt-2 text-[11px] text-gray-500">The User ID is shown on the person's profile page.</p>
                      </form>
                    )}
                  </section>

                  {/* Projects */}
                  <section className="p-5 border-t border-gray-100" data-projects>
                    <h3 className="text-sm font-bold text-gray-900 mb-3">Projects ({detail.projects.length})</h3>
                    {detail.projects.length === 0 ? (
                      <p className="text-sm text-gray-500">
                        No project in this team yet.
                        {canAdd ? ' Add one of your own projects below.' : ''}
                      </p>
                    ) : (
                      <ul className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
                        {detail.projects.map((p) => {
                          const mine = p.ownerId === myNumericId;
                          return (
                            <li key={p.id} className="p-3 flex flex-wrap items-center gap-3" data-project={p.id}>
                              <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <FolderOpen className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-gray-900 truncate">{p.title}</div>
                                <div className="text-xs text-gray-500 truncate">
                                  by {mine ? 'you' : p.ownerName} · changed {day(p.updatedAt)}
                                </div>
                              </div>
                              <button type="button" className={ghostBtn} data-open-project={p.id} onClick={() => navigate(`/editor/${p.id}`)}>
                                {detail.myRole === 'viewer' ? 'View' : 'Open'}
                              </button>
                              {(mine || isHost) && (
                                <button
                                  type="button"
                                  className={`${ghostBtn} text-red-700 hover:bg-red-50`}
                                  disabled={busy === `proj-${p.id}`}
                                  data-take-out={p.id}
                                  onClick={() => takeOutProject(p.id)}
                                >
                                  Take out
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {canAdd && (
                      <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200" data-add-project>
                        <div className="text-xs font-semibold text-gray-700 mb-2">Add one of your projects</div>
                        {addable.length === 0 ? (
                          <p className="text-xs text-gray-500">You have no other project to add. Create one on your dashboard first.</p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <label htmlFor="pick-project" className="sr-only">
                              Project
                            </label>
                            <select
                              id="pick-project"
                              value={pickProject}
                              onChange={(e) => setPickProject(e.target.value)}
                              className="flex-1 min-w-[10rem] px-2 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                            >
                              <option value="">Choose a project</option>
                              {addable.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                            <button type="button" className={primaryBtn} disabled={!pickProject || busy === 'add-project'} onClick={addProject}>
                              {busy === 'add-project' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                              Add to team
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Leave or delete */}
                  <section className="p-5 border-t border-gray-100 flex flex-wrap items-center gap-3">
                    {isHost ? (
                      <>
                        <button type="button" className={`${ghostBtn} text-red-700 hover:bg-red-50`} data-delete-team onClick={() => setAsk({ kind: 'delete' })}>
                          <Trash2 className="w-3.5 h-3.5" /> Delete team
                        </button>
                        <span className="text-xs text-gray-500">To leave, hand the team over to someone else first.</span>
                      </>
                    ) : (
                      <button type="button" className={`${ghostBtn} text-red-700 hover:bg-red-50`} data-leave-team onClick={() => setAsk({ kind: 'leave' })}>
                        <LogOut className="w-3.5 h-3.5" /> Leave team
                      </button>
                    )}
                  </section>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(ask && askText)}
        title={askText?.title || ''}
        message={askText?.message || ''}
        confirmLabel={askText?.confirm}
        tone={askText?.tone}
        icon="warning"
        onConfirm={confirmAsk}
        onCancel={() => setAsk(null)}
      />
    </div>
  );
};
