# ASCO Sites implementation checklist

## DPR save investigation - 27 December 2026

- Confirmed required DPR data: title/work completed (at least three characters), a valid date, skilled/unskilled integer counts (zero allowed), and non-empty work planned for tomorrow. There is no separate plan/drawing dependency. Photos, weather and other report notes are optional.
- Verified with an in-memory backend that an authorized employee can save a DPR without photos, and save another with an authenticated photo reference. Missing tomorrow text returns its specific validation error. Saved reports begin in Waiting status for review.
- Fixed a separate native photo-upload defect: upload context could be a whole entry, and spreading it into the strict file request sent unsupported report/state/local-URI fields. File requests now explicitly include only projectId, module, category, name, type and base64. Added a regression test for the whitelist.
- A subsequent client screenshot listing unrecognized title/description/date/status/photos/fields and other entry keys confirms this exact file-upload schema mismatch. The whitelist fix covers the shared native upload path, including DPR photos. A client still producing that list needs the corrected app code loaded; it is not a missing plan requirement.
- Non-JSON/error responses from the API now identify the failed step and HTTP status instead of the uninformative Account request failed fallback. Normal backend validation messages remain intact.
- TypeScript and ESLint passed; all 43 app tests and the Android Hermes export passed. The export is not an APK installation or device test. The temporary in-memory verification script was removed. No live records, credentials or backend code were changed.

The client's reported failure without photos is not yet reproduced or diagnosed in an authenticated live session. Public health responded successfully, and an invalid-token command probe returned the expected JSON 401. These checks do not establish the cause of the client's failure. The current screenshot hides the HTTP status; test the updated app diagnostics or inspect the corresponding server/proxy log to identify it. Installed release builds must receive these app changes before the new message is available. Native-device capture and the client's exact save scenario remain unverified.

## Settings, configurable catalogs and list caching - 24 December 2026

- [x] Moved Roles and permissions and Account history from Team into admin Settings. Added Pending reviews and Add site shortcuts; Home still keeps its review preview and View all link.
- [x] Added searchable, paginated Settings registers for drawing categories and document types (document folders). Additions persist in the backend and feed upload forms and account/role permissions. Existing individual access is not expanded automatically.
- [x] Module permissions supports both existing modules and administrator-created modules. New modules have a generic register with title, record date, description, optional authenticated attachment, same-day waiting-record edits, approval/rejection and deletion/restoration. New modules appear in project workspaces and permission editors in both clients; custom waiting records participate in the review queue. Specialized module workflows still require implementation.
- [x] Added an individual user/module permission editor. Saves re-read the user before merging the selected module permission change. Administrators retain explicit full access; role labels do not bypass checks. New modules grant no automatic employee access.
- [x] Added shared flat shimmer placeholders for initial users, project and review lists, with static placeholders for reduced-motion preferences. Authenticated cold startup renders list placeholders while awaiting the authoritative workspace; construction writes wait for that snapshot.
- [x] Added memory-only, account-scoped admin resource caching with 30-second freshness, duplicate-request sharing, invalidation after successful writes, and clearing on login/logout/revocation/admin-capability change. Cached rows remain visible during background refresh and refresh errors; foreground/startup/15-second account verification remains in place. Projects/reviews continue to reuse the authorized Zustand workspace snapshot across navigation.
- [x] Strict app TypeScript and ESLint passed; 42 app tests passed. Expo Doctor completed 19/20 checks; the version-alignment check reports five available Expo patch updates (expo, linking, router, sharing, splash-screen). No SDK/dependency upgrade was included in this feature change. Eight backend integration tests passed, including catalog persistence, admin-only APIs, custom-module permissions, category uploads and restart persistence. Backend and admin-web builds passed from the final sibling folders. Expo web and Android Hermes exports passed.

Restart the backend to load the new catalog routes and create the additive `workspace_catalog` table. Existing users, records, environment files and credentials were not reset. Catalog creation is exposed in mobile Settings; the web admin reads the same catalog in construction registers and account/role editors.

This cache improves screen navigation; it does not add offline login, offline writes, an outbox, delta synchronization or durable unsent drafts. Workspace verification still fetches a full server snapshot every 15 seconds. Camera/call interruption, shimmer appearance, accessibility, and navigation still need an installed-device rehearsal. Exports are not APK/device tests. See `docs/SETTINGS_AND_CACHING.md` for usage and verification notes.

## Mobile pagination and review queue — 24 December 2026

- [x] Project register and user directory show five filtered items per page, with result ranges and Previous/Next controls. Filter changes reset to page one; live data shrink clamps the selected page. Changing pages scrolls to the list.
- [x] Home Needs review shows at most five pending items and the total waiting count, with View all beside the badge. View all remains available when the queue is empty.
- [x] Added an admin-only Pending reviews screen with five items per page, search, project/type/submitter filters, inclusive record-date range and submission-order sorting. Rows open the existing approval/rejection detail screens. Invalid date ranges show errors; deleted/reviewed/unsupported entries do not appear.
- [x] Added shared pagination/review-row components and English/Hindi labels. The presentation uses the existing authorized workspace snapshot; backend pagination and synchronization architecture were not changed.
- [x] TypeScript and ESLint passed; 37 app tests passed, including four new pagination/review-selection/filter regression tests.
- [x] Final bundle verification: Expo web and Android Hermes exports passed. The Android export is not an APK installation or device test.

