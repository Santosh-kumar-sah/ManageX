# Visual UI traceability

## Hackathon team limit, 7 December 2026

| Requirement | Implementation evidence | Remaining check |
| --- | --- | --- |
| EVT-006 | Organiser forms accept a per-hackathon maximum from 1 to 100; API persists it to the existing event column; joins use that stored value | Focused integration and live organiser review |
| EVT-006, UI-009 | Existing teams cannot be left larger than a reduced limit; participant team counts and rules show the event value; row locks coordinate joins with limit edits | Concurrent test and signed-in participant review |
| API-002, UI-004/005 | Zod validates the field, service validates context and existing team sizes, and existing `event.edit` permission and tenant transaction remain | Backend integration results |

The original API and database defaulted omitted maxima to 10, conflicting with the PRD expectation that a hackathon organiser chooses the team range. The new organiser UI requires a choice, while the API keeps its omission default for compatibility with existing clients. No migration or new permission is required.

Local verification: 34 event/team integration tests and 236 frontend tests passed; the 19 team tests also passed after the final lock-order adjustment. Frontend type check, lint (0 errors, 147 warnings), build and diff check passed. Repository-wide backend lint remains blocked by 470 existing quote/no-unused-variable errors. The live authenticated create/edit/team flow remains outstanding.

## Participant event dashboard, 7 December 2026

| Requirement | Implementation evidence | Remaining check |
| --- | --- | --- |
| Archived PRD UI-001/002/007/008 | Responsive deep green section panel, labelled selector with visible focus, reduced-motion support and retained shared cards; owner-requested visual exception to minimal decoration | Live keyboard and phone review |
| EVT-006/007/009/010, UI-006/009 | Existing team, submission, schedule and result content moved into relevant sections; next-step text derives from real state; empty schedule is explicit | Authorised live participant actions and section switching |
| UI-004/005 | Public route, API calls, session and permission logic unchanged; no backend or migration files changed | Authenticated production role checks |

Local verification: 234 frontend tests, frontend type check, lint (0 errors, 147 existing warnings), production build and diff check passed. Desktop and narrow local previews used mocked data solely for visual review and were removed before commit.

Release verification: `2e10221` is on `main`; `before-participant-dashboard-refresh` preserves `8580d24`. Netlify returned 200 for the matching JS and CSS assets, the supplied event route, its public event API and health API. Signed-in production actions and keyboard/phone review remain outstanding.

## Optional Overview module new-tab links, 4 December 2026

| Requirement | Implementation evidence | Remaining check |
| --- | --- | --- |
| UI-003/007/008 | Enabled Overview cards keep same-tab navigation and gain separate keyboard-accessible, labelled new-tab links for Events, Meetings and Projects | Owner review at desktop and mobile widths |
| UI-004/005/009 | Both links use the same organisation-scoped route; disabled cards have no link; API, auth, tenant and data logic remain unchanged | Authenticated live navigation with an authorised account |

No database migration or security rule changed.

The focused Overview tests (8), full frontend suite (233 tests), type checking, linting (zero errors, 147 existing warnings), build and diff check passed locally.

Commit `5bb3438` is live on `main`; rollback tag `before-optional-module-tabs` preserves `3b0d5be`. Netlify served the matching build and the `/app` entry route; authenticated navigation remains to be reviewed with an authorised account.

## Public event detail and directory visuals, 3 December 2026

| Requirement | Implementation evidence | Remaining check |
| --- | --- | --- |
| Archived PRD UI-001/002 and EVT-003 | Decorative compressed WebP artwork, pale mint detail hero, readable event schedule/venue panels and date-led directory cards displaying actual event data; owner-requested exception to minimal decoration | Owner visual acceptance on the live site |
| UI-007/008 | Reduced-motion animation override, decorative images excluded from assistive output, visible card focus state and responsive layouts inspected with no overflow at desktop and 390 pixels | Device and keyboard review on production |
| UI-004/005/009 | Public API data, event routes, registration and submission actions unchanged; no backend, permission, tenant or database edits | Authenticated production journey with an authorised account |

The full frontend test suite, type checking, lint (zero errors, 147 existing warnings), production build and diff check passed. No migration was added. The missing `docs/PRD.md` remains available through the archived Git revision noted below.

Release `b4c6778` is on `main`; tag `before-public-events-3d-refresh` preserves `415136c`. Netlify returned the matching frontend build, both new WebP assets, the public events route and read-only API responses with HTTP 200. Authenticated production registration and submission remain unverified.

