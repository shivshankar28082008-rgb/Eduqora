import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  orderBy,
  limit,
  where,
  startAfter,
  DocumentSnapshot,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { handleFirestoreError, OperationType } from './firebaseService';
import { authService } from './authService';
import { getBackendBaseUrl } from './apiConfig';
import {
  GAME_LEVELS,
  REWARD_CONFIG,
  getCurrentWeekKey,
  getDailyChallengeForDate,
  getTodayDateKey,
} from '../data/gameData';
import { parseHtmlIntoFragments, validateFragmentArrangement } from '../utils/htmlGameEngine';
import {
  GameHistoryEntry,
  GameSubmissionPayload,
  GameSubmissionRewardResult,
  LeaderboardEntry,
  UserGameProfile,
} from '../types/game';

const LOCAL_KEYS = {
  PROFILE: 'codevaible_game_profile',
  HISTORY: 'codevaible_game_history',
  ARCADE_PROGRESS: 'codevaible_arcade_progress',
};

export interface ArcadeGameProgressMap {
  [gameId: string]: {
    completedLevelIds: string[];
    bestScore: number;
    lastPlayedAt: number;
  };
}

function getDefaultGameProfile(userId = 'usr_guest', displayName = 'Guest Learner'): UserGameProfile {
  return {
    userId,
    displayName,
    xp: 0,
    coins: 0,
    level: 1,
    hearts: REWARD_CONFIG.maxHeartsChallengeMode,
    maxHearts: REWARD_CONFIG.maxHeartsChallengeMode,
    unlockedLevel: 1,
    completedLevels: [],
    claimedCoinLevels: [],
    completedDailyDates: [],
    earnedBadges: [],
    gamesPlayed: 0,
    gamesWon: 0,
    totalAccuracySum: 0,
    weeklyXp: 0,
    weekKey: getCurrentWeekKey(),
    bestScore: 0,
    updatedAt: Date.now(),
  };
}

function getActiveFirebaseUid(): string | null {
  return auth.currentUser?.uid || null;
}

function isVerifiedFirebaseSession(): boolean {
  const u = auth.currentUser;
  if (!u) return false;
  return Boolean(
    u.emailVerified ||
      (Array.isArray(u.providerData) &&
        u.providerData.some((p) => p.providerId === 'google.com'))
  );
}