Visual and native-device pagination/navigation checks remain pending; build exports are not device tests.

## Roles, camera and interruption fixes — 24 December 2026

- [x] Added persistent custom role presets and administrator-only create/update APIs. Built-in roles remain fixed; names are normalized and unique. New roles never grant administrator capability. Editing a preset does not silently overwrite existing individual user permissions.
- [x] Added Roles and permissions screens in Expo Team and admin web. New presets are immediately available for user creation/editing through server metadata.
- [x] Added direct camera capture for expense receipts, invoice/document uploads and site photographs. Camera permission denial/cancellation is handled; captured native files use the existing persistent attachment path. Admin web provides mobile-browser camera capture inputs with ordinary file selection retained.
- [x] Removed the foreground transition that unmounted the navigation stack. Account verification now blocks interaction over the still-mounted protected screens. Network-verification failure also preserves those screens; explicit logout/revocation still clears access. Android Back is blocked while the verification overlay is active.
- [x] Strict TypeScript checks and lint passed; 33 app tests and six backend integration tests passed during implementation.
- [x] Final bundle verification: backend and admin-web production builds passed; Expo web and Android Hermes exports passed. These exports are not an APK installation or native-device test.

These changes do not implement offline synchronization or durable unsent form drafts. Form preservation covers interruptions while the app process survives; recovery after Android/iOS terminates the process is not claimed. Real-device camera permissions/capture, call interruption, and installed-APK behavior still need device verification. Existing accounts/data were not reset; the custom_roles table is added when the updated backend starts.

## Shared construction workspace — 23 December 2026

This phase supersedes the local-construction scope recorded below. All existing modules now use the backend and both admin interfaces.

- [x] Removed the editable connection URL. Connection comes from `EXPO_PUBLIC_API_URL` / development host configuration; old saved overrides are ignored.
- [x] In-app admin account creation/editing, role/site/module/folder/category permissions, temporary credentials, password reset, suspension/activation, deletion/restoration and history.
- [x] Server-backed sites/assignments, expenses/approval/rejection, petty cash, DPR, procurement/order/partial receipt/purchase expense, documents, drawings/revisions, deletion/restoration and construction audit.
- [x] Strict command validation and server authorization against current accounts, including attachment access. Pure reducer enforces transitions and integer-paise rules transactionally.
- [x] Persistent SQLite construction records and protected file content; 10 MB per file / 1 GB workspace limit.
- [x] Admin web Construction workspace registers, filters, creation/editing, workflow actions, uploads/downloads, CSV, petty cash and history.
- [x] Expo writes await the API; workspace checks every 15 seconds. Simulated synchronization/offline-write/reset controls removed. Legacy device data archived before switching to shared data; samples are not uploaded automatically.
- [x] Final verification: strict app TypeScript and ESLint passed with no warnings; 32 app tests passed; all four backend account/construction/HTTP integration tests passed; backend build and admin-web typecheck/build passed; Expo web and Android Hermes exports passed.

New backend tests cover shared workflows, permissions, attachment isolation, restart persistence and HTTP endpoints. Browser verification was attempted but stopped when Chrome detected active user input. Native-device login/files/share/PDF/viewer behavior, APK installation and a complete visual rehearsal remain unverified.

Temporary in-memory verification services were stopped and their script removed. Existing server data and credentials were not reset. The Android export is not an APK or a device test. See CONSTRUCTION_SETUP.md for current setup, legacy-device archive behavior and storage/deployment limits.

- [x] Inspect brief, empty workspace, and supplied reference screens.
- [x] Expo foundation and compatible dependencies.
- [x] Persistent data, service contracts, permissions, seeds.
- [x] Login, projects, employee rights.
- [x] Expenses, petty cash, DPR, procurement.
- [x] Documents, drawings, persistent files, exports.
- [x] Hindi, offline simulation, audit, restore, settings.
- [x] Business tests, TypeScript, lint, Expo Doctor, bundle checks.
- [x] Demo documentation and APK configuration.

The original construction demo remains in this app folder. The 22 December account-management phase adds sibling backend and admin-web projects, as explicitly requested; no paid/cloud service is required.

## Account-management phase — 22 December 2026

- [x] Minimal Express/SQLite service for persistent users, hashed passwords, sessions and account audit.
- [x] Separate React/Vite admin website: user creation/editing, role presets, sites, individual permissions, temporary credential handover, password resets, suspension, activation, soft deletion and restoration.
- [x] Password login replaces live OTP and demo shortcuts in Expo. Legacy OTP helpers remain only for historical domain fixtures.
- [x] Server-valid sessions persist across restarts. Native tokens use SecureStore; browsers use HttpOnly cookies. Old local sessions do not authorize access.
- [x] Suspension/deletion/password reset revokes all target sessions. Restoration does not revive them.
- [x] Account checks on startup, foreground and 15-second polling; stale verification rejects local mutations. Unreachable server locks access while retaining the token.
- [x] Mobile account management opens the admin website; local employee mutations are rejected.
- [x] Setup and walkthrough documented in ACCOUNT_SETUP.md. First admin is created once by a local CLI, with no default password or public registration endpoint.
- [x] Final sibling-folder placement and integrated verification.