## Event capacity display, 3 December 2026

| Requirement | Change | Verification |
| --- | --- | --- |
| Archived PRD EVT-005, count only active registrations and enforce capacity | Frontend now reads the backend's `summary.activeCount` and uses it across count, percentage, remaining seats and UI full-state check; server registration enforcement unchanged | New partial/full capacity regression test, focused tests and full 231-test frontend suite passed |
| UI-004/005, API and tenant boundaries | Existing participant endpoint, membership, module and `event.view` checks retained | Frontend type checking, linting, production build and diff inspection passed |

No migration or backend change was added. Commit `78c0859` was released to `main`; rollback tag `before-event-capacity-display-fix` points to `9e9911f`. Netlify served the new event-detail asset and public/API smoke checks passed. An authenticated production event is still required to validate the live count with real registrations.

## General-event submissions consistency, 3 December 2026

| Requirement | Change | Verification |
| --- | --- | --- |
| Archived PRD EVT-007, individual and team submissions | General-event organisers can now open Submissions and see paginated attendee entries through the existing `event.view`-protected API; individual participant submission remains available | New general-event tab test and full frontend suite passed (230 tests) |
| Archived PRD EVT-006, hackathon teams; EVT-008/009, judging and results | Hackathon-only controls remain conditional on event type | Existing hackathon tab tests passed |
| UI-004/005, permission and tenant isolation | No backend, API route, tenant query or permission changes | Existing backend checks remain; authenticated live review outstanding |

No migration was added. Type checking, linting and production build passed. This fix preserves the archived PRD's individual-submission capability rather than removing it from general events.

The UI was released to `main` at `312a567`, with rollback tag `before-general-event-submissions-fix` (`f572181`). Netlify served the new event-detail asset and public-route/API smoke checks passed. An authenticated organiser and attendee account are still required to verify the data-backed workflow on production.

## Approved module visuals and event card, 3 December 2026

| Requirement | Implementation evidence | Remaining check |
| --- | --- | --- |
| UI-001, UI-002 | Three distinct compressed WebP illustrations, shared module hero treatment and enhanced event card using actual event fields; approved visual exception to the archived PRD's minimal-decoration language | Owner review on the live host |
| UI-003, UI-007, UI-008 | Existing workspace navigation, links and controls retained; three module indexes inspected at 1440 and 390 pixels with no horizontal overflow | Authenticated keyboard and device review |
| UI-004, UI-005, UI-009 | No API, backend, route, permission, tenant or database changes; two event-card tests and 229 frontend tests passed | Production role and workflow checks need an authorised account |

No migration was added. Local type checking, linting and production build passed. Commit `71b527c` is on `main`; tag `ui-before-3d-modules` preserves the prior version. Netlify served the expected frontend bundles and three new images, and public routes and API reads returned 200. The GitHub workflow API was rate-limited, so CI status was not confirmed. Owner visual review and authenticated role/workflow checks remain open.

## Approved 3D overview and sidebar, 3 December 2026

The product owner approved the generated full-page concept, including a static 3D welcome illustration, 3D card artwork and a collapsible sidebar. This records the visual exception to archived PRD UI-001's indigo/minimal-decoration direction; the PRD's readability, accessibility, responsive and real-data requirements still apply.

| Requirement | Implementation evidence | Verification still required |
| --- | --- | --- |
| UI-001, UI-002 | Pale neutral canvas, restrained transparent WebP artwork, raised white cards and unchanged shared controls; production build and live asset delivery passed | Owner visual review |
| UI-003, UI-007 | Labelled desktop toggle, persisted width choice, icon-rail tooltips, expand-and-focus organisation switcher, existing permission-aware links; local browser checks and 227 frontend tests passed | Keyboard and role-specific live review |
| UI-008 | Desktop states and true 390-pixel mobile preview inspected with no document-level overflow; mobile menu retained | Production device review |
| UI-004, UI-005, UI-009 | Existing routes, API, auth, tenant context and real organisation/tool data retained | Authenticated production flows require an authorised account |

The 3D update was published to `main` at `9dbb98b`; tag `ui-before-3d-workspace` (`45fb6cf`) is the rollback reference. The live host served both new frontend bundles and all four WebP assets with 200 responses and correct types. Public route and API smoke checks passed. GitHub CI passed its three frontend jobs; its unchanged backend migration and backend lint steps failed as on the prior main commit. No migration or security rule changed in this UI release.

