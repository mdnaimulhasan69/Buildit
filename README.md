# BuildIt: Collaborative No-Code Web Application Builder

BuildIt is a web application for building small websites and forms without writing code. A student picks one of seven starter templates (sign-up, survey, event registration, attendance log, booking, portfolio, research page), or joins several of them into one project, changes it in a drag-and-drop editor, saves versions of it, shares it with a team and comes back to it later.

This is the project of team BuildIt (4 students) for the course CSE-322 Software Engineering Sessional at Port City International University (PCIU), Chattogram, Bangladesh.

- **Live site:** https://buildit-pciu.onrender.com (a free server: the first visit can take up to a minute while it wakes up)
- **Code:** the frontend and the backend are both in this one repository (see "Where the code is").

---

## Where the code is

| Part | Technology | Folders and files |
|------|------------|-------------------|
| Frontend | React 19, Vite, Tailwind CSS, GrapesJS (the editor) | `src/pages`, `src/components`, `src/landing`, `src/lib`, `src/context`, `public`, `index.html` |
| Backend | Node.js, Express, PostgreSQL (Neon) | `server.ts` (start-up), `src/server` (the API and its features), `src/db` (tables and demo data) |

One Express server serves both the `/api` addresses and the built frontend.

## What works today

| Area | What you can do |
|------|-----------------|
| Accounts | Register and log in with email and password, or with Google. Five wrong passwords lock that email for 15 minutes. Log out is on the Profile page. |
| Profiles | Name, bio, picture and social links on the Profile page. A public profile at `/u/<User ID>` (the email is never shown). |
| Templates | 7 starter templates with a gallery and a live preview. Use one, or select several and join them into one project. |
| Editor | Drag-and-drop editor with free placement of elements, save, 60-second autosave, undo and redo, and version history (20 saved versions, restore any of them). Click an element to select it. **Double-click a text to type in it.** The Delete key (or the Delete button) removes the selected element; Backspace only erases letters and never removes an element. |
| Teams | Create a team, add people by User ID as Host, Editor or Viewer, remove people, hand over the Host role, share projects with the team. A Viewer cannot save. |
| Admin panel | `/admin`, only for administrators: the numbers of the site, all accounts with a search, suspend and reinstate an account, and an audit log of every change. A suspended person cannot log in or use the site. |
| Home page | A 3D hero, a showcase of 7 demo sites (`/showcase`), the team and PCIU. |
| Legal | Privacy Policy (`/privacy`) and Terms of Service (`/terms`). |
| Roadmap and previews | `/roadmap` lists what works today and what is still to come. Every feature that is not built yet has a "Coming soon" preview window with sample data: the Publish button and the **More** menu in the editor, the bell in the top bar, the "What's next" box on the Dashboard and the "Delete my account" link on the Profile page. A preview is only a picture of the plan. Nothing in it is saved, sent or published. |

## Not built yet

Project chat, direct messages and notifications; editing together live; publishing a site and downloading its code; forms and their answers; the AI helper; ratings and reviews; PDF tools; sandbox payments; confirmation emails; "delete my account". Each of them has a "Coming soon" preview (see `/roadmap`), but the feature itself does not work yet. Two documents are also still to finish: the security check report and the performance measurements. `BUILD_PROGRESS.md` has the full list.

---

## The administrator account

The administrator account is made every time the server starts, from two environment settings:

- `ADMIN_EMAIL`: the login email of the administrator.
- `ADMIN_PASSWORD`: its password, at least 8 characters with a letter and a number. Set it only in the host's settings (Render), never in a file or in GitHub.

What happens:

- If no account has that email, it is created (User ID `admin`, name `Administrator`). `ADMIN_USER_ID` and `ADMIN_NAME` can change those two.
- If an account with that email exists, it becomes an administrator, is made active, and gets this password.
- If only `ADMIN_EMAIL` is set, an existing account with that email becomes an administrator and keeps its own password.
- If neither is set there is no administrator and the Admin panel stays closed. Nothing else is affected.

The administrator logs in on the normal Log in page. An **Admin** link then appears in the top bar and opens `/admin`.

---

## Environment Settings

The application reads its settings from environment variables:

