# Sea-glass UI release

## Participant event dashboard refresh, 7 December 2026

The participant-facing event detail page now groups event details, hackathon team tools, submission, evaluation schedule and published results behind a labelled section selector. A prominent next-step panel reflects the participant's actual registration, team, submission and results state. The existing registration panel remains available; on narrow screens, registered participants reach their chosen section before the registration summary. Duplicate team and submission buttons were removed while their remaining actions and dialogs stay intact. An unpublished evaluation schedule now shows an honest empty state.

The owner requested a more expressive dashboard. A deep green, raised section panel with restrained depth and hover motion uses the approved visual direction while keeping readable text, visible keyboard focus and reduced-motion support. Existing event artwork is reused. No API, backend, route, permission, database or migration changed. A local desktop and narrow-width Chrome preview used mocked data only; its temporary files were removed.

Local verification passed 234 frontend tests, frontend type checking, linting (zero errors and 147 existing warnings), production build and `git diff --check`. The participant detail tests include registered hackathon and general-event states, team, submission, results and schedule rendering. Section switching and signed-in registration/team/submission actions still need an authorised live browser review after release.

Commit `2e10221` was pushed directly to `main`; tag `before-participant-dashboard-refresh` preserves the prior UI at `8580d24`. Netlify served the matching `index-DSGV-GMw.js` and `index-B9W13UGz.css` assets with HTTP 200 and correct content types. The supplied event route, its public API response and API health returned 200. No authenticated production session was used, so the participant actions remain a live acceptance check. GitHub CI status was not verified because `gh` is unavailable in this workspace.

## Optional new-tab module entry, 4 December 2026

The product owner approved an optional new-tab action for the three workspace Overview tool cards. Each enabled Events, Meetings and Projects card retains its normal same-tab link and adds a separate, labelled new-tab link to the same organisation-scoped route. Disabled tools still have no navigation. The sidebar and all module-internal navigation remain unchanged. No backend, API, permission, database or migration was changed.

Local verification passed the focused Overview tests (8), the full frontend suite (233 tests), type checking, linting (zero errors, 147 existing warnings), production build and `git diff --check`. The new regression test checks all three same-tab and new-tab links and their safe link attributes; the existing disabled-tool test checks that unavailable tools remain unlinked. Authenticated live navigation still requires an authorised account.

Commit `5bb3438` was pushed to `main`, and rollback tag `before-optional-module-tabs` points to `3b0d5be`. Netlify served the matching `index-uKoqjGrP.js` build and `/app` entry route with HTTP 200; read-only API health also returned 200. No production session was used, so the signed-in click flow remains for owner review.

## Public event detail and discovery refresh, 3 December 2026

The public event detail header now uses a restrained 3D illustration, pale mint depth and inset schedule/venue panels. The public event directory uses raised, date-led cards with stronger type hierarchy, readable metadata and a dedicated 3D illustration. The content remains sourced from real events. Search, event-type filters, links, registration and submission controls were kept on their existing routes and APIs. The illustration floats gently unless the visitor requests reduced motion. The visual treatment follows the owner's requested 3D direction while retaining the archived PRD's readability and accessibility requirements.

Browser review used read-only public event data at desktop and 390-pixel phone widths, including a long hackathon title; no horizontal overflow was observed. No backend, database, permission, API or migration was changed. The remaining check is production visual acceptance and authenticated registration/submission review with an authorised account.

Local verification passed the full frontend test suite, type checking, linting (zero errors, 147 existing warnings), the production build and `git diff --check`. The new regression test checks the directory card's real event content and detail destination; the detail test checks that schedule and navigation remain present with the new hero.

Commit `b4c6778` was pushed to `main`; `before-public-events-3d-refresh` points to the previous commit `415136c`. Netlify served the matching `index-DMWrp0M3.js` build, both new WebP images with `image/webp`, the public `/events` route and read-only health/events APIs with HTTP 200. The live authenticated registration and submission journeys were not exercised.

## Event capacity display fix, 3 December 2026

The product owner reported a blank registered count, `NaN seats remaining` and a misleading full green capacity bar after refreshing an event. The participant API returns `summary.activeCount`, while the frontend expected `activeRegistrations`. The event detail page now uses the API field consistently for its count, progress, remaining seats, participant summary and full-capacity UI check. The backend registration limit remains the authoritative enforcement. No backend, API route, permission, database or migration changed.

The capacity regression test covers partial (3 of 200) and full (200 of 200) states. Focused event-detail tests passed (14). All 231 frontend tests, type checking, linting (zero errors and 147 existing warnings), the production build and `git diff --check` passed locally.

The approved fix was pushed directly to `main` at `78c0859`; rollback tag `before-event-capacity-display-fix` points to `9e9911f`. Netlify served the expected `index-DOeaOaA6.js` and `EventDetailPage-D9Xtj55k.js` assets with HTTP 200; the event-detail asset contains the corrected `activeCount` field. The homepage, `/app`, public events, sign-in and registration entry routes returned 200. API health and public events returned 200, while unauthenticated `/auth/me` returned the expected 401. A signed-in organiser account is needed to confirm the real event count and bar on production.

