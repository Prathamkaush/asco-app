# Client demonstration

Follow [CONSTRUCTION_SETUP.md](CONSTRUCTION_SETUP.md) before the presentation. Set the app API origin in its environment and restart/rebuild; users do not edit a server URL in the app.

1. Sign in as admin. Open web **People & access** or mobile **Team**. Create an engineer, assign Haridwar/Aligaon, and set individual action/folder/drawing permissions. Privately hand over credentials.
2. Sign in as that engineer. Confirm only assigned sites/actions appear. Create an expense and DPR with a photo; review the same records in the website's **Construction workspace**.
3. Allocate petty cash from admin web or mobile. Create a funded expense and verify balance deduction, insufficient-funds rejection and approval/rejection.
4. Create an indent; approve, order with vendor, record partial then full receipt, and generate one linked purchase expense. A duplicate purchase must fail.
5. Upload a document and drawing. Open/download from another permitted client, upload a drawing revision and inspect its history. An unassigned or restricted user must be denied.
6. Create/edit a site and employee assignments. Delete/restore a record and show server audit. Restart the backend and reload both clients to verify saved records persist.
7. Suspend the engineer. Their session loses access on the next request/check. Activate the account; old sessions stay revoked. Reset password or delete/restore and show account history.
8. Stop the backend briefly: access locks and writes must not display a false success. Reconnect and verify the retained session can resume if still valid.

Rehearse phone SecureStore, file picking/viewing, PDF generation and share sheets on the actual Android device. Web/backend builds and integration tests do not prove those device flows. Current test results are in IMPLEMENTATION_STATUS.md.
