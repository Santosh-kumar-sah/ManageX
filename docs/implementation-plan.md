# UI review and release

## Organiser-controlled hackathon team limit, 7 December 2026

1. Add a required maximum-members field to organiser hackathon creation and a saved-value field to editing. Keep general-event forms free of team settings.
2. Validate and persist the maximum through the existing events API, retain the legacy 10-member default for callers that omit the new field, and reject reductions that would leave an existing team over the limit.
3. Verify configured-limit display and backend team enforcement with focused frontend tests, event/team integration tests, type checking, lint, build and diff checks.
4. If release is authorised, publish frontend and backend changes together, preserve a rollback reference, and verify the live API and UI. Authenticated organiser and participant actions require an authorised live account.

No database migration is needed. The existing `events.team_size_max` column and constraint remain the source of truth.

## Participant event dashboard, 7 December 2026

1. Keep the existing public event route, registration panel and action handlers while moving the long participant content stack into event details, team, submission, schedule and results sections shown only when relevant.
2. Show a next-step prompt from real registration, team, submission and result state. Add a responsive, keyboard-accessible section selector with visible focus and reduced-motion support. Preserve all existing dialogs, API calls and authorisation rules.
3. Verify participant states with component tests, desktop and narrow local visual review, frontend type checking, linting, production build and diff checks. Record the approved UI exception to the archived PRD's minimal-decoration preference.
4. Publish through the owner's standing direct-main workflow with a rollback reference, then check the live frontend assets and public route. An authorised production participant account is needed for signed-in action review.

Steps 1-4 are complete. UI commit `2e10221` is on `main` with rollback tag `before-participant-dashboard-refresh` (`8580d24`); Netlify serves the matching assets and the public event/API routes. The next phase is owner visual acceptance and signed-in participant action review with an authorised account. No server, database or migration work was part of this phase.

## Optional module tab entry, 4 December 2026

1. Add an explicit new-tab link to each enabled Overview module card while preserving the full card's same-tab destination.
2. Keep unavailable cards unlinked and the sidebar and in-module navigation unchanged. Label the new action for assistive technology and use safe new-tab link attributes.
3. Test all three destinations and disabled states; run frontend tests, type checking, lint, build and diff checks. Publish to the approved `main` workflow and verify the live bundle.

The next phase after release is owner review of the action at desktop and mobile widths. No backend or migration work is required.

Released to `main` at `5bb3438`, with rollback tag `before-optional-module-tabs` (`3b0d5be`). Netlify served the matching frontend bundle; owner review of the signed-in Overview card action remains outstanding.

## Public event pages visual refresh, 3 December 2026

1. Add a compressed, decorative 3D hero to the public event detail header, with the event title, schedule, venue and registration controls readable above the background.
2. Replace the flat public directory rows with responsive cards that show real type, host, dates, capacity and location, and retain each existing detail link and search/filter behaviour.
3. Verify the pages with real public API reads at desktop and phone widths, test the event link and detail content, and run frontend tests, type checking, lint, build and diff checks.
4. Publish directly to `main` under the owner's standing release direction, record a rollback tag, and verify the live assets and public routes. Authenticated journeys require an authorised account.

No server, database or migration work is part of this phase.

Completed at `b4c6778` on `main`, with rollback tag `before-public-events-3d-refresh` at `415136c`. Frontend checks passed; the live host served the new build, images, `/events` and read-only API responses. The next phase is owner visual acceptance and an authorised signed-in registration/submission check.

## Event capacity count correction, 3 December 2026

1. Align the event detail participant-summary type and state with the existing API field `activeCount`, as required by archived PRD EVT-005's active-registration capacity rule.
2. Use the same count for the overview card, participant labels, remaining seats and full-capacity UI check. Test partial and full states.
3. Run focused and full frontend tests, type checking, linting, build and diff checks; publish the narrow frontend fix directly to `main` as approved.
4. Verify Netlify's new event-detail asset and public/API routes. A signed-in organiser account is still needed for a data-backed production check.

Completed at `78c0859` on `main`, with rollback tag `before-event-capacity-display-fix` (`9e9911f`). Local checks and public deployment smoke checks passed. The next phase is a signed-in organiser review of an event with known registration count; compare the card and roster with the server's active count.

## General-event submission access, 3 December 2026

1. Keep the existing individual submission capability specified by archived PRD EVT-007 and enforced by the backend.
2. Expose the organiser Submissions tab for general events, display submitted entries through the existing paginated staff endpoint, and keep hackathon competition tabs and actions unchanged.
3. Test general-event and hackathon tab visibility, run frontend type checking, linting, tests and build, then publish this narrow change directly to `main` as approved.
4. Verify the deployed bundle and public routes. Authenticated production review needs an authorised organiser account.

The fix was published at `312a567` with rollback tag `before-general-event-submissions-fix` (`f572181`). Local checks and live bundle/public-route checks passed. The next phase is an authenticated check using a real general event with a submitted entry; confirm staff pagination and participant submission without changing hackathon flows.

## Approved module backgrounds and event cards, 3 December 2026

