# ASCO Sites

This folder is the Expo mobile client. Keep future backend code outside it.
Read IMPLEMENTATION_STATUS.md before changing scope. Reference screenshots are in reference/.
Use strict TypeScript, reusable screen components, integer paise, and local service authorization.
Construction changes go through services/local.ts -> services/workspace.ts and the sibling backend's pure domain reducers. Never acknowledge local-only construction changes as saved. UI must also hide denied actions.
Accounts and authentication now use the sibling backend and admin-web apps. Passwords replace live OTP login.
Expo admin account screens use services/admin.ts and the same backend endpoints; never dispatch local employee changes to create real accounts. Keep credentials only in temporary screen state and clear them on blur.
Do not add a local-auth fallback: cached demo profiles do not authorize server accounts.
Native session tokens use SecureStore; web uses HttpOnly cookies. Refresh account access on startup, foreground and every 15 seconds.
Roles are presets; individual permissions determine access. Only explicit admin capability bypasses checks.
Custom role presets are stored by the backend and returned in admin metadata; never hardcode them or grant admin capability based on custom labels. Preserve protected navigation during foreground revalidation; block interaction with the verification overlay instead of unmounting active forms.
Persist data through Zustand/AsyncStorage; do not reseed on ordinary startup.
Server construction data is authoritative. Preserve legacy device snapshots at asco.workspace.legacy.v1; do not silently import samples into the server. Files use authenticated API references. Configure connection through EXPO_PUBLIC_API_URL; never restore an editable connection URL in product screens.
Do not add real OTP, cloud services or API keys without a request. Do not claim local construction permissions are production security.
Commands: npm run typecheck, npm run lint, npm test, npx expo-doctor, npm run web.
Document actual verification and native-device limitations honestly.

UI direction: utilitarian enterprise layouts. Use #F6F7F9 canvas, white surfaces,
#E5E7EB borders, #111827 text, #6B7280 labels and #1954DB as the single action accent.
Prefer flat registers and module rows to tile dashboards. No gradients, glass,
heavy shadows or nested rounded surfaces. Use components/Typography.Text for tabular
numerals, 48px minimum interactive targets, an 8px spacing rhythm and one primary action.
