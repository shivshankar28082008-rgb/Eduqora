export type BugHunterCategory = 'html' | 'css' | 'javascript' | 'mixed';

export type BugHunterTab = 'html' | 'css' | 'js';

export type BugHunterDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type BugHunterMode = 'practice' | 'challenge';

export type BugHunterPlayPhase = 'DASHBOARD' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export interface BugHunterCodeBundle {
  html: string;
  css: string;
  js: string;
}

export interface BugHunterErrorIndicator {
  tab: BugHunterTab;
  line: number;
  message: string;
}

export type BugHunterTestKind =
  | 'html_balanced_tags'
  | 'css_syntax_valid'
  | 'no_runtime_error'
  | 'dom_exists'
  | 'dom_count'
  | 'dom_text'
  | 'dom_attr'
  | 'dom_parent'
  | 'computed_style'
  | 'console_contains'
  | 'console_line'
  | 'js_call_equals'
  | 'js_event_dom'
  | 'source_matches'
  | 'media_rule_exists';

export interface BugHunterTestSpec {
  id: string;
  label: string;
  kind: BugHunterTestKind;
  tab?: BugHunterTab;
  selector?: string;
  mustNotExist?: boolean;
  min?: number;
  max?: number;
  exact?: number;
  contains?: string;
  equals?: string;
  notEquals?: string;
  caseSensitive?: boolean;
  notEmpty?: boolean;
  attr?: string;
  nonEmpty?: boolean;
  childSelector?: string;
  parentTag?: string;
  property?: string;
  oneOf?: string[];
  requiredTags?: string[];
  requiredSelectors?: string[];
  fnName?: string;
  args?: unknown[];
  expected?: unknown;
  triggerSelector?: string;
  eventType?: 'click' | 'submit' | 'input';
  inputValues?: Array<{ selector: string; value: string }>;
  targetSelector?: string;
  expectedContains?: string;
  expectedEquals?: string;
  lineIndex?: number;
  notContains?: string;
  regexPattern?: string;
  flags?: string;
  mustNotMatch?: boolean;
  mediaQueryContains?: string;
  cssProperty?: string;
  cssValueContains?: string;
}

export interface BugHunterExplanation {
  whatWasWrong: string;
  whyItWasWrong: string;
  howItWasFixed: string;
  conceptLearned: string;
}

export interface BugHunterChallenge {
  id: string;
  category: BugHunterCategory;
  levelNumber: number;
  levelTitle: string;
  title: string;
  difficulty: BugHunterDifficulty;
  language: string;
  summary: string;
  expectedBehavior: string;
  activeTabs: BugHunterTab[];
  defaultTab: BugHunterTab;
  buggyCode: BugHunterCodeBundle;
  errorIndicator: BugHunterErrorIndicator;
  hints: [string, string, string];
  explanation: BugHunterExplanation;
  testSpecs: BugHunterTestSpec[];
  parSeconds: number;
  timeLimitSeconds: number;
  baseXp: number;
  baseCoins: number;
}

export interface BugHunterTestResultItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface BugHunterConsoleEntry {
  level: 'log' | 'warn' | 'error';
  message: string;
  line?: number;
}

export interface BugHunterSandboxExecutionResult {
  success: boolean;
  passedCount: number;
  totalCount: number;
  testResults: BugHunterTestResultItem[];
  consoleLogs: BugHunterConsoleEntry[];
  runtimeErrors: string[];
  staticIssues: BugHunterErrorIndicator[];
  executedAt: number;
}

export interface BugHunterCategoryProgress {
  unlockedLevel: number;
  completedChallengeIds: string[];
  completedLevels: number[];
}

export interface BugHunterProfile {
  userId: string;
  displayName: string;
  xp: number;
  coins: number;
  level: number;
  bestScore: number;
  totalCorrectSubmissions: number;
  totalIncorrectSubmissions: number;
  completedChallengeIds: string[];
  claimedCoinChallengeIds: string[];
  completedDailyDates: string[];
  earnedBadges: string[];
  categoryProgress: Record<BugHunterCategory, BugHunterCategoryProgress>;
  dailyXp: number;
  dailyDateKey: string;
  weeklyXp: number;
  weekKey: string;
  updatedAt: number;
}

export interface BugHunterHistoryEntry {
  id: string;
  ownerId: string;
  challengeId: string;
  challengeTitle: string;
  category: BugHunterCategory;
  levelNumber: number;
  mode: BugHunterMode;
  isDaily: boolean;
  dailyDateKey?: string;
  passed: boolean;
  score: number;
  xpEarned: number;
  coinsEarned: number;
  hintsUsed: number;
  wrongAttempts: number;
  durationSeconds: number;
  testsPassed: number;
  testsTotal: number;
  playedAt: number;
}

export interface BugHunterLeaderboardEntry {
  userId: string;
  displayName: string;
  xp: number;
  dailyXp: number;
  dailyDateKey: string;
  weeklyXp: number;
  weekKey: string;
  bestScore: number;
  solvedCount: number;
  accuracy: number;
  updatedAt: number;
}

export interface BugHunterSubmissionPayload {
  challengeId: string;
  mode: BugHunterMode;
  isDaily: boolean;
  dailyDateKey?: string;
  code: BugHunterCodeBundle;
  sandboxResult: BugHunterSandboxExecutionResult;
  hintsUsed: number;
  wrongAttempts: number;
  heartsRemaining: number;
  durationSeconds: number;
}

export interface BugHunterRewardResult {
  valid: boolean;
  passed: boolean;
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
