# Codevaible Hostinger MySQL Deployment, Backup & Rollback Guide

## 1. Automatic Schema Initialization
When `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` are configured in `.env` (or host environment variables), starting the server (`npm start` -> `node dist/server.cjs`) automatically executes `/src/server/migrations/001_initial_schema.sql`:
- All 21 tables are created with `CREATE TABLE IF NOT EXISTS ... ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.
- Default Homepage CMS, Navbar/Footer navigation items, Courses, SEO defaults, and Game Zone configs are seeded idempotently without overwriting existing admin edits.

## 2. Verifying Connectivity
1. Check `GET /api/health` -> inspect `database.connected === true` and `database.mode === "mysql"`.
2. Open `https://codevaible.in/#/admin` -> **Overview & DB** -> click **Test MySQL Connection** to verify live server version and table count.

## 3. MySQL Backup & Restore (`mysqldump`)
Run backups before upgrades or bulk edits:
```bash
# Create timestamped backup
mysqldump -h "$DB_HOST" -P "${DB_PORT:-3306}" -u "$DB_USER" -p"$DB_PASSWORD" \
  --single-transaction --routines --triggers "$DB_NAME" > "backups/codevaible-$(date +%Y%m%d-%H%M%S).sql"

# Restore from backup if rollback is needed
mysql -h "$DB_HOST" -P "${DB_PORT:-3306}" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < backups/codevaible-YYYYMMDD-HHMMSS.sql
```

## 4. Non-Destructive Firestore Migration
- Firebase Auth (`gen-lang-client-0898051795`) and Cloud Firestore remain active and unmodified.
- Use **Overview & DB -> Non-Destructive Firestore-to-MySQL Migration Tool** inside `/#/admin` to idempotently import exported JSON (`users`, `projects`, `gameProfiles`, `gameHistory`) into MySQL (`ON DUPLICATE KEY UPDATE`).
- See `/docs/FIREBASE_BACKUP_AND_ROLLBACK.md` for Firestore export and rollback commands.

## 5. Admin Rollback for Homepage CMS
Every homepage save/publish creates a numbered immutable snapshot in `homepage_content`. Inside `/#/admin` -> **Homepage CMS**, open **Version History**, select any previous snapshot, and click **Restore as Draft** or **Publish Live**.
