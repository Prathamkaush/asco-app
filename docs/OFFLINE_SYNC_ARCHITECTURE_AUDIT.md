# ASCO offline-first synchronization architecture audit

Audit snapshot: 23 December 2026. This file preserves the audit and implementation proposal presented in the conversation. It is not implementation approval or a statement that the proposed synchronization system already exists.

**Audit conclusion:** the current checkout is an **online application with a persisted local cache**, not an offline-first application.

Construction records and attachments already have server-side storage. What is missing is reliable local-first persistence, a transactional outbox, retry-safe operations, incremental synchronization and conflict handling.

**No source code, dependencies, database contents or deployment settings were changed during the audit. Saving this report only adds documentation.**

Source paths below are relative to the ASCO project directory, which contains `app/`, `backend/` and `admin-web/`. Line numbers refer to the audited source snapshot and may move after future edits.

## 1. Executive summary

The existing application provides a useful foundation:

- Working account authentication, permissions and suspension.
- Server-side construction commands and business validation.
- SQLite transactions around construction changes.
- Persistent mobile cache through Zustand/AsyncStorage.
- Document uploads, downloads and drawing revision history.
- Existing business-rule and backend integration tests.

However, enabling offline operation requires more than reconnecting the old queue fields.

The most important changes are:

1. Save records and pending operations together in a **local SQLite transaction**.
2. Assign stable UUIDs before records leave the device.
3. Make every server mutation idempotent.
4. Introduce server-controlled entity versions and an incremental change feed.
5. Preserve pending local changes when receiving server updates.
6. Introduce an explicit, time-limited offline authorization policy.
7. Migrate existing device data without importing cached server records twice.

**Recommendation:** use SQLite on mobile, retain server SQLite for the initial rollout, normalize construction storage, and preserve the existing authentication database. PostgreSQL can follow if measured concurrency or operational requirements justify it.

## 2. Current project architecture

### Verified execution flow

```text
Mobile form
  → services/local.ts
  → dispatchWorkspace()
  → upload attachments, when needed
  → POST /api/workspace/commands
  → authenticate current account
  → validate command and permissions
  → execute construction reducer inside SQLite transaction
  → return complete permitted workspace snapshot
  → replace Zustand database
  → persist cache through AsyncStorage
```

The application **does not commit the construction change locally before making the request**.

Evidence:

| Area | Source evidence |
| --- | --- |
| Mobile storage adapter | [app/src/stores/store.ts](../src/stores/store.ts), line 1 |
| Persisted store and serialization | [app/src/stores/createStore.ts](../src/stores/createStore.ts), line 22 |
| Form waits for service mutation | [app/src/features/entries/EntryForm.tsx](../src/features/entries/EntryForm.tsx), line 110 |
| Live mutation path | [app/src/services/workspace.ts](../src/services/workspace.ts), line 14 |
| Whole-cache replacement | [app/src/services/accounts.ts](../src/services/accounts.ts), line 9 |
| Construction API routes | [backend/src/app.ts](../../backend/src/app.ts), line 139 |
| Server transaction and persistence | [backend/src/construction.ts](../../backend/src/construction.ts), line 66 |
| Admin reads/writes the same API | [admin-web/src/ConstructionAdmin.tsx](../../admin-web/src/ConstructionAdmin.tsx), line 30 |

### Deployment verification boundary

The repository confirms:

- The admin Vercel rewrite targets `https://demo.softechwebsolutions.com/api/...`.
- The EAS preview profile supplies that backend origin.
- Backend port defaults to `4000`, with a `PORT` environment override.

Evidence: [admin-web/vercel.json](../../admin-web/vercel.json), line 1; [app/eas.json](../eas.json), line 12; [backend/src/server.ts](../../backend/src/server.ts), line 4.

The reported VPS port `4001`, PM2 configuration, Nginx configuration, live database schema and installed APK version are **REQUIRES VERIFICATION**. They cannot be established from these source files.

Public requests to the deployed backend health endpoint and admin site were unsuccessful through the browsing tool. That does **not** establish that either deployment is down.

## 3. Existing local database schema

**Status: IMPLEMENTED as persisted JSON; NOT IMPLEMENTED as a transactional local relational database.**

The mobile application uses Zustand persistence with AsyncStorage. There is no application-managed mobile SQLite schema currently.

### Existing storage keys

| Key | Contents | Important limitation |
| --- | --- | --- |
| `asco-sites-v1` | Database cache, session employee ID, language and old demo-offline preference | One shared application key |
| `asco.workspace.legacy.v1` | Previous device database snapshot | Not scoped by account or backend |
| `asco.workspace.migrated.v1` | Legacy archive marker | Not a complete migration manifest |
| `asco.auth.signedout` | Local sign-out flag | Not account-scoped |
| SecureStore: `asco_account_session` | Native authentication token | Secure token storage, separate from business data |

