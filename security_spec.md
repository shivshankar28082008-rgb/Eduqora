# Codevaible Firestore Security Specification

## 1. Data Invariants
1. **Owner-Isolated Profiles (`/users/{userId}`):** Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) can read (`get`), create, update, or delete their profile. Blanket `list` is forbidden to prevent PII enumeration (`email`). `id` is immutable.
2. **Project Ownership (`/projects/{projectId}`):** Projects belong to `ownerId == request.auth.uid`. `list` enforces `resource.data.ownerId == request.auth.uid`. `ownerId` and `id` are immutable across updates. `files` array is strictly bounded (`<= 50` entries).
3. **Bounded Game Progression (`/gameProfiles/{userId}`):** Only the verified owner can read (`get`), create, or update. XP and coin increments per write are strictly capped (`+500 XP`, `+200 coins`), monotonic (`incoming >= existing`), and arrays are bounded by size and element type.
4. **Append-Only Game History (`/gameHistory/{entryId}`):** Only the verified owner can create or query (`where('ownerId', '==', uid)`). Updates and deletes are denied (`false`).
5. **Write-Once Daily Claims (`/dailyChallenges/{claimId}`):** `claimId` must equal `${uid}_${YYYY-MM-DD}`. Only verified owner can read or create once; updates and deletes are denied (`false`).
6. **Non-PII Public Leaderboard (`/gameLeaderboard/{userId}`):** Readable by anyone (`get`, `list`) while strictly disallowing `email` or contact keys via `hasOnly`. Only verified owner can create/update with bounded XP progression (`<= 500` delta).
7. **Startup Connectivity Probe (`/test/connection`):** Only single-doc `get` on `testId == 'connection'` is allowed; `list` and `write` are denied.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unverified email write to `/users/{uid}`:** `email_verified: false` -> denied.
2. **PII shadow field (`isAdmin: true`) on `/users/{uid}`:** blocked by `hasOnly` + `affectedKeys().hasOnly(...)`.
3. **Cross-user `get` or `list` on `/users/{otherUid}`:** denied (`isOwner` + `allow list: if false`).
4. **Unscoped `list` on `/projects` without owner filter:** denied (`resource.data.ownerId == request.auth.uid`).
5. **Project `ownerId` hijack on update:** denied (`incoming().ownerId == existing().ownerId`).
6. **Oversized document ID (> 160 chars or invalid chars):** denied by `isValidId(...)`.
7. **Oversized `files` array (> 50 items) in `/projects/{projectId}`:** denied by `data.files.size() <= 50`.
8. **XP/Coin inflation (+10000 XP) on `/gameProfiles/{uid}`:** denied by `(incoming().xp - existing().xp) <= 500`.
9. **Attempt to overwrite/delete `/gameHistory/{entryId}`:** denied (`allow update, delete: if false`).
10. **Duplicate/mismatched `claimId` on `/dailyChallenges/{claimId}`:** denied (`claimId == request.auth.uid + '_' + incoming().dateKey`).
11. **PII injection (`email`) into `/gameLeaderboard/{uid}`:** denied by `hasOnly(...)`.
12. **Blanket `list` on `/test`:** denied (`allow list: if false`).
