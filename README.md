# ASCO Sites

Expo mobile client with a shared Express/SQLite backend in `../backend` and React/Vite admin website in `../admin-web`. Both interfaces manage accounts and construction data. UI uses flat enterprise registers, tabular numerals and a single steel-blue accent.

## Start

Requires Node 22.13+. In `backend`: `npm.cmd install`, `npm.cmd run setup-admin` **only for the first account**, then `npm.cmd run dev`. Existing accounts/data are preserved.

In `admin-web`: `npm.cmd install`, `npm.cmd run build`. Open **http://localhost:4000**. For frontend development, `npm.cmd run dev` serves port 5173 with an API proxy.

In this app folder, set `EXPO_PUBLIC_API_URL` in `.env` to the API origin, then run `npm.cmd install` and `npm.cmd run web` or `npx.cmd expo start`. For phone development, use the backend computer's LAN address. Release native builds require explicit configuration. **The app has no editable connection URL.** Restart Expo or rebuild after configuration changes.

Full setup, storage limits and client walkthrough: [CONSTRUCTION_SETUP.md](CONSTRUCTION_SETUP.md). Account/session details: [ACCOUNT_SETUP.md](ACCOUNT_SETUP.md).

## Features

- Password login with admin-created accounts; native SecureStore tokens and browser HttpOnly cookies. Suspension/deletion/password reset revokes all target sessions. OTP login is historical.
- Account creation/editing, roles and granular site/module/folder/category permissions, temporary credential handover, reset, suspend/activate, delete/restore and history in both admin interfaces.
- Shared sites/assignments, expenses/approval, petty cash, DPR/photos, procurement/orders/partial receipts/linked purchase expense, documents, drawings/revisions, deleted records and audit.
- Server-side authorization, input validation and transactional business rules. Integer paise for currency. Authenticated file upload/download with project/module/category checks.
- English/Hindi mobile UI; expense CSV and mobile DPR PDF/share integrations; web construction CSV exports. Phone integrations still require device testing.

The app refreshes accounts/workspace every 15 seconds and on foreground. Writes await the server; network loss does not report local edits as saved. The former offline queue and demo reset controls are removed. Previous local device records are archived at `asco.workspace.legacy.v1` before the first shared snapshot; they are not automatically uploaded.

## Architecture and verification

Screens use `src/services/local.ts`, which delegates construction writes to `workspace.ts` and the API. The backend validates commands, rebuilds current authority from account tables, executes the pure domain reducer in a SQLite transaction and returns a filtered snapshot. Zustand/AsyncStorage retain the verified cache, language and legacy archive. Password handover remains temporary screen state.

App checks: `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npx.cmd expo-doctor`, `npx.cmd expo export --platform web`. Backend: typecheck/build/test. Admin web: typecheck/build. Results and limitations are recorded in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

APK: the existing EAS preview profile can be built with `npx.cmd eas-cli@latest build --platform android --profile preview`. Supply the API URL before building. No EAS cloud build is submitted automatically; a bundle export is not an APK/device test.

The backend needs persistent storage and backups. Files currently use SQLite BLOBs (10 MB each, 1 GB workspace limit); abandoned uploads count toward that limit. HTTPS, deployment-specific configuration, retention/cleanup and native-device rehearsal remain production work. Legacy Expo dependency advisories need a compatible dependency review. Historical local/OTP documentation is preserved in [docs/ORIGINAL_PROTOTYPE.md](docs/ORIGINAL_PROTOTYPE.md).
