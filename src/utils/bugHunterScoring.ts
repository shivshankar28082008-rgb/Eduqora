import {
  BUG_HUNTER_CATEGORY_META,
  BUG_HUNTER_CHALLENGES,
  BUG_HUNTER_REWARD_CONFIG,
} from '../data/bugHunterData';
import {
  BugHunterCategory,
  BugHunterChallenge,
  BugHunterCodeBundle,
  BugHunterMode,
  BugHunterRewardResult,
  BugHunterSandboxExecutionResult,
} from '../types/bugHunter';
import { getTodayDateKey } from '../data/gameData';
import { evaluateServerStaticSpecs } from './bugHunterValidator';

export interface BugHunterEvaluationInput {
  challenge: BugHunterChallenge;
  mode: BugHunterMode;
  isDaily: boolean;
  dailyDateKey?: string;
  code: BugHunterCodeBundle;
  sandboxResult: BugHunterSandboxExecutionResult;
  hintsUsed: number;
  wrongAttempts: number;
  heartsRemaining: number;
  durationSeconds: number;
  completedChallengeIds: string[];
  claimedCoinChallengeIds: string[];
  completedDailyDates: string[];
  earnedBadges: string[];
  validatedByBackend: boolean;
}

export function evaluateBugHunterSubmission(
  input: BugHunterEvaluationInput
): BugHunterRewardResult {
  const {
    challenge,
    mode,
    isDaily,
    dailyDateKey,
    code,
    sandboxResult,
    hintsUsed,
    wrongAttempts,
    heartsRemaining,
    durationSeconds,
    completedChallengeIds,
    claimedCoinChallengeIds,
    completedDailyDates,
    earnedBadges,
    validatedByBackend,
  } = input;

  // 1. Ensure code was actually modified from the broken starter state
  const codeUnchanged =
    (code.html || '').trim() === challenge.buggyCode.html.trim() &&
    (code.css || '').trim() === challenge.buggyCode.css.trim() &&
    (code.js || '').trim() === challenge.buggyCode.js.trim();

  if (codeUnchanged) {
    return {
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
      validatedByBackend,
      message: 'You have not modified the buggy code yet. Diagnose and fix the issue before submitting.',
    };
  }

  // 2. Run independent structural/static verification (safe on server & client, zero eval)
  const staticCheck = evaluateServerStaticSpecs(challenge, code);
  if (!staticCheck.allStaticPassed) {
    const firstFail = staticCheck.results.find((r) => !r.passed);
    return {
      valid: false,
      passed: false,
      xpAwarded: 0,
      coinsAwarded: 0,
      score: 0,
      accuracy: Math.round(
        (sandboxResult.passedCount / Math.max(1, challenge.testSpecs.length)) * 100
      ),
      speedBonusXp: 0,
      accuracyBonusXp: 0,
      newlyEarnedBadges: [],
      duplicateCoinBlocked: false,
      duplicateDailyBlocked: false,
      validatedByBackend,
      message: firstFail?.detail || 'Static structure or syntax validation failed.',
    };
  }

  // 3. Verify every testSpec ID is accounted for & passing in sandbox execution
  const expectedIds = challenge.testSpecs.map((s) => s.id);
  const resultMap = new Map((sandboxResult.testResults || []).map((r) => [r.id, r]));
  const allDynamicPassed =
    sandboxResult.success &&
    sandboxResult.runtimeErrors.length === 0 &&
    expectedIds.every((id) => resultMap.get(id)?.passed === true);

  if (!allDynamicPassed) {
    const failingTest = expectedIds
      .map((id) => resultMap.get(id))
      .find((r) => !r || !r.passed);
    return {
      valid: false,
      passed: false,
      xpAwarded: 0,
      coinsAwarded: 0,
      score: 0,
      accuracy: Math.round(
        (expectedIds.filter((id) => resultMap.get(id)?.passed).length /
          Math.max(1, expectedIds.length)) *
          100
      ),
      speedBonusXp: 0,
      accuracyBonusXp: 0,
      newlyEarnedBadges: [],
      duplicateCoinBlocked: false,
      duplicateDailyBlocked: false,
      validatedByBackend,
      message:
        failingTest?.detail ||
        sandboxResult.runtimeErrors[0] ||
        'Some test cases failed. Check the feedback below and try again.',
    };
  }

  // 4. Calculate fair rewards
  const safeWrong = Math.max(0, Math.min(25, Math.floor(Number(wrongAttempts) || 0)));
  const safeHints = Math.max(0, Math.min(3, Math.floor(Number(hintsUsed) || 0)));
  const safeDuration = Math.max(1, Math.min(3600, Math.floor(Number(durationSeconds) || 1)));
  const safeHearts = Math.max(0, Math.min(3, Math.floor(Number(heartsRemaining) || 0)));

  const totalAttempts = Math.max(1, 1 + safeWrong);
  const accuracy = Math.max(25, Math.round((1 / totalAttempts) * 100));

  let xpAwarded = BUG_HUNTER_REWARD_CONFIG.practiceBaseXp;
  let coinsAwarded = 0;
  let speedBonusXp = 0;
  let accuracyBonusXp = 0;
  let duplicateCoinBlocked = false;
  let duplicateDailyBlocked = false;

  if (mode === 'challenge') {
    xpAwarded = challenge.baseXp;
    if (safeDuration <= challenge.parSeconds) {
      speedBonusXp = BUG_HUNTER_REWARD_CONFIG.speedBonusXp;
    }
    if (safeWrong === 0 && safeHints === 0) {
      accuracyBonusXp = BUG_HUNTER_REWARD_CONFIG.perfectBonusXp;
    } else if (safeWrong <= 1) {
      accuracyBonusXp = BUG_HUNTER_REWARD_CONFIG.singleMistakeBonusXp;
    }

    if (isDaily) {
      const dk = dailyDateKey || getTodayDateKey();
      if (completedDailyDates.includes(dk)) {
        duplicateDailyBlocked = true;
        coinsAwarded = 0;
        xpAwarded = BUG_HUNTER_REWARD_CONFIG.practiceBaseXp;
        speedBonusXp = 0;
        accuracyBonusXp = 0;
      } else {
        xpAwarded += BUG_HUNTER_REWARD_CONFIG.dailyBonusXp + speedBonusXp + accuracyBonusXp;
        coinsAwarded = BUG_HUNTER_REWARD_CONFIG.dailyBonusCoins;
      }
    } else {
      xpAwarded += speedBonusXp + accuracyBonusXp;
      if (claimedCoinChallengeIds.includes(challenge.id)) {
        duplicateCoinBlocked = true;
        coinsAwarded = 0;
      } else {
        coinsAwarded = challenge.baseCoins;
      }
    }
  }

  const baseScore = challenge.testSpecs.length * 75 + challenge.levelNumber * 40;
  const score =
    mode === 'challenge'
      ? Math.max(
          100,
          baseScore +
            safeHearts * 60 +
            Math.max(0, challenge.timeLimitSeconds - safeDuration) * 2 -
            safeWrong * 40 -
            safeHints * 20
        )
      : baseScore;

  // 5. Determine newly unlocked badges
  const solvedSet = new Set([...completedChallengeIds, challenge.id]);
  const badgeSet = new Set(earnedBadges);
  const newlyEarnedBadges: string[] = [];

  const grantBadge = (id: string, condition: boolean) => {
    if (condition && !badgeSet.has(id)) {
      newlyEarnedBadges.push(id);
    }
  };

  const hasClearedAllLevelsInCategory = (cat: BugHunterCategory): boolean => {
    const totalLevels = BUG_HUNTER_CATEGORY_META[cat].totalLevels;
    for (let lvl = 1; lvl <= totalLevels; lvl++) {
      const lvlChallenges = BUG_HUNTER_CHALLENGES.filter(
        (c) => c.category === cat && c.levelNumber === lvl
      );
      const anySolved = lvlChallenges.some((c) => solvedSet.has(c.id));
      if (!anySolved) return false;
    }
    return true;
  };

  const htmlAll = hasClearedAllLevelsInCategory('html');
  const cssAll = hasClearedAllLevelsInCategory('css');
  const jsAll = hasClearedAllLevelsInCategory('javascript');
  const mixedAll = hasClearedAllLevelsInCategory('mixed');

  grantBadge('first-bug-squashed', solvedSet.size >= 1);
  grantBadge('html-inspector', htmlAll);
  grantBadge('css-architect', cssAll);
  grantBadge('js-debugger', jsAll);
  grantBadge('full-stack-fixer', mixedAll);
  grantBadge(
    'clean-patch',
    mode === 'challenge' && safeWrong === 0 && safeHints === 0 && safeHearts === 3
  );
  grantBadge(
    'hotfix-sprinter',
    mode === 'challenge' && safeWrong === 0 && safeDuration <= challenge.parSeconds
  );
  grantBadge('bug-hunter-grandmaster', htmlAll && cssAll && jsAll && mixedAll);

  return {
    valid: true,
    passed: true,
    xpAwarded,
    coinsAwarded,
    score,
    accuracy,
    speedBonusXp,
    accuracyBonusXp,
    newlyEarnedBadges,
    duplicateCoinBlocked,
    duplicateDailyBlocked,
    validatedByBackend,
    message:
      mode === 'practice'
        ? 'All test cases passed! Practice XP awarded.'
        : 'All test cases passed! Challenge rewards awarded.',
  };
}