## General-event submissions consistency, 3 December 2026

The product owner approved a minimal fix for the mismatch where a registered general-event attendee could submit a project but organisers had no corresponding Submissions tab. The existing organiser tab now appears for general events and shows a paginated, read-only list of attendee submissions from the existing staff endpoint. Hackathon-only teams, judging and results remain scoped to hackathons. Existing individual submission, event registration, API permission checks, backend and database behaviour are unchanged; no migration was added. This follows archived PRD EVT-007, which permits submissions by eligible individuals or teams.

Local checks passed: 230 frontend tests, frontend type checking, linting (zero errors and 147 existing warnings), the production build and `git diff --check`. An authenticated live review is still needed to confirm an organiser can view real submissions on the deployed host.

Commit `312a567` was pushed directly to `main`; rollback tag `before-general-event-submissions-fix` points to the previous commit `f572181`. Netlify served the expected `index-C7eF_3M0.js` bundle and `EventDetailPage-CDXZNe4G.js` with the new attendee-submissions view. The homepage, `/app`, public events, sign-in and registration entry routes returned 200. API health and public events returned 200; unauthenticated `/auth/me` returned the expected 401. No production account was used, so the authenticated organiser list and participant submission journey still need live review with an authorised account.

## Module 3D presentation and event cards, 3 December 2026

The product owner approved applying the three module concepts directly to `main` and asked for a more useful Events & Hackathons card. The Events, Meetings, and Projects index headers now use module-specific transparent WebP illustrations on pale green panels. Their existing nested workspace pages receive a faint related background image through the shared layout. Event cards now group the real event type, visibility, status, description, start time, and location, with a clearer link to the existing event detail route. Search, filters, creation actions, permission checks, route declarations, API calls, and form behaviour were preserved. This is a visual exception to the archived PRD's minimal-decoration direction; readable content and real-data requirements remain. No backend, database, configuration, or migration changed.

Temporary local Chrome previews rendered the three module indexes with mocked data at 1440 and 390 pixels. All three mobile documents had no horizontal overflow; the event card was inspected in full. Preview files and browser profiles were removed. Local verification passed 229 frontend tests (including two new event-card tests), type checking, linting (zero errors and 147 pre-existing warnings), a production build, and `git diff --check`. The signed-in production workflows still require an authorised account for live verification.

The approved UI commit `71b527c` was pushed directly to `main`. The prior version is preserved at tag `ui-before-3d-modules` (`d6fa49c`). Netlify served the expected `index-C0YkFhia.js` and `index-B6oktHEd.css` bundles and all three new WebP images with HTTP 200 and `image/webp` content type. The homepage, `/app`, public events, sign-in and registration entry routes returned 200; API health and the public event list returned 200, while unauthenticated `/auth/me` returned the expected 401. GitHub's unauthenticated workflow API was rate-limited, so release CI status was not verified from that endpoint. No production account was used, and authenticated workflows remain the next acceptance check.

## 3D organiser overview and collapsible sidebar, 3 December 2026

The product owner approved the full-page concept with restrained 3D artwork in the welcome panel and three workspace cards, plus a desktop sidebar that expands and collapses. This visual direction is an explicit exception to the archived PRD's indigo/minimal-decoration language; the legibility, accessibility and real-data requirements remain. Work is being applied directly to `main` as requested.

Four generated images were added as transparent WebP assets (about 360 KB together). The overview retains the existing real organisation and tool data, links, unavailable-tool states and customer copy. The desktop sidebar defaults to the approved icon-rail view, remembers its width choice locally, and keeps the organisation switcher available through an expand-and-focus control. The existing mobile navigation remains. No backend, API, route, permission, database or deployment configuration was changed, and no migration was added.

Temporary local Chrome previews used clearly mocked organisation data only for visual review. Expanded and collapsed desktop layouts and a true 390-pixel mobile viewport were inspected; the mobile document width was 390 pixels with no horizontal overflow. Browser checks exercised the sidebar toggle, saved preference and organisation-switcher focus. The preview files and browser profiles were removed. Final local checks passed: 227 frontend tests, type checking, linting (zero errors and 147 existing warnings), a production build, and `git diff --check`.

The approved UI commit `9dbb98b` was pushed directly to `main` and the previous UI was tagged `ui-before-3d-workspace` at `45fb6cf` for rollback. Netlify served the expected `index-DCf1im48.js` and `index-DCnG6456.css` bundles and all four WebP assets with HTTP 200 and correct content types. The homepage, `/app`, public events, sign-in and registration entry routes returned 200; API health, CSRF and public events returned 200; unauthenticated `/auth/me` returned the expected 401. GitHub CI passed Frontend Tests, Typecheck Frontend and Build Frontend. Backend Tests failed at the unchanged migration step and Lint failed at the unchanged backend lint step, as on the prior main commit. An authorised production account is still needed to verify signed-in sidebar behaviour and role-specific workflows on the live host.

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
