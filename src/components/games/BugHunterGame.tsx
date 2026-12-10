import React, { useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import { html as htmlLang } from '@codemirror/lang-html';
import { css as cssLang } from '@codemirror/lang-css';
import { javascript as jsLang } from '@codemirror/lang-javascript';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Eye,
  Heart,
  HelpCircle,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  BUG_HUNTER_BADGES,
  BUG_HUNTER_CATEGORY_META,
  BUG_HUNTER_CHALLENGES,
  getBugHunterChallengesByCategory,
  getDailyBugHunterChallenge,
} from '../../data/bugHunterData';
import { getTodayDateKey } from '../../data/gameData';
import {
  BugHunterCategory,
  BugHunterChallenge,
  BugHunterCodeBundle,
  BugHunterConsoleEntry,
  BugHunterHistoryEntry,
  BugHunterMode,
  BugHunterPlayPhase,
  BugHunterProfile,
  BugHunterRewardResult,
  BugHunterSandboxExecutionResult,
  BugHunterTab,
} from '../../types/bugHunter';
import {
  buildBugHunterPreviewSrcDoc,
  executeBugHunterTestsInSandbox,
} from '../../utils/bugHunterSandbox';
import { detectAllEditorIssues } from '../../utils/bugHunterValidator';
import { bugHunterService } from '../../services/bugHunterService';
import { gameAudio } from '../../utils/gameAudio';