1. **`JWT_SECRET`**:
   The secret key used to sign and verify 7-day user authentication tokens.
   - If not set, the server automatically generates a temporary random key on startup with a log warning.
   - For production hosts (e.g., Render), set this to a secure random string so user logins remain valid across server restarts.

2. **`DATABASE_URL`**:
   PostgreSQL connection string (e.g., from Neon or Render):
   `postgresql://username:password@ep-sample-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require`
   - When provided, BuildIt connects directly with SSL enabled and automatically creates all required tables (`users`, `templates`, `login_attempts`, `projects`, `snapshots`, `teams`, `team_members`, `admin_audit_log`) and seeds the 7 starter templates on startup.
   - When omitted in AI Studio, BuildIt connects via the platform's `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` proxy variables.

3. **`PORT`**:
   The network port for the HTTP server (defaults to `3000`).

4. **`GOOGLE_CLIENT_ID`** (optional):
   The Client ID of a Google "Web application" OAuth client. Without it the "Continue with Google" button explains that Google sign-in is not set up yet. It is a public value; the Client secret is never needed.

5. **`ADMIN_EMAIL`, `ADMIN_PASSWORD`** (optional; `ADMIN_USER_ID` and `ADMIN_NAME` are optional too):
   Make the administrator account, see "The administrator account" above.

---

## How to Run in Development

1. Install dependencies:
   ```bash
   npm install
   ```
   The file `.npmrc` (`legacy-peer-deps=true`) is part of the project. It stops npm from failing on a version conflict between Vite and its plugins. If you install without that file, run `npm install --legacy-peer-deps`.

2. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## How to Start in Production

BuildIt runs on any standard Node.js hosting platform (such as Render) with a PostgreSQL database (such as Neon):

1. Build the frontend client:
   ```bash
   npm run build
   ```

2. Start the production server:
   ```bash
   npm start
   ```

The server listens on `0.0.0.0` at the port specified in `PORT` (or 3000), serving both `/api` endpoints and the frontend single-page application with client-side routing.

---

## Tests

The rules and services have unit tests that run with Node's test runner, for example:

```bash
npx tsx --test src/server/features/adminRules.test.ts src/server/features/teamRules.test.ts src/server/googleClaims.test.ts src/lib/templateCombine.test.ts src/lib/plannedFeatures.test.ts src/components/editor/editorKeys.test.ts
```

---

## Hosting for free

See `DEPLOY.md` for the step-by-step guide to put BuildIt online with GitHub, Render (free web service) and Neon (free PostgreSQL). The health check path for the host is `/healthz`, and `/api/health` shows whether the database answers.

---

## Home page, showcase, team and university

- `/` is the home page: a 3D animated hero, how it works, the template ring, the showcase, the team and Port City International University.
- `/showcase` shows 7 demo sites, one for each template. `/showcase/<name>` opens one of them full size. Buttons and forms inside a demo do nothing and invite the visitor to register.
- `/p/<address>` is the public page of a published project. The 7 demo sites work there. Any project that is marked published and public in the database works too. The Publish button in the editor only opens a "Coming soon" preview, because publishing is not built yet. Forms on these pages do not send anything yet.
- On every start the server creates 4 team accounts (`team_naimul`, `team_tohidul`, `team_chirananda`, `team_saifulla`) and the 7 demo sites. Nothing is duplicated when the server restarts. These 4 accounts cannot be used to log in. Their profile pages are `/u/team_naimul` and so on.

### Where to change things

| What | Where |
|------|-------|
| Team names, student IDs, roles, passion lines | `TEAM` in `src/lib/siteData.ts` |
| Team photos | `public/team/<naimul, tohidul, chirananda, saifulla>.jpg` (see `public/team/README.txt`) |
| University text and facts | `PCIU` in `src/lib/siteData.ts` |
| University photos | `public/pciu/campus.jpg`, `cse.jpg`, `logo.png` (see `public/pciu/README.txt`) |
| Demo site titles and descriptions | `DEMO_CONFIG` in `src/lib/siteData.ts` |
| Home page look | `src/landing/landing.css` and `src/pages/HomePage.tsx` |
| Roadmap and "Coming soon" texts (names, plans, status, date) | `src/lib/plannedFeatures.ts` |

