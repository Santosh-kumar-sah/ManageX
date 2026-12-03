# Sea-glass UI release

## 3D organiser overview and collapsible sidebar, 3 December 2026

The product owner approved the full-page concept with restrained 3D artwork in the welcome panel and three workspace cards, plus a desktop sidebar that expands and collapses. This visual direction is an explicit exception to the archived PRD's indigo/minimal-decoration language; the legibility, accessibility and real-data requirements remain. Work is being applied directly to `main` as requested.

Four generated images were added as transparent WebP assets (about 360 KB together). The overview retains the existing real organisation and tool data, links, unavailable-tool states and customer copy. The desktop sidebar defaults to the approved icon-rail view, remembers its width choice locally, and keeps the organisation switcher available through an expand-and-focus control. The existing mobile navigation remains. No backend, API, route, permission, database or deployment configuration was changed, and no migration was added.

Temporary local Chrome previews used clearly mocked organisation data only for visual review. Expanded and collapsed desktop layouts and a true 390-pixel mobile viewport were inspected; the mobile document width was 390 pixels with no horizontal overflow. Browser checks exercised the sidebar toggle, saved preference and organisation-switcher focus. The preview files and browser profiles were removed. Final local checks passed: 227 frontend tests, type checking, linting (zero errors and 147 existing warnings), a production build, and `git diff --check`. Live deployment verification is recorded after publication.

## Organiser workspace production release, 3 December 2026

The product owner approved applying the organiser redesign to the live website. The reviewed UI branch was merged into `main` at `5156581` and pushed to GitHub. The previous live UI is preserved at tag `ui-before-organiser-redesign` (`d87ba57`) for rollback. The release changes frontend presentation, customer-facing text and documentation only; backend, database, route declarations, API calls and hosting configuration did not change. No migration was added.

Before release, all 226 frontend tests, type checking, linting (zero errors and 147 existing warnings) and the production build passed locally. The live Netlify host then served the expected new JavaScript `index-CgbjhoC5.js` and CSS `index-BX1o2hdL.css` bundles. The homepage, modules, security, public events, sign-in, registration and `/app` entry routes returned HTTP 200. Live API health, CSRF and public events returned 200; an unauthenticated `/auth/me` request returned the expected 401. This is a public-route and API smoke check, not an authenticated end-to-end check. Existing account sign-in, new registration with email verification, and role-specific workflows need an authorised production review account and inbox for verification.

Rollback, if needed, should revert merge commit `5156581` with its first parent and deploy the resulting commit, preserving any later changes. The next phase is customer visual acceptance on the live host, followed by authenticated role and workflow checks using authorised test accounts. Existing unrelated backend CI failures remain outside this UI release.

## Organiser workspace redesign review, 3 December 2026

The product owner requested a more organised, user-centred interface across the organiser features, using the current `/app` screenshot as the starting point. Work was prepared on `redesign/organiser-workspace-ux` before release. The current pass rebuilds the workspace visual hierarchy, turns the overview into a compact tool dashboard with real organisation details, aligns events, meetings and projects lists and filters, and refreshes shared cards, tables, fields, badges, tabs and dialogs used by the remaining workspace, platform and account screens. Organisation labels now use customer language. Routes, API requests, permissions, backend code, deployment configuration and database files are unchanged.

The final check passed all 226 frontend tests, type checking, linting (0 errors, 147 existing warnings) and a production build. A temporary local browser view with clearly mocked organisation and feature data confirmed the overview and the three feature indexes at 1440 and true 390 pixel widths with no document-level horizontal overflow. The mobile meeting tabs and project filters were refined after inspection. The temporary browser view, screenshots and browser profiles were removed before committing. Production release was subsequently approved and completed as recorded above.

## Main branch UI release, 30 November 2026

The product owner approved applying the reviewed UI to `main` while preserving existing functionality. The review branch was merged locally into `main` with a merge commit. The branch changes frontend presentation, customer-facing copy, related frontend tests and review documentation; it does not change backend code, database migrations or hosting routes. `ui-before-redesign` remains the original-UI rollback reference.

Before the merge, 226 frontend tests, frontend type checking, linting (0 errors, 147 warnings) and the production frontend build passed. A first test/build attempt was blocked by Windows sandbox process creation (`spawn EPERM`); the permitted rerun passed. The production Netlify API health route and direct Render backend health route returned 200 after the backend woke from a temporary 504. The protected preview host still returned 401 to anonymous API requests.

