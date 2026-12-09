export type GameMode = 'practice' | 'challenge';

export type GameDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type GameSourceType = 'custom' | 'autofill' | 'level' | 'daily';

export type GamePlayPhase =
  | 'SETUP'
  | 'POP_BALLOONS'
  | 'ARRANGE_CODE'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export interface HtmlFragment {
  id: string;
  orderIndex: number;
  code: string;
  normalized: string;
  kind: 'doctype' | 'open-tag' | 'close-tag' | 'element' | 'void-tag' | 'style' | 'script' | 'comment' | 'text';
  tagName?: string;
  hint: string;
  balloonColor: string;
  floatDurationSec: number;
  floatDelaySec: number;
  xPercent: number;
}

export interface HtmlValidationResult {
  valid: boolean;
  accuracy: number;
  wrongIndices: number[];
  feedbackTitle: string;
  feedbackDetails: string[];
  structureSummary: string;
}

export interface HtmlSample {
  id: string;
  title: string;
  difficulty: GameDifficulty;
  category: string;
  description: string;
  code: string;
}

export interface GameLevelConfig {
  levelNumber: number;
  title: string;
  topic: string;
  difficulty: GameDifficulty;
  description: string;
  objective: string;
  timeLimitSeconds: number;
  parSeconds: number;
  baseXp: number;
  baseCoins: number;
  starterHtml: string;
  buggyPreviewNote?: string;
  structureExplanation: string;
}

export interface DailyChallengeConfig {
  id: string;
  dateKey: string; // YYYY-MM-DD
  title: string;
  difficulty: GameDifficulty;
  description: string;
  bonusXp: number;
  bonusCoins: number;
  timeLimitSeconds: number;
  starterHtml: string;
  structureExplanation: string;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  requirementText: string;
  iconName: 'trophy' | 'code' | 'crown' | 'sparkles' | 'shield' | 'zap' | 'flame';
}

export interface GameHistoryEntry {
  id: string;
  ownerId: string;
  gameId: string;
  gameTitle: string;
  mode: GameMode;
  sourceType: GameSourceType;
  levelNumber?: number;
  dailyDateKey?: string;
  score: number;
  xpEarned: number;
  coinsEarned: number;
  accuracy: number;
  mistakes: number;
  durationSeconds: number;
  won: boolean;
  playedAt: number;
}

export interface UserGameProfile {
  userId: string;
  displayName: string;
  xp: number;
  coins: number;
  level: number;
  hearts: number;
  maxHearts: number;
  unlockedLevel: number;
  completedLevels: number[];
  claimedCoinLevels: number[];
  completedDailyDates: string[];
  earnedBadges: string[];
  gamesPlayed: number;
  gamesWon: number;
  totalAccuracySum: number;
  weeklyXp: number;
  weekKey: string;
  bestScore: number;
  updatedAt: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  xp: number;
  weeklyXp: number;
  weekKey: string;
  completedChallenges: number;
  accuracy: number;
  bestLevel: number;
  updatedAt: number;
}

export interface GameCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  language: string;
  difficulty: GameDifficulty;
  status: 'playable' | 'coming_soon';
  estimatedMinutes: string;
  skills: string[];
  accentColor: string;
}

export interface GameSubmissionPayload {
  gameId: string;
  mode: GameMode;
  sourceType: GameSourceType;
  levelNumber?: number;
  dailyDateKey?: string;
  sourceHtml: string;
  submittedFragmentCodes: string[];
  expectedFragmentCodes: string[];
  mistakes: number;
  durationSeconds: number;
  heartsRemaining: number;
  currentStreak: number;
}

export interface GameSubmissionRewardResult {
  valid: boolean;
  won: boolean;
  xpAwarded: number;
  coinsAwarded: number;
  score: number;
  accuracy: number;
  speedBonusXp: number;
  accuracyBonusXp: number;
  newlyEarnedBadges: string[];
  duplicateCoinBlocked: boolean;
  duplicateDailyBlocked: boolean;
  validatedByBackend: boolean;
  message: string;
}
