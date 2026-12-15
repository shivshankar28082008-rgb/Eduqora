import fs from 'fs';
import path from 'path';
import { executeMutation, executeQuery, getDatabaseStatus } from '../config/database';
import { cmsRepository } from '../services/cmsRepository';
import { readLocalPreviewStore, writeLocalPreviewStore } from '../services/localPreviewStore';
import type { RowDataPacket } from 'mysql2/promise';

export interface FirestoreMigrationPayload {
  users?: Array<Record<string, any>>;
  projects?: Array<Record<string, any>>;
  gameProfiles?: Array<Record<string, any>>;
  gameHistory?: Array<Record<string, any>>;
}

export interface MigrationReport {
  mode: 'mysql' | 'local-preview-store';
  nonDestructive: true;
  processed: {
    users: number;
    projects: number;
    gameProfiles: number;
    gameHistory: number;
  };
  verifiedCounts: {
    usersInDb: number;
    projectsInDb: number;
    gameProfilesInDb: number;
    gameHistoryInDb: number;
  };
  warnings: string[];
}

function toSafeTimestamp(val: unknown): Date {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return new Date(val > 1e12 ? val : val * 1000);
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export async function runNonDestructiveFirestoreMigration(
  snapshot: FirestoreMigrationPayload
): Promise<MigrationReport> {
  const warnings: string[] = [];
  const dbStatus = getDatabaseStatus();
  const usingMysql = dbStatus.configured && dbStatus.connected;

  let usersProcessed = 0;
  let projectsProcessed = 0;
  let profilesProcessed = 0;
  let historyProcessed = 0;

  // 1. Migrate Users (preserving Firebase UID & profile stats)
  for (const rawUser of snapshot.users || []) {
    const uid = String(rawUser.id || rawUser.uid || '').trim();
    const email = String(rawUser.email || '').trim().toLowerCase();
    if (!uid || !email) {
      warnings.push(`Skipped user record missing id/email: ${uid || 'unknown'}`);
      continue;
    }
    await cmsRepository.syncStudentProfile({
      id: uid,
      firebaseUid: uid,
      name: String(rawUser.name || rawUser.displayName || email.split('@')[0] || 'Student'),
      email,
      avatar: typeof rawUser.avatar === 'string' ? rawUser.avatar : null,
      xp: Number(rawUser.xp || 0),
      coins: Number(rawUser.coins || 0),
      level: Number(rawUser.level || 1),
      streak: Number(rawUser.streak || 0),
      lastActiveDate: typeof rawUser.lastActiveDate === 'string' ? rawUser.lastActiveDate : null,
    });
    usersProcessed++;
  }

  // 2. Migrate Projects
  for (const rawProj of snapshot.projects || []) {
    const id = String(rawProj.id || '').trim();
    const title = String(rawProj.title || 'Migrated Project').trim();
    const ownerId = String(rawProj.ownerId || rawProj.userId || '').trim() || null;
    if (!id) {
      warnings.push('Skipped project missing id.');
      continue;
    }
    await cmsRepository.syncStudentProject({
      id,
      userId: ownerId,
      title,
      description: String(rawProj.description || ''),
      language: String(rawProj.language || 'html'),
      files: Array.isArray(rawProj.files) ? rawProj.files : [],
    });
    projectsProcessed++;
  }

  // 3. Migrate Game Profiles
  for (const rawGp of snapshot.gameProfiles || []) {
    const userId = String(rawGp.userId || rawGp.id || '').trim();
    if (!userId) continue;

    if (usingMysql) {
      await executeMutation(
        `INSERT INTO game_profiles (user_id, display_name, xp, coins, level, hearts, max_hearts, unlocked_level, completed_levels_json, claimed_coin_levels_json, completed_daily_dates_json, earned_badges_json, games_played, games_won, weekly_xp, week_key, best_score)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           display_name = VALUES(display_name),
           xp = GREATEST(xp, VALUES(xp)),
           coins = GREATEST(coins, VALUES(coins)),
           level = GREATEST(level, VALUES(level)),
           unlocked_level = GREATEST(unlocked_level, VALUES(unlocked_level)),
           games_played = GREATEST(games_played, VALUES(games_played)),
           games_won = GREATEST(games_won, VALUES(games_won)),
           best_score = GREATEST(best_score, VALUES(best_score))`,
        [
          userId,
          String(rawGp.displayName || 'Student').slice(0, 120),
          Math.max(0, Math.floor(Number(rawGp.xp || 0))),
          Math.max(0, Math.floor(Number(rawGp.coins || 0))),
          Math.max(1, Math.floor(Number(rawGp.level || 1))),
          Math.max(0, Math.min(3, Math.floor(Number(rawGp.hearts ?? 3)))),
          3,
          Math.max(1, Math.floor(Number(rawGp.unlockedLevel || 1))),
          JSON.stringify(Array.isArray(rawGp.completedLevels) ? rawGp.completedLevels : []),
          JSON.stringify(Array.isArray(rawGp.claimedCoinLevels) ? rawGp.claimedCoinLevels : []),
          JSON.stringify(Array.isArray(rawGp.completedDailyDates) ? rawGp.completedDailyDates : []),
          JSON.stringify(Array.isArray(rawGp.earnedBadges) ? rawGp.earnedBadges : []),
          Math.max(0, Math.floor(Number(rawGp.gamesPlayed || 0))),
          Math.max(0, Math.floor(Number(rawGp.gamesWon || 0))),
          Math.max(0, Math.floor(Number(rawGp.weeklyXp || 0))),
          String(rawGp.weekKey || ''),
          Math.max(0, Math.floor(Number(rawGp.bestScore || 0))),
        ]
      ).catch((err: any) => {
        warnings.push(`Game profile ${userId}: ${err?.message || 'skipped (missing user row)'}`);
      });
    } else {
      const store = readLocalPreviewStore();
      const idx = store.gameProfiles.findIndex((g) => g.userId === userId);
      const next = {
        userId,
        displayName: String(rawGp.displayName || 'Student'),
        xp: Number(rawGp.xp || 0),
        coins: Number(rawGp.coins || 0),
        level: Number(rawGp.level || 1),
        unlockedLevel: Number(rawGp.unlockedLevel || 1),
        gamesPlayed: Number(rawGp.gamesPlayed || 0),
        gamesWon: Number(rawGp.gamesWon || 0),
        weeklyXp: Number(rawGp.weeklyXp || 0),
        weekKey: String(rawGp.weekKey || ''),
        bestScore: Number(rawGp.bestScore || 0),
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) store.gameProfiles[idx] = next;
      else store.gameProfiles.push(next);
      writeLocalPreviewStore(store);
    }
    profilesProcessed++;
  }

  // 4. Migrate Game History
  for (const rawHist of snapshot.gameHistory || []) {
    const id = String(rawHist.id || '').trim();
    const userId = String(rawHist.ownerId || rawHist.userId || '').trim();
    if (!id || !userId) continue;

    if (usingMysql) {
      await executeMutation(
        `INSERT INTO game_history (id, user_id, game_id, game_title, mode, source_type, level_number, daily_date_key, score, xp_earned, coins_earned, accuracy, mistakes, duration_seconds, won, played_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE score = GREATEST(score, VALUES(score))`,
        [
          id,
          userId,
          String(rawHist.gameId || 'unknown'),
          rawHist.gameTitle ? String(rawHist.gameTitle) : null,
          String(rawHist.mode || 'practice'),
          String(rawHist.sourceType || 'level'),
          rawHist.levelNumber ? Number(rawHist.levelNumber) : null,
          rawHist.dailyDateKey ? String(rawHist.dailyDateKey) : null,
          Number(rawHist.score || 0),
          Number(rawHist.xpEarned || 0),
          Number(rawHist.coinsEarned || 0),
          Number(rawHist.accuracy ?? 100),
          Number(rawHist.mistakes || 0),
          Number(rawHist.durationSeconds || 0),
          rawHist.won ? 1 : 0,
          toSafeTimestamp(rawHist.playedAt),
        ]
      ).catch((err: any) => {
        warnings.push(`Game history ${id}: ${err?.message || 'skipped'}`);
      });
    }
    historyProcessed++;
  }

  // 5. Verify final record counts
  if (usingMysql) {
    const [uRows] = await executeQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users');
    const [pRows] = await executeQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM projects');
    const [gpRows] = await executeQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM game_profiles');
    const [ghRows] = await executeQuery<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM game_history');

    return {
      mode: 'mysql',
      nonDestructive: true,
      processed: {
        users: usersProcessed,
        projects: projectsProcessed,
        gameProfiles: profilesProcessed,
        gameHistory: historyProcessed,
      },
      verifiedCounts: {
        usersInDb: Number(uRows?.cnt || 0),
        projectsInDb: Number(pRows?.cnt || 0),
        gameProfilesInDb: Number(gpRows?.cnt || 0),
        gameHistoryInDb: Number(ghRows?.cnt || 0),
      },
      warnings,
    };
  }

  const store = readLocalPreviewStore();
  return {
    mode: 'local-preview-store',
    nonDestructive: true,
    processed: {
      users: usersProcessed,
      projects: projectsProcessed,
      gameProfiles: profilesProcessed,
      gameHistory: historyProcessed,
    },
    verifiedCounts: {
      usersInDb: store.students.length,
      projectsInDb: store.projects.length,
      gameProfilesInDb: store.gameProfiles.length,
      gameHistoryInDb: historyProcessed,
    },
    warnings,
  };
}

export function loadSnapshotFromDiskIfPresent(relativeFilePath: string): FirestoreMigrationPayload | null {
  const safeResolved = path.resolve(process.cwd(), relativeFilePath);
  if (!safeResolved.startsWith(process.cwd())) {
    throw new Error('Invalid snapshot file path.');
  }
  if (!fs.existsSync(safeResolved)) {
    return null;
  }
  const raw = fs.readFileSync(safeResolved, 'utf-8');
  return JSON.parse(raw) as FirestoreMigrationPayload;
}