The merge and release record were published to `main` at `8906d8a`; GitHub marked PR #3 merged. Netlify served the new `index-CwwZd46a.js` asset and its stylesheet, the hero image, and the homepage, sign-in, registration, events, modules and security routes with HTTP 200. The live API returned 200 for health, CSRF and the public events list (two events). Empty login and registration submissions returned their expected 422 validation errors. A request for the current user without a session returned the expected 401. These checks show that the frontend build and public API routing work, but do not prove authenticated sign-in, real registration, email verification, provider integrations or every permission-gated workflow in production. Those require an authorised production review account and, for registration, access to its verification inbox.

Release CI passed Frontend Tests, Typecheck Frontend and Build Frontend. Lint and Backend Tests failed as they did on the previous `main`; this UI-only merge did not change backend or CI files. No database migration was added. The next verification phase is to sign in with an existing authorised account, complete registration with an inbox-controlled test address, and smoke-test role-specific workflows and external integrations on the live host.

## Signed-in workspace review, 27 November 2026

All 226 frontend tests passed. The end-to-end browser run also passed from fresh accounts, including an assigned judge opening the team's submission, saving a score to the active event and seeing the confirmation. The run reported no uncaught browser exceptions.

GitHub passed the frontend typecheck, test and build jobs on commit `d3f6b09`, and Netlify marked the draft preview ready. The GitHub lint and backend test jobs failed on this commit and on the unchanged `main` branch. The lint job runs backend lint before frontend lint, so its failure does not contradict the successful local frontend lint check. The backend test job's migration setup uses the runtime database role as the PostgreSQL superuser, which conflicts with the migration that demotes the runtime role. The review branch retains the original backend and CI configuration. The Netlify preview currently responds with a sign-in gate to anonymous requests, so visual acceptance requires the reviewer's Netlify access.

The review branch now styles event management, evaluation schedules and judging, meeting details and exports, project boards and lists, and the remaining organisation and platform settings. Form errors and help text are associated with their fields. The mobile administration header stacks its title so the workspace link stays reachable at 320 pixels.

Chrome checks used the production frontend build, the existing Express API and an isolated PostgreSQL instance with the repository migrations and demo accounts. An organiser created and moved a task, reopened it from the list, added an agenda item and downloaded Markdown and PDF minutes. A participant registered for an event, saw it on their dashboard and received the expected restricted screen on a member-only route. A member received the restricted audit screen. All five platform administration pages fit at 320 and 1440 pixels, and workspace inspection opened successfully.

Local commands included `npm run build:frontend` (including TypeScript), `npm run lint:frontend`, and `npm --prefix frontend test -- --silent --maxWorkers=3 --minWorkers=1 --reporter=dot`. The suite includes regression tests for keyboard task moves, read-only tasks and reopening completed tasks. Frontend lint reported 147 warnings and zero errors. No migration, backend access rule or production setting changed. Live Google authorisation, outbound email and AI generation require a configured review environment. The next phase is owner comparison on the draft preview, followed by an explicit release decision.

ManageX now has a review branch, `redesign/sea-glass-preview`. The original frontend is recorded at tag `ui-before-redesign`, commit `5f0469de7de44890cf345e3596fed646f19c2cd9`. The public Netlify site served the same JavaScript and CSS asset names as the local original build at the start of the review.

## Delivered for review

- The homepage uses responsive WebP renders, locally served Instrument Sans, three linked product chapters, and motion that respects the visitor’s preference. All calls to action open existing destinations.
- The public header, product pages, account screens and event portal use the new design. Customers can find event registration and clear explanations of who can access their work.
- Workspace and administration use mineral surfaces, teal accents and the shared wordmark. The workspace overview displays the organisation’s tool catalogue. Meeting dates, times, locations and status are grouped for scanning. Renewed copy covers meeting minutes, participant pages and organisation settings.
- Shared controls and keyboard focus support the redesigned screens. Larger tools load on demand when their route opens.

## Verification

Frontend type checking, lint, the Vitest suite and a production build ran locally. Browser checks in installed Chrome exercised the homepage, chapter links, FAQ, product anchors, account registration entry, public event search controls, event details and a signed-out protected route at 320, 390, 768 and 1440 CSS pixels. Member workspace and meeting dialog checks ran at 390 and 1440 pixels, including keyboard focus and tabs. Browser data came from isolated responses. Browser checks did not write to a production account. ESLint still reports warnings, primarily for existing uses of `any`.

Backend endpoints, database migrations, authentication rules and deployment settings are outside this visual change. Customer acceptance and a production release remain pending. A known pre-existing UI/PRD discrepancy concerns the default close time shown when an event has no explicit registration close time. The existing public event detail uses event end and the archived PRD specifies event start. This preview preserves the existing registration behaviour for separate product review.