## Organiser production release, 3 December 2026

The product owner approved this UI iteration for the live website. Merge commit `5156581` is on `main`, and `ui-before-organiser-redesign` (`d87ba57`) preserves the previous live UI. The deployed host served the new frontend bundles. Public pages and entry routes returned 200; API health, CSRF and public events returned 200; unauthenticated session lookup returned the expected 401. No backend, database, route, API request or deployment configuration changed in this iteration, and no migration was added.

UI-001 through UI-003 and UI-006 through UI-009 have passed local component tests, type checking, linting, production build and desktop/mobile visual inspection with mocked data. UI-004 and UI-005 retain the existing authentication and isolation implementation; their production role checks remain outstanding. Authenticated sign-in, new registration with email verification, and organisation-specific events, meetings, projects, judging and administration still require authorised live accounts. This release does not claim those workflows have been exercised on production.

## Organiser workspace iteration, 3 December 2026

| Requirement and screen coverage | Current redesign evidence | Remaining check |
| --- | --- | --- |
| UI-001–003, organiser overview and shared workspace/platform shells | Dark, grouped navigation; compact current-view header; real organisation summary and permission-aware tool cards | Desktop/mobile visual checks passed; signed-in role review remains |
| UI-002, UI-006–008, feature lists, detail tabs, forms and dialogs | Shared Card, Button, Input, Select, Textarea, Badge, Table, Tabs, Dialog and FormField refinements; specific event, meeting and project list/filter layouts | 226 frontend tests, typecheck, lint and build passed; keyboard review remains |
| UI-003, UI-009, organisation members, settings, audit and administration | Shared shell/components apply to these screens; organisation picker and member labels use customer language and real server data | Review each signed-in role in a disposable environment |
| UI-004–005, authentication, permissions and tenant isolation | `App.tsx`, backend, database and request/auth implementations unchanged on this branch | Diff audit and existing route/access tests |

Local screenshots use temporary mocked data solely for visual inspection. They do not prove the live authenticated workflows. The previous PRD version remains available with `git show 48cefe0^:docs/PRD.md`; the product owner has approved the current theme direction, and this iteration keeps its clean enterprise constraints.

## Main release status, 30 November 2026

The product owner approved the sea-glass UI for `main`. The published merge preserves the existing API proxy, backend, database and authentication implementation. Frontend tests (226), type checking, linting and the production build passed locally. Release CI passed frontend tests, type checking and build, while backend tests and lint retained their previous failures. The live host served the new assets and public routes; health, CSRF and public events API reads returned 200, empty account submissions returned 422, and an unauthenticated session read returned 401. Authenticated sign-in, real registration with email verification and role-specific live workflows remain to be verified with an authorised production account.

The baseline checkout omits `docs/PRD.md`. The reference is the last version before the documentation deletion, available with `git show 48cefe0^:docs/PRD.md`. Its indigo design direction conflicts with the user’s approved sea-glass theme. The product owner approved this visual exception for `main`; the product and security requirements still apply.

| Requirement | Preview implementation | Verification |
| --- | --- | --- |
| UI-001 and UI-002, visual language and shared controls | Graphite, mineral white and teal tokens, locally hosted typography, shared brand and button styles, production WebP artwork | Frontend build, component tests and browser review |
| UI-003, responsive navigation | Organisation switcher, role-aware workspace destinations, separate platform administration, and mobile navigation | Workspace layout tests, public layout tests and browser review |
| UI-004 and UI-005, requests and isolation | Existing API and session infrastructure. Tool catalogue results are scoped to the active organisation | API client, route guard and workspace overview tests |
| UI-006 and UI-007, accessible interaction | Real links, labelled controls, native chapter anchors, FAQ expansion, reduced motion and keyboard dialog focus | Accessibility and homepage tests, plus browser navigation and keyboard checks |
| UI-008, responsiveness | Optimised desktop and mobile images, compact navigation, event discovery and date-led meeting layouts | Chrome at 320, 390, 768 and 1440 pixels |
| UI-009, honest content | Real-data workspace catalogue, explicit loading/empty states, removal of static activity and service-health claims | Workspace overview and portal tests |

Production adoption is recorded above. Authenticated verification and resolution of the pre-existing registration close-time discrepancy remain separate from visual acceptance. No migrations were added.