The persisted database object contains these logical collections:

| Collection | Main relationships |
| --- | --- |
| `employees` | Assigned project IDs; module/folder/category permissions |
| `projects` | Referenced by entries and allocations |
| `entries` | Project, creator, reviewer, petty-cash employee, attachments and linked procurement/expense records |
| `allocations` | Project, employee and allocating administrator |
| `audit` | Actor, entity and optional project; before/after snapshots |
| `queue` | Legacy operation summaries |
| `processed` | Legacy simulated acknowledgement IDs |
| `employeeSequence` | Historical employee numbering state |

Definitions: [app/src/domain/models.ts](../src/domain/models.ts), line 30.

### Persistence and transactions

- Cache persistence across ordinary restarts is implemented.
- The store has persistence `version: 1`, but no substantive versioned data migration function.
- AsyncStorage persistence is asynchronous.
- Persistence failures produce a storage warning; they do not provide transactional record/outbox durability.
- There is no local transaction that atomically saves a record and its synchronization operation.
- There are no local database-enforced foreign keys or uniqueness constraints.

### Local attachment storage

Native imports are copied into `Paths.document/asco-files`. Browser imports become base64 data URLs. Downloaded native files also receive local copies.

However:

- File metadata for an unsaved form remains in component state.
- There is no durable upload-job table.
- There is no persistent remote-file-to-local-file cache manifest.
- Opening a server attachment calls the network again, even if an earlier downloaded copy still exists.

Evidence: [app/src/services/files.ts](../src/services/files.ts), line 13, particularly `uploadAttachment()`, `localAttachment()` and `persistent()`.

**Every construction module is currently cached locally:** sites, employee profiles/permissions, expenses, petty cash, DPR, procurement, documents, drawings and construction history. That cache is not an independent offline working database.

## 4. Existing backend database schema

**Status: IMPLEMENTED, but REQUIRES IMPROVEMENT for synchronization.**

The backend uses `node:sqlite`, WAL mode and a five-second busy timeout.

| Table | Existing schema |
| --- | --- |
| `metadata` | `key` primary key, integer `value`; currently employee sequence |
| `users` | Text ID, unique mobile, password hash, JSON profile, account status, creation/update timestamps |
| `sessions` | Session-token digest primary key, user foreign key, creation timestamp |
| `audit` | Integer primary key, actor ID/name, action, entity ID, timestamp |
| `projects` | Text ID primary key, JSON project profile |
| `construction` | One row with `id = 1`, containing construction state as JSON |
| `files` | UUID primary key, owner, project, module, category, name, MIME type and BLOB content |

Schema evidence: [backend/src/database.ts](../../backend/src/database.ts), line 39; [backend/src/construction.ts](../../backend/src/construction.ts), line 9.

### What transactions already guarantee

`UserDatabase.transaction()` uses `BEGIN IMMEDIATE`, commit and rollback. Construction commands read the state and write the resulting state within that transaction.

This protects a server command against partial database writes and serializes competing SQLite writers.

It does **not** provide:

- Persistent operation deduplication.
- Entity-level optimistic concurrency.
- An incremental change log.
- Atomic synchronization acknowledgements.
- Normalized financial or receipt-event constraints.

### Existing identifiers

- Employees: sequential codes such as `EMP-005`.
- Seed sites: identifiers such as `PRJ-1`.
- New construction records, allocations and audit entries: prefixed identifiers generated from timestamp, a process counter and `Math.random()`.
- Files: `randomUUID()`.
- Drawing `revision`: a document revision number, not a synchronization version.

Evidence: [backend/src/domain/engine.ts](../../backend/src/domain/engine.ts), line 24; `UserDatabase.create()` at `backend/src/database.ts:150`; `ConstructionService.upload()` at `backend/src/construction.ts:91`.

There is no ordered migration ledger. Startup currently relies on `CREATE TABLE IF NOT EXISTS` and seed-site `INSERT OR IGNORE`.

## 5. Current offline functionality

**Status: NOT IMPLEMENTED in the live construction flow.**

Current behavior:

- Startup requires server account verification.
- Foreground verification runs every 15 seconds.
- Local mutation authorization expires after 30 seconds without fresh verification.
- Network failure changes the account to `locked`.
- Protected routes then show the verification screen.
- Construction mutations require a successful API request.

Evidence: [app/src/domain/session.ts](../src/domain/session.ts), line 2; [app/src/app/_layout.tsx](../src/app/_layout.tsx), line 13; [app/src/app/(protected)/_layout.tsx](<../src/app/(protected)/_layout.tsx>), line 11.

Connectivity detection is implemented through NetInfo, but connectivity events do not drain a persistent outbox.

The old reducer can simulate offline operations in tests. That is not the live application's execution path.

## 6. Existing synchronization capabilities

