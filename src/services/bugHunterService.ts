import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  where,
  DocumentSnapshot,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { handleFirestoreError, OperationType } from './firebaseService';
import { authService } from './authService';
import { getBackendBaseUrl } from './apiConfig';
import { getCurrentWeekKey, getTodayDateKey } from '../data/gameData';
import {
  BUG_HUNTER_CATEGORY_META,
  getBugHunterChallengeById,
} from '../data/bugHunterData';
import { evaluateBugHunterSubmission } from '../utils/bugHunterScoring';
import {
  BugHunterCategory,
  BugHunterCategoryProgress,
  BugHunterHistoryEntry,
  BugHunterLeaderboardEntry,
  BugHunterProfile,
  BugHunterRewardResult,
  BugHunterSubmissionPayload,
} from '../types/bugHunter';

const LOCAL_KEYS = {
  PROFILE: 'codevaible_bughunter_profile',
  HISTORY: 'codevaible_bughunter_history',
};

function createEmptyCategoryProgress(): Record<BugHunterCategory, BugHunterCategoryProgress> {
  return {
    html: { unlockedLevel: 1, completedChallengeIds: [], completedLevels: [] },
    css: { unlockedLevel: 1, completedChallengeIds: [], completedLevels: [] },
    javascript: { unlockedLevel: 1, completedChallengeIds: [], completedLevels: [] },
    mixed: { unlockedLevel: 1, completedChallengeIds: [], completedLevels: [] },
  };
}

function getDefaultBugHunterProfile(
  userId = 'usr_guest',
  displayName = 'Learner'
): BugHunterProfile {
  return {
    userId,
    displayName,
    xp: 0,
    coins: 0,
    level: 1,
    bestScore: 0,
    totalCorrectSubmissions: 0,
    totalIncorrectSubmissions: 0,
    completedChallengeIds: [],
    claimedCoinChallengeIds: [],
    completedDailyDates: [],
    earnedBadges: [],
    categoryProgress: createEmptyCategoryProgress(),
    dailyXp: 0,
    dailyDateKey: getTodayDateKey(),
    weeklyXp: 0,
    weekKey: getCurrentWeekKey(),
    updatedAt: Date.now(),
  };
}

function getActiveUid(): string | null {
  return auth.currentUser?.uid || null;
}

function normalizeProfile(raw: Partial<BugHunterProfile>, uid: string, name: string): BugHunterProfile {
  const today = getTodayDateKey();
  const week = getCurrentWeekKey();
  const base = getDefaultBugHunterProfile(uid, name);
  const catProg = raw.categoryProgress || createEmptyCategoryProgress();

  return {
    ...base,
    ...raw,
    userId: uid,
    displayName: (name || raw.displayName || 'Learner').slice(0, 100),
    categoryProgress: {
      html: catProg.html || base.categoryProgress.html,
      css: catProg.css || base.categoryProgress.css,
      javascript: catProg.javascript || base.categoryProgress.javascript,
      mixed: catProg.mixed || base.categoryProgress.mixed,
    },
    dailyXp: raw.dailyDateKey === today ? Number(raw.dailyXp || 0) : 0,
    dailyDateKey: today,
    weeklyXp: raw.weekKey === week ? Number(raw.weeklyXp || 0) : 0,
    weekKey: week,
  };
}