Scope: accounts/authentication are server-backed. Site records/files and construction synchronization remain local demonstrations. Fully offline devices cannot receive instant suspension, so verified account access now requires connectivity. Existing local construction data is retained; local demo reset no longer logs out the server account.

Current verification (22 December 2026): app strict TypeScript and ESLint passed; 29 app tests passed; Expo Doctor passed 20/20; web and Android Hermes exports passed. Backend build and both account/HTTP integration tests passed from the final sibling folder. Admin web typecheck and production build passed. Chrome smoke verification observed administrator sign-in, the user register, the create-user form with role/site/permission controls, and logout against a temporary in-memory backend. This test server was stopped and its temporary script removed; no real database or default credentials were created.

Android device secure-storage behavior, phone login and APK installation have not been device-tested. The Android export is not an APK. Current app dependency installation reported 19 transitive advisories (6 moderate, 13 high); backend and admin-web installations reported zero. The historical dependency findings below describe the original install, not the current one.

The original verification records below describe the earlier prototype.

## Enterprise UI refresh

- [x] Replaced the reference-style dark welcome screen and tile dashboard with a light login, operations overview, site register and flat module rows.
- [x] Applied the requested #F6F7F9 / white / slate palette, near-black text and steel-blue action accent.
- [x] Flattened nested surfaces and permissions, reduced corner radii, and removed large decorative icon containers from project navigation.
- [x] Added shared tabular typography for amounts, dates, IDs and quantities, including numeric inputs.
- [x] Kept interactive targets at least 48px and shared layout spacing on an 8px rhythm.
- [x] Made record filters collapsible and clarified primary versus secondary actions.
- [x] Retained English/Hindi resources, existing permissions, saved data and all demo workflows.
- [x] Verified strict TypeScript, lint, formatting, 27 business tests and the refreshed web production export.

The refreshed screens have not been visually rechecked on a phone or in a browser during this update; computer/browser inspection tools were unavailable. The runtime Chrome smoke check recorded below applies to the previous presentation, not this redesign. Android device limitations remain unchanged.

## Verified — 19 December 2026

| Check | Result |
| --- | --- |
| TypeScript strict check | Passed |
| ESLint | Passed, zero errors/warnings |
| Automated tests | 27 passed, zero failures |
| Expo Doctor | 20/20 passed |
| Web production export | Passed, generated dist/ |
| Android Hermes export | Passed, generated dist-android/; this is not an APK |
| Chrome runtime smoke check | Login with Admin/OTP, dashboard and team list observed |
| Connected Android devices/emulators | None listed by adb |

Tests include the Ramesh scenario, registered/active account validation, immutable employee IDs, mobile uniqueness, action/project/folder/category permission evaluation, India-time editing, integer-paise totals, approval transitions, explicit petty cash funding, partial receipts, duplicate purchase prevention, delete/restore, queue acknowledgement and actual Zustand persistence with an injected asynchronous storage adapter.

The full presentation sequence has **not** been manually run on a phone. Native file picking, PDF generation, file viewers, share sheets and attachment persistence across a real Android restart need the device rehearsal below. Runtime browser checks were a smoke test, not a complete automated UI test suite.

## Remaining presentation steps

- [ ] Associate your Expo account/project and build the preview APK with the commands in README.md.
- [ ] Install it on the intended Android phone.
- [ ] Rehearse DEMO_GUIDE.md, particularly native files/PDF/share and a cold offline launch.

No EAS cloud build was submitted, Expo credentials were not requested, and no APK/device success is claimed.

## Environment findings and choices

- The current Expo starter selected SDK 58. Native libraries were resolved with `expo install`.
- PowerShell blocks npm.ps1; npm.cmd/npx.cmd work.
- Network/package downloads and the Hermes compiler needed approved commands outside the sandbox. The initial devtools fetch used Expo's fallback; it did not block the running web preview.
- TypeScript was initially including generated export bundles; its include/exclude settings now scope checking to source and tests.
- Seven moderate npm advisories remain in the compatible Expo/SVG transitive dependency chain. No high/critical findings in the recorded report. Avoid the audit suggestion to force-downgrade Expo across SDK versions.
- CSV is used instead of adding an XLSX library. Browser DPR uses Print / Save as PDF; native DPR uses Expo Print PDF generation and the share sheet.
- Dates use explicit YYYY-MM-DD inputs. Same-day editing is restricted to waiting unlinked records. Purchase expenses are generated explicitly after full receipt.
- Original reference screenshots are preserved. One supplied file was visually blank. The written six-digit OTP takes precedence over the older screenshot code.