export const gameService = {
  getLocalGameProfile(): UserGameProfile {
    const appUser = authService.getCurrentUser();
    const uid = getActiveFirebaseUid() || appUser.id || 'usr_guest';
    const name = appUser.name || 'Learner';
    try {
      const raw = localStorage.getItem(LOCAL_KEYS.PROFILE);
      if (raw) {
        const parsed = JSON.parse(raw) as UserGameProfile;
        // Reset weekly XP if ISO week rolled over
        const currentWeek = getCurrentWeekKey();
        if (parsed.userId === uid) {
          return {
            ...parsed,
            displayName: name,
            weeklyXp: parsed.weekKey === currentWeek ? parsed.weeklyXp : 0,
            weekKey: currentWeek,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    const fresh = getDefaultGameProfile(uid, name);
    this.saveLocalGameProfile(fresh);
    return fresh;
  },

  saveLocalGameProfile(profile: UserGameProfile): void {
    try {
      localStorage.setItem(LOCAL_KEYS.PROFILE, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  },

  getLocalHistory(): GameHistoryEntry[] {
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

  saveLocalHistory(entries: GameHistoryEntry[]): void {
    try {
      localStorage.setItem(LOCAL_KEYS.HISTORY, JSON.stringify(entries.slice(0, 40)));
    } catch {
      // ignore storage errors
    }
  },

  /**
   * Loads game profile & history from Firestore when Firebase Auth user is active.
   */
  async loadProfile(): Promise<UserGameProfile> {
    const local = this.getLocalGameProfile();
    const firebaseUid = getActiveFirebaseUid();
    if (!firebaseUid) return local;

    try {
      const snap = await getDoc(doc(db, 'gameProfiles', firebaseUid));
      if (snap.exists()) {
        const cloud = snap.data() as UserGameProfile;
        const currentWeek = getCurrentWeekKey();
        const normalized: UserGameProfile = {
          ...getDefaultGameProfile(firebaseUid, auth.currentUser?.displayName || local.displayName),
          ...cloud,
          userId: firebaseUid,
          displayName: auth.currentUser?.displayName || cloud.displayName || local.displayName,
          weeklyXp: cloud.weekKey === currentWeek ? cloud.weeklyXp || 0 : 0,
          weekKey: currentWeek,
        };
        this.saveLocalGameProfile(normalized);
        return normalized;
      } else {
        const initial = getDefaultGameProfile(
          firebaseUid,
          auth.currentUser?.displayName || local.displayName || 'Coder'
        );
        await setDoc(doc(db, 'gameProfiles', firebaseUid), initial);
        this.saveLocalGameProfile(initial);
        return initial;
      }
    } catch (err) {
      console.warn('Firestore gameProfile load fallback to local:', err);
      return local;
    }
  },

  async loadHistory(): Promise<GameHistoryEntry[]> {
    const firebaseUid = getActiveFirebaseUid();
    if (!firebaseUid) {
      return this.getLocalHistory();
    }

    try {
      const q = query(
        collection(db, 'gameHistory'),
        where('ownerId', '==', firebaseUid),
        orderBy('playedAt', 'desc'),
        limit(25)
      );
      const snap = await getDocs(q);
      const list: GameHistoryEntry[] = [];
      snap.forEach((d) => list.push(d.data() as GameHistoryEntry));
      if (list.length > 0) {
        this.saveLocalHistory(list);
        return list;
      }
    } catch (err) {
      console.warn('Firestore gameHistory query fallback to local:', err);
    }
    return this.getLocalHistory();
  },

  /**
   * Checks whether today's Daily Challenge has already been completed in Firestore or local cache.
   */
  async hasCompletedDailyChallenge(dateKey: string = getTodayDateKey()): Promise<boolean> {
    const profile = this.getLocalGameProfile();
    if (profile.completedDailyDates.includes(dateKey)) return true;

    const firebaseUid = getActiveFirebaseUid();
    if (!firebaseUid) return false;

    try {
      const claimId = `${firebaseUid}_${dateKey}`;
      const snap = await getDoc(doc(db, 'dailyChallenges', claimId));
      return snap.exists();
    } catch {
      return false;
    }
  },

  /**
   * Validates round submission against backend API (with deterministic local fallback if static hosting)
   * and persists progress + leaderboard updates to Firestore respecting security rules.
   */
  async submitGameResult(
    payload: GameSubmissionPayload
  ): Promise<{ reward: GameSubmissionRewardResult; updatedProfile: UserGameProfile }> {
    const profile = await this.loadProfile();
    const firebaseUid = getActiveFirebaseUid();
    const currentStreak = authService.getCurrentUser().streak || 0;

    let reward: GameSubmissionRewardResult | null = null;

    // 1. Try trusted backend validation endpoint first
    try {
      const endpoint = `${getBackendBaseUrl()}/api/games/validate-submission`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: firebaseUid || profile.userId,
          ...payload,
          currentStreak,
          clientClaimedCoinLevels: profile.claimedCoinLevels,
          clientCompletedDailyDates: profile.completedDailyDates,
          clientEarnedBadges: profile.earnedBadges,
          clientCompletedLevels: profile.completedLevels,
          clientGamesPlayed: profile.gamesPlayed,
        }),
      });
      if (resp.ok) {
        reward = (await resp.json()) as GameSubmissionRewardResult;
      } else if (resp.status === 400) {
        const errBody = await resp.json().catch(() => ({ message: 'Submission rejected.' }));
        reward = {
          valid: false,
          won: false,
          xpAwarded: 0,
          coinsAwarded: 0,
          score: 0,
          accuracy: 0,
          speedBonusXp: 0,
          accuracyBonusXp: 0,
          newlyEarnedBadges: [],
          duplicateCoinBlocked: false,
          duplicateDailyBlocked: false,
          validatedByBackend: true,
          message: errBody.message || 'Submission rejected.',
        };
      }
    } catch {
      // Static hosting without Node server falls back to local deterministic validator
    }

    // 2. Local deterministic verification fallback (only if Express server is unreachable)
    if (!reward) {
      let authoritativeHtml = payload.sourceHtml;
      let parSeconds = 40;
      let baseXp = REWARD_CONFIG.challengeBaseXp;
      let baseCoins = REWARD_CONFIG.challengeBaseCoins;

      if (payload.sourceType === 'level' && payload.levelNumber) {
        const lvl = GAME_LEVELS.find((l) => l.levelNumber === payload.levelNumber);
        if (lvl) {
          authoritativeHtml = lvl.starterHtml;
          parSeconds = lvl.parSeconds;
          baseXp = lvl.baseXp;
          baseCoins = lvl.baseCoins;
        }
      } else if (payload.sourceType === 'daily') {
        const daily = getDailyChallengeForDate(payload.dailyDateKey || getTodayDateKey());
        authoritativeHtml = daily.starterHtml;
        parSeconds = 50;
        baseXp = daily.bonusXp;
        baseCoins = daily.bonusCoins;
      }

      const expected = parseHtmlIntoFragments(authoritativeHtml);
      const subFragments = payload.submittedFragmentCodes.map((code, i) => {
        const norm = code.replace(/\s+/g, ' ').trim();
        const match = expected.find((e) => e.normalized === norm);
        return {
          id: `sub-${i}`,
          orderIndex: i,
          code,
          normalized: norm,
          kind: match?.kind || 'text',
          tagName: match?.tagName,
          hint: '',
          balloonColor: '#4f46e5',
          floatDurationSec: 6,
          floatDelaySec: 0,
          xPercent: 50,
        };
      });

      const check = validateFragmentArrangement(subFragments, expected);
      if (!check.valid) {
        return {
          reward: {
            valid: false,
            won: false,
            xpAwarded: 0,
            coinsAwarded: 0,
            score: 0,
            accuracy: check.accuracy,
            speedBonusXp: 0,
            accuracyBonusXp: 0,
            newlyEarnedBadges: [],
            duplicateCoinBlocked: false,
            duplicateDailyBlocked: false,
            validatedByBackend: false,
            message: check.feedbackTitle,
          },
          updatedProfile: profile,
        };
      }

      const totalAttempts = Math.max(1, 1 + payload.mistakes);
      const roundAccuracy = Math.max(25, Math.round((1 / totalAttempts) * 100));
      let xpAwarded = payload.mode === 'practice' ? REWARD_CONFIG.practiceBaseXp : baseXp;
      let coinsAwarded = 0;
      let speedBonusXp = 0;
      let accuracyBonusXp = 0;
      let duplicateCoinBlocked = false;
      let duplicateDailyBlocked = false;

      if (payload.mode === 'challenge') {
        if (payload.durationSeconds <= parSeconds) speedBonusXp = REWARD_CONFIG.speedBonusXp;
        if (payload.mistakes === 0) accuracyBonusXp = REWARD_CONFIG.accuracyPerfectBonusXp;
        else if (payload.mistakes === 1) accuracyBonusXp = REWARD_CONFIG.accuracySingleMistakeBonusXp;

        if (payload.sourceType === 'daily') {
          const dk = payload.dailyDateKey || getTodayDateKey();
          xpAwarded += REWARD_CONFIG.dailyChallengeBonusXp;
          if (profile.completedDailyDates.includes(dk)) {
            duplicateDailyBlocked = true;
            xpAwarded = REWARD_CONFIG.practiceBaseXp;
          } else {
            coinsAwarded = REWARD_CONFIG.dailyChallengeBonusCoins;
          }
        } else if (payload.sourceType === 'level' && payload.levelNumber) {
          if (profile.claimedCoinLevels.includes(payload.levelNumber)) {
            duplicateCoinBlocked = true;
          } else {
            coinsAwarded = baseCoins;
          }
        } else {
          coinsAwarded = REWARD_CONFIG.challengeBaseCoins;
        }
        xpAwarded += speedBonusXp + accuracyBonusXp;
      }

      const baseScore = expected.length * REWARD_CONFIG.scorePerFragmentPopped;
      const score =
        payload.mode === 'challenge'
          ? Math.max(50, baseScore + payload.heartsRemaining * 50 + Math.max(0, 120 - payload.durationSeconds) - payload.mistakes * 30)
          : baseScore;

      const existingBadges = new Set(profile.earnedBadges);
      const completedLvls = new Set(profile.completedLevels);
      if (payload.sourceType === 'level' && payload.levelNumber) completedLvls.add(payload.levelNumber);

      const newlyEarnedBadges: string[] = [];
      const awardBadge = (id: string, cond: boolean) => {
        if (cond && !existingBadges.has(id)) newlyEarnedBadges.push(id);
      };
      awardBadge('first-game', profile.gamesPlayed + 1 >= 1);
      awardBadge('html-beginner', completedLvls.has(1) && completedLvls.has(2) && completedLvls.has(3));
      awardBadge('html-master', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((n) => completedLvls.has(n)));
      awardBadge('perfect-arrangement', payload.mode === 'challenge' && roundAccuracy === 100 && expected.length >= 5);
      awardBadge('no-mistakes', payload.mode === 'challenge' && payload.mistakes === 0 && payload.heartsRemaining === 3);
      awardBadge('speed-coder', payload.mode === 'challenge' && payload.durationSeconds <= 35 && roundAccuracy === 100);
      awardBadge('streak-7', currentStreak >= 7);

      reward = {
        valid: true,
        won: true,
        xpAwarded,
        coinsAwarded,
        score,
        accuracy: roundAccuracy,
        speedBonusXp,
        accuracyBonusXp,
        newlyEarnedBadges,
        duplicateCoinBlocked,
        duplicateDailyBlocked,
        validatedByBackend: false,
        message: 'Verified locally',
      };
    }

    if (!reward.valid) {
      return { reward, updatedProfile: profile };
    }

    // 3. Apply authoritative progression updates
    const currentWeek = getCurrentWeekKey();
    const newXp = profile.xp + reward.xpAwarded;
    const newCoins = profile.coins + reward.coinsAwarded;
    const newLevel = Math.max(1, Math.floor(newXp / 150) + 1);
    const updatedCompletedLevels = Array.from(
      new Set([
        ...profile.completedLevels,
        ...(payload.sourceType === 'level' && payload.levelNumber ? [payload.levelNumber] : []),
      ])
    ).sort((a, b) => a - b);

    const updatedClaimedCoins = Array.from(
      new Set([
        ...profile.claimedCoinLevels,
        ...(payload.sourceType === 'level' && payload.levelNumber && reward.coinsAwarded > 0
          ? [payload.levelNumber]
          : []),
      ])
    ).sort((a, b) => a - b);

    const updatedDailyDates = Array.from(
      new Set([
        ...profile.completedDailyDates,
        ...(payload.sourceType === 'daily' && payload.mode === 'challenge'
          ? [payload.dailyDateKey || getTodayDateKey()]
          : []),
      ])
    );

    const nextUnlocked =
      payload.sourceType === 'level' && payload.levelNumber
        ? Math.min(GAME_LEVELS.length, Math.max(profile.unlockedLevel, payload.levelNumber + 1))
        : profile.unlockedLevel;

    const updatedBadges = Array.from(new Set([...profile.earnedBadges, ...reward.newlyEarnedBadges]));
    const nextWeeklyXp = (profile.weekKey === currentWeek ? profile.weeklyXp : 0) + reward.xpAwarded;

    const updatedProfile: UserGameProfile = {
      ...profile,
      xp: newXp,
      coins: newCoins,
      level: newLevel,
      hearts: REWARD_CONFIG.maxHeartsChallengeMode,
      unlockedLevel: nextUnlocked,
      completedLevels: updatedCompletedLevels,
      claimedCoinLevels: updatedClaimedCoins,
      completedDailyDates: updatedDailyDates,
      earnedBadges: updatedBadges,
      gamesPlayed: profile.gamesPlayed + 1,
      gamesWon: profile.gamesWon + 1,
      totalAccuracySum: profile.totalAccuracySum + reward.accuracy,
      weeklyXp: nextWeeklyXp,
      weekKey: currentWeek,
      bestScore: Math.max(profile.bestScore, reward.score),
      updatedAt: Date.now(),
    };

    this.saveLocalGameProfile(updatedProfile);

    // Sync global Codevaible XP bar cleanly
    if (reward.xpAwarded > 0) {
      authService.addXP(reward.xpAwarded, 'Completed HTML Balloon Challenge');
    }

    // Save history entry
    const historyEntry: GameHistoryEntry = {
      id: `gh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: firebaseUid || updatedProfile.userId,
      gameId: payload.gameId,
      gameTitle:
        payload.sourceType === 'daily'
          ? 'Daily HTML Challenge'
          : payload.sourceType === 'level' && payload.levelNumber
          ? `HTML Balloon Level ${payload.levelNumber}`
          : 'HTML Balloon Custom',
      mode: payload.mode,
      sourceType: payload.sourceType,
      ...(payload.levelNumber ? { levelNumber: payload.levelNumber } : {}),
      ...(payload.dailyDateKey ? { dailyDateKey: payload.dailyDateKey } : {}),
      score: reward.score,
      xpEarned: reward.xpAwarded,
      coinsEarned: reward.coinsAwarded,
      accuracy: reward.accuracy,
      mistakes: payload.mistakes,
      durationSeconds: payload.durationSeconds,
      won: true,
      playedAt: Date.now(),
    };

    const currentHistory = this.getLocalHistory();
    this.saveLocalHistory([historyEntry, ...currentHistory]);

    // 4. Persist to Firestore when Firebase Auth session is active
    if (firebaseUid) {
      try {
        await setDoc(doc(db, 'gameProfiles', firebaseUid), updatedProfile, { merge: true });
        await setDoc(doc(db, 'gameHistory', historyEntry.id), historyEntry);

        if (payload.sourceType === 'daily' && payload.mode === 'challenge' && !reward.duplicateDailyBlocked) {
          const dk = payload.dailyDateKey || getTodayDateKey();
          const claimId = `${firebaseUid}_${dk}`;
          await setDoc(doc(db, 'dailyChallenges', claimId), {
            id: claimId,
            ownerId: firebaseUid,
            dateKey: dk,
            challengeId: `daily-${dk}`,
            xpAwarded: reward.xpAwarded,
            coinsAwarded: reward.coinsAwarded,
            accuracy: reward.accuracy,
            completedAt: Date.now(),
          });
        }

        // Update genuine non-PII Leaderboard only on Challenge Mode wins
        if (payload.mode === 'challenge') {
          const avgAccuracy =
            updatedProfile.gamesPlayed > 0
              ? Math.round(updatedProfile.totalAccuracySum / updatedProfile.gamesPlayed)
              : reward.accuracy;

          const leaderboardPayload: LeaderboardEntry = {
            userId: firebaseUid,
            displayName: (auth.currentUser?.displayName || updatedProfile.displayName || 'Coder').slice(0, 100),
            xp: updatedProfile.xp,
            weeklyXp: updatedProfile.weeklyXp,
            weekKey: currentWeek,
            completedChallenges: updatedProfile.completedLevels.length + updatedProfile.completedDailyDates.length,
            accuracy: Math.min(100, Math.max(0, avgAccuracy)),
            bestLevel: Math.max(1, ...updatedProfile.completedLevels, 1),
            updatedAt: Date.now(),
          };
          await setDoc(doc(db, 'gameLeaderboard', firebaseUid), leaderboardPayload, { merge: true });
        }
      } catch (err) {
        console.warn('Firestore game persistence warning:', err);
      }
    }

    return { reward, updatedProfile };
  },

  /**
   * Records a Game Over attempt in history without awarding completion XP/coins.
   */
  async recordGameOver(payload: {
    gameId: string;
    sourceType: GameSubmissionPayload['sourceType'];
    levelNumber?: number;
    dailyDateKey?: string;
    score: number;
    accuracy: number;
    mistakes: number;
    durationSeconds: number;
  }): Promise<UserGameProfile> {
    const profile = await this.loadProfile();
    const firebaseUid = getActiveFirebaseUid();

    const updated: UserGameProfile = {
      ...profile,
      gamesPlayed: profile.gamesPlayed + 1,
      totalAccuracySum: profile.totalAccuracySum + payload.accuracy,
      hearts: REWARD_CONFIG.maxHeartsChallengeMode,
      updatedAt: Date.now(),
    };
    this.saveLocalGameProfile(updated);

    const entry: GameHistoryEntry = {
      id: `gh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: firebaseUid || updated.userId,
      gameId: payload.gameId,
      gameTitle:
        payload.sourceType === 'daily'
          ? 'Daily HTML Challenge'
          : payload.sourceType === 'level' && payload.levelNumber
          ? `HTML Balloon Level ${payload.levelNumber}`
          : 'HTML Balloon Challenge',
      mode: 'challenge',
      sourceType: payload.sourceType,
      ...(payload.levelNumber ? { levelNumber: payload.levelNumber } : {}),
      ...(payload.dailyDateKey ? { dailyDateKey: payload.dailyDateKey } : {}),
      score: payload.score,
      xpEarned: 0,
      coinsEarned: 0,
      accuracy: payload.accuracy,
      mistakes: payload.mistakes,
      durationSeconds: payload.durationSeconds,
      won: false,
      playedAt: Date.now(),
    };

    this.saveLocalHistory([entry, ...this.getLocalHistory()]);

    if (firebaseUid) {
      try {
        await setDoc(doc(db, 'gameProfiles', firebaseUid), updated, { merge: true });
        await setDoc(doc(db, 'gameHistory', entry.id), entry);
      } catch (err) {
        console.warn('Could not write Game Over entry to Firestore:', err);
      }
    }

    return updated;
  },

  /**
   * Fetches real leaderboard records from Firestore (never returns fake players or emails).
   * Supports Weekly vs All-Time filtering and cursor pagination.
   */
  async fetchLeaderboard(options: {
    timeframe: 'weekly' | 'all';
    pageSize?: number;
    cursor?: DocumentSnapshot | null;
  }): Promise<{ entries: LeaderboardEntry[]; lastDoc: DocumentSnapshot | null; hasMore: boolean; error?: string }> {
    const pageSize = options.pageSize || 15;
    const weekKey = getCurrentWeekKey();

    try {
      const colRef = collection(db, 'gameLeaderboard');
      const constraints: any[] =
        options.timeframe === 'weekly'
          ? [where('weekKey', '==', weekKey), orderBy('weeklyXp', 'desc')]
          : [orderBy('xp', 'desc')];

      if (options.cursor) {
        constraints.push(startAfter(options.cursor));
      }
      constraints.push(limit(pageSize));

      const snap = await getDocs(query(colRef, ...constraints));
      const entries: LeaderboardEntry[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        entries.push({
          userId: String(d.userId || docSnap.id),
          displayName: String(d.displayName || 'Student'),
          xp: Number(d.xp || 0),
          weeklyXp: Number(d.weeklyXp || 0),
          weekKey: String(d.weekKey || weekKey),
          completedChallenges: Number(d.completedChallenges || 0),
          accuracy: Number(d.accuracy || 0),
          bestLevel: Number(d.bestLevel || 1),
          updatedAt: Number(d.updatedAt || 0),
        });
      });

      const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      return {
        entries,
        lastDoc,
        hasMore: snap.docs.length === pageSize,
      };
    } catch (err: any) {
      // Surface real error instead of fabricating fake leaderboard players
      try {
        handleFirestoreError(err, OperationType.LIST, 'gameLeaderboard');
      } catch {
        // handled cleanly below
      }
      return {
        entries: [],
        lastDoc: null,
        hasMore: false,
        error: err?.message || 'Unable to load leaderboard from Firestore.',
      };
    }
  },

  /**
   * Returns per-game completed level IDs and best scores for all arcade games.
   */
  getLocalArcadeProgress(): ArcadeGameProgressMap {
    const uid = getActiveFirebaseUid() || authService.getCurrentUser().id || 'usr_guest';
    try {
      const raw = localStorage.getItem(`${LOCAL_KEYS.ARCADE_PROGRESS}_${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as ArcadeGameProgressMap;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  },

  /**
   * Persists results from CSS Color Master, Code Maze, JavaScript Logic Battle,
   * Python Code Puzzle, C Challenge, C++ Challenge, and DSA Algorithm Race.
   * Respects Firestore security rules bounds and verified-user checks.
   */
  async recordArcadeResult(payload: {
    gameId: string;
    gameTitle: string;
    levelId: string;
    levelTitle: string;
    levelNumber: number;
    mode: 'practice' | 'challenge';
    score: number;
    xpEarned: number;
    coinsEarned: number;
    accuracy: number;
    mistakes: number;
    durationSeconds: number;
    won: boolean;
  }): Promise<{
    updatedProfile: UserGameProfile;
    arcadeProgress: ArcadeGameProgressMap;
    xpAwarded: number;
    coinsAwarded: number;
  }> {
    const profile = await this.loadProfile();
    const firebaseUid = getActiveFirebaseUid();
    const uid = firebaseUid || profile.userId || 'usr_guest';

    const existingArcade = this.getLocalArcadeProgress();
    const gameEntry = existingArcade[payload.gameId] || {
      completedLevelIds: [],
      bestScore: 0,
      lastPlayedAt: Date.now(),
    };
    const isRepeatLevel = gameEntry.completedLevelIds.includes(payload.levelId);

    // Clamp rewards strictly within Firestore security rule bounds
    const safeXp = payload.won
      ? Math.min(500, Math.max(0, isRepeatLevel ? Math.min(20, payload.xpEarned) : payload.xpEarned))
      : 0;
    const safeCoins =
      payload.won && !isRepeatLevel
        ? Math.min(200, Math.max(0, payload.coinsEarned))
        : 0;
    const safeScore = Math.min(5000, Math.max(0, Math.round(payload.score)));
    const safeAccuracy = Math.min(100, Math.max(0, Math.round(payload.accuracy)));
    const safeLevelNumber = Math.min(20, Math.max(1, Math.round(payload.levelNumber)));

    const nextArcade: ArcadeGameProgressMap = {
      ...existingArcade,
      [payload.gameId]: {
        completedLevelIds:
          payload.won && !isRepeatLevel
            ? [...gameEntry.completedLevelIds, payload.levelId]
            : gameEntry.completedLevelIds,
        bestScore: Math.max(gameEntry.bestScore, safeScore),
        lastPlayedAt: Date.now(),
      },
    };

    try {
      localStorage.setItem(`${LOCAL_KEYS.ARCADE_PROGRESS}_${uid}`, JSON.stringify(nextArcade));
    } catch {
      // ignore storage errors
    }

    const currentWeek = getCurrentWeekKey();
    const newXp = profile.xp + safeXp;
    const newCoins = profile.coins + safeCoins;
    const newLevel = Math.max(1, Math.min(500, Math.floor(newXp / 150) + 1));
    const nextWeeklyXp = (profile.weekKey === currentWeek ? profile.weeklyXp : 0) + safeXp;

    const updatedProfile: UserGameProfile = {
      ...profile,
      xp: newXp,
      coins: newCoins,
      level: newLevel,
      hearts: REWARD_CONFIG.maxHeartsChallengeMode,
      gamesPlayed: profile.gamesPlayed + 1,
      gamesWon: profile.gamesWon + (payload.won ? 1 : 0),
      totalAccuracySum: profile.totalAccuracySum + safeAccuracy,
      weeklyXp: nextWeeklyXp,
      weekKey: currentWeek,
      bestScore: Math.max(profile.bestScore, safeScore),
      updatedAt: Date.now(),
    };

    this.saveLocalGameProfile(updatedProfile);

    if (safeXp > 0) {
      authService.addXP(safeXp, `Completed ${payload.gameTitle}: ${payload.levelTitle}`);
    }

    const historyEntry: GameHistoryEntry = {
      id: `gh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: uid,
      gameId: payload.gameId.slice(0, 80),
      gameTitle: `${payload.gameTitle} · ${payload.levelTitle}`.slice(0, 120),
      mode: payload.mode,
      sourceType: 'level',
      levelNumber: safeLevelNumber,
      score: safeScore,
      xpEarned: safeXp,
      coinsEarned: safeCoins,
      accuracy: safeAccuracy,
      mistakes: Math.max(0, Math.round(payload.mistakes)),
      durationSeconds: Math.max(0, Math.round(payload.durationSeconds)),
      won: payload.won,
      playedAt: Date.now(),
    };

    this.saveLocalHistory([historyEntry, ...this.getLocalHistory()]);

    if (firebaseUid && isVerifiedFirebaseSession()) {
      try {
        await setDoc(doc(db, 'gameProfiles', firebaseUid), updatedProfile, { merge: true });
        await setDoc(doc(db, 'gameHistory', historyEntry.id), historyEntry);

        if (payload.won && payload.mode === 'challenge') {
          const avgAccuracy =
            updatedProfile.gamesPlayed > 0
              ? Math.round(updatedProfile.totalAccuracySum / updatedProfile.gamesPlayed)
              : safeAccuracy;

          const totalCompleted =
            updatedProfile.completedLevels.length +
            updatedProfile.completedDailyDates.length +
            Object.values(nextArcade).reduce((acc, g) => acc + g.completedLevelIds.length, 0);

          const leaderboardPayload: LeaderboardEntry = {
            userId: firebaseUid,
            displayName: (auth.currentUser?.displayName || updatedProfile.displayName || 'Coder').slice(0, 100),
            xp: updatedProfile.xp,
            weeklyXp: updatedProfile.weeklyXp,
            weekKey: currentWeek,
            completedChallenges: totalCompleted,
            accuracy: Math.min(100, Math.max(0, avgAccuracy)),
            bestLevel: Math.max(1, ...updatedProfile.completedLevels, safeLevelNumber),
            updatedAt: Date.now(),
          };
          await setDoc(doc(db, 'gameLeaderboard', firebaseUid), leaderboardPayload, { merge: true });
        }
      } catch (err) {
        console.warn('Firestore arcade game persistence notice:', err);
      }
    }

    return {
      updatedProfile,
      arcadeProgress: nextArcade,
      xpAwarded: safeXp,
      coinsAwarded: safeCoins,
    };
  },
};
