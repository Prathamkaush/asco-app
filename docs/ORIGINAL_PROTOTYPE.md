# ASCO Sites

A functional, local construction management demo for the ASCO client presentation. This directory is the mobile client; a future backend should be a sibling directory. No backend, API key, real SMS, or hosted service is needed to use the demo.

## Run

Use Node.js 22 LTS or newer and npm. Dependencies and exact resolved versions are in `package-lock.json`.

```sh
npm install
npx expo start
```

For a laptop presentation:

```sh
npm run web
```

For an Android phone with a compatible Expo Go installation on the same network, scan the terminal QR code. For an installed emulator or connected phone:

```sh
npx expo start --android
```

On Windows with blocked PowerShell scripts, use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`. A phone on a different network may require a tunnel or an APK; normal development needs no Expo account. The development server must remain running for the web preview and Expo Go. An installed preview APK is the intended standalone offline demonstration.

## Demo accounts

| Account | Mobile | ID |
| --- | --- | --- |
| Admin | 9810000001 | EMP-001 |
| Amit Sharma — Site Engineer | 9810000002 | EMP-002 |
| Priya Verma — Accountant | 9810000003 | EMP-003 |
| Sunil Singh — Supervisor | 9810000004 | EMP-004 |

**OTP: `123456`** for every active account, including newly created employees. The shortcuts fill a number; they do not bypass OTP. No SMS is sent. Session and selected language survive restart. Settings offers logout and account switching.

## Included workflows

- Five seeded projects: Haridwar, Chattarpur, Burari, Aligaon, Kashipur. Add, edit, assign employees, archive, and browse archived sites as Admin.
- Employee creation and editing with sequential immutable IDs, duplicate mobile prevention, activation, project assignments, individual action permissions, document folders, and drawing categories.
- Project dashboards with dynamic counts and expense totals. All five project modules have functional navigation, forms, details, search/date filters, and applicable approval actions.
- Expenses in integer paise; waiting, approved, and rejected states; same-day edit; bill attachments; soft deletion/restoration; spreadsheet-compatible **CSV**, clearly labelled as CSV.
- Petty cash allocations, explicit employee funding, balances and history. Cash payment alone does not deduct petty cash. Waiting/approved funded expenses reserve the balance; rejection or soft deletion releases it; restoration checks available funds.
- DPR work, next-day plans, weather, skilled/unskilled manpower, equipment, material use, issues, remarks, photographs, review, and actual PDF output through Expo Print.
- Procurement: request → approval → record order → partial/full receipt → actual amount → one linked waiting expense. Ordering and expense generation are Admin-only. Recording an order is a local action; it does not send anything to a vendor.
- Project documents in five folders, persistent file import, preview, native sharing, delete/restore.
- Four drawing categories, revision history, revision file upload, GFC metadata and sample PDF schematics. Seeded schematics are clearly marked as samples and must not be used for construction. DWG storage/sharing is supported; rendering requires a compatible external viewer.
- English/Hindi UI, network detection, demo offline toggle, persistent operation queue, simulated acknowledgement on reconnect, manual retry, audit history, deleted entries, confirmed demo reset.

Haridwar starts with total expenses ₹1,22,200, approved ₹30,200, waiting ₹92,000. The engineer has ₹20,000 allocated, ₹4,500 used and ₹15,500 available. Seed dates follow the current demo month.

## Architecture

The interface uses a utilitarian enterprise design: off-white canvas, crisp white surfaces,
slate dividers, near-black typography and a single steel-blue action accent. The workspace
uses a site register and approval queue; project modules and records use flat rows. Filters
collapse, nested surfaces flatten, interactive controls are at least 48px, and shared text
uses tabular numerals for currency, IDs, dates and quantities.

```text
src/
  app/                 Expo Router routes; protected group and login
  components/          Shared design system, headers, forms, feedback/dialogs
  features/entries/    Reusable validated operations form
  domain/              Strict models, permissions, auth, pure transactions
  services/            Replaceable service contract, local adapter, native files
  stores/              Zustand factory and AsyncStorage adapter
  data/                Seed factory and empty record defaults
  locales/             English/Hindi JSON resources and i18next initialization
  hooks/               Session and admin screen guard