1. Apply the approved, distinct 3D illustrations to the Events, Meetings, and Projects index heroes. Add restrained related artwork to nested module pages through the shared workspace layout.
2. Improve the event card hierarchy while keeping its real event fields, status, destination, search, filtering, creation and permission behaviour.
3. Inspect desktop and mobile screens with temporary mock data, remove preview files, and run frontend tests, type checking, linting, build, and diff checks.
4. Commit and push directly to `main`, preserve the previous version with a rollback tag, verify live assets and public routes, and report checks requiring authorised production credentials.

Implementation and local checks passed: 229 frontend tests, type checking, linting with 147 existing warnings and no errors, a production build, and desktop/mobile visual inspection. Commit `71b527c` was published to `main`; rollback tag `ui-before-3d-modules` points to `d6fa49c`. Live bundles, artwork, entry routes and public API reads passed. The next phase is owner visual acceptance and authenticated role/workflow verification using an authorised production account. If rollback is needed, revert `71b527c`, test, and redeploy the revert commit so later changes are preserved.

## Approved 3D workspace update, 3 December 2026

1. Keep the existing workspace data, routes and permissions. Place one static 3D illustration in the overview hero and one in each of the three tool cards; ship compressed transparent WebP assets so the page stays responsive.
2. Add a labelled desktop sidebar toggle with a saved browser preference. Keep the mobile menu unchanged and let users reach the organisation switcher from the collapsed rail.
3. Verify the actual desktop layouts and a true 390-pixel viewport, including navigation, focus and horizontal overflow. Run frontend tests, type checking, lint and the production build; inspect the diff for functionality changes.
4. Commit directly to `main` as the product owner requested, verify the new live bundles and assets, and record the rollback reference and any checks that require an authorised production account.

The release was completed at `9dbb98b`, with rollback tag `ui-before-3d-workspace` at `45fb6cf`. Public-route and asset checks passed on the live Netlify host. The next phase is owner review and authenticated live checks of the sidebar, organisation switcher and existing module flows. Those checks depend on an authorised production account; they do not require a new branch.

## Organiser workspace iteration, 3 December 2026

1. Inventory the routes and relevant UI-001 to UI-009 requirements, then keep the visual work on `redesign/organiser-workspace-ux` until reviewed.
2. Use the shared shell and controls to improve every workspace, platform, participant and account surface that uses them. Give the organiser overview, event list, meeting schedule and project directory clearer task-first hierarchy. Preserve all route guards, API endpoints, forms, status transitions and permission checks.
3. Check desktop and mobile layouts with temporary mocked data, then remove all review-only files. Run frontend tests, type checking, linting and the production build. Inspect the final diff for backend, database and deployment changes.
4. Publish the review branch only after the checks. The product owner approved the live release on 3 December 2026; merge commit `5156581` was pushed to `main` and the live bundles were verified.

1. **Baseline recorded.** The original version is tagged `ui-before-redesign`. The review branch started from the same verified GitHub main commit.
2. **Visual implementation and local checks.** Compare the new homepage on desktop and mobile, scroll through Events, Meetings and Projects, and follow the existing registration and sign-in links. In a review workspace, check the organisation switcher, meeting filters, dialog focus, and project navigation.
3. **User acceptance.** The product owner approved the sea-glass preview for production adoption on 30 November 2026.
4. **Release after approval.** Recheck the frontend against then-current main, run the checks below and verify the preview host’s session configuration. Merge the reviewed UI branch into `main` with a merge commit; revert that merge commit with its first parent if a rollback is needed. Treat a push to an auto-deployed branch as a release.
5. **Roll back if needed.** Revert the UI merge commit `b8ac9d4` with its first parent in a new reviewed change, retest and redeploy the frontend. Preserve unrelated work added since the baseline. The original UI tag `ui-before-redesign` is a reference, not an instruction to reset later changes.

## Organiser release and next verification

The pre-release live UI is tagged `ui-before-organiser-redesign` at `d87ba57`. The organiser redesign was merged at `5156581`. If rollback becomes necessary, revert `5156581` with its first parent, run the frontend checks, and deploy the new revert commit so later work is preserved.

Live public-route and API smoke checks passed on 3 December 2026. Next, review the organiser interface on the live site at desktop and mobile widths. With authorised production test accounts, verify sign-in, email-verified registration, organisation switching, event management and registration, meetings, projects and tasks, member permissions, judging and platform administration. Record any observed defects before changing behaviour. The live account and verification inbox are prerequisites for the authenticated checks.

## Repeatable local checks

For signed-in review, use a disposable database populated by the repository migrations and demo seeder. Sign in as the organiser, create a task, move it on the board and reopen it from the list. Add a meeting agenda item and download both minutes formats. Register as a participant and check the event dashboard. Open an assigned round as a judge. As a platform administrator, review the overview, accounts, organisations, tools and audit log at mobile width. Use dedicated review provider accounts for live Google, email and AI checks before release.

