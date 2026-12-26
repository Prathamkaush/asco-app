# Shared ASCO workspace

Mobile navigation update (24 December): the project register and Team user directory show five items per page. Needs review previews up to five pending entries; **View all** beside the waiting count opens **Pending reviews**. That admin screen supports pagination, search, project/record-type/submitter/date filters and newest/oldest submission sorting. Open a row to approve or reject through its existing detail screen. Filtering happens before pagination; this is pagination of the authorized workspace snapshot, not a change to backend transfer or offline sync.

Update (24 December): administrators can create custom permission presets under **Roles and permissions** in mobile Team or the web sidebar. Choose them in user accounts. Built-ins cannot be changed; editing a custom preset leaves existing account permissions intact until the role is reselected. Custom roles never grant the special admin capability. Deploy/restart the updated backend and rebuild/redeploy admin-web to enable these APIs/screens.

Expense receipts and document invoices now offer **Take invoice photo**; site photographs offer **Take photo**. The app requests camera permission and retains the returned image through the normal attachment service. On the admin website, camera capture depends on mobile-browser support; desktop browsers retain file selection. Resume checks after calls/camera use keep the protected screen mounted and block interaction until verification completes. A killed app process still requires separate durable-draft recovery; this update does not add offline synchronization.

The mobile app and admin website now use the same server accounts, construction records and files. Use Node 22.13+ and persistent storage for the backend. Existing backend accounts are preserved; do not run setup-admin again if an account already exists.

## Start

In `backend/`: run `npm.cmd install`, `npm.cmd run setup-admin` **only for a new database**, then `npm.cmd run dev`.

In `admin-web/`: run `npm.cmd install` and `npm.cmd run build`. Open **http://localhost:4000**. The admin sidebar has **Construction workspace**, **People & access** and **Account history**. For frontend development, `npm.cmd run dev` runs the proxy on port 5173.

In `app/`: keep the backend origin in `.env` as `EXPO_PUBLIC_API_URL=http://<computer-LAN-IP>:4000` for trusted-network phone development, or your HTTPS API origin for hosted use. Restart Expo after changing it; rebuild installed apps after build configuration changes. Run `npm.cmd run web` or `npx.cmd expo start`. No server address is shown or editable in app screens. Old saved `asco.api.url` values are ignored. Development can infer the Expo host; release native builds require explicit configuration. Never put secrets in EXPO_PUBLIC variables.

For additional browser hosts, configure exact `ALLOWED_ORIGINS` on the backend. Use same-site HTTPS domains or a same-origin API proxy for browser cookies. Native requests use SecureStore bearer sessions. An installed phone must reach the API host; localhost refers to that phone. Hosting the Node/SQLite service requires persistent disk; an ephemeral serverless filesystem needs a different persistence adapter.

## Available workflows

| Module | Mobile app and admin web |
| --- | --- |
| Accounts | Create/edit, role presets and individual permissions, site assignments, new/reset credential handover, suspend/activate, delete/restore, history |
| Sites | Create/edit, dates/status, employee assignments, archive |
| Expenses | Create/edit eligible same-day waiting records, receipts, approve/reject, explicit petty-cash funding, totals and CSV |
| Petty cash | Allocate funds, per-employee balance and spending history; insufficient funds rejected |
| DPR | Work completed/planned, labour counts, weather/equipment/materials/issues/remarks, photos and approval; mobile PDF export, web CSV |
| Procurement | Request, approve/reject, vendor/order, partial/full receipts, one linked purchase expense using actual cost |
| Documents | Folder-restricted upload/download, deletion/restoration |
| Drawings | Category/number, revision files/history, Good for Construction, deletion/restoration |
| History | Server construction audit and separate account audit |

Changes save only after server acknowledgement; there is no simulated queue or offline-write mode. The app checks account/workspace data every 15 seconds and on foreground. Admin web registers poll every 15 seconds; open drafts are not automatically overwritten. A revoked session fails on the next server request. Network failure locks mobile access while retaining the login token.

## Storage and previous data

All shared records and files persist in `backend/data/asco.sqlite`; account data is preserved. Keep the database and WAL files together and use SQLite-aware backups. Construction records start empty; existing five sites remain. The app's previous local/sample records are **not automatically uploaded**. Before the first shared snapshot replaces the cache, the previous device database is archived at AsyncStorage key `asco.workspace.legacy.v1` and marked by `asco.workspace.migrated.v1`. Do not clear app/browser storage if that archive is needed. There is no automatic import UI for historical demo records.

Files are limited to **10 MB each**, with a **1 GB workspace file-content limit**. Files require authenticated access through a non-deleted record and current site/module/folder/category permissions. Drawing revisions retain their earlier files. Abandoned uploads currently remain stored and count toward the limit; retention/cleanup needs an operational workflow before wider rollout.

## Rehearsal

1. Sign in as admin; create an engineer and assign one site. You can manage accounts from either People & access on web or Team in the app.
2. Create/edit a site and confirm assignments in the user's app.
3. Allocate petty cash, sign in as the engineer, and submit a funded expense. Confirm the server balance and review it from web.
4. Submit a DPR with photos; approve it on web, then check mobile PDF export on the intended phone.
5. Submit an indent; approve, order, receive partially then fully, and generate the purchase expense. A duplicate generation must fail.
6. Upload a document and drawing; create a drawing revision. Verify downloads from another permitted client and denial for an unassigned or folder-restricted account.
7. Delete and restore a construction record. Verify history and preserved ID. Restart the backend and reload both clients to verify persistence.
8. Suspend the engineer; verify existing sessions lose access. Disconnect the backend; ensure writes do not display a false success.

## Verification

App: `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npx.cmd expo-doctor`, `npx.cmd expo export --platform web`.

Backend: `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test`.

Admin web: `npm.cmd run typecheck`, `npm.cmd run build`.

Current results and native-device limitations are in IMPLEMENTATION_STATUS.md. This is a first shared backend; production hosting, retention, backups and device rehearsal still need deployment-specific work.