tests/                 Business, client workflow and persistence tests
reference/             Original client reference images (preserved)
assets/                Brand icon, splash, favicon
eas.json               Internal APK build profile
```

`services/local.ts` is the application transaction boundary. `domain/engine.ts` validates authorization and state transitions, commits a cloned database and records actor, IDs, timestamp and before/after snapshots. Permission helpers also guard screens, direct routes, categories and file operations. Roles supply initial presets; individual permissions determine employee access. The explicit Admin capability provides global management access. Changes apply immediately because the active session resolves the current employee record each time. Same-day edits use the creation timestamp in Asia/Kolkata and are limited to waiting, unlinked records, including for Admin.

The Zustand database, session, language and offline preference persist under `asco-sites-v1`. Existing data is restored rather than reseeded on startup. The store factory accepts a storage adapter; native uses AsyncStorage and the web uses its browser implementation. Persistent queue acknowledgement does not recreate business records.

Native imported files are copied into `Paths.document/asco-files`; picker cache URIs are not retained. Generated seed PDFs are saved there on first open. Generated DPR PDFs are also copied there before sharing. Web imports persist as data URIs, which suit small demo attachments but are constrained by browser storage quotas. A visible storage error warns if a write fails. Individual imports are capped at 10 MB; keep web attachments much smaller.

Offline mode saves all permitted work locally. On reconnect, a timer simulates acknowledgement of operation IDs and clears only those queued operations. **There is no remote upload, server durability, cross-device sync, conflict resolution, or real delivery to vendors.**

## Validation

```sh
npm run typecheck
npm run lint
npm test
npx expo-doctor
npx expo export --platform web --output-dir dist
npx expo export --platform android --output-dir dist-android
```

The current verification results and device limitations are in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). The complete presentation walkthrough is in [DEMO_GUIDE.md](DEMO_GUIDE.md).

## Android APK

Display name: **ASCO Sites**. Android package: **com.asco.sites**. Preview uses internal distribution and Android `buildType: apk`.

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
```

The first build needs your Expo account, project association, network access and Android signing setup. Let EAS generate a keystore if suitable for your organization. Download the resulting APK from the build page and install it on the demonstration phone. Cloud build availability and quotas depend on your account. No cloud build was submitted here and no signing credentials were created.

## Prototype limits and assumptions

- Local OTP and client permissions demonstrate behavior; they are not production security. Do not load real confidential company records into this demo.
- Native PDF generation, picker behavior, external file viewers, share sheets and APK installation still require a device rehearsal. Browser DPR output uses the browser print dialog (select Save as PDF); browser file sharing uses downloads.
- Web preview is not a PWA with a cached app shell. Offline simulation works after loading; use the installed APK to demonstrate a fresh launch without internet.
- Dates are entered as `YYYY-MM-DD`. A project-wide expense total includes all undeleted records, including rejected ones; approved and waiting buckets are separate. The expense dashboard shows the current month; exports use the visible filters.
- Receipts accept additional quantity per action. A linked purchase expense is generated only after full receipt and once per indent. The Admin enters the actual purchase amount explicitly.
- Photos come from the image library. Recorded orders do not send POs or messages. WhatsApp can be selected from the native share sheet when installed; the app does not send automatically.
- Demo reset resets database records, queue and session; imported native files are retained in application storage until uninstall. Deletion is otherwise recoverable. The original reference folder is never modified.
- An npm audit reported seven moderate dependency advisories in the Expo fingerprint/minimatch and SVG CSS parser chains. There were no high/critical advisories in that report. The suggested forced Expo downgrade is not applied because it would break the selected SDK compatibility; review upstream updates before production.

## Future backend integration

Implement the `SiteService` contract with authenticated API requests. Move authorization and transaction invariants to a server, use server-assigned immutable identifiers, replace demo OTP with a real provider, store files with controlled access, and implement durable idempotent sync with conflict handling. Keep the screen components, domain models, language resources and service boundary. Future backend code belongs outside this client folder.

Built against the SDK selected by the Expo starter and validated using the [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/).
