/**
 * The web addresses of the Administrator panel. All of them need a logged-in administrator:
 * anybody else gets a plain "403" answer.
 *
 *   GET  /api/admin/overview                 the numbers of the site
 *   GET  /api/admin/users?q=&page=&pageSize= all accounts, newest first, with a search
 *   POST /api/admin/users/:id/suspend        suspend an account (optional { reason })
 *   POST /api/admin/users/:id/unsuspend      reinstate an account
 *   GET  /api/admin/audit?page=&pageSize=    the audit log, newest first
 */
import * as S from './adminService.ts';
import { cleanAccountId, cleanPage, cleanPageSize, cleanSearch, isAdminRole } from './adminRules.ts';
import type { Queryable, Result } from './teamsService.ts';

export interface AdminRouteDeps {
  router: any;
  pool: Queryable;
  authenticateUser: any;
}

type Handler = (req: any, actor: S.Actor) => Promise<Result<any>>;

export function registerAdminRoutes({ router, pool, authenticateUser }: AdminRouteDeps): void {
  /** Runs after authenticateUser, which has just read the account from the database. */
  const requireAdmin = (req: any, res: any, next: any) => {
    const u = req.user;
    if (!u || !isAdminRole(u.role) || u.status === 'suspended') {
      return res.status(403).json({ error: 'Only administrators can open this page.' });
    }
    return next();
  };

  const route =
    (fn: Handler, opts: { key?: string } = {}) =>
    async (req: any, res: any) => {
      try {
        const r = await fn(req, { id: Number(req.user?.id), userId: String(req.user?.userId || '') });
        if (!r.ok) {
          return res.status(r.status).json({ error: r.error, ...(r.field ? { field: r.field } : {}) });
        }
        return res.status(200).json({ success: true, ...(opts.key ? { [opts.key]: r.data } : r.data) });
      } catch (err) {
        console.error('[BuildIt] Admin panel error:', err);
        return res.status(500).json({ error: 'Something went wrong. Please try again.' });
      }
    };

  const notFound = (): Result<never> => ({ ok: false, status: 404, error: 'That account does not exist.' });

  router.get('/admin/overview', authenticateUser, requireAdmin, route(() => S.getOverview(pool), { key: 'overview' }));

  router.get(
    '/admin/users',
    authenticateUser,
    requireAdmin,
    route((req) =>
      S.listUsers(pool, {
        words: cleanSearch(req.query?.q),
        page: cleanPage(req.query?.page),
        pageSize: cleanPageSize(req.query?.pageSize)
      })
    )
  );

  router.post(
    '/admin/users/:id/suspend',
    authenticateUser,
    requireAdmin,
    route(async (req, actor) => {
      const id = cleanAccountId(req.params.id);
      return id ? S.setUserSuspended(pool, actor, id, true, req.body?.reason) : notFound();
    }, { key: 'user' })
  );

  router.post(
    '/admin/users/:id/unsuspend',
    authenticateUser,
    requireAdmin,
    route(async (req, actor) => {
      const id = cleanAccountId(req.params.id);
      return id ? S.setUserSuspended(pool, actor, id, false, null) : notFound();
    }, { key: 'user' })
  );

  router.get(
    '/admin/audit',
    authenticateUser,
    requireAdmin,
    route((req) => S.listAudit(pool, { page: cleanPage(req.query?.page), pageSize: cleanPageSize(req.query?.pageSize) }))
  );
}