From the repository root, run `npm --prefix frontend ci`, `npm run typecheck:frontend`, `npm run lint:frontend`, `npm run test:frontend` and `npm run build:frontend`. Run `npm run dev:frontend` for interactive review. Local API-backed actions use the configured API or the existing Vite proxy to the backend on port 4000. Use an authorised review account for write flows.
## Approved local work: configurable hackathon round formats, 8 December 2026

The owner approved implementation locally. This adds new scope to the archived PRD (`git show 48cefe0^:docs/PRD.md`): MCQ screening and configurable idea responses. Existing event submissions remain URL/text only; organiser question import is transient CSV parsing, not a participant attachment. Do not push or deploy in this phase.

1. Extend rounds with a format (`legacy`, `mcq`, `idea`, `project`, `presentation`), participation mode (`individual` or `team`), format settings, and explicit readiness/opening state. Backfill existing rounds as `legacy`; preserve their current submission and evaluation behavior.
2. Add server-validated organiser configuration for each format. MCQ uses one correct option per question, points, a test window, duration, attempts, and an explicit result policy. Idea uses configurable text and URL prompts; project and presentation retain existing URL submissions and judging flows. Meeting controls appear only for presentation.
3. Build MCQ authoring with manual entry, bulk text paste and CSV template/import. Preview and validate every row before saving. Do not persist the imported file. Lock test content after attempts begin; record audited publication/correction actions.
4. Build participant test attempts with server-side eligibility, identity and team checks, deadlines, attempt limits, autosaved answers, server-side grading and private results. Team advancement with individual attempts requires an explicitly selected aggregation policy; never infer a team score.
5. Connect organiser round results and controlled release/advancement to MCQ scores while preserving legacy judge-scored result paths. Add a participant action for each round format and remove the misleading evaluation-schedule message for non-presentation rounds.
6. Verify successful flows and rejected access, tenant isolation/RLS, concurrency, timing, import errors, result secrecy, existing round compatibility, and responsive accessible UI. Run relevant backend/frontend tests, lint, type checking and builds. Update progress and traceability with actual results.

Local acceptance: an organiser can create each format and preview the participant view; import and correct MCQs; a participant can take a timed test; the server grades and hides the key/results until release; idea responses can be submitted and reviewed; project/presentation/legacy rounds remain functional. No production release is part of this work.

Verification status: the new service and route integration tests, all 43 disposable-database migrations, legacy advancement tests, frontend suite and local browser walkthrough passed. Repository-wide backend tests and lint still have unrelated baseline failures. Before release, add a security-checked authenticated read path for registered participants in private hackathons, resolve or baseline the backend gates, then repeat signed-in acceptance with authorised review accounts. This phase remains local; do not push or deploy without a separate release instruction.

The private-hackathon access gap is addressed locally under the owner's 8 December 2026 decision to allow invited external participants. Migration 44 adds verified-email, event-scoped invitations with seven-day pending expiry, revocation and RLS. The organiser sends an invitation from Registrations; the participant creates or signs in to an account, verifies email, registers for the event and reaches team actions. The server checks the invitation independently on registration, private event reads and round APIs. The backend suite was then run on a fresh UTF-8 disposable database. No production action is authorised by this phase.

The final local gate passed: a fresh UTF-8 disposable database applied 44 migrations and the complete backend suite passed 661 tests; 244 frontend tests, type checking and the production build passed. Frontend lint had zero errors and 147 existing warnings; focused backend lint passed, while repository-wide backend lint retains 472 existing errors. Next phase: perform a signed-in browser walkthrough of invite email, account verification, event registration and team entry using a disposable account, then review the change for release. Production deployment remains separate and requires explicit authorisation.

The signed-in walkthrough was completed locally on 9 December 2026 using the in-memory email mailbox. It verified invitation entry, account creation, email verification, return to the private event, registration, team creation and refresh. Four browser-found UI issues were corrected: duplicate verification, team actions after registration close, a stale private-event response race, and immediate team roster hydration. After those fixes, all 244 frontend tests, TypeScript checking and the production build passed; lint had zero errors and 147 existing warnings. Next release check: use an authorised review email account to verify real provider delivery and review the local change set; production deployment remains a separate approval.

The owner then authorised a push to `main` and reported that Brevo is configured. Release order after the push: apply migrations 43 and 44 to the hosted PostgreSQL database using the repository migrator, deploy the same commit to Render, confirm Brevo settings exist in Render without exposing values, then test one invitation with an authorised review inbox and verify the participant flow on the live site. The backend start command does not run migrations. A Git push alone does not establish that the hosted API or database has been updated.

Hosted migration check, 9 December 2026: the configured Neon database already had versions 43 and 44. Running the repository migrator against it succeeded with zero new migrations and no checksum mismatch. The next independent release step is deploying commit `7e5f4e4` to Render; live invitation delivery and participant acceptance remain unverified.

Event visibility edit correction: update only the event edit form so optional text fields use API-valid empty strings when cleared, including the unused venue for a virtual event. Verify frontend tests, type checking, lint and build, then publish the frontend change to `main`. This correction requires no database or Render change; the separate Render release for configurable rounds remains outstanding.