The workspace follow-up covers event management and judging (EVT), meeting detail and minutes (MTG), project task views (PRJ-005), and organisation activity (AUD-004). Board and list share the permitted status choices and keep the existing task update endpoint. The audit screen uses the actor and item returned by the server. Its action filter explicitly covers the displayed page because the endpoint paginates without filtering by action. The original and redesigned routers contain the same 43 route declarations, including layouts and guards.
## Approved extension: configurable hackathon rounds, 8 December 2026

The owner approved this new product scope for local implementation. The archived PRD (`git show 48cefe0^:docs/PRD.md`) specifies URL/text submissions and judge scoring, but no MCQ or dynamic idea form. The extension must retain EVT-003/004/006/007/008/009 security, eligibility and result-privacy rules. Participant file attachments remain excluded. Organiser CSV import is a transient authoring input.

Implementation mapping and the current release gate are documented in `docs/round-formats.md`. The organiser practice preview is local only; answer-key corrections are restricted to a completed test before any result release and regrade attempts transactionally.

Verification update: all 43 migrations applied to disposable PostgreSQL 17 databases; the expanded restricted-role MCQ integration suite passed 4 tests, including cross-tenant denial, team attempt isolation, HTTP route authorization, CSRF-protected correction and response paths for the other formats. The existing legacy round advancement suite passed 15 tests after its expired fixed event dates were made relative. A local browser walkthrough passed MCQ submission, organiser completion/release, participant score at 390 CSS pixels, and idea/project/presentation page loads. The full backend suite reported 628 passes, 19 failures and 13 cancellations in unrelated fixtures; repository-wide backend lint reported 472 errors in existing files. Published private hackathons still need an authenticated participant event/round read path; public visibility checks must remain intact.

| New requirement | Intended implementation | Verification |
| --- | --- | --- |
| ROUND-001 Format-aware rounds | Legacy-safe format and conditional organiser/participant UI | Existing round regression and format tests |
| ROUND-002 MCQ authoring | Manual questions, bulk paste, CSV template/import, preview and validation | Import error, duplicate, answer-key and lock tests |
| ROUND-003 Secure MCQ attempts | Eligibility, time/attempt limits, server grading and private key/results | Role, tenant, deadline, concurrency and secrecy tests |
| ROUND-004 Idea responses | Configurable text/URL prompts and owned submissions | Validation, deadline, scope and ownership tests |
| ROUND-005 Results and advancement | Explicit release and team score aggregation; retain judge paths | Publication and qualification tests |

### Private hackathon external invitation exception

On 8 December 2026, the owner chose invited external participants for private hackathons, superseding the archived PRD's membership-only private event rule. A verified account at the invited email may read its event, register and use event-scoped participant actions; a URL alone grants nothing. Public discovery still excludes private events. Organisers require `event.participant.manage` to invite or revoke, and these actions are audited. Migration 44 adds forced RLS, tenant-aware event foreign keys and a unique event/email invitation. Pending invitations expire after seven days; accepted invitations may be revoked. The participant entry UI preserves the event return path through account verification and directs registrants to the team section. Restricted-role integration tests cover outside accounts, invitation acceptance and revocation, registration, team creation, private round reads, suspended membership, draft status, module deactivation and cross-tenant RLS. A fresh UTF-8 disposable database applied all 44 migrations and the full backend suite passed 661/661 tests. The frontend suite passed 244/244 tests; signed-in browser and provider-email review remain release checks.

On 9 December 2026, a disposable Chrome walkthrough completed the private invitation journey through account verification, event registration and team creation using the development in-memory mailbox. It also verified team persistence after refresh and a second account's clean verification state. The UI now keeps team creation and joining available to registered participants after registration closes, matching the backend's event-status rule, and ignores stale private-event lookup responses. Real email-provider delivery remains the outstanding external acceptance check.
On 9 December 2026, the owner authorised pushing the configurable-round and private-invitation implementation to `main`. Hosted migrations 43 and 44, Render deployment, and a real Brevo delivery check remain separate acceptance steps.

The hosted Neon database was checked on 9 December 2026: migrations 43 and 44 were already recorded, and the repository migrator verified all 44 versions with zero new migrations. This closes the hosted migration check only. Render deployment and real provider delivery remain open.

EVT-001 edit-form correction: the virtual-event form previously sent `location: null`, which failed the update route's string-only validation even when the organiser changed only visibility. It now sends an empty string for cleared optional text fields. The backend's validation, visibility, permissions and persistence rules remain unchanged. Frontend tests and type checking passed; live confirmation of a private-to-public edit remains open until the frontend release is served.
