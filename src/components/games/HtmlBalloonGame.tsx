import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Heart,
  Play,
  Wand2,
  Pause,
  Volume2,
  VolumeX,
  HelpCircle,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  GripVertical,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Trophy,
  Coins,
  Clock,
  Lightbulb,
  X,
  ShieldAlert,
  ChevronRight,
  Code2,
} from 'lucide-react';
import {
  AUTO_FILL_SAMPLES,
  BADGE_DEFINITIONS,
  GAME_LEVELS,
  REWARD_CONFIG,
} from '../../data/gameData';
import {
  DailyChallengeConfig,
  GameLevelConfig,
  GameMode,
  GamePlayPhase,
  GameSourceType,
  GameSubmissionRewardResult,
  HtmlFragment,
  HtmlSample,
  HtmlValidationResult,
  UserGameProfile,
} from '../../types/game';
import {
  parseHtmlIntoFragments,
  shuffleFragmentsForChallenge,
  validateFragmentArrangement,
  validateHtmlInputForGame,
} from '../../utils/htmlGameEngine';
import { gameAudio } from '../../utils/gameAudio';
import { gameService } from '../../services/gameService';
import { authService } from '../../services/authService';
import { useToast } from '../Toast';

interface HtmlBalloonGameProps {
  profile: UserGameProfile;
  onProfileUpdated: (updated: UserGameProfile) => void;
  onExit: () => void;
  initialMode?: GameMode;
  initialSourceType?: GameSourceType;
  initialLevel?: GameLevelConfig;
  initialDaily?: DailyChallengeConfig;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

export const HtmlBalloonGame: React.FC<HtmlBalloonGameProps> = ({
  profile,
  onProfileUpdated,
  onExit,
  initialMode = 'challenge',
  initialSourceType = 'custom',
  initialLevel,
  initialDaily,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const { toast } = useToast();

  // Game Configuration State
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [sourceType, setSourceType] = useState<GameSourceType>(
    initialDaily ? 'daily' : initialLevel ? 'level' : initialSourceType
  );
  const [activeLevel, setActiveLevel] = useState<GameLevelConfig | undefined>(initialLevel);
  const [activeDaily] = useState<DailyChallengeConfig | undefined>(initialDaily);
  const [countdownEnabled, setCountdownEnabled] = useState<boolean>(true);

  // Step 1 & 2: Code Input & Auto-Fill Non-Repeating Tracker
  const [htmlInput, setHtmlInput] = useState<string>(() => {
    if (initialDaily) return initialDaily.starterHtml;
    if (initialLevel) return initialLevel.starterHtml;
    return '';
  });
  const [usedSampleIds, setUsedSampleIds] = useState<string[]>([]);
  const [selectedSampleMeta, setSelectedSampleMeta] = useState<HtmlSample | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  // Active Gameplay State
  const [phase, setPhase] = useState<GamePlayPhase>('SETUP');
  const [phaseBeforePause, setPhaseBeforePause] = useState<GamePlayPhase>('POP_BALLOONS');
  const [expectedFragments, setExpectedFragments] = useState<HtmlFragment[]>([]);
  const [poppedIds, setPoppedIds] = useState<string[]>([]);
  const [poppingId, setPoppingId] = useState<string | null>(null);
  const [collectedFragments, setCollectedFragments] = useState<HtmlFragment[]>([]);
  const [arrangedFragments, setArrangedFragments] = useState<HtmlFragment[]>([]);

  // Hearts, Timer, Score, Hints & Validation
  const [hearts, setHearts] = useState<number>(REWARD_CONFIG.maxHeartsChallengeMode);
  const [mistakes, setMistakes] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(90);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [validationFeedback, setValidationFeedback] = useState<HtmlValidationResult | null>(null);
  const [rewardResult, setRewardResult] = useState<GameSubmissionRewardResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // UI Controls State
  const [isMuted, setIsMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [showInstructions, setShowInstructions] = useState<boolean>(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const timerRef = useRef<number | null>(null);

  const isActiveRound =
    phase === 'POP_BALLOONS' || phase === 'ARRANGE_CODE' || phase === 'PAUSED';

  // Timer loop for active play (never ticks while paused, setup, victory, or game over)
  useEffect(() => {
    if (phase !== 'POP_BALLOONS' && phase !== 'ARRANGE_CODE') {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (mode === 'challenge' && countdownEnabled) {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase, mode, countdownEnabled]);

  // Handle countdown reaching zero cleanly outside state updater
  useEffect(() => {
    if (
      mode === 'challenge' &&
      countdownEnabled &&
      remainingSeconds === 0 &&
      (phase === 'POP_BALLOONS' || phase === 'ARRANGE_CODE')
    ) {
      gameAudio.playError();
      const nextHearts = Math.max(0, hearts - 1);
      setHearts(nextHearts);
      setMistakes((m) => m + 1);

      if (nextHearts <= 0) {
        handleTriggerGameOver(mistakes + 1);
      } else {
        setRemainingSeconds(45);
        toast('Time expired! 1 heart deducted — +45s added to finish.', undefined, 'error');
      }
    }
  }, [remainingSeconds, mode, countdownEnabled, phase]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  /**
   * Step 2: Auto Fill Code — cycles through curated Beginner/Intermediate/Advanced samples
   * without repeating any sample until all have been seen.
   */
  const handleAutoFillCode = () => {
    let available = AUTO_FILL_SAMPLES.filter((s) => !usedSampleIds.includes(s.id));
    let nextUsed = [...usedSampleIds];

    if (available.length === 0) {
      available = [...AUTO_FILL_SAMPLES];
      nextUsed = [];
      toast('All samples explored! Cycling fresh from the collection.', undefined, 'info');
    }

    const picked = available[Math.floor(Math.random() * available.length)];
    nextUsed.push(picked.id);

    setUsedSampleIds(nextUsed);
    setSelectedSampleMeta(picked);
    setHtmlInput(picked.code);
    setSourceType('autofill');
    setActiveLevel(undefined);
    setInputError(null);
    gameAudio.playHint();
  };

  /**
   * Starts a round from supplied HTML (either custom pasted, Auto-Filled, Level, or Daily).
   */
  const handleStartGame = () => {
    const effectiveHtml =
      sourceType === 'level' && activeLevel
        ? activeLevel.starterHtml
        : sourceType === 'daily' && activeDaily
        ? activeDaily.starterHtml
        : htmlInput;

    const validCheck = validateHtmlInputForGame(effectiveHtml);
    if (!validCheck.ok) {
      setInputError(validCheck.error || 'Invalid HTML code.');
      toast(validCheck.error || 'Please provide valid HTML code.', undefined, 'error');
      return;
    }

    const parsed = parseHtmlIntoFragments(effectiveHtml);
    if (parsed.length < 2) {
      const msg = 'Please provide at least 2 HTML tags or elements so balloons can be generated.';
      setInputError(msg);
      toast(msg, undefined, 'error');
      return;
    }

    setInputError(null);
    setExpectedFragments(parsed);
    setPoppedIds([]);
    setPoppingId(null);
    setCollectedFragments([]);
    setArrangedFragments([]);
    setHearts(REWARD_CONFIG.maxHeartsChallengeMode);
    setMistakes(0);
    setScore(0);
    setElapsedSeconds(0);
    setRemainingSeconds(
      activeDaily?.timeLimitSeconds || activeLevel?.timeLimitSeconds || 110
    );
    setHintsUsed(0);
    setValidationFeedback(null);
    setRewardResult(null);
    setPhase('POP_BALLOONS');
  };

  /**
   * Step 3: Pop a balloon and collect its exact code fragment (each collected once).
   */
  const handlePopBalloon = (fragment: HtmlFragment) => {
    if (phase !== 'POP_BALLOONS') return;
    if (poppedIds.includes(fragment.id) || poppingId === fragment.id) return;

    gameAudio.playPop();
    setPoppingId(fragment.id);

    window.setTimeout(() => {
      setPoppingId((curr) => (curr === fragment.id ? null : curr));
      setPoppedIds((prev) => {
        if (prev.includes(fragment.id)) return prev;
        return [...prev, fragment.id];
      });
      setScore((prev) => prev + REWARD_CONFIG.scorePerFragmentPopped);
      setCollectedFragments((prev) => {
        if (prev.some((f) => f.id === fragment.id)) return prev;
        const nextCollected = [...prev, fragment];
        if (nextCollected.length === expectedFragments.length) {
          // Move to arrangement phase (NEVER auto-complete just from popping!)
          const shuffled = shuffleFragmentsForChallenge(nextCollected);
          setArrangedFragments(shuffled);
          window.setTimeout(() => setPhase('ARRANGE_CODE'), 220);
        }
        return nextCollected;
      });
    }, 170);
  };

  /**
   * Step 4: Reorder handlers (Drag & Drop + Accessible Up/Down buttons)
   */
  const moveFragment = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= arrangedFragments.length || fromIdx === toIdx) return;
    setArrangedFragments((prev) => {
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
    setValidationFeedback(null);
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== targetIndex) {
      moveFragment(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  /**
   * Contextual Hint: Finds the first slot not matching expected order and moves its target fragment into place.
   */
  const handleUseHint = () => {
    if (phase !== 'ARRANGE_CODE') return;
    if (mode === 'challenge' && hintsUsed >= REWARD_CONFIG.challengeMaxHints) {
      toast('No hints left in Challenge Mode!', undefined, 'info');
      return;
    }

    const firstMismatchIdx = expectedFragments.findIndex(
      (exp, idx) => arrangedFragments[idx]?.normalized !== exp.normalized
    );

    if (firstMismatchIdx === -1) {
      toast('All fragments look correctly ordered! Click Submit Answer.', undefined, 'success');
      return;
    }

    const targetNorm = expectedFragments[firstMismatchIdx].normalized;
    const foundAtIdx = arrangedFragments.findIndex(
      (f, idx) => idx >= firstMismatchIdx && f.normalized === targetNorm
    );

    if (foundAtIdx !== -1) {
      moveFragment(foundAtIdx, firstMismatchIdx);
      setHintsUsed((prev) => prev + 1);
      gameAudio.playHint();
      toast(
        `Hint placed slot #${firstMismatchIdx + 1}: ${expectedFragments[firstMismatchIdx].hint}`,
        undefined,
        'info'
      );
    }
  };

  const handleTriggerGameOver = async (finalMistakes: number) => {
    gameAudio.playGameOver();
    setPhase('GAME_OVER');
    const updated = await gameService.recordGameOver({
      gameId: 'html-balloon-challenge',
      sourceType,
      levelNumber: activeLevel?.levelNumber,
      dailyDateKey: activeDaily?.dateKey,
      score,
      accuracy: validationFeedback?.accuracy || 0,
      mistakes: finalMistakes,
      durationSeconds: Math.max(1, elapsedSeconds),
    });
    onProfileUpdated(updated);
  };

  /**
   * Step 5: Submit Arrangement & Validate
   */
  const handleSubmitAnswer = async () => {
    if (phase !== 'ARRANGE_CODE' || isSubmitting) return;

    const result = validateFragmentArrangement(arrangedFragments, expectedFragments);
    setValidationFeedback(result);

    if (!result.valid) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          await handleTriggerGameOver(nextMistakes);
          return;
        }
        toast(
          `Incorrect order! 1 heart lost (${nextHearts} remaining). Review highlighted fragments.`,
          undefined,
          'error'
        );
      } else {
        toast('Not quite right yet — review the highlighted tags and try again!', undefined, 'error');
      }
      return;
    }

    // Valid answer! Submit to backend validator + Firestore persistence
    setIsSubmitting(true);
    try {
      const sourceHtml =
        sourceType === 'level' && activeLevel
          ? activeLevel.starterHtml
          : sourceType === 'daily' && activeDaily
          ? activeDaily.starterHtml
          : htmlInput;

      const { reward, updatedProfile } = await gameService.submitGameResult({
        gameId: 'html-balloon-challenge',
        mode,
        sourceType,
        levelNumber: activeLevel?.levelNumber,
        dailyDateKey: activeDaily?.dateKey,
        sourceHtml,
        submittedFragmentCodes: arrangedFragments.map((f) => f.code),
        expectedFragmentCodes: expectedFragments.map((f) => f.code),
        mistakes,
        durationSeconds: Math.max(1, elapsedSeconds),
        heartsRemaining: hearts,
        currentStreak: authService.getCurrentUser().streak || 0,
      });

      if (!reward.valid) {
        toast(reward.message || 'Verification failed. Try adjusting fragments.', undefined, 'error');
        return;
      }

      gameAudio.playSuccess();
      setRewardResult(reward);
      setScore(reward.score);
      onProfileUpdated(updatedProfile);
      setPhase('VICTORY');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePauseToggle = () => {
    if (phase === 'PAUSED') {
      setPhase(phaseBeforePause);
    } else if (phase === 'POP_BALLOONS' || phase === 'ARRANGE_CODE') {
      setPhaseBeforePause(phase);
      setPhase('PAUSED');
    }
  };

  const handleToggleMute = () => {
    setIsMuted(gameAudio.toggleMute());
  };

  const handleRequestExit = () => {
    if (isActiveRound && mode === 'challenge') {
      setShowLeaveConfirm(true);
    } else {
      onExit();
    }
  };

  const handleLoadNextLevel = () => {
    if (!activeLevel) return;
    const next = GAME_LEVELS.find((l) => l.levelNumber === activeLevel.levelNumber + 1);
    if (!next) return;
    setActiveLevel(next);
    setSourceType('level');
    setHtmlInput(next.starterHtml);
    setPhase('SETUP');
  };

  const activeTitle = activeDaily
    ? `Daily Challenge: ${activeDaily.title}`
    : activeLevel
    ? `Level ${activeLevel.levelNumber}: ${activeLevel.title}`
    : selectedSampleMeta && sourceType === 'autofill'
    ? selectedSampleMeta.title
    : 'Custom HTML Balloon Challenge';

  const unpoppedBalloons = useMemo(
    () => expectedFragments.filter((f) => !poppedIds.includes(f.id)),
    [expectedFragments, poppedIds]
  );

  const structureExplanation =
    activeDaily?.structureExplanation ||
    activeLevel?.structureExplanation ||
    'Valid HTML organizes tags in a strict tree: metadata belongs inside <head>, visible content belongs inside <body>, and nested elements close in reverse opening order.';

  return (
    <div className="space-y-6">
      {/* Top Game HUD Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleRequestExit}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-indigo-500 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Game Zone
          </button>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {activeTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'challenge' ? 'Challenge Mode' : 'Practice Mode'}
              {activeLevel ? ` · ${activeLevel.difficulty}` : ''}
            </p>
          </div>
        </div>

        {/* Meters & Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Hearts Meter (always clearly visible) */}
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            aria-label={mode === 'challenge' ? `${hearts} of 3 hearts remaining` : 'Unlimited hearts in Practice Mode'}
          >
            {mode === 'challenge' ? (
              <>
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={`w-4 h-4 transition-transform ${
                        i < hearts
                          ? 'text-rose-500 fill-rose-500 scale-100'
                          : 'text-slate-300 dark:text-slate-600 scale-90'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {hearts}/3
                </span>
              </>
            ) : (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                ∞ Hearts · Practice
              </span>
            )}
          </div>

          {/* Timer */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            <span>
              {mode === 'challenge' && countdownEnabled
                ? formatTime(remainingSeconds)
                : formatTime(elapsedSeconds)}
            </span>
          </div>

          {/* Live Score */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
            Score: {score}
          </div>

          {/* Pause/Resume */}
          {isActiveRound && (
            <button
              type="button"
              onClick={handlePauseToggle}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap shrink-0"
            >
              {phase === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {phase === 'PAUSED' ? 'Resume' : 'Pause'}
            </button>
          )}

          {/* Mute / Unmute */}
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute game sound' : 'Mute game sound'}
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-indigo-500" />}
          </button>

          {/* Instructions (No heart loss) */}
          <button
            type="button"
            onClick={() => setShowInstructions(true)}
            aria-label="Open game instructions"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
            Rules
          </button>
        </div>
      </div>

      {/* PHASE 1: SETUP — ENTER CODE / AUTO FILL CODE */}
      {phase === 'SETUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Code Editor & Actions */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Step 1: Enter or Auto-Fill Your HTML Code
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Paste valid HTML below or click Auto Fill Code to cycle through curated Beginner to Advanced examples.
                </p>
              </div>

              {sourceType !== 'level' && sourceType !== 'daily' && (
                <button
                  type="button"
                  onClick={handleAutoFillCode}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition whitespace-nowrap shrink-0"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Auto Fill Code
                </button>
              )}
            </div>

            {selectedSampleMeta && sourceType === 'autofill' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedSampleMeta.title}</span>
                  <span className="text-slate-400 mx-2">·</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{selectedSampleMeta.difficulty}</span>
                  <span className="text-slate-400 mx-2">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{selectedSampleMeta.category}</span>
                </div>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {usedSampleIds.length}/{AUTO_FILL_SAMPLES.length} samples viewed
                </span>
              </div>
            )}

            {activeLevel?.buggyPreviewNote && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                <strong>Debug Brief:</strong> {activeLevel.buggyPreviewNote}
              </div>
            )}

            <div>
              <label htmlFor="html-balloon-editor" className="sr-only">
                HTML Source Code Input
              </label>
              <textarea
                id="html-balloon-editor"
                value={htmlInput}
                onChange={(e) => {
                  setHtmlInput(e.target.value);
                  setInputError(null);
                  if (sourceType === 'level' || sourceType === 'daily') {
                    // Preserve official challenge source if unaltered; editing forks into custom
                    const orig = activeDaily?.starterHtml || activeLevel?.starterHtml;
                    if (orig && e.target.value !== orig) {
                      setSourceType('custom');
                      setActiveLevel(undefined);
                    }
                  }
                }}
                rows={13}
                spellCheck={false}
                placeholder={`Paste your HTML code here...\nExample:\n<!DOCTYPE html>\n<html lang="en">\n<head>\n  <title>My Page</title>\n</head>\n<body>\n  <h1>Hello World</h1>\n</body>\n</html>`}
                className="w-full rounded-xl bg-[#0d1117] text-slate-100 placeholder-slate-500 font-mono text-xs sm:text-sm p-4 border border-slate-700 focus:border-indigo-500 focus:outline-none leading-relaxed"
              />
              {inputError && (
                <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {inputError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {htmlInput.trim()
                  ? `${parseHtmlIntoFragments(htmlInput).length} balloons ready to generate`
                  : 'Waiting for HTML code'}
              </div>

              <div className="flex items-center gap-3">
                {htmlInput.trim() && sourceType !== 'level' && sourceType !== 'daily' && (
                  <button
                    type="button"
                    onClick={() => {
                      setHtmlInput('');
                      setSelectedSampleMeta(null);
                      setSourceType('custom');
                      setInputError(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                  >
                    Clear Editor
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStartGame}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-indigo-500/20 transition whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Start Game
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Mode Selection & Game Rules */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Select Game Mode
              </h3>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('practice')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    mode === 'practice'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Practice Mode
                </button>
                <button
                  type="button"
                  onClick={() => setMode('challenge')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition ${
                    mode === 'challenge'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Challenge Mode
                </button>
              </div>

              {mode === 'practice' ? (
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Unlimited Mistakes · No Heart Penalty
                  </p>
                  <ul className="space-y-1.5 list-disc pl-4 text-slate-500 dark:text-slate-400">
                    <li>Learn at your own pace with zero Game Over risk</li>
                    <li>Unlimited structural hints and explanations</li>
                    <li>Awards +{REWARD_CONFIG.practiceBaseXp} Learning XP on completion</li>
                  </ul>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                    3 Hearts · Leaderboard Eligible
                  </p>
                  <ul className="space-y-1.5 list-disc pl-4 text-slate-500 dark:text-slate-400">
                    <li>1 heart lost per wrong submission (3 lost = Game Over)</li>
                    <li>Max 2 hints per round</li>
                    <li>Earns full XP, speed/accuracy bonuses & Coins</li>
                  </ul>

                  <label className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Enable Countdown Timer
                    </span>
                    <input
                      type="checkbox"
                      checked={countdownEnabled}
                      onChange={(e) => setCountdownEnabled(e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2.5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">How to Play</h4>
              <ol className="space-y-2 text-xs text-slate-500 dark:text-slate-400 list-decimal pl-4">
                <li>Click or tap every floating balloon to pop and collect its HTML fragment.</li>
                <li>Drag-and-drop (or use Up/Down buttons) to put tags in valid HTML order.</li>
                <li>Click Submit Answer to verify tag nesting and earn XP & badges.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: POP BALLOONS STAGE */}
      {phase === 'POP_BALLOONS' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Step 2: Pop Every Code Balloon
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click or tap each balloon to collect all {expectedFragments.length} HTML fragments before arranging.
                </p>
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                Collected: {collectedFragments.length} / {expectedFragments.length}
              </div>
            </div>

            {/* Balloon Sky Arena */}
            <div
              className="relative min-h-[380px] sm:min-h-[430px] rounded-2xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-800 p-4 sm:p-6 overflow-hidden"
              role="region"
              aria-label="Floating HTML Code Balloons Arena"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 items-center justify-items-center py-4">
                {unpoppedBalloons.map((frag) => {
                  const isPopping = poppingId === frag.id;
                  return (
                    <button
                      key={frag.id}
                      type="button"
                      onClick={() => handlePopBalloon(frag)}
                      aria-label={`Pop balloon containing ${frag.code}`}
                      style={
                        {
                          '--float-dur': `${frag.floatDurationSec}s`,
                          '--float-delay': `${frag.floatDelaySec}s`,
                        } as React.CSSProperties
                      }
                      className={`group relative flex flex-col items-center focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-2xl p-2 transition-transform cursor-pointer ${
                        isPopping ? 'cv-balloon-pop' : 'cv-balloon-float hover:scale-105 active:scale-95'
                      }`}
                    >
                      {/* Crisp SVG Balloon Shell */}
                      <div
                        style={{
                          backgroundColor: frag.balloonColor,
                        }}
                        className="relative min-w-[138px] max-w-[205px] px-3.5 py-4 rounded-[46%_46%_48%_48%/52%_52%_44%_44%] text-white shadow-md border border-white/25 flex items-center justify-center text-center"
                      >
                        <code className="font-mono text-[11px] sm:text-xs font-semibold break-all leading-snug">
                          {frag.code.length > 62 ? `${frag.code.slice(0, 59)}...` : frag.code}
                        </code>
                        {/* Balloon knot */}
                        <span
                          style={{ borderBottomColor: frag.balloonColor }}
                          className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[9px]"
                          aria-hidden="true"
                        />
                      </div>
                      {/* Balloon string */}
                      <span
                        className="w-px h-7 bg-slate-400/60 dark:bg-slate-500/60 mt-1"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Collected Dock */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Collected Fragments ({collectedFragments.length}/{expectedFragments.length})
            </h4>
            {collectedFragments.length === 0 ? (
              <p className="text-xs text-slate-400">Pop balloons above to gather fragments here.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {collectedFragments.map((frag) => (
                  <code
                    key={frag.id}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200 max-w-xs truncate"
                  >
                    {frag.code}
                  </code>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE 3: ARRANGE CODE STAGE */}
      {phase === 'ARRANGE_CODE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Draggable + Accessible Fragment Sorter */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Step 3: Arrange Fragments in Valid HTML Order
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag cards or use the Up/Down buttons, then click Submit Answer.
                </p>
              </div>

              <button
                type="button"
                onClick={handleUseHint}
                disabled={mode === 'challenge' && hintsUsed >= REWARD_CONFIG.challengeMaxHints}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold transition disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {mode === 'practice'
                  ? 'Smart Hint'
                  : `Hint (${REWARD_CONFIG.challengeMaxHints - hintsUsed} left)`}
              </button>
            </div>

            {/* Incorrect Validation Feedback Banner */}
            {validationFeedback && !validationFeedback.valid && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1.5"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {validationFeedback.feedbackTitle} · Accuracy {validationFeedback.accuracy}%
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-300/90 list-disc pl-5">
                  {validationFeedback.feedbackDetails.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Fragment Order List */}
            <div className="space-y-2.5">
              {arrangedFragments.map((frag, index) => {
                const isWrong =
                  validationFeedback &&
                  !validationFeedback.valid &&
                  validationFeedback.wrongIndices.includes(index);
                const isDragOver = dragOverIndex === index;

                return (
                  <div
                    key={frag.id}
                    draggable
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDragLeave={() => setDragOverIndex(null)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition select-none ${
                      isWrong
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-400 dark:border-rose-700'
                        : isDragOver
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-500'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      aria-hidden="true"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>

                    <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>

                    <div className="flex-1 min-w-0">
                      <code className="block font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-all">
                        {frag.code}
                      </code>
                      {isWrong && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1">
                          <AlertTriangle className="w-3 h-3" /> Out of order — move to match document flow
                        </span>
                      )}
                      {mode === 'practice' && !isWrong && (
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {frag.hint}
                        </span>
                      )}
                    </div>

                    {/* Accessible Move Up / Move Down Buttons (>= 40px tap target) */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveFragment(index, index - 1)}
                        disabled={index === 0}
                        aria-label={`Move fragment ${index + 1} up`}
                        className="w-10 h-10 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 transition focus-visible:outline-2 focus-visible:outline-indigo-500"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFragment(index, index + 1)}
                        disabled={index === arrangedFragments.length - 1}
                        aria-label={`Move fragment ${index + 1} down`}
                        className="w-10 h-10 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 transition focus-visible:outline-2 focus-visible:outline-indigo-500"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Mistakes so far: {mistakes}
              </span>
              <button
                type="button"
                onClick={handleSubmitAnswer}
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-indigo-500/20 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isSubmitting ? 'Validating...' : 'Submit Answer'}
              </button>
            </div>
          </div>

          {/* Right 4 Cols: Live Reconstructed Code Preview */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-500" />
                  Current Document Assembly
                </h4>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0d1117] text-slate-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[420px]">
                {arrangedFragments.map((f) => f.code).join('\n')}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED OVERLAY */}
      {phase === 'PAUSED' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <Pause className="w-10 h-10 text-indigo-500 mx-auto" />
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Game Paused</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Your timer and hearts are safely preserved. Resume whenever you are ready.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handlePauseToggle}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              <Play className="w-4 h-4" />
              Resume Game
            </button>
            <button
              type="button"
              onClick={handleRequestExit}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Exit to Game Zone
            </button>
          </div>
        </div>
      )}

      {/* VICTORY VIEW */}
      {phase === 'VICTORY' && rewardResult && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Challenge Complete!
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Every HTML fragment opened, nested, and closed in valid structure.
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono tabular-nums">
              <span className="text-xs text-slate-500 block">Final Score</span>
              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {rewardResult.score}
              </span>
            </div>
          </div>

          {/* Rewards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500">XP Earned</span>
              <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums mt-1">
                +{rewardResult.xpAwarded} XP
              </p>
              {(rewardResult.speedBonusXp > 0 || rewardResult.accuracyBonusXp > 0) && (
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Includes +{rewardResult.speedBonusXp + rewardResult.accuracyBonusXp} bonus
                </span>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500">Coins Earned</span>
              <p className="text-xl font-black text-amber-500 font-mono tabular-nums mt-1 flex items-center gap-1.5">
                <Coins className="w-4 h-4" />
                +{rewardResult.coinsAwarded}
              </p>
              {(rewardResult.duplicateCoinBlocked || rewardResult.duplicateDailyBlocked) && (
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Already claimed once
                </span>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500">Accuracy</span>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-1">
                {rewardResult.accuracy}%
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500">Completion Time</span>
              <p className="text-xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1">
                {formatTime(elapsedSeconds)}
              </p>
            </div>
          </div>

          {/* Newly Unlocked Badges */}
          {rewardResult.newlyEarnedBadges.length > 0 && (
            <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> New Badges Unlocked!
              </h4>
              <div className="flex flex-wrap gap-3">
                {rewardResult.newlyEarnedBadges.map((bId) => {
                  const badge = BADGE_DEFINITIONS.find((b) => b.id === bId);
                  if (!badge) return null;
                  return (
                    <div
                      key={bId}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-xs"
                    >
                      <span className="font-bold text-slate-900 dark:text-white">{badge.name}</span>
                      <span className="text-slate-500 block text-[11px]">{badge.description}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Structure Explanation */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              HTML Structure Breakdown
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {structureExplanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              Back to Game Zone
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {!isLoggedIn && onRequestSaveLogin && (
                <button
                  type="button"
                  onClick={onRequestSaveLogin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                >
                  Sign In to Save Score to Cloud
                </button>
              )}

              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay Round
              </button>

              {activeLevel && activeLevel.levelNumber < GAME_LEVELS.length && (
                <button
                  type="button"
                  onClick={handleLoadNextLevel}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  Next: Level {activeLevel.levelNumber + 1}
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER VIEW (After 3 hearts lost in Challenge Mode) */}
      {phase === 'GAME_OVER' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto text-rose-500">
            <Heart className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white">Game Over</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              All 3 hearts were lost in Challenge Mode. Review the HTML nesting order or practice freely in Practice Mode before trying again.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto font-mono tabular-nums">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] text-slate-500 block">Final Score</span>
              <span className="text-lg font-bold text-slate-900 dark:text-white">{score}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] text-slate-500 block">Mistakes</span>
              <span className="text-lg font-bold text-rose-500">{mistakes}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] text-slate-500 block">Unlocked</span>
              <span className="text-lg font-bold text-indigo-500">Lvl {profile.unlockedLevel}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleStartGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              <RotateCcw className="w-4 h-4" />
              Restart Game (3 Hearts)
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              Back to Game Zone
            </button>
            {!isLoggedIn && onRequestSaveLogin && (
              <button
                type="button"
                onClick={onRequestSaveLogin}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                Sign In to Save Progress
              </button>
            )}
          </div>
        </div>
      )}

      {/* INSTRUCTIONS MODAL */}
      {showInstructions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                HTML Balloon Challenge Rules
              </h3>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                aria-label="Close instructions"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>1. Enter or Auto-Fill Code:</strong> Paste any valid HTML code or click Auto Fill Code to load Beginner, Intermediate, and Advanced challenges.
              </p>
              <p>
                <strong>2. Pop Balloons:</strong> Click or tap each floating balloon to collect its exact HTML fragment. Each fragment is collected once.
              </p>
              <p>
                <strong>3. Arrange & Submit:</strong> Drag fragments or use Up/Down arrows to reconstruct valid HTML nesting order, then click Submit Answer.
              </p>
              <p>
                <strong>4. Hearts & Modes:</strong> Challenge Mode gives 3 hearts (1 lost per wrong submission). Practice Mode gives unlimited hearts and hints. Opening instructions never deducts hearts.
              </p>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEAVE CONFIRMATION MODAL */}
      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowLeaveConfirm(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Leave Active Challenge?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your current Challenge Mode round is still in progress. Leaving now will discard this attempt.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Stay in Game
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveConfirm(false);
                  onExit();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Leave Challenge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
