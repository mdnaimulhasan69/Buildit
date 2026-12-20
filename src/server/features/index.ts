/**
 * The newer features of BuildIt, each in its own file here. They are loaded one by one, and a problem
 * in one of them is written to the log and never stops the site (or the other features) from starting.
 */
import type { Queryable } from './teamsService.ts';

export interface FeatureDeps {
  router: any;
  pool: Queryable;
  authenticateUser: any;
}

/** Creates the tables of every feature that needs them. Safe to run at every start. */
export async function ensureFeatureTables(db: Queryable): Promise<void> {
  try {
    const teams = await import('./teamsService.ts');
    await teams.ensureTeamTables(db);
    console.log('[BuildIt] Teams tables are ready');
  } catch (err: any) {
    console.warn('[BuildIt] Notice: the Teams tables could not be prepared:', err?.message || err);
  }

  // The audit log table, then the administrator account from ADMIN_EMAIL / ADMIN_PASSWORD
  try {
    const admin = await import('./adminService.ts');
    await admin.ensureAdminTables(db);
    console.log('[BuildIt] Admin tables are ready');
    await admin.setUpAdminAccount(db);
  } catch (err: any) {
    console.warn('[BuildIt] Notice: the administrator account could not be prepared:', err?.message || err);
  }
}

/** Adds the web addresses of every feature to the API router. */
export async function registerFeatures(deps: FeatureDeps): Promise<void> {
  try {
    const teams = await import('./teams.ts');
    teams.registerTeamRoutes(deps);
    console.log('[BuildIt] Teams routes are ready');
  } catch (err: any) {
    console.warn('[BuildIt] Notice: Teams could not be loaded:', err?.message || err);
  }

  try {
    const admin = await import('./admin.ts');
    admin.registerAdminRoutes(deps);
    console.log('[BuildIt] Admin routes are ready');
  } catch (err: any) {
    console.warn('[BuildIt] Notice: the Admin panel could not be loaded:', err?.message || err);
  }
}