| Capability | Status | Finding |
| --- | --- | --- |
| Connectivity detection | IMPLEMENTED | NetInfo updates connection state |
| Foreground account/data refresh | IMPLEMENTED | Full snapshot polling and foreground checks |
| Manual refresh | PARTIALLY IMPLEMENTED | `service.sync()` refreshes the snapshot; it does not upload a queue |
| Offline creation/editing/viewing | NOT IMPLEMENTED | Account verification locks access |
| Persistent replayable queue | NOT IMPLEMENTED | Legacy queue lacks payload, versions and dependencies |
| Transactional outbox | NOT IMPLEMENTED | No local record-plus-operation transaction |
| Automatic reconnection upload | NOT IMPLEMENTED | No live queue worker |
| Background synchronization | NOT IMPLEMENTED | No registered background synchronization task |
| Push/pull synchronization protocol | PARTIALLY IMPLEMENTED | Online commands and full snapshots exist; dedicated sync protocol does not |
| Incremental pull/pagination | NOT IMPLEMENTED | Whole permitted workspace is returned |
| Exponential-backoff retry | NOT IMPLEMENTED | Requests time out; no durable retry schedule |
| Persistent idempotency | NOT IMPLEMENTED | No operation receipt table |
| Duplicate prevention | PARTIALLY IMPLEMENTED | Mobile uniqueness, purchase-link and state-transition checks |
| Entity sync versions/OCC | NOT IMPLEMENTED | No `base_version` comparison |
| Conflict resolution | NOT IMPLEMENTED | No conflict storage or review API |
| Soft deletion | IMPLEMENTED | Deleted records retain IDs and deletion metadata |
| Incremental tombstone delivery | NOT IMPLEMENTED | No deletion change feed |
| Sync status indicators | PARTIALLY IMPLEMENTED | Refresh status exists; operation-level states do not |
| File transfer | PARTIALLY IMPLEMENTED | Authenticated uploads/downloads, without durable retry/resume |
| Server construction storage | IMPLEMENTED | SQLite construction state and file BLOBs |
| Existing-data migration | PARTIALLY IMPLEMENTED | Device archive exists; reconciled import does not |
| Automated backup/restore | REQUIRES VERIFICATION | Documentation recommends backups; no repository automation found |

The module-scoped `writing` flag in `app/src/services/workspace.ts:7` prevents overlapping writes in one running JavaScript instance. It cannot protect against restarts, another device or a lost HTTP response.

## 7. Missing functionality

The main missing components are:

1. Transactional local construction storage.
2. Durable operation payloads and dependency ordering.
3. Client-assigned entity UUIDs.
4. Server operation receipts and repeat-request handling.
5. Entity versions and conflict records.
6. Incremental, permission-aware change feeds.
7. Snapshot bootstrap with stable pagination.
8. Durable file-transfer jobs and local file manifests.
9. Offline authorization leases.
10. Account-scoped cache, queue and file isolation.
11. Resumable legacy-data reconciliation.
12. Backup/restore procedures tested against synchronization state.

Documentation also needs reconciliation. For example, the backend README still contains an older statement that construction APIs are absent, and the admin README still says construction data is not managed there. Those statements contradict the current source.

Evidence: `backend/README.md:92`, `admin-web/README.md:25`, and the newer phase in `app/IMPLEMENTATION_STATUS.md:3`.

## 8. Security and data integrity risks

| Priority | Risk | Consequence |
| --- | --- | --- |
| Critical before offline rollout | Retrying a successful-but-unacknowledged create, allocation or receipt has no persistent operation identity | Duplicate records or repeated balance/quantity changes |
| Critical before offline rollout | No entity versions | A later request can silently replace another user's changes |
| Critical before offline rollout | Full snapshots replace the cache | Future pending local changes would be overwritten unless this is refactored |
| High | One device-wide cache/archive | Business data is not partitioned by account or environment |
| High | Business data and local files lack application-level encryption | Sensitive cached data remains outside SecureStore protection |
| High | Legacy data provenance is ambiguous | Cached server records, samples and genuine unsynchronized records could be imported incorrectly |
| High | Permission changes have no incremental scope-removal protocol | Offline clients could retain newly restricted records |
| High | Files upload before record creation, without upload idempotency | Failures/retries can create abandoned duplicate uploads |
| Medium | Whole construction JSON and full snapshot responses | Increasing lock time, parsing cost, bandwidth and memory |
| Medium | Manual refresh lacks a reliable failure-state transition | `syncStatus` can remain `syncing` after verification fails |
| Requires verification | PM2/Nginx/client-IP handling | Login rate limiting may aggregate clients behind a proxy unless proxy trust is configured correctly |

Important distinctions:

- SQLite transactions already protect server write atomicity. They do not detect conflicting user intent.
- Existing online UI guards reduce accidental cross-account access, but do not provide account-scoped storage isolation.
- Current record visibility is primarily **site/module/folder/category based**, not creator-only. Any requirement such as "employees may view only their own expenses" needs an explicit policy decision.

