# Settings and navigation caching

Implemented 24 December 2026.

## Administrator workflow

1. Open Settings. Roles and permissions, Account history, Pending reviews, Add site, Module permissions, Drawing categories and Document types are grouped under Administration. Non-admin users do not see these controls, and the backend independently checks each write.
2. Use Drawing categories or Document types to add an item. These are append-only catalogs with case-insensitive, normalized-name uniqueness. Document types correspond to the existing document folders. Existing upload records and individual permissions are retained.
3. Open Module permissions to select an existing module or Create module. A custom module includes a title, date, description, optional attachment and approval register. Its internal key is generated on the server. There is no arbitrary workflow or custom-code builder.
4. Select a module, select a user, choose actions and Save permissions. View is required for the module to open, and site assignment is still required. For document/drawing access, also assign the appropriate folders/categories through Open user account. Presets remain editable through Roles and permissions.
5. Custom modules appear inside each project's module register for users with view access. Admins can review waiting custom records through the existing Pending reviews screen or Home preview.

## Refresh behavior

- User directories, metadata, account details and account audit use an in-memory cache scoped to the current account and resource. Freshness lasts 30 seconds; focused directories and audit retain their 15-second refresh interval. Concurrent readers share pending requests.
- First reads show list placeholders. Returning to a screen immediately displays cached data. Stale data refreshes in the background, and a refresh error retains the prior rows with an error/retry message.
- Successful admin writes mark cached resources stale. Authentication transitions clear cached admin data. Invalidated or old-account requests cannot overwrite newer cached results.
- Project and review lists reuse the already-loaded Zustand workspace. A cold authenticated startup starts with an empty construction snapshot and shimmer lists until the server responds. The legacy snapshot is archived before replacing device data, and construction writes are blocked until the first server snapshot arrives.
- Startup, foreground and 15-second verification remain authoritative. Losing connectivity can lock access; cached data does not authorize offline use. Navigation/form preservation during foreground verification remains intact while the process survives.
- The cache is not a durable sync queue. Full workspace polling still occurs; bandwidth reduction through versions/deltas is future work.

## Backend and web compatibility

Restart the backend after updating it. The `workspace_catalog` table is created additively at startup, with built-in module/category/folder defaults supplied by code. The new admin-only route is `POST /api/admin/catalog/:kind`, where kind is `modules`, `categories` or `folders`. Names, lengths, uniqueness and catalog limits are validated. User/role permissions are checked against registered module actions and known catalog items.

`GET /api/workspace` supplies catalog labels to authenticated clients. Admin metadata supplies module definitions and allowed actions. Both app and backend pure reducers validate construction categories/modules against the current catalog. The web admin uses the same catalog for its construction tabs, upload categories and account/role permission editors. Catalog creation controls currently live in the mobile Settings screens.

## Verification

- App TypeScript and ESLint passed; 42 app tests passed.
- Backend build and eight integration tests passed. Catalog tests use temporary/in-memory databases and cover persistence/restart, normalized duplicates, non-admin rejection, unknown modules/actions/categories, individual permission enforcement, uploads using added categories and HTTP propagation.
- Admin-web production build passed in its final sibling folder.
- Expo web and Android Hermes exports passed. These are bundle checks, not APK installation or visual/device verification.
- Expo Doctor completed 19/20 checks. Its version-alignment check reports installed/expected patch versions: expo 58.1.4 / ~58.1.5, expo-linking 58.0.17 / ~58.0.18, expo-router 58.1.1 / ~58.1.2, expo-sharing 58.0.24 / ~58.0.25, expo-splash-screen 58.0.15 / ~58.0.16. Dependency upgrades were left outside this feature change.
- Existing databases, account credentials and environment files were not changed by verification.

## Device rehearsal still required

Check reduced-motion and animated loaders on initial reads, navigation back to cached user/project/review lists, refresh-error retention, custom-module creation and permission assignment, document/drawing upload with new catalog values, suspension while a screen is open, and phone-call/camera interruptions. Process termination does not preserve unsent drafts.
