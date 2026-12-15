# Firebase Audit, Backup & Non-Destructive Rollback Plan

## 1. Existing Firebase Configuration & Usage Audit
- **Project ID**: `gen-lang-client-0898051795`
- **Firestore Database ID**: `ai-studio-codevaible-311d120f-d9d1-4348-ae2b-f478edcaa278`
- **Config File**: `firebase-applet-config.json` (kept intact; never deleted or overwritten)
- **Security Rules**: `firestore.rules` (kept intact; enforces verified user ownership and bounded XP/coin increments)

### Audited Collections in Firestore
1. `users/{userId}` — Student profile (`id`, `name`, `email`, `avatar`, `level`, `xp`, `streak`, `lastActiveDate`, `joinedDate`, `settings`)
2. `projects/{projectId}` — Student Code Lab projects (`id`, `title`, `description`, `language`, `files`, `ownerId`, `createdAt`, `updatedAt`)
3. `gameProfiles/{userId}` — Game Zone progression (`userId`, `displayName`, `xp`, `coins`, `level`, `hearts`, `maxHearts`, `unlockedLevel`, `completedLevels`, `claimedCoinLevels`, `completedDailyDates`, `earnedBadges`, `gamesPlayed`, `gamesWon`, `weeklyXp`, `weekKey`, `bestScore`, `updatedAt`)
4. `gameHistory/{entryId}` — Append-only game plays
5. `dailyChallenges/{claimId}` — Write-once daily challenge claims
6. `gameLeaderboard/{userId}` — Public non-PII Game Zone leaderboard
7. `bugHunterProfiles/{userId}` — Bug Hunter profile & category progress
8. `bugHunterHistory/{entryId}` — Append-only Bug Hunter plays
9. `bugHunterDailyClaims/{claimId}` — Write-once Bug Hunter daily claims
10. `bugHunterLeaderboard/{userId}` — Public non-PII Bug Hunter leaderboard

## 2. Backup Procedure (Run Before Any Production Migration)
1. **Export Firestore Data**:
   ```bash
   gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/codevaible-backup-$(date +%Y%m%d-%H%M%S) \
     --database="ai-studio-codevaible-311d120f-d9d1-4348-ae2b-f478edcaa278"
   ```
   Or export a JSON snapshot via the Admin Migration tool / REST export into `backups/firestore-export.json` (excluded from Git via `.gitignore`).
2. **Backup Hostinger MySQL Before Schema/Data Migrations**:
   ```bash
   mysqldump -h "$DB_HOST" -P "${DB_PORT:-3306}" -u "$DB_USER" -p"$DB_PASSWORD" \
     --single-transaction --routines --triggers "$DB_NAME" > "backup_${DB_NAME}_$(date +%Y%m%d_%H%M%S).sql"
   ```

## 3. Non-Destructive Migration Strategy
- Client-side Firebase Google Sign-In and Firestore persistence remain active and untouched so zero existing users lose access or saved state.
- When students sign in or sync progress, the frontend mirrors updates non-blockingly to MySQL (`/api/auth/sync-student`, `/api/progress/sync`, `/api/projects/sync`, `/api/quizzes/attempt`).
- The idempotent migration script (`src/server/migrations/migrateFromFirestore.ts`) reads Firestore records (via JSON backup file or Firestore REST API) and uses `INSERT ... ON DUPLICATE KEY UPDATE` / UID matching to migrate:
  - `users` (preserving `firebase_uid`)
  - `projects`
  - `game_profiles` & `game_history`
- No Firestore document is ever deleted during migration.

## 4. Rollback Plan
1. If any MySQL issue occurs on Hostinger, unset `DB_HOST` or point `DB_HOST` to the standby backup snapshot:
   - Public Codevaible pages automatically fall back to built-in curriculum/CMS defaults and Firebase Auth/Firestore.
2. To restore MySQL to a pre-migration state:
   ```bash
   mysql -h "$DB_HOST" -P "${DB_PORT:-3306}" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < backup_file.sql
   ```
3. To restore Firestore from a Cloud Storage backup:
   ```bash
   gcloud firestore import gs://<YOUR_BACKUP_BUCKET>/codevaible-backup-<TIMESTAMP> \
     --database="ai-studio-codevaible-311d120f-d9d1-4348-ae2b-f478edcaa278"
   ```