export const bugHunterService = {
  getLocalProfile(): BugHunterProfile {
    const appUser = authService.getCurrentUser();
    const uid = getActiveUid() || appUser.id || 'usr_guest';
    const name = auth.currentUser?.displayName || appUser.name || 'Learner';
    try {
      const raw = localStorage.getItem(LOCAL_KEYS.PROFILE);
      if (raw) {
        const parsed = JSON.parse(raw) as BugHunterProfile;
        if (parsed.userId === uid) {
          return normalizeProfile(parsed, uid, name);
        }
      }
    } catch {
      // ignore storage errors
    }
    const fresh = getDefaultBugHunterProfile(uid, name);
    this.saveLocalProfile(fresh);
    return fresh;
  },

  saveLocalProfile(profile: BugHunterProfile): void {
    try {
      localStorage.setItem(LOCAL_KEYS.PROFILE, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  },

  getLocalHistory(): BugHunterHistoryEntry[] {
    try {
      const raw = localStorage.getItem(LOCAL_KEYS.HISTORY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  },

  saveLocalHistory(entries: BugHunterHistoryEntry[]): void {
    try {
      localStorage.setItem(LOCAL_KEYS.HISTORY, JSON.stringify(entries.slice(0, 50)));
    } catch {
      // ignore storage errors
    }
  },

  async loadProfile(): Promise<BugHunterProfile> {
    const local = this.getLocalProfile();
    const firebaseUid = getActiveUid();
    if (!firebaseUid) return local;

    try {
      const snap = await getDoc(doc(db, 'bugHunterProfiles', firebaseUid));
      if (snap.exists()) {
        const cloud = snap.data() as BugHunterProfile;
        const normalized = normalizeProfile(
          cloud,
          firebaseUid,
          auth.currentUser?.displayName || local.displayName
        );
        this.saveLocalProfile(normalized);
        return normalized;
      } else {
        const initial = getDefaultBugHunterProfile(
          firebaseUid,
          auth.currentUser?.displayName || local.displayName || 'Learner'
        );
        await setDoc(doc(db, 'bugHunterProfiles', firebaseUid), initial);
        this.saveLocalProfile(initial);
        return initial;
      }
    } catch (err) {
      console.warn('Bug Hunter profile load fallback to local:', err);
      return local;
    }
  },

  async loadHistory(): Promise<BugHunterHistoryEntry[]> {
    const firebaseUid = getActiveUid();
    if (!firebaseUid) return this.getLocalHistory();

    try {
      const q = query(
        collection(db, 'bugHunterHistory'),
        where('ownerId', '==', firebaseUid),
        orderBy('playedAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      const list: BugHunterHistoryEntry[] = [];
      snap.forEach((d) => list.push(d.data() as BugHunterHistoryEntry));
      if (list.length > 0) {
        this.saveLocalHistory(list);
        return list;
      }
    } catch (err) {
      console.warn('Bug Hunter history query fallback to local:', err);
    }
    return this.getLocalHistory();
  },

  async hasCompletedDaily(dateKey: string = getTodayDateKey()): Promise<boolean> {
    const profile = this.getLocalProfile();
    if (profile.completedDailyDates.includes(dateKey)) return true;

    const firebaseUid = getActiveUid();
    if (!firebaseUid) return false;
    try {
      const claimId = `${firebaseUid}_${dateKey}`;
      const snap = await getDoc(doc(db, 'bugHunterDailyClaims', claimId));
      return snap.exists();
    } catch {
      return false;
    }
  },

  async submitSolution(
    payload: BugHunterSubmissionPayload
  ): Promise<{ reward: BugHunterRewardResult; updatedProfile: BugHunterProfile }> {
    const profile = await this.loadProfile();
    const firebaseUid = getActiveUid();
    const challenge = getBugHunterChallengeById(payload.challengeId);
    if (!challenge) {
      return {
        reward: {
          valid: false,
          passed: false,
          xpAwarded: 0,
          coinsAwarded: 0,
          score: 0,
          accuracy: 0,
          speedBonusXp: 0,
          accuracyBonusXp: 0,
          newlyEarnedBadges: [],
          duplicateCoinBlocked: false,
          duplicateDailyBlocked: false,
          validatedByBackend: false,
          message: 'Unknown challenge.',
        },
        updatedProfile: profile,
      };
    }

    let reward: BugHunterRewardResult | null = null;

    // 1. Validate via backend API endpoint
    try {
      const endpoint = `${getBackendBaseUrl()}/api/bug-hunter/validate-submission`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: firebaseUid || profile.userId,
          ...payload,
          clientCompletedChallengeIds: profile.completedChallengeIds,
          clientClaimedCoinChallengeIds: profile.claimedCoinChallengeIds,
          clientCompletedDailyDates: profile.completedDailyDates,
          clientEarnedBadges: profile.earnedBadges,
        }),
      });
      if (resp.ok || resp.status === 400) {
        reward = (await resp.json()) as BugHunterRewardResult;
      }
    } catch {
      // Offline/static fallback handled below
    }

    if (!reward) {
      reward = evaluateBugHunterSubmission({
        challenge,
        mode: payload.mode,
        isDaily: payload.isDaily,
        dailyDateKey: payload.dailyDateKey,
        code: payload.code,
        sandboxResult: payload.sandboxResult,
        hintsUsed: payload.hintsUsed,
        wrongAttempts: payload.wrongAttempts,
        heartsRemaining: payload.heartsRemaining,
        durationSeconds: payload.durationSeconds,
        completedChallengeIds: profile.completedChallengeIds,
        claimedCoinChallengeIds: profile.claimedCoinChallengeIds,
        completedDailyDates: profile.completedDailyDates,
        earnedBadges: profile.earnedBadges,
        validatedByBackend: false,
      });
    }

    if (!reward.valid) {
      return { reward, updatedProfile: profile };
    }

    const todayKey = getTodayDateKey();
    const weekKey = getCurrentWeekKey();
    const cat = challenge.category;
    const prevCatProg = profile.categoryProgress[cat];
    const maxLevels = BUG_HUNTER_CATEGORY_META[cat].totalLevels;

    const updatedCatChallenges = Array.from(
      new Set([...prevCatProg.completedChallengeIds, challenge.id])
    );
    const updatedCatLevels = Array.from(
      new Set([...prevCatProg.completedLevels, challenge.levelNumber])
    ).sort((a, b) => a - b);
    const nextCatUnlocked = Math.min(
      maxLevels,
      Math.max(prevCatProg.unlockedLevel, challenge.levelNumber + 1)
    );

    const newXp = profile.xp + reward.xpAwarded;
    const newCoins = profile.coins + reward.coinsAwarded;
    const newLevel = Math.max(1, Math.floor(newXp / 150) + 1);
    const nextDailyXp = (profile.dailyDateKey === todayKey ? profile.dailyXp : 0) + reward.xpAwarded;
    const nextWeeklyXp = (profile.weekKey === weekKey ? profile.weeklyXp : 0) + reward.xpAwarded;

    const updatedClaimedCoins =
      reward.coinsAwarded > 0 && !payload.isDaily
        ? Array.from(new Set([...profile.claimedCoinChallengeIds, challenge.id]))
        : profile.claimedCoinChallengeIds;

    const updatedDailyDates =
      payload.isDaily && payload.mode === 'challenge'
        ? Array.from(new Set([...profile.completedDailyDates, payload.dailyDateKey || todayKey]))
        : profile.completedDailyDates;

    const updatedProfile: BugHunterProfile = {
      ...profile,
      xp: newXp,
      coins: newCoins,
      level: newLevel,
      bestScore: Math.max(profile.bestScore, reward.score),
      totalCorrectSubmissions: profile.totalCorrectSubmissions + 1,
      totalIncorrectSubmissions: profile.totalIncorrectSubmissions + Math.max(0, payload.wrongAttempts),
      completedChallengeIds: Array.from(new Set([...profile.completedChallengeIds, challenge.id])),
      claimedCoinChallengeIds: updatedClaimedCoins,
      completedDailyDates: updatedDailyDates,
      earnedBadges: Array.from(new Set([...profile.earnedBadges, ...reward.newlyEarnedBadges])),
      categoryProgress: {
        ...profile.categoryProgress,
        [cat]: {
          unlockedLevel: nextCatUnlocked,
          completedChallengeIds: updatedCatChallenges,
          completedLevels: updatedCatLevels,
        },
      },
      dailyXp: nextDailyXp,
      dailyDateKey: todayKey,
      weeklyXp: nextWeeklyXp,
      weekKey,
      updatedAt: Date.now(),
    };

    this.saveLocalProfile(updatedProfile);

    if (reward.xpAwarded > 0) {
      authService.addXP(reward.xpAwarded, `Bug Hunter: ${challenge.title}`);
    }

    const historyEntry: BugHunterHistoryEntry = {
      id: `bh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: firebaseUid || updatedProfile.userId,
      challengeId: challenge.id,
      challengeTitle: challenge.title,
      category: challenge.category,
      levelNumber: challenge.levelNumber,
      mode: payload.mode,
      isDaily: payload.isDaily,
      ...(payload.dailyDateKey ? { dailyDateKey: payload.dailyDateKey } : {}),
      passed: true,
      score: reward.score,
      xpEarned: reward.xpAwarded,
      coinsEarned: reward.coinsAwarded,
      hintsUsed: payload.hintsUsed,
      wrongAttempts: payload.wrongAttempts,
      durationSeconds: payload.durationSeconds,
      testsPassed: payload.sandboxResult.passedCount,
      testsTotal: payload.sandboxResult.totalCount,
      playedAt: Date.now(),
    };

    this.saveLocalHistory([historyEntry, ...this.getLocalHistory()]);

    if (firebaseUid) {
      try {
        await setDoc(doc(db, 'bugHunterProfiles', firebaseUid), updatedProfile, { merge: true });
        await setDoc(doc(db, 'bugHunterHistory', historyEntry.id), historyEntry);

        if (payload.isDaily && payload.mode === 'challenge' && !reward.duplicateDailyBlocked) {
          const dk = payload.dailyDateKey || todayKey;
          const claimId = `${firebaseUid}_${dk}`;
          await setDoc(doc(db, 'bugHunterDailyClaims', claimId), {
            id: claimId,
            ownerId: firebaseUid,
            dateKey: dk,
            challengeId: challenge.id,
            xpAwarded: reward.xpAwarded,
            coinsAwarded: reward.coinsAwarded,
            completedAt: Date.now(),
          });
        }

        if (payload.mode === 'challenge') {
          const totalSubs = updatedProfile.totalCorrectSubmissions + updatedProfile.totalIncorrectSubmissions;
          const overallAcc =
            totalSubs > 0
              ? Math.round((updatedProfile.totalCorrectSubmissions / totalSubs) * 100)
              : reward.accuracy;

          const lbEntry: BugHunterLeaderboardEntry = {
            userId: firebaseUid,
            displayName: (auth.currentUser?.displayName || updatedProfile.displayName || 'Student').slice(0, 100),
            xp: updatedProfile.xp,
            dailyXp: updatedProfile.dailyXp,
            dailyDateKey: todayKey,
            weeklyXp: updatedProfile.weeklyXp,
            weekKey,
            bestScore: updatedProfile.bestScore,
            solvedCount: updatedProfile.completedChallengeIds.length,
            accuracy: Math.min(100, Math.max(0, overallAcc)),
            updatedAt: Date.now(),
          };
          await setDoc(doc(db, 'bugHunterLeaderboard', firebaseUid), lbEntry, { merge: true });
        }
      } catch (err) {
        console.warn('Bug Hunter Firestore persistence warning:', err);
      }
    }

    return { reward, updatedProfile };
  },

  async recordFailedAttempt(params: {
    challengeId: string;
    mode: 'practice' | 'challenge';
    isDaily: boolean;
    dailyDateKey?: string;
    hintsUsed: number;
    wrongAttempts: number;
    durationSeconds: number;
    testsPassed: number;
    testsTotal: number;
    gameOver?: boolean;
  }): Promise<BugHunterProfile> {
    const profile = await this.loadProfile();
    const firebaseUid = getActiveUid();
    const challenge = getBugHunterChallengeById(params.challengeId);
    if (!challenge) return profile;

    const updated: BugHunterProfile = {
      ...profile,
      totalIncorrectSubmissions: profile.totalIncorrectSubmissions + (params.gameOver ? 0 : 1),
      updatedAt: Date.now(),
    };
    this.saveLocalProfile(updated);

    if (params.gameOver) {
      const entry: BugHunterHistoryEntry = {
        id: `bh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId: firebaseUid || updated.userId,
        challengeId: challenge.id,
        challengeTitle: challenge.title,
        category: challenge.category,
        levelNumber: challenge.levelNumber,
        mode: params.mode,
        isDaily: params.isDaily,
        ...(params.dailyDateKey ? { dailyDateKey: params.dailyDateKey } : {}),
        passed: false,
        score: 0,
        xpEarned: 0,
        coinsEarned: 0,
        hintsUsed: params.hintsUsed,
        wrongAttempts: params.wrongAttempts,
        durationSeconds: params.durationSeconds,
        testsPassed: params.testsPassed,
        testsTotal: params.testsTotal,
        playedAt: Date.now(),
      };
      this.saveLocalHistory([entry, ...this.getLocalHistory()]);

      if (firebaseUid) {
        try {
          await setDoc(doc(db, 'bugHunterProfiles', firebaseUid), updated, { merge: true });
          await setDoc(doc(db, 'bugHunterHistory', entry.id), entry);
        } catch (err) {
          console.warn('Bug Hunter Game Over history write warning:', err);
        }
      }
    } else if (firebaseUid) {
      try {
        await setDoc(doc(db, 'bugHunterProfiles', firebaseUid), updated, { merge: true });
      } catch {
        // ignore increment failure
      }
    }

    return updated;
  },

  async fetchLeaderboard(options: {
    timeframe: 'daily' | 'weekly' | 'all';
    pageSize?: number;
    cursor?: DocumentSnapshot | null;
  }): Promise<{
    entries: BugHunterLeaderboardEntry[];
    ownEntry: BugHunterLeaderboardEntry | null;
    ownRank: number | null;
    lastDoc: DocumentSnapshot | null;
    hasMore: boolean;
    error?: string;
  }> {
    const pageSize = options.pageSize || 20;
    const todayKey = getTodayDateKey();
    const weekKey = getCurrentWeekKey();
    const firebaseUid = getActiveUid();

    try {
      const colRef = collection(db, 'bugHunterLeaderboard');
      const constraints: any[] =
        options.timeframe === 'daily'
          ? [where('dailyDateKey', '==', todayKey), orderBy('dailyXp', 'desc')]
          : options.timeframe === 'weekly'
          ? [where('weekKey', '==', weekKey), orderBy('weeklyXp', 'desc')]
          : [orderBy('xp', 'desc')];

      if (options.cursor) {
        constraints.push(startAfter(options.cursor));
      }
      constraints.push(limit(pageSize));

      const snap = await getDocs(query(colRef, ...constraints));
      const entries: BugHunterLeaderboardEntry[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        entries.push({
          userId: String(raw.userId || d.id),
          displayName: String(raw.displayName || 'Student'),
          xp: Number(raw.xp || 0),
          dailyXp: Number(raw.dailyXp || 0),
          dailyDateKey: String(raw.dailyDateKey || todayKey),
          weeklyXp: Number(raw.weeklyXp || 0),
          weekKey: String(raw.weekKey || weekKey),
          bestScore: Number(raw.bestScore || 0),
          solvedCount: Number(raw.solvedCount || 0),
          accuracy: Number(raw.accuracy || 0),
          updatedAt: Number(raw.updatedAt || 0),
        });
      });

      let ownEntry: BugHunterLeaderboardEntry | null = null;
      let ownRank: number | null = null;
      if (firebaseUid) {
        const idx = entries.findIndex((e) => e.userId === firebaseUid);
        if (idx !== -1) {
          ownEntry = entries[idx];
          ownRank = idx + 1;
        } else {
          try {
            const ownSnap = await getDoc(doc(db, 'bugHunterLeaderboard', firebaseUid));
            if (ownSnap.exists()) {
              const raw = ownSnap.data();
              ownEntry = {
                userId: firebaseUid,
                displayName: String(raw.displayName || 'Student'),
                xp: Number(raw.xp || 0),
                dailyXp: raw.dailyDateKey === todayKey ? Number(raw.dailyXp || 0) : 0,
                dailyDateKey: todayKey,
                weeklyXp: raw.weekKey === weekKey ? Number(raw.weeklyXp || 0) : 0,
                weekKey,
                bestScore: Number(raw.bestScore || 0),
                solvedCount: Number(raw.solvedCount || 0),
                accuracy: Number(raw.accuracy || 0),
                updatedAt: Number(raw.updatedAt || 0),
              };
            }
          } catch {
            // ignore own rank lookup error
          }
        }
      }

      const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      return {
        entries,
        ownEntry,
        ownRank,
        lastDoc,
        hasMore: snap.docs.length === pageSize,
      };
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'bugHunterLeaderboard');
      } catch {
        // logged via handleFirestoreError
      }
      return {
        entries: [],
        ownEntry: null,
        ownRank: null,
        lastDoc: null,
        hasMore: false,
        error: err?.message || 'Unable to load Bug Hunter leaderboard.',
      };
    }
  },
};
