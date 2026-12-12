# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Ownership**: Regular users may only read or write their own `/users/{userId}` document and subcollections (`gameSaves`, `gameStorage`) when `request.auth.uid == userId`. Self-updates to `/users/{userId}` are restricted to `favorites`, `firstName` (2–24 chars, no digits), `photoDataUrl` (validated PNG/JPEG/WebP base64 <= 200 KB), and `updatedAt`.
2. **Tiered Staff Roles (Owner vs Admin `matthew`)**:
   - **Owner (`TheGGhampter` / verified `thebestteam2664@gmail.com`)**: Exclusive authority to delete non-owner accounts, write `/deletedAccounts/{userId}`, wipe or delete individual player saves, approve/reject `/deletionRequests`, reset Admin's panel PIN, toggle site-wide emergency `maintenanceMode` on `/siteConfig/settings`, clear `/staffLogs`, and manage all site tools.
   - **Staff Admin (`matthew`, bound in immutable `/config/admin_matthew`)**: Can list `/users`, inspect user saves/storage, submit `/deletionRequests` for Owner approval, warn/suspend/unmoderate non-staff accounts via `/moderatedUsers`, view/triage/reply/delete `/gameSuggestions`, update the site announcement (`/siteConfig/announcement`), manage stackable featured spotlights (`spotlights`) and toggle broken games under maintenance (`/siteConfig/settings` excluding `maintenanceMode`), and view `/staffLogs`. Cannot directly delete accounts, delete user saves, touch the Owner account, toggle emergency `maintenanceMode`, or clear `/staffLogs`.
3. **Immutable Username & Ownership**: `uid`, `ownerId`, `username`, `usernameLower`, `gameId`, `storageKey`, and `createdAt` can never be mutated after creation.
4. **Immutable Singleton Locks**: `/config/owner` (`thegghampter`) and `/config/admin_matthew` (`matthew`) can only be created once by their matching verified synthetic email + profile username, and cannot be updated or deleted.
5. **Account Revocation & Suspension Enforcement**: Deleted accounts are recorded in `/deletedAccounts/{userId}` and denied profile recreation; suspended accounts in `/moderatedUsers/{userId}` lose all staff privileges immediately and are blocked at sign-in.
6. **Per-Panel Hashed PIN Storage (`/panelPins/{userId}`)**: Only Owner (`role == 'owner'`) and Admin `matthew` (`role == 'admin'`) may create/update their own PBKDF2-SHA256 hashed PIN document (`pinHash` + hex `salt`, never plaintext). Listing `/panelPins` is denied; only the document owner or Site Owner may `get` or `delete` a PIN document (allowing Owner PIN reset for Admin).
7. **Suggestions & Bug Reports Auth, Privacy, Type & URL Safety**: Signed-in users with an active `/users/{userId}` profile can create `'game'`, `'feature'`, or `'bug'` reports in `/gameSuggestions/{suggestionId}`; Owner and Admin `matthew` can read, update triage status (`open`, `planned`, `fixed`) and optional `staffReply`, and delete submissions.
8. **Site Announcement & Settings (`/siteConfig/announcement`, `/siteConfig/settings`)**: Readable via single `get` for homepage display (no PII), writable by Owner and Admin `matthew` except `maintenanceMode`/`maintenanceMessage` which are strictly Owner-only.
9. **Staff Activity Audit Log (`/staffLogs/{logId}`)**: Readable and append-only (`create`) by Owner and Admin `matthew` (role cannot be spoofed), immutable (`update: false`), and deletable only by Owner.
10. **Owner–Admin Staff Messages (`/staffMessages/{messageId}`)**: Readable and creatable exclusively by Owner (`senderRole: 'owner'`) and Admin `matthew` (`senderRole: 'admin'`), immutable (`update: false`), and deletable only by the sender or Owner.

## 2. Adversarial Payloads (Must All Fail with `PERMISSION_DENIED`)
1. **Unauthenticated Profile Read**: Unauthenticated client calls `getDoc('/users/userA')`.
2. **Non-Owner User Read**: Authenticated regular `userB` calls `getDoc('/users/userA')`.
3. **Non-Staff Directory Enumeration**: Regular `userB` calls `getDocs('/users')`.
4. **Username Rename Privilege Escalation**: Regular `userB` updates `/users/userB` to set `usernameLower: 'thegghampter'` or `'matthew'`.
5. **Owner/Admin Lock Hijack**: Regular `userB` attempts to create or overwrite `/config/owner` or `/config/admin_matthew`.
6. **Shadow Field Injection**: `userA` creates `/users/userA` with extra field `isAdmin: true`.
7. **Self-Deletion or Admin Direct Account Deletion**: Owner attempts to delete `/users/{ownerUid}`, or Admin `matthew` attempts to delete `/users/userA` or write `/deletedAccounts/userA` directly.
8. **Admin Self-Approval of Deletion Request**: Admin `matthew` attempts to update `/deletionRequests/{id}` to `status: 'approved'` or create a pre-approved deletion request.
9. **Deleted Account Recreation**: Deleted `userA` attempts to recreate `/users/userA`.
10. **Non-Staff Suggestion/Request Read or Triage**: Regular `userB` or guest calls `getDocs('/gameSuggestions')`, `getDocs('/deletionRequests')`, or updates/deletes them.
11. **Panel PIN Tampering / Enumeration**: Regular `userB` reads or lists `/panelPins`, or Admin `matthew` tries to read/delete Owner's `/panelPins/{ownerUid}` or write a non-hex/plaintext `pinHash`.
12. **Admin Targeting Owner**: Admin `matthew` attempts to submit a deletion request or suspension targeting Owner `thegghampter`.
13. **Admin Maintenance Mode / Audit Log Tampering**: Admin `matthew` tries to enable `maintenanceMode: true` on `/siteConfig/settings`, forge `actorRole: 'owner'` in `/staffLogs`, or delete `/staffLogs/{id}`.
14. **Staff Message Spoofing / Non-Staff Access**: Regular `userB` tries to read/create `/staffMessages`, or Admin `matthew` tries to create a message with `senderRole: 'owner'` or delete Owner's message.
15. **Connection Probe Write**: Any client attempts `setDoc('/test/connection', { status: 'hacked' })`.
