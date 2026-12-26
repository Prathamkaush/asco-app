# Account setup

See [CONSTRUCTION_SETUP.md](CONSTRUCTION_SETUP.md) for the complete shared platform setup. Accounts and construction modules now share the same backend.

1. In `backend`, install dependencies and run `npm.cmd run setup-admin` **only for an empty user database**. It asks for the initial name/mobile and prints a generated password once. There are no default passwords or public signup endpoints.
2. Start `npm.cmd run dev`. Build `admin-web` with `npm.cmd run build`; open **http://localhost:4000**.
3. Use People & access to create users with a name, unique Indian mobile, password of at least 10 characters, role preset, sites and individual permissions. Administrators can do the same inside the app's **Team / Users and rights**.
4. Share new/reset credentials privately, then dismiss the handover. Existing passwords cannot be retrieved. Passwords are not persisted in browser/AsyncStorage state.
5. Sign in to the app with mobile/password. Configure its API origin through `EXPO_PUBLIC_API_URL` before starting/building Expo; product users cannot edit the connection.

Native sessions use SecureStore; browser sessions use separate HttpOnly cookies for Expo web and admin web. Server sessions survive restarts with no automatic expiry. Cookies are subject to browser retention rules (configured up to 400 days). Logout, clearing storage, uninstall, suspension/deletion or password reset can require another login. Resuming a suspended/restored account does not revive old tokens.

Suspension/deletion/password reset revokes all target sessions transactionally. Connected apps refresh access every 15 seconds and on foreground; the next server request rejects revoked access immediately. Offline phones retain their token but lock access until verification succeeds. No local authentication fallback exists.

An admin cannot suspend/delete/demote their own account. Resetting their own password signs them out too. Deleted-user mobiles remain reserved; restoration preserves the ID and starts suspended. EMP-002–EMP-004 are reserved for historical demo attribution; the first real employee after EMP-001 is EMP-005.

Only active administrators can manage accounts, and the server checks every endpoint. Individual permissions control construction access; role names only fill presets. Current verification/native limitations are in IMPLEMENTATION_STATUS.md.