interface BugHunterGameProps {
  profile: BugHunterProfile;
  history: BugHunterHistoryEntry[];
  dailyCompletedToday: boolean;
  onProfileUpdated: (updated: BugHunterProfile) => void;
  onHistoryUpdated: (entries: BugHunterHistoryEntry[]) => void;
  onExitToZone: () => void;
  initialChallenge?: BugHunterChallenge;
  initialMode?: BugHunterMode;
  initialIsDaily?: boolean;
  initialCategory?: BugHunterCategory;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

const CATEGORIES: BugHunterCategory[] = ['html', 'css', 'javascript', 'mixed'];

export const BugHunterGame: React.FC<BugHunterGameProps> = ({
  profile,
  dailyCompletedToday,
  onProfileUpdated,
  onHistoryUpdated,
  onExitToZone,
  initialChallenge,
  initialMode = 'challenge',
  initialIsDaily = false,
  initialCategory = 'html',
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const [phase, setPhase] = useState<BugHunterPlayPhase>(
    initialChallenge ? 'PLAYING' : 'DASHBOARD'
  );
  const [selectedCategory, setSelectedCategory] = useState<BugHunterCategory>(
    initialChallenge?.category || initialCategory
  );
  const [mode, setMode] = useState<BugHunterMode>(initialMode);
  const [isDaily, setIsDaily] = useState<boolean>(initialIsDaily);
  const [activeChallenge, setActiveChallenge] = useState<BugHunterChallenge>(
    initialChallenge || BUG_HUNTER_CHALLENGES[0]
  );

  // Editor State
  const [activeTab, setActiveTab] = useState<BugHunterTab>(
    (initialChallenge || BUG_HUNTER_CHALLENGES[0]).defaultTab
  );
  const [code, setCode] = useState<BugHunterCodeBundle>(
    initialChallenge
      ? { ...initialChallenge.buggyCode }
      : { ...BUG_HUNTER_CHALLENGES[0].buggyCode }
  );

  // Live Preview & Console State
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [previewNonce, setPreviewNonce] = useState<string>(
    () => `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [previewSrcDoc, setPreviewSrcDoc] = useState<string>('');
  const [consoleLogs, setConsoleLogs] = useState<BugHunterConsoleEntry[]>([]);
  const [runtimeErrors, setRuntimeErrors] = useState<string[]>([]);

  // Test Runner & Submission State
  const [testExecution, setTestExecution] =
    useState<BugHunterSandboxExecutionResult | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [runningCode, setRunningCode] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);
  const [lastReward, setLastReward] = useState<BugHunterRewardResult | null>(null);

  // Session Mechanics (Hearts, Hints, Timers, Audio)
  const [hearts, setHearts] = useState<number>(3);
  const [wrongAttempts, setWrongAttempts] = useState<number>(0);
  const [hintsRevealed, setHintsRevealed] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(
    (initialChallenge || BUG_HUNTER_CHALLENGES[0]).timeLimitSeconds
  );
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());

  const todayKey = getTodayDateKey();
  const dailyInfo = useMemo(() => getDailyBugHunterChallenge(todayKey), [todayKey]);

  const startChallengeSession = (
    challenge: BugHunterChallenge,
    targetMode: BugHunterMode,
    dailyFlag = false
  ) => {
    const freshNonce = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const initialBundle = { ...challenge.buggyCode };
    setActiveChallenge(challenge);
    setMode(targetMode);
    setIsDaily(dailyFlag);
    setSelectedCategory(challenge.category);
    setActiveTab(challenge.defaultTab);
    setCode(initialBundle);
    setConsoleLogs([]);
    setRuntimeErrors([]);
    setTestExecution(null);
    setFeedbackBanner(null);
    setLastReward(null);
    setHearts(3);
    setWrongAttempts(0);
    setHintsRevealed(0);
    setElapsedSeconds(0);
    setTimeLeft(challenge.timeLimitSeconds);
    setPreviewNonce(freshNonce);
    setPreviewSrcDoc(buildBugHunterPreviewSrcDoc(initialBundle, freshNonce));
    setPhase('PLAYING');
  };

  // Initialize initialChallenge preview if launched directly from GameZone hub
  useEffect(() => {
    if (initialChallenge) {
      const freshNonce = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setPreviewNonce(freshNonce);
      setPreviewSrcDoc(buildBugHunterPreviewSrcDoc(initialChallenge.buggyCode, freshNonce));
    }
  }, [initialChallenge?.id]);

  // Receive live console & runtime error messages from the visible sandboxed preview iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== previewIframeRef.current?.contentWindow) return;
      const data = ev.data;
      if (
        !data ||
        data.channel !== 'codevaible-bug-hunter-preview' ||
        data.nonce !== previewNonce
      ) {
        return;
      }
      if (data.type === 'console') {
        setConsoleLogs((prev) => [
          ...prev.slice(-49),
          {
            level: data.level === 'warn' ? 'warn' : data.level === 'error' ? 'error' : 'log',
            message: String(data.message || ''),
          },
        ]);
      } else if (data.type === 'runtime_error') {
        setRuntimeErrors((prev) => [...prev, String(data.message || 'Runtime Error')]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewNonce]);

  // Active Gameplay Timer (counts down cleanly in Challenge Mode, counts up in Practice Mode)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      if (mode === 'challenge') {
        setTimeLeft((prev) => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, mode]);

  // Handle Challenge Mode timeout cleanly outside state updater
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'challenge' || timeLeft > 0) return;

    gameAudio.playGameOver();
    setFeedbackBanner({
      kind: 'error',
      text: 'Time expired before all tests passed! Challenge ended.',
    });
    setPhase('GAME_OVER');

    bugHunterService
      .recordFailedAttempt({
        challengeId: activeChallenge.id,
        mode: 'challenge',
        isDaily,
        dailyDateKey: isDaily ? todayKey : undefined,
        hintsUsed: hintsRevealed,
        wrongAttempts,
        durationSeconds: activeChallenge.timeLimitSeconds,
        testsPassed: testExecution?.passedCount || 0,
        testsTotal: activeChallenge.testSpecs.length,
        gameOver: true,
      })
      .then((updated) => {
        onProfileUpdated(updated);
        onHistoryUpdated(bugHunterService.getLocalHistory());
      });
  }, [phase, mode, timeLeft]);

  // Dynamic static analysis error indicators for current code
  const liveStaticIssues = useMemo(
    () => detectAllEditorIssues(code, activeChallenge.activeTabs),
    [code, activeChallenge.activeTabs]
  );

  // CodeMirror language extension by active tab
  const editorExtensions = useMemo(() => {
    if (activeTab === 'html') return [htmlLang()];
    if (activeTab === 'css') return [cssLang()];
    return [jsLang()];
  }, [activeTab]);

  const handleCodeChange = (val: string) => {
    setCode((prev) => ({
      ...prev,
      [activeTab]: val,
    }));
  };

  const handleResetCode = () => {
    const freshBundle = { ...activeChallenge.buggyCode };
    const freshNonce = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setCode(freshBundle);
    setConsoleLogs([]);
    setRuntimeErrors([]);
    setTestExecution(null);
    setFeedbackBanner({
      kind: 'info',
      text: 'Editor reset to the initial buggy code.',
    });
    setPreviewNonce(freshNonce);
    setPreviewSrcDoc(buildBugHunterPreviewSrcDoc(freshBundle, freshNonce));
  };

  const handleRunCode = async () => {
    setRunningCode(true);
    setConsoleLogs([]);
    setRuntimeErrors([]);
    setFeedbackBanner(null);

    const freshNonce = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setPreviewNonce(freshNonce);
    setPreviewSrcDoc(buildBugHunterPreviewSrcDoc(code, freshNonce));

    const result = await executeBugHunterTestsInSandbox(activeChallenge, code);
    setTestExecution(result);
    if (result.runtimeErrors.length > 0) {
      setRuntimeErrors(result.runtimeErrors);
    }
    if (result.consoleLogs.length > 0) {
      setConsoleLogs(result.consoleLogs);
    }
    setRunningCode(false);
  };

  const handleRevealHint = () => {
    if (hintsRevealed >= activeChallenge.hints.length) return;
    gameAudio.playHint();
    setHintsRevealed((h) => Math.min(activeChallenge.hints.length, h + 1));
  };

  const handleSubmitSolution = async () => {
    if (submitting || phase !== 'PLAYING') return;
    setSubmitting(true);
    setConsoleLogs([]);
    setRuntimeErrors([]);
    setFeedbackBanner(null);

    // Refresh visible preview as well
    const freshNonce = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setPreviewNonce(freshNonce);
    setPreviewSrcDoc(buildBugHunterPreviewSrcDoc(code, freshNonce));

    // Run complete sandbox test suite
    const sandboxResult = await executeBugHunterTestsInSandbox(activeChallenge, code);
    setTestExecution(sandboxResult);
    if (sandboxResult.runtimeErrors.length > 0) {
      setRuntimeErrors(sandboxResult.runtimeErrors);
    }
    if (sandboxResult.consoleLogs.length > 0) {
      setConsoleLogs(sandboxResult.consoleLogs);
    }

    // Check against backend validator + scoring engine
    const { reward, updatedProfile } = await bugHunterService.submitSolution({
      challengeId: activeChallenge.id,
      mode,
      isDaily,
      dailyDateKey: isDaily ? todayKey : undefined,
      code,
      sandboxResult,
      hintsUsed: hintsRevealed,
      wrongAttempts,
      heartsRemaining: hearts,
      durationSeconds: Math.max(1, elapsedSeconds),
    });

    if (reward.valid && reward.passed) {
      gameAudio.playSuccess();
      setLastReward(reward);
      setFeedbackBanner({
        kind: 'success',
        text: reward.message,
      });
      onProfileUpdated(updatedProfile);
      onHistoryUpdated(bugHunterService.getLocalHistory());
      setPhase('VICTORY');

      try {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore confetti error in headless environment
      }
      setSubmitting(false);
      return;
    }

    // Submission failed validation -> deduct heart in Challenge Mode
    gameAudio.playError();
    const nextWrong = wrongAttempts + 1;
    setWrongAttempts(nextWrong);

    if (mode === 'challenge') {
      const nextHearts = Math.max(0, hearts - 1);
      setHearts(nextHearts);
      const outOfLives = nextHearts <= 0;

      const updatedFailProfile = await bugHunterService.recordFailedAttempt({
        challengeId: activeChallenge.id,
        mode: 'challenge',
        isDaily,
        dailyDateKey: isDaily ? todayKey : undefined,
        hintsUsed: hintsRevealed,
        wrongAttempts: nextWrong,
        durationSeconds: Math.max(1, elapsedSeconds),
        testsPassed: sandboxResult.passedCount,
        testsTotal: sandboxResult.totalCount,
        gameOver: outOfLives,
      });
      onProfileUpdated(updatedFailProfile);

      if (outOfLives) {
        onHistoryUpdated(bugHunterService.getLocalHistory());
        gameAudio.playGameOver();
        setFeedbackBanner({
          kind: 'error',
          text: `${reward.message} All 3 hearts lost — Challenge Ended.`,
        });
        setPhase('GAME_OVER');
      } else {
        setFeedbackBanner({
          kind: 'error',
          text: `${reward.message} (${nextHearts} heart${nextHearts === 1 ? '' : 's'} remaining)`,
        });
      }
    } else {
      setFeedbackBanner({
        kind: 'error',
        text: reward.message,
      });
    }

    setSubmitting(false);
  };

  const handleToggleMute = () => {
    const next = gameAudio.toggleMute();
    setMuted(next);
  };

  const nextChallengeInCatalog = useMemo(() => {
    const idx = BUG_HUNTER_CHALLENGES.findIndex((c) => c.id === activeChallenge.id);
    if (idx >= 0 && idx + 1 < BUG_HUNTER_CHALLENGES.length) {
      return BUG_HUNTER_CHALLENGES[idx + 1];
    }
    return null;
  }, [activeChallenge.id]);

  // ==============================================================
  // VIEW 1: BUG HUNTER DASHBOARD (Category, Mode & Progressive Levels)
  // ==============================================================
  if (phase === 'DASHBOARD') {
    const catMeta = BUG_HUNTER_CATEGORY_META[selectedCategory];
    const catChallenges = getBugHunterChallengesByCategory(selectedCategory);
    const catProgress = profile.categoryProgress[selectedCategory];
    const levelNumbers = Array.from({ length: catMeta.totalLevels }, (_, i) => i + 1);

    return (
      <div className="space-y-6">
        {/* Top Bar with Exit Back to Game Zone */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onExitToZone}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Game Zone Hub
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <Bug className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Bug Hunter — Code Debugging Arena
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Edit real HTML, CSS, and JavaScript inside an isolated sandbox and verify fixes with real test cases.
                </p>
              </div>
            </div>
          </div>

          {/* Mode Toggle + Sound Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('practice')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  mode === 'practice'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Practice Mode
              </button>
              <button
                type="button"
                onClick={() => setMode('challenge')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  mode === 'challenge'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Challenge Mode (3 ❤️)
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Bug Hunter Player Metrics & Daily Bug Challenge */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Bug Hunter XP</p>
                <p className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {profile.xp}
                </p>
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  Level {profile.level}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Coins</p>
                <p className="text-xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                  {profile.coins}
                </p>
                <span className="text-[11px] text-slate-500">First clears & daily</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Bugs Solved</p>
                <p className="text-xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {profile.completedChallengeIds.length} / {BUG_HUNTER_CHALLENGES.length}
                </p>
                <span className="text-[11px] text-slate-500">Personal Best: {profile.bestScore}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Badges</p>
                <p className="text-xl font-black font-mono tabular-nums text-violet-600 dark:text-violet-400 mt-0.5">
                  {profile.earnedBadges.length} / {BUG_HUNTER_BADGES.length}
                </p>
                <span className="text-[11px] text-slate-500">Debugging honors</span>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
              {mode === 'practice' ? (
                <span>
                  <strong className="text-indigo-600 dark:text-indigo-400">Practice Mode Active:</strong> Unlimited attempts, no lives lost, no compulsory countdown, progressive hints enabled (+25 XP on solve).
                </span>
              ) : (
                <span>
                  <strong className="text-rose-600 dark:text-rose-400">Challenge Mode Active:</strong> 3 hearts, per-challenge timer, bonus speed & accuracy XP, leaderboard ranked!
                </span>
              )}
            </div>
          </div>

          {/* Daily Bug Hunter Spotlight */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  Daily Bug Hunter · {todayKey}
                </span>
                <span
                  className={`font-semibold ${
                    dailyCompletedToday
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {dailyCompletedToday ? 'Completed Today' : 'Bonus Available'}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {dailyInfo.challenge.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {dailyInfo.challenge.language} · {dailyInfo.challenge.difficulty} ·{' '}
                {dailyInfo.challenge.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={() => startChallengeSession(dailyInfo.challenge, 'challenge', true)}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              {dailyCompletedToday
                ? 'Replay Daily Bug (No Duplicate Coins)'
                : 'Debug Today’s Daily Challenge (+60 XP · +45 Coins)'}
            </button>
          </div>
        </div>

        {/* Category Selector Tabs */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const meta = BUG_HUNTER_CATEGORY_META[cat];
                const solvedInCat = profile.categoryProgress[cat].completedChallengeIds.length;
                const totalInCat = getBugHunterChallengesByCategory(cat).length;
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 border ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    <span>{meta.label}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {solvedInCat}/{totalInCat}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              Unlocked Level: <strong className="text-slate-900 dark:text-white">{catProgress.unlockedLevel}/{catMeta.totalLevels}</strong>
            </span>
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{catMeta.label}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{catMeta.description}</p>
          </div>

          {/* Progressive Levels & Challenges Grid */}
          <div className="space-y-5">
            {levelNumbers.map((lvlNum) => {
              const lvlChallenges = catChallenges.filter((c) => c.levelNumber === lvlNum);
              const isUnlockedInChallenge = lvlNum <= catProgress.unlockedLevel;
              const isLockedForMode = mode === 'challenge' && !isUnlockedInChallenge;
              const levelCompleted = catProgress.completedLevels.includes(lvlNum);

              return (
                <div
                  key={lvlNum}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                    isLockedForMode
                      ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 opacity-80'
                      : 'bg-slate-50/40 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">
                        LEVEL {lvlNum}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {catMeta.levelTitles[lvlNum]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {levelCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Level Cleared
                        </span>
                      ) : isLockedForMode ? (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Lock className="w-3.5 h-3.5" />
                          Clear Level {lvlNum - 1} in Challenge Mode to Unlock
                        </span>
                      ) : (
                        <span className="text-indigo-600 dark:text-indigo-400">Available</span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {lvlChallenges.map((ch) => {
                      const solved = profile.completedChallengeIds.includes(ch.id);
                      const coinsClaimed = profile.claimedCoinChallengeIds.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold">
                              <span className="text-slate-500 dark:text-slate-400">
                                {ch.language} · {ch.difficulty}
                              </span>
                              <span
                                className={
                                  solved
                                    ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                    : 'text-slate-400'
                                }
                              >
                                {solved ? 'Solved ✓' : 'Unsolved'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              {ch.title}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {ch.summary}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              +{mode === 'practice' ? 25 : ch.baseXp} XP ·{' '}
                              {mode === 'practice'
                                ? 'Practice'
                                : coinsClaimed
                                ? 'Coins claimed'
                                : `+${ch.baseCoins} Coins`}
                            </span>
                            <button
                              type="button"
                              disabled={isLockedForMode}
                              onClick={() => startChallengeSession(ch, mode, false)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white disabled:text-slate-500 text-xs font-bold transition whitespace-nowrap"
                            >
                              {isLockedForMode ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                              {solved ? 'Replay Bug' : 'Debug Code'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // VIEW 2: ACTIVE DEBUGGING ARENA (PLAYING / VICTORY / GAME_OVER)
  // ==============================================================
  const showPreviewPanel =
    activeChallenge.category === 'html' ||
    activeChallenge.category === 'css' ||
    activeChallenge.category === 'mixed' ||
    activeChallenge.activeTabs.includes('html') ||
    activeChallenge.activeTabs.includes('css');

  const showConsolePanel =
    activeChallenge.category === 'javascript' ||
    activeChallenge.category === 'mixed' ||
    activeChallenge.activeTabs.includes('js');

  return (
    <div className="space-y-5">
      {/* Compact Debugging HUD */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setPhase('DASHBOARD')}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition shrink-0"
            aria-label="Back to Bug Hunter Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              <span className="text-indigo-600 dark:text-indigo-400">
                {BUG_HUNTER_CATEGORY_META[activeChallenge.category].shortLabel} · Level {activeChallenge.levelNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeChallenge.difficulty}</span>
              {isDaily && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 dark:text-amber-400 font-bold">Daily Bug</span>
                </>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              {activeChallenge.title}
            </h2>
          </div>
        </div>

        {/* Lives + Timer + Mode + Mute */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 font-mono tabular-nums">
          {mode === 'challenge' ? (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60"
              aria-label={`${hearts} of 3 hearts remaining`}
            >
              {[1, 2, 3].map((h) => (
                <Heart
                  key={h}
                  className={`w-4 h-4 ${
                    h <= hearts
                      ? 'text-rose-600 fill-rose-600'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300 ml-1">
                {hearts}/3
              </span>
            </div>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 font-sans">
              Practice Mode (Unlimited)
            </span>
          )}

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
              mode === 'challenge' && timeLeft <= 20
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {mode === 'challenge' ? `${timeLeft}s left` : `${elapsedSeconds}s elapsed`}
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mission Brief + Static Error Indicator Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-1.5">
          <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Bug className="w-3.5 h-3.5 text-rose-500" />
            Bug Report: <span className="font-normal text-slate-600 dark:text-slate-300">{activeChallenge.summary}</span>
          </p>
          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
            Expected Behavior:{' '}
            <span className="font-normal text-slate-700 dark:text-slate-300">
              {activeChallenge.expectedBehavior}
            </span>
          </p>
        </div>

        <div className="lg:col-span-5">
          {liveStaticIssues.length > 0 ? (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                Detector ({liveStaticIssues[0].tab.toUpperCase()} · Line {liveStaticIssues[0].line})
              </p>
              <p className="leading-snug">{liveStaticIssues[0].message}</p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                Initial Hint Indicator ({activeChallenge.errorIndicator.tab.toUpperCase()} · Line {activeChallenge.errorIndicator.line})
              </p>
              <p className="leading-snug mt-0.5 text-slate-500 dark:text-slate-400">
                Click Run Code or Submit Solution to verify all hidden test assertions.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 ${
            feedbackBanner.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
              : feedbackBanner.kind === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
              : 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200'
          }`}
        >
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {/* VICTORY / GAME OVER MODAL BANNER */}
      {phase === 'VICTORY' && lastReward && (
        <div className="bg-white dark:bg-slate-900 border-2 border-emerald-500 rounded-2xl p-6 space-y-5 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                Bug Squashed · All {activeChallenge.testSpecs.length} Tests Passed
              </p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                {activeChallenge.title} — Fixed!
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <div className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-center">
                <span className="text-[11px] text-slate-500 block font-sans">Score</span>
                <span className="text-base font-black text-indigo-600 dark:text-indigo-400">
                  {lastReward.score}
                </span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center">
                <span className="text-[11px] text-slate-500 block font-sans">XP Earned</span>
                <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                  +{lastReward.xpAwarded}
                </span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-center">
                <span className="text-[11px] text-slate-500 block font-sans">Coins</span>
                <span className="text-base font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 justify-center">
                  <Coins className="w-3.5 h-3.5" />+{lastReward.coinsAwarded}
                </span>
              </div>
            </div>
          </div>

          {(lastReward.speedBonusXp > 0 ||
            lastReward.accuracyBonusXp > 0 ||
            lastReward.duplicateCoinBlocked ||
            lastReward.duplicateDailyBlocked ||
            lastReward.newlyEarnedBadges.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {lastReward.speedBonusXp > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 font-semibold">
                  Speed Bonus +{lastReward.speedBonusXp} XP
                </span>
              )}
              {lastReward.accuracyBonusXp > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                  Accuracy Bonus +{lastReward.accuracyBonusXp} XP
                </span>
              )}
              {lastReward.newlyEarnedBadges.map((bId) => {
                const badge = BUG_HUNTER_BADGES.find((b) => b.id === bId);
                return (
                  <span
                    key={bId}
                    className="px-2.5 py-1 rounded-lg bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 font-bold inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Badge Unlocked: {badge?.name || bId}
                  </span>
                );
              })}
              {(lastReward.duplicateCoinBlocked || lastReward.duplicateDailyBlocked) && (
                <span className="text-slate-500 dark:text-slate-400">
                  Coins already claimed for this challenge/day.
                </span>
              )}
            </div>
          )}

          {/* Post-Submission Learning Explanation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 text-xs">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">What was wrong</p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">{activeChallenge.explanation.whatWasWrong}</p>
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Why it failed</p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">{activeChallenge.explanation.whyItWasWrong}</p>
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">How it was fixed</p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">{activeChallenge.explanation.howItWasFixed}</p>
            </div>
            <div>
              <p className="font-bold text-indigo-600 dark:text-indigo-400">Concept learned</p>
              <p className="text-slate-700 dark:text-slate-200 mt-0.5">{activeChallenge.explanation.conceptLearned}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {nextChallengeInCatalog && (
              <button
                type="button"
                onClick={() => startChallengeSession(nextChallengeInCatalog, mode, false)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap"
              >
                Next Challenge: {nextChallengeInCatalog.title}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => startChallengeSession(activeChallenge, mode, isDaily)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition whitespace-nowrap"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={() => setPhase('DASHBOARD')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition whitespace-nowrap"
            >
              Back to Bug Hunter Hub
            </button>
            {!isLoggedIn && onRequestSaveLogin && (
              <button
                type="button"
                onClick={onRequestSaveLogin}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition whitespace-nowrap"
              >
                Sign In to Save Progress to Cloud
              </button>
            )}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="bg-white dark:bg-slate-900 border-2 border-rose-500 rounded-2xl p-6 space-y-4 shadow-lg">
          <div className="space-y-1">
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
              Challenge Mode Ended
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white">
              Out of Hearts or Time Expired
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Your attempt was saved to history. Review the test results or switch to Practice Mode to learn with unlimited tries and hints.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startChallengeSession(activeChallenge, 'challenge', isDaily)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Challenge (3 ❤️)
            </button>
            <button
              type="button"
              onClick={() => startChallengeSession(activeChallenge, 'practice', false)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition whitespace-nowrap"
            >
              Switch to Practice Mode
            </button>
            <button
              type="button"
              onClick={() => setPhase('DASHBOARD')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition whitespace-nowrap"
            >
              Exit to Hub
            </button>
            {!isLoggedIn && onRequestSaveLogin && (
              <button
                type="button"
                onClick={onRequestSaveLogin}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition whitespace-nowrap"
              >
                Sign In to Save Progress
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN VS CODE DEBUGGING SPLIT VIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN: VS CODE EDITOR */}
        <div className="xl:col-span-7 flex flex-col bg-[#1e1e1e] border border-slate-800 rounded-2xl overflow-hidden shadow-md">
          {/* VS Code Style File Tabs */}
          <div className="flex items-center justify-between bg-[#252526] border-b border-[#333333] px-3">
            <div className="flex items-center">
              {(
                [
                  { id: 'html', label: 'index.html', tag: 'HTML' },
                  { id: 'css', label: 'styles.css', tag: 'CSS' },
                  { id: 'js', label: 'script.js', tag: 'JS' },
                ] as const
              ).map((tabItem) => {
                const isActive = activeTab === tabItem.id;
                const hasIssue = liveStaticIssues.some((iss) => iss.tab === tabItem.id);
                const isPrimary = activeChallenge.activeTabs.includes(tabItem.id);
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setActiveTab(tabItem.id)}
                    className={`px-3.5 py-2.5 text-xs font-mono flex items-center gap-2 border-t-2 transition ${
                      isActive
                        ? 'bg-[#1e1e1e] text-white border-indigo-500'
                        : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold ${
                        tabItem.id === 'html'
                          ? 'text-orange-400'
                          : tabItem.id === 'css'
                          ? 'text-sky-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {tabItem.tag}
                    </span>
                    <span>{tabItem.label}</span>
                    {hasIssue && (
                      <span
                        className="w-2 h-2 rounded-full bg-rose-500"
                        title="Detected issue in this file"
                      />
                    )}
                    {!hasIssue && isPrimary && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-indigo-400/70"
                        title="Active challenge file"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline text-[11px] font-mono text-slate-400 pr-2">
              {activeChallenge.language}
            </span>
          </div>

          {/* CodeMirror Workspace */}
          <div className="flex-1 min-h-[300px] sm:min-h-[360px] bg-[#1e1e1e]">
            <CodeMirror
              value={code[activeTab]}
              height="360px"
              theme={vscodeDark}
              extensions={editorExtensions}
              onChange={handleCodeChange}
              editable={phase === 'PLAYING'}
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                highlightActiveLine: true,
                foldGutter: false,
                bracketMatching: true,
                autocompletion: true,
              }}
              className="text-sm"
            />
          </div>

          {/* Action Bar */}
          <div className="bg-[#252526] border-t border-[#333333] p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunCode}
                disabled={runningCode || phase !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-semibold transition whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                {runningCode ? 'Running...' : 'Run Code'}
              </button>

              <button
                type="button"
                onClick={handleResetCode}
                disabled={phase !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold border border-slate-700 transition whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Code
              </button>

              <button
                type="button"
                onClick={handleRevealHint}
                disabled={hintsRevealed >= activeChallenge.hints.length || phase !== 'PLAYING'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-45 text-amber-300 text-xs font-semibold border border-amber-500/30 transition whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Hint ({hintsRevealed}/{activeChallenge.hints.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleSubmitSolution}
              disabled={submitting || phase !== 'PLAYING'}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Validating...' : 'Submit Solution'}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: SANDBOXED PREVIEW + CONSOLE + TEST SUITE */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          {/* Isolated Live Preview Frame */}
          {showPreviewPanel && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-indigo-500" />
                  Sandboxed Live Preview
                </span>
                <span className="text-[11px] text-slate-400 font-mono">sandbox="allow-scripts"</span>
              </div>
              <iframe
                ref={previewIframeRef}
                title="Bug Hunter Isolated Preview"
                sandbox="allow-scripts"
                srcDoc={previewSrcDoc}
                className="w-full h-48 bg-white border-0"
              />
            </div>
          )}

          {/* Hidden iframe ref fallback for JS-only challenges so postMessage source check works */}
          {!showPreviewPanel && (
            <iframe
              ref={previewIframeRef}
              title="Bug Hunter JS Sandbox"
              sandbox="allow-scripts"
              srcDoc={previewSrcDoc}
              className="hidden"
            />
          )}

          {/* Program Output & Errors Panel (especially prominent for JS & Mixed) */}
          {showConsolePanel && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-amber-400" />
                  Console Output & Errors
                </span>
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {consoleLogs.length} log(s) · {runtimeErrors.length} error(s)
                </span>
              </div>
              <div className="p-3.5 font-mono text-xs space-y-1.5 max-h-40 overflow-y-auto">
                {runtimeErrors.map((err, i) => (
                  <div key={`err-${i}`} className="text-rose-400 bg-rose-950/50 px-2.5 py-1.5 rounded-lg">
                    Uncaught Error: {err}
                  </div>
                ))}
                {consoleLogs.map((entry, i) => (
                  <div
                    key={`log-${i}`}
                    className={
                      entry.level === 'error'
                        ? 'text-rose-300'
                        : entry.level === 'warn'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }
                  >
                    <span className="text-slate-500 mr-2">&gt;</span>
                    {entry.message}
                  </div>
                ))}
                {runtimeErrors.length === 0 && consoleLogs.length === 0 && (
                  <p className="text-slate-500 italic">
                    Click &ldquo;Run Code&rdquo; or &ldquo;Submit Solution&rdquo; to inspect console output.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Hidden Test Suite Results */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                Validation Test Cases
              </h3>
              {testExecution && (
                <span
                  className={`text-xs font-mono font-bold tabular-nums ${
                    testExecution.success
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {testExecution.passedCount} / {testExecution.totalCount} Passed
                </span>
              )}
            </div>

            <div className="space-y-2">
              {activeChallenge.testSpecs.map((spec) => {
                const res = testExecution?.testResults.find((r) => r.id === spec.id);
                return (
                  <div
                    key={spec.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                      !res
                        ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        : res.passed
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {!res ? (
                      <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    ) : res.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{spec.label}</p>
                      {res && (
                        <p className="text-[11px] opacity-85 mt-0.5">{res.detail}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Revealed Progressive Hints */}
            {hintsRevealed > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Unlocked Hints ({hintsRevealed}/{activeChallenge.hints.length})
                </p>
                {activeChallenge.hints.slice(0, hintsRevealed).map((hint, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200"
                  >
                    <strong>Hint {idx + 1}:</strong> {hint}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
