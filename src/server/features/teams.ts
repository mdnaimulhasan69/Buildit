/**
 * The web addresses of Teams. All of them need a logged-in person.
 *
 *   GET    /api/teams                          my teams
 *   POST   /api/teams                          create a team (I become the host)
 *   GET    /api/teams/:id                      one team: members and projects
 *   DELETE /api/teams/:id                      delete the team (host)
 *   POST   /api/teams/:id/members              add a person by User ID (host)
 *   PUT    /api/teams/:id/members/:memberId    change a role (host)
 *   DELETE /api/teams/:id/members/:memberId    remove a person (host) or leave the team (me)
 *   POST   /api/teams/:id/transfer-host        hand the team over (host)
 *   POST   /api/teams/:id/projects             put one of my projects in the team
 *   DELETE /api/teams/:id/projects/:projectId  take a project out of the team
 */
import * as S from './teamsService.ts';
import { cleanId } from './teamRules.ts';
import type { Queryable, Result } from './teamsService.ts';

export interface TeamRouteDeps {
  router: any;
  pool: Queryable;
  authenticateUser: any;
}

type Handler = (req: any, me: number) => Promise<Result<any>>;

export function registerTeamRoutes({ router, pool, authenticateUser }: TeamRouteDeps): void {
  const route =
    (fn: Handler, opts: { status?: number; key?: string } = {}) =>
    async (req: any, res: any) => {
      try {
        const r = await fn(req, Number(req.user?.id));
        if (!r.ok) {
          return res.status(r.status).json({ error: r.error, ...(r.field ? { field: r.field } : {}) });
        }
        return res.status(opts.status || 200).json({ success: true, ...(opts.key ? { [opts.key]: r.data } : r.data) });
      } catch (err) {
        console.error('[BuildIt] Teams error:', err);
        return res.status(500).json({ error: 'Something went wrong. Please try again.' });
      }
    };

  const notFound = (): Result<never> => ({ ok: false, status: 404, error: S.NOT_IN_TEAM });
  const withIds = (req: any) => ({
    teamId: cleanId(req.params.id),
    memberId: cleanId(req.params.memberId),
    projectId: cleanId(req.params.projectId ?? req.body?.projectId)
  });

  router.get('/teams', authenticateUser, route((_req, me) => S.listMyTeams(pool, me), { key: 'teams' }));

  router.post('/teams', authenticateUser, route((req, me) => S.createTeam(pool, me, req.body || {}), { status: 201, key: 'team' }));

  router.get(
    '/teams/:id',
    authenticateUser,
    route(async (req, me) => {
      const { teamId } = withIds(req);
      return teamId ? S.getTeam(pool, me, teamId) : notFound();
    })
  );

  router.delete(
    '/teams/:id',
    authenticateUser,
    route(async (req, me) => {
      const { teamId } = withIds(req);
      return teamId ? S.deleteTeam(pool, me, teamId) : notFound();
    })
  );

  router.post(
    '/teams/:id/members',
    authenticateUser,
    route(
      async (req, me) => {
        const { teamId } = withIds(req);
        return teamId ? S.addMember(pool, me, teamId, req.body || {}) : notFound();
      },
      { status: 201, key: 'member' }
    )
  );

  router.put(
    '/teams/:id/members/:memberId',
    authenticateUser,
    route(async (req, me) => {
      const { teamId, memberId } = withIds(req);
      return teamId && memberId ? S.setMemberRole(pool, me, teamId, memberId, req.body?.role) : notFound();
    })
  );

  router.delete(
    '/teams/:id/members/:memberId',
    authenticateUser,
    route(async (req, me) => {
      const { teamId, memberId } = withIds(req);
      return teamId && memberId ? S.removeMember(pool, me, teamId, memberId) : notFound();
    })
  );

  router.post(
    '/teams/:id/transfer-host',
    authenticateUser,
    route(async (req, me) => {
      const { teamId } = withIds(req);
      return teamId ? S.transferHost(pool, me, teamId, cleanId(req.body?.userId)) : notFound();
    })
  );

  router.post(
    '/teams/:id/projects',
    authenticateUser,
    route(async (req, me) => {
      const { teamId, projectId } = withIds(req);
      if (!teamId) return notFound();
      if (!projectId) return { ok: false, status: 400, error: 'Choose one of your projects.', field: 'projectId' };
      return S.addProjectToTeam(pool, me, teamId, projectId);
    })
  );

  router.delete(
    '/teams/:id/projects/:projectId',
    authenticateUser,
    route(async (req, me) => {
      const { teamId, projectId } = withIds(req);
      return teamId && projectId ? S.removeProjectFromTeam(pool, me, teamId, projectId) : notFound();
    })
  );
}