AsyncStorage is an unencrypted key-value store; secure token storage does not automatically encrypt the construction cache or files. [React Native security guidance](https://reactnative.dev/docs/security)

## 9. Module-wise gap analysis

All existing modules below have **IMPLEMENTED online storage/workflows** and **NOT IMPLEMENTED offline synchronization**.

| Module | Current operations/storage | Required duplicate/conflict strategy | Dependencies and changes |
| --- | --- | --- | --- |
| Sites | Server project rows; cached locally; create/edit/archive/assign employees | Stable UUID; versioned metadata; conflicting edits require review | Preserve existing project aliases; keep permission/assignment changes online initially |
| Expenses | Construction JSON; create, eligible edit, approve/reject, delete/restore, receipts | UUID + operation ID; version checks; invoice duplicates should normally be review warnings unless a confirmed uniqueness rule exists | Site, actor, funding account, attachments, optional procurement link |
| Petty cash | Allocation array plus balances derived from expenses | Immutable allocation/spending events; unique event/operation IDs; no last-write-wins | Employee/site assignment; authoritative server balance checks |
| DPR | Entry records, fields and photos; approval and export | UUID + version; repeated uploads deduplicated; report-date uniqueness only if the company confirms one-report-per-shift policy | Site, author, attachments and business date |
| Procurement | Indent state, received aggregate and linked expense | Separate receipt-event UUIDs; transactionally prevent over-receipt and duplicate purchase expense | Site, vendor, receipt attachments, expense relationship |
| Documents | Entry metadata plus server file BLOBs; folder access | Logical document UUID separate from file UUID; versioned metadata and deletion | Site, permitted folder, uploaded file |
| Drawings | Drawing metadata, current file and revision array | Drawing UUID; immutable revision UUIDs; current-revision changes use OCC | Site/category, parent drawing, file and revision history |
| Employees/permissions | `users`, sessions, JSON profiles; admin APIs | Retain unique mobile and employee code; add sync identity mapping and authorization revision | Keep creation, suspension and permission changes online initially |
| Audit | Construction snapshots and separate account audit table | Server-owned append-only events linked to operation ID | Actor, affected entity, entity version and server time |
| Deleted records | Soft-deletion fields | Versioned tombstones; stale edits must not recreate records | Explicit authorized restore operation |

**Not discovered as independent modules:**

- **Labour attendance:** DPR has skilled/unskilled counts, not employee attendance records.
- **Material inventory:** procurement tracks requested/received quantities, not stock movements or an inventory ledger.

These should not be silently added to the synchronization scope.

Business rules worth reusing include:

- Same-day waiting-record edits: `backend/src/domain/engine.ts:223`.
- Petty-cash validation: `backend/src/domain/engine.ts:265`.
- Approval transitions: `backend/src/domain/engine.ts:283`.
- Receipt bounds: `backend/src/domain/engine.ts:310`.
- Single linked purchase expense: `backend/src/domain/engine.ts:330`.
- Drawing history: `backend/src/domain/engine.ts:369`.
- Soft deletion/restoration: `backend/src/domain/engine.ts:381`.

## 10. Recommended synchronization architecture

**Target status: NOT IMPLEMENTED.**

### Local write path

```text
User saves a permitted change
  → validate locally against the cached authorization grant
  → begin local database transaction
  → save the record/local projection
  → append a persistent sync operation
  → commit
  → show “Saved on this device — pending sync”
```

Zustand should become a UI/query layer. AsyncStorage should retain small preferences, not the authoritative construction database.

Expo SQLite provides persistent local storage and transaction APIs. The selected SDK's transaction behavior, foreign-key enforcement and writer serialization must be tested together rather than assumed. [Expo SQLite documentation](https://docs.expo.dev/versions/latest/sdk/sqlite/)

### Synchronization cycle

1. Acquire a database-backed worker lease.
2. Verify API reachability and authenticate.
3. Refresh authorization and process scope changes.
4. Pull current server changes.
5. Upload required attachments.
6. Push dependency-ready operations in bounded batches.
7. Save acknowledgements transactionally.
8. Pull resulting canonical changes.
9. Update status and release the worker lease.

Pulling must never replace dirty local records wholesale. Maintain a confirmed server base plus pending local operations, or an equivalent server-base/local-projection separation.

### Operation ordering

Preserve a chain such as:

```text
create record → edit record → attach file → delete record
```

Each operation receives a stable ID when written locally.

For repeated edits:

- Initially preserve separate ordered operations.
- Dependent operations wait for predecessor acknowledgement.
- Materialize the next `base_version` before its first transmission.
- Once sent, an operation's payload must remain immutable.
- Do not introduce aggressive queue compaction in the first release.

### Retry behavior

- Network failures, timeouts and suitable server errors: exponential backoff with jitter.
- `429`: respect `Retry-After`.
- `401`: pause for authentication.
- `403`: preserve the rejected proposal; do not repeatedly retry.
- Version conflicts: preserve both versions for review.
- Invalid payloads: retain the local record with a corrective error.

An acknowledged operation can leave the active queue, but its receipt/history should remain according to retention policy.

The guarantee should be **at-least-once delivery with one committed business effect per operation**, not a claim of exactly-once network delivery.

### Worker coordination

Use a persisted lease with an owner, expiry and fencing generation. An in-memory Boolean is insufficient when foreground and background workers overlap.

Foreground reconnect/startup/resume synchronization should be the primary mechanism. Background execution is an additional best-effort path: operating systems control scheduling and may stop or delay tasks. [Expo BackgroundTask documentation](https://docs.expo.dev/versions/latest/sdk/background-task/)

### Conflict policy

Use server-controlled integer versions.

- Update with the expected version: apply and increment.
- Update against an older version: return a conflict.
- Edit against a tombstone: conflict; never implicit recreation.
- Restore: a separate authorized operation creating a new version.
- Financial/receipt actions: transactional commands or immutable events.
- Preserve original proposal, server version and resolution audit.

Do not automatically merge expense amounts, cash allocations, receipt quantities or approval states.

## 11. Proposed database schema changes

### Mobile database

| Proposed table | Purpose |
| --- | --- |
| `schema_migrations` | Ordered, resumable schema upgrades |
| `account_profiles` / `offline_grants` | Verified account, permission revision, grant expiry |
| `sites`, `site_assignments` | Cached permitted site data |
| `records` | Versioned expense/DPR/indent/document/drawing metadata |
| `cash_events` | Funding/spending events or projections |
| `material_receipts` | Individual receipt events |
| `drawing_revisions` | Immutable revision relationships |
| `attachments`, `record_attachments` | Local paths, stable file IDs and relationships |
| `sync_queue`, `sync_dependencies` | Durable ordered outbox |
| `sync_state` | Cursor, server epoch, authorization revision, last success |
| `sync_conflicts` | Local proposal/base/server version |
| `sync_worker_lease` | Worker coordination |
| `migration_runs`, `legacy_id_map` | Import progress, identity mapping and provenance |

Partition data by **environment/workspace/account**. A single-company deployment can still have one workspace ID; this does not require building a multi-tenant product.

### Proposed `sync_queue`

Required fields from the brief should be retained:

```text
operation_id, entity_type, entity_id, operation, payload,
base_version, status, retry_count, created_at, last_error
```

Add:

```text
workspace_id, account_id, device_id, local_sequence,
depends_on_operation_id, next_attempt_at,
claimed_by, claim_generation, acknowledged_at, protocol_version
```

Suggested states:

`pending`, `blocked`, `in_flight`, `retry`, `conflict`, `rejected`, `acknowledged`, `cancelled`.

The entity change and outbox insertion must commit in the same local transaction.

### Server database

Normalize the construction JSON into entity/event tables. Add:

| Proposed table | Purpose |
| --- | --- |
| `schema_migrations` | Controlled server schema upgrades |
| `entity_identity` | Stable UUID ↔ existing legacy ID mapping |
| Construction entity/event tables | Versioned records and enforceable relationships |
| `sync_devices` | Registered device identity and protocol state |
| `sync_operations` | Operation ownership, request fingerprint and stored outcome |
| `sync_changes` | Commit-ordered incremental change feed |
| `sync_conflicts` | Authorized conflict review |
| `legacy_imports` | Duplicate-safe legacy imports |
| `upload_sessions` / attachment relationships | Retry-safe file transfer |
| Authorization revision metadata | Detect permission/site scope changes |

Every synchronized entity needs a stable UUID. Keep `EMP-005`, `PRJ-1` and other existing IDs as aliases/display identifiers rather than discarding them.

Do not confuse drawing `revision` with entity `version`.

### SQLite versus PostgreSQL

| Consideration | Retain SQLite | Introduce PostgreSQL |
| --- | --- | --- |
| Integrity | Transactions, constraints and normalized tables can meet the initial requirements | Strong relational integrity and concurrency tooling |
| Concurrent writes | One writer at a time; transactions must remain short | Greater write concurrency and row-level coordination |
| Scaling | Suitable for one VPS/backend with measured load | Better for multiple backend instances and heavier workloads |
| Backup | Consistent SQLite backup process | Dumps, base backups and WAL/PITR options |
| Migration effort | Lowest; preserves current account database | Higher operational and data-migration effort |
| Authentication | Accounts and construction remain in one atomic database boundary | Requires a documented account migration or carefully managed identity bridge |

SQLite supports many readers but only one writer at a time. PostgreSQL provides MVCC and row-level locking facilities. Neither database automatically solves application-level synchronization conflicts. [SQLite guidance](https://www.sqlite.org/whentouse.html), [PostgreSQL concurrency documentation](https://www.postgresql.org/docs/current/mvcc-intro.html)

**Recommendation:** retain SQLite for phase one, normalize the schema and benchmark realistic reconnect bursts. Reconsider PostgreSQL if lock contention, transaction latency, multiple backend instances or recovery requirements demand it.

Avoid casually splitting authentication into SQLite and construction into PostgreSQL: that loses the simple shared transaction boundary and introduces authorization-consistency work.

## 12. Proposed API contracts

**Status: NOT IMPLEMENTED.**

| Endpoint | Proposed responsibility |
| --- | --- |
| `POST /api/sync/push` | Bounded ordered operations with individual results |
| `GET /api/sync/pull` | Paginated changes after a server cursor |
| `GET /api/sync/bootstrap` | Consistent initial snapshot |
| `GET /api/sync/status` | Protocol, server epoch, authorization revision and owned operation status |
| `POST /api/sync/conflicts/resolve` | Authorized resolution against the latest server version |

Example operation envelope:

```json
{
  "operation_id": "<persistent UUID>",
  "entity_type": "expense",
  "entity_id": "<persistent UUID>",
  "operation": "update",
  "base_version": 7,
  "depends_on_operation_id": null,
  "payload": {
    "title": "Cement unloading",
    "amount_paise": 125000
  }
}
```

The authenticated account determines the actor. Client-supplied actor IDs or permission flags must not authorize anything.

### Push transaction

For each operation:

1. Authenticate and authorize against current server state.
2. Check the stored operation receipt.
3. Reject reuse of an operation ID with different content.
4. Check entity version and business invariants.
5. Commit entity/event changes, audit, change-feed rows and operation result together.
6. Return the stored acknowledgement.

A lost response is handled by resending the **same operation ID**, not generating another operation.

Use per-operation transactions initially. One invalid operation must not erase successful independent operations in the batch. Dependent operations remain blocked if their predecessor fails.

### Pull/bootstrap requirements

Responses need:

- Server-generated cursor and `has_more`.
- Server epoch and authorization revision.
- Entity versions.
- Deletion tombstones.
- Permission/scope removal instructions.
- Stable bootstrap snapshot token and page position.

Apply a pull page and its cursor in one local transaction. Never advance the cursor first.

A cursor must follow committed change ordering, not phone timestamps.

Permission revocation needs a scope-reset mechanism. Merely filtering future changes would leave old restricted records cached indefinitely.

### Offline authorization

Replace the current 30-second online requirement only after approving a new policy.

Proposed policy:

- First login/bootstrap requires connectivity.
- Server issues a device/account-bound offline grant using established signing/verification libraries.
- Grant contains allowed scope, authorization revision and expiry.
- Suggested starting grace period: **72 hours**, configurable by the company.
- Privileged account/permission administration remains online.
- Reconnect always revalidates current account status and permissions.
- Expired grants block new changes without deleting pending records.

A disconnected device cannot receive immediate suspension. A compromised device also cannot be made fully trustworthy merely by checking its own clock.

Use server-time anchors and monotonic elapsed time where available. Detect rollback/uncertain time and require verification for sensitive actions. Never use client timestamps to order synchronization or bypass server business rules.

Suspended or newly unauthorized users must not have pending changes accepted automatically. Preserve those proposals securely on the device for an approved recovery/review process.

## 13. Non-destructive migration strategy

**Status: NOT IMPLEMENTED beyond the existing archive.**

The migration must distinguish:

1. Records already present on the server.
2. Local copies of server records.
3. Genuine unsynchronized legacy records.
4. Seed/demo records.
5. Records with uncertain ownership or missing files.

### Safe migration sequence

1. **Inventory and backup**
   - Record deployed backend/APK versions.
   - Take a consistent server backup.
   - Preserve the current device snapshot, legacy archive and attachment directory.
2. **Create a migration manifest**
   - Stable source-installation ID.
   - Migration version, source keys, record counts and content checks.
   - Per-record progress and error state.
3. **Assign identity mappings**
   - Give each entity a stable UUID once.
   - Preserve old IDs.
   - Remap project, employee, allocation, procurement and attachment references.
4. **Reconcile before queueing**
   - Existing server records become synchronized base records.
   - Genuine unsynchronized records receive initial import/create operations.
   - Ambiguous records are quarantined for review.
   - Do not identify duplicates solely by matching title, amount or file content.
5. **Make imports idempotent**
   - Unique provenance key such as workspace + source installation + entity type + legacy ID.
   - Repeating an interrupted import returns the original mapping/result.
6. **Migrate files safely**
   - Preserve originals until copies and metadata are verified.
   - Track missing files explicitly.
   - Block dependent synchronization where required.
   - Do not substitute sample files for missing real receipts.
7. **Commit in resumable batches**
   - Write imported records, mappings, outbox entries and progress together.
   - Resume from committed progress after interruption.
8. **Verify before activation**
   - Counts, relationships, money totals, receipt totals, deleted records and revision links.
   - Keep the legacy source until a successful rollout and approved retention period.

### Important limitations

The old queue contains operation summaries, not complete replayable payloads. It may be possible to import the final materialized record, but not reconstruct every historical edit or receipt event reliably.

Historical demo identities must not be automatically converted into real employee accounts.

APK updates must preserve the package identity and signing continuity. Uninstalling is not a migration strategy. SecureStore recovery also has platform-specific limitations, so device replacement requires a fresh login and server bootstrap. [Expo SecureStore guidance](https://docs.expo.dev/versions/latest/sdk/securestore/)

### Backup and recovery

This needs its own operational plan:

- Use a consistent SQLite backup mechanism, not an arbitrary copy of a live database file.
- Back up records, operation receipts, change feed and file content consistently.
- Keep encrypted off-site copies using established backup tooling.
- Define retention, access control and restore verification.
- Agree on recovery-point and recovery-time objectives.
- Test restoration into an isolated environment.

SQLite provides an online backup mechanism for consistent snapshots. PostgreSQL offers dump, filesystem and continuous-archive approaches if adopted later. [SQLite backup documentation](https://www.sqlite.org/backup.html), [PostgreSQL backup documentation](https://www.postgresql.org/docs/current/backup.html)

After restoring the server, change its sync epoch and reconcile clients. Do not blindly replay financial operations against a restored database.

**Server backups cannot recover changes that existed only on a lost phone and never synchronized.**

## 14. File-wise implementation plan

These are proposed changes only.

| Existing/new path | Planned work |
| --- | --- |
| `app/src/stores/createStore.ts` | Stop persisting the authoritative construction database as one JSON object; retain preferences |
| `app/src/stores/store.ts` | Connect UI state to account-scoped repositories |
| New `app/src/storage/` | SQLite connection, repositories, migrations, transaction ownership and account partitioning |
| `app/src/domain/models.ts` | UUID identity, sync metadata, versions, pending/rejected/conflict projections |
| `app/src/domain/engine.ts` | Reuse validation; separate stable identity/time inputs from ambient ID generation |
| `app/src/services/local.ts` | Preserve screen-facing service boundary; commit locally first |
| `app/src/services/workspace.ts` | Replace direct remote mutation with transactional outbox writes |
| `app/src/services/accounts.ts` | Offline-grant lifecycle; remove whole-cache replacement |
| `app/src/services/account-api.ts` | Protocol/device headers and classified network errors |
| New `app/src/sync/` | Coordinator, queue worker, push/pull, backoff, leases and conflict handling |
| `app/src/services/files.ts` | Durable file jobs, stable file IDs, local manifest and upload retries |
| `app/src/domain/session.ts` | Approved offline authorization policy |
| `app/src/app/_layout.tsx` | Startup/reconnect/foreground worker triggers |
| `app/src/app/(protected)/_layout.tsx` | Permit valid offline sessions; preserve locked/rejected states |
| Settings/shared UI | Pending count, last successful sync, retry, conflicts and per-record status |
| `backend/src/database.ts` | Migration runner; retain existing account/session compatibility |
| `backend/src/construction.ts` | Normalized repositories and version-aware transactions |
| `backend/src/construction-schema.ts` | Separate explicit create/update/action contracts |
| New `backend/src/sync/` | Push/pull/bootstrap/status, receipts, change feed and conflicts |
| New `backend/migrations/` | Additive schema and verified legacy backfill |
| `backend/src/app.ts` | Register bounded sync/file-transfer endpoints |
| `admin-web/src/ConstructionAdmin.tsx` | Version-aware commands and conflict review |
| `admin-web/src/api.ts` | Persistent operation identity for retryable mutations |
| Tests and documentation | Migration, failure-injection, device and restore coverage |

The backend and app currently contain separate copies of domain rules. Keep parity tests during the transition; do not allow the two implementations to drift.

### Attachment transfer design

- Stable file UUID independent of upload attempts.
- Durable local path and transfer state.
- Checksums for integrity.
- Idempotent upload-session creation and completion.
- Attachment metadata in sync operations; **no large base64 file bodies inside the outbox payload**.
- Whole-file retry can be sufficient for small files; resumable/chunked transfer should be added where drawing sizes and network conditions justify it.
- Account-scoped local storage and an explicit file-retention policy.

For sensitive native data, evaluate an established encrypted SQLite/file-storage implementation with keys protected by SecureStore. This requires an actual native build and device testing; it should not be treated as a configuration-only guarantee.

## 15. Testing strategy

**Current coverage: PARTIALLY IMPLEMENTED.**

Existing tests cover domain rules, persistence adapters, account lifecycle, permissions, server construction persistence and HTTP boundaries.

They do not demonstrate a real offline synchronization engine. In particular, the old queue tests exercise the simulated reducer.

Evidence: [app/tests/domain.test.ts](../tests/domain.test.ts), line 217; [app/tests/session.test.ts](../tests/session.test.ts), line 4; [backend/tests/construction.test.ts](../../backend/tests/construction.test.ts), line 12.

Tests were inspected, not rerun as part of the read-only audit. Earlier reported test/build results remain historical results.

### Mandatory acceptance scenarios

| # | Scenario | Required result |
| --- | --- | --- |
| 1 | Create offline | Record and operation commit atomically |
| 2 | Repeated offline edits | Ordered dependencies preserve every accepted edit |
| 3 | Delete offline | Tombstone persists; dependencies remain valid |
| 4 | Close/reopen app | Pending work and file references survive |
| 5 | Restart phone | Database persists; abandoned worker claims recover |
| 6 | Reconnect after days | Grant expiry, permissions and protocol are rechecked |
| 7 | Response lost after server save | Same operation returns its stored receipt |
| 8 | Send operation repeatedly | One business effect |
| 9 | Concurrent edits | One succeeds; the stale edit becomes a preserved conflict |
| 10 | Delete versus edit | No accidental resurrection |
| 11 | Disconnect mid-sync | Confirmed progress retained; unacknowledged work remains |
| 12 | Suspend user offline | No server acceptance after suspension; local proposal preserved |
| 13 | Change permissions offline | Restricted cache is hidden/quarantined; denied changes are not applied |
| 14 | APK update | Existing database, identity and queue survive |
| 15 | Legacy migration | Relationships and totals preserved; server copies not duplicated |
| 16 | Partial batch failure | Independent successful operations remain acknowledged |
| 17 | Incorrect device clock | No cursor corruption or authorization extension |
| 18 | Replacement phone | Fresh login/bootstrap restores synchronized data only |
| 19 | Upload interruption | Retry/resume retains file identity and relationships |
| 20 | Concurrent workers | Lease/fencing prevents conflicting local progress |
| 21 | Repeat completed migration | No duplicate entities, imports or operations |
| 22 | Restore server backup | Epoch change and reconciliation work; no blind financial replay |

Also test storage-full failures, process termination at transaction boundaries, expired cursors, missing files, permission-scope changes and older client protocols.

Run these at repository, API, multi-device and installed-APK levels.

## 16. Deployment strategy

**Status: REQUIRES VERIFICATION and implementation approval.**

1. Confirm the deployed commit, database location, Node version, PM2 working directory/instance count and Nginx routing.
2. Verify `PORT=4001` and the intended private bind/proxy configuration.
3. Back up and perform an isolated restore rehearsal.
4. Deploy additive schema migrations and new protocol endpoints.
5. Backfill normalized records and identity mappings without deleting original data.
6. Route all accepted writes through one versioned command core.
7. Pilot upgraded APKs with selected users/sites.
8. Verify reconciliation and failure scenarios before expanding.
9. Introduce a minimum write-protocol version at cutover.
10. Retain legacy read compatibility and recovery artifacts during the transition.

**Do not leave the old unversioned write endpoint as an unrestricted bypass.** Otherwise older apps or the admin website could still overwrite newer records without conflict checks.

Keep the current authentication API compatible during the first phase.

For the Vercel admin:

- Keep the `/api` rewrite.
- Verify production Origin allowlists, cookies and proxy headers.
- Align Nginx/Vercel body limits and timeouts with metadata and file-transfer routes.
- Keep admin account/permission operations online initially.

Native offline support should be the initial target. If Expo web must also work offline, it needs a tested transactional browser-storage adapter and separate storage/security handling; admin-web can remain online.

## 17. Estimated development effort and approval boundary

Planning estimate for one experienced engineer with QA support:

| Phase | Engineering effort |
| --- | --- |
| Deployment/data inventory and protocol decisions | 2–3 days |
| Server schema normalization and migration tooling | 4–6 days |
| Idempotent commands, versions and change feed | 5–7 days |
| Local SQLite repositories and atomic outbox | 5–7 days |
| Coordinator, push/pull, retries and worker leases | 4–6 days |
| Offline authorization and attachment jobs | 4–6 days |
| Legacy import, conflict/admin UI integration | 4–6 days |
| Failure testing, device testing and staged rollout | 7–9 days |
| Total | 35–50 engineering days |

Allow approximately **8–12 calendar weeks**, depending on QA availability, legacy data quality and device/deployment issues. This excludes new attendance/inventory modules, a PostgreSQL migration and full browser-offline support.

**Safest implementation order:** backup and identity mapping → versioned server schema → idempotency → incremental pull/bootstrap → local transactional storage/outbox → controlled offline authorization → attachments/conflict UI → migration rehearsal → staged APK rollout.

Approval is needed before implementation, particularly for the offline authorization duration, initial platform scope and legacy-data import policy. Until then, the existing source and production database remain unchanged.
