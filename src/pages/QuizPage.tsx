import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Award,
  ArrowRight,
  Clock,
  Check,
  X,
  BookOpen,
  Volume2,
  VolumeX,
  Zap,
  Play,
  Shuffle,
} from 'lucide-react';
import { QUIZ_COURSES, QuizCourse, QuizCourseId, QuizQuestion } from '../data/quizData';
import { storageService } from '../services/storageService';
import { authService } from '../services/authService';
import { syncQuizAttemptToServer } from '../services/cmsService';
import { useToast } from '../components/Toast';
import { gameAudio } from '../utils/gameAudio';
import { LanguageIcon } from '../components/LanguageIcon';
import { LanguageId } from '../types';

const QUESTION_TIME_LIMIT_SEC = 30;

function getCourseIconId(courseId: QuizCourseId): LanguageId | null {
  switch (courseId) {
    case 'html':
    case 'css':
    case 'javascript':
    case 'python':
    case 'sql':
    case 'c':
    case 'cpp':
    case 'java':
      return courseId;
    default:
      return null;
  }
}

/** Uniform Fisher-Yates shuffle */
function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffles both the order of questions AND the order of each question's 4 options
 * so every single attempt presents a fresh randomized test sequence.
 */
function buildRandomizedDeck(
  questions: QuizQuestion[],
  previousFirstId?: string
): QuizQuestion[] {
  let shuffledQuestions = fisherYatesShuffle(questions);

  // Guarantee the starting question differs from the immediate previous run when possible
  if (
    previousFirstId &&
    shuffledQuestions.length > 1 &&
    shuffledQuestions[0].id === previousFirstId
  ) {
    const swapIdx = 1 + Math.floor(Math.random() * (shuffledQuestions.length - 1));
    [shuffledQuestions[0], shuffledQuestions[swapIdx]] = [
      shuffledQuestions[swapIdx],
      shuffledQuestions[0],
    ];
  }

  return shuffledQuestions.map((q) => {
    const indexedOptions = q.options.map((text, idx) => ({
      text,
      isCorrect: idx === q.correctIndex,
    }));
    const shuffledOptions = fisherYatesShuffle(indexedOptions);
    const newCorrectIndex = shuffledOptions.findIndex((o) => o.isCorrect);

    return {
      ...q,
      options: shuffledOptions.map((o) => o.text),
      correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
    };
  });
}

export const QuizPage: React.FC<{ onNavigate: (route: string) => void }> = ({ onNavigate }) => {
  const { toast } = useToast();

  const [selectedCourse, setSelectedCourse] = useState<QuizCourse>(QUIZ_COURSES[0]);
  const [deck, setDeck] = useState<QuizQuestion[]>(() =>
    buildRandomizedDeck(QUIZ_COURSES[0].questions)
  );
  const [attemptNumber, setAttemptNumber] = useState<number>(1);
  const [quizActive, setQuizActive] = useState<boolean>(true);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);

  // Maps questionId -> chosen option index (0..3) OR -1 when timed out
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  // Tracks seconds taken when answered (or 30 if timed out)
  const [solveTimes, setSolveTimes] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState<number>(QUESTION_TIME_LIMIT_SEC);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => !gameAudio.isMuted());

  const xpAwardedRef = useRef<boolean>(false);

  const currentQ = deck[currentQuestionIdx] || deck[0];
  const currentChoice = currentQ ? selectedAnswers[currentQ.id] : undefined;
  const isCurrentLocked = currentChoice !== undefined;

  const startCourseQuiz = useCallback(
    (course: QuizCourse, subsetQuestions: QuizQuestion[] | null = null) => {
      const source = subsetQuestions && subsetQuestions.length > 0 ? subsetQuestions : course.questions;
      setSelectedCourse(course);
      setDeck((prevDeck) => buildRandomizedDeck(source, prevDeck[0]?.id));
      setAttemptNumber((n) => n + 1);
      setCurrentQuestionIdx(0);
      setSelectedAnswers({});
      setSolveTimes({});
      setTimeLeft(course.secondsPerQuestion || QUESTION_TIME_LIMIT_SEC);
      setQuizFinished(false);
      setQuizActive(true);
      xpAwardedRef.current = false;
    },
    []
  );

  // Strict 30-second countdown timer per active, unanswered question
  useEffect(() => {
    if (!quizActive || quizFinished || !currentQ || isCurrentLocked) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setSelectedAnswers((ans) =>
            ans[currentQ.id] === undefined ? { ...ans, [currentQ.id]: -1 } : ans
          );
          setSolveTimes((st) =>
            st[currentQ.id] === undefined
              ? { ...st, [currentQ.id]: QUESTION_TIME_LIMIT_SEC }
              : st
          );
          if (soundEnabled) {
            gameAudio.playQuizAnswer(false);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [quizActive, quizFinished, currentQ, isCurrentLocked, soundEnabled]);

  const handleSelectOption = (optIdx: number) => {
    if (quizFinished || !currentQ || isCurrentLocked) return;

    const elapsed = Math.max(1, QUESTION_TIME_LIMIT_SEC - timeLeft);
    const isCorrect = optIdx === currentQ.correctIndex;

    setSelectedAnswers((prev) => ({ ...prev, [currentQ.id]: optIdx }));
    setSolveTimes((prev) => ({ ...prev, [currentQ.id]: elapsed }));

    if (soundEnabled) {
      gameAudio.playQuizAnswer(isCorrect);
    }
  };

  const calculateScore = useCallback(() => {
    let score = 0;
    deck.forEach((q) => {
      if (selectedAnswers[q.id] === q.correctIndex) {
        score++;
      }
    });
    return score;
  }, [deck, selectedAnswers]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const attemptedQuestions = deck.filter((q) => selectedAnswers[q.id] !== undefined);

  const handleFinishQuiz = useCallback(() => {
    setQuizFinished(true);
    if (xpAwardedRef.current) return;
    xpAwardedRef.current = true;

    const score = calculateScore();
    const xpGained = score * 15;
    const denominator = Math.max(1, answeredCount || deck.length);

    if (xpGained > 0) {
      authService.addXP(xpGained, `${selectedCourse.name} Timed Quiz (${score}/${denominator})`);
      storageService.addActivity({
        type: 'practice_solved',
        title: `Completed ${selectedCourse.name} Quiz`,
        detail: `Scored ${score}/${denominator} under 30s/question timer.`,
        xpGained,
      });
    }

    if (soundEnabled) {
      gameAudio.playQuizComplete(score > 0);
    }

    const currentUser = authService.getCurrentUser();
    syncQuizAttemptToServer({
      quizId: selectedCourse.id,
      userId: currentUser?.id && currentUser.id !== 'usr_guest' ? currentUser.id : null,
      score: Math.round((score / denominator) * 100),
      totalQuestions: denominator,
      correctCount: score,
      xpEarned: xpGained,
    });

    toast(
      `${selectedCourse.name} Quiz finished: ${score}/${denominator} (+${xpGained} XP)`,
      undefined,
      score > 0 ? 'success' : 'info'
    );
  }, [answeredCount, calculateScore, deck.length, selectedCourse.id, selectedCourse.name, soundEnabled, toast]);

  const handleNextQuestion = () => {
    if (currentQuestionIdx < deck.length - 1) {
      setCurrentQuestionIdx((prev) => prev + 1);
      setTimeLeft(selectedCourse.secondsPerQuestion || QUESTION_TIME_LIMIT_SEC);
    } else {
      handleFinishQuiz();
    }
  };

  const handleRetryIncorrect = () => {
    const wrongQuestions = deck.filter(
      (q) => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== q.correctIndex
    );
    if (wrongQuestions.length === 0) {
      startCourseQuiz(selectedCourse, null);
      return;
    }
    startCourseQuiz(selectedCourse, wrongQuestions);
  };

  const score = calculateScore();
  const reviewPool = attemptedQuestions.length > 0 ? attemptedQuestions : deck;
  const timedOutCount = reviewPool.filter((q) => selectedAnswers[q.id] === -1).length;
  const percentage = reviewPool.length > 0 ? Math.round((score / reviewPool.length) * 100) : 0;
  const avgSolveSec = (() => {
    const vals = Object.values(solveTimes);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  })();

  const timerPercent = Math.max(0, Math.round((timeLeft / QUESTION_TIME_LIMIT_SEC) * 100));
  const timerState: 'ok' | 'warn' | 'danger' =
    timeLeft <= 5 ? 'danger' : timeLeft <= 12 ? 'warn' : 'ok';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <HelpCircle className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Topic-Wise Knowledge Assessment
              </span>
              <span aria-hidden="true">·</span>
              <span>30s Per Question Timer</span>
              <span aria-hidden="true">·</span>
              <span>100 Shuffled MCQs Per Course</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Interactive Course Quiz System
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Select your course (HTML, CSS, JavaScript, Python, SQL, C, C++, Java, or DSA). Every course loads 100 unique questions randomized cleanly with shuffled options on every attempt and a live 30-second timer per question.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                gameAudio.setMuted(!next);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-indigo-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              <span>{soundEnabled ? 'Audio On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/ai-agent')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>AI Code Lab</span>
            </button>
          </div>
        </div>

        {/* Course Selector Grid */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Select Course ({QUIZ_COURSES.length} Tracks · 900 Total Questions)
            </span>
            <span className="font-mono tabular-nums">
              Active: {selectedCourse.name} · Run #{attemptNumber} ({deck.length} Qs)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2">
            {QUIZ_COURSES.map((course) => {
              const isSelected = selectedCourse.id === course.id;
              const langIconId = getCourseIconId(course.id);
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => startCourseQuiz(course, null)}
                  className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500'
                  }`}
                >
                  {langIconId ? (
                    <LanguageIcon id={langIconId} size={16} />
                  ) : (
                    <BookOpen className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-rose-500'}`} />
                  )}
                  <div className="min-w-0">
                    <span className="text-xs font-bold block truncate">{course.shortName}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums block ${
                        isSelected ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {course.questions.length} Qs
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ACTIVE QUIZ STAGE */}
      {!quizFinished && currentQ ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Course Info + Live Score + Live 30s Countdown Timer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {selectedCourse.name} Assessment
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedCourse.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                  Q {currentQuestionIdx + 1} / {deck.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                  Score: {score}/{answeredCount}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedCourse.subtitle}
              </p>
            </div>

            {/* 30s Live Countdown Display */}
            <div
              className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border font-mono tabular-nums shrink-0 ${
                isCurrentLocked
                  ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  : timerState === 'danger'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                  : timerState === 'warn'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
              }`}
              role="timer"
              aria-live="polite"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className="text-base font-black">
                {isCurrentLocked
                  ? currentChoice === -1
                    ? '00s Timed Out'
                    : `Solved in ${solveTimes[currentQ.id] || 0}s`
                  : `${String(timeLeft).padStart(2, '0')}s left`}
              </span>
            </div>
          </div>

          {/* Question & Timer Progress Bars */}
          <div className="space-y-2">
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  timerState === 'danger'
                    ? 'bg-rose-600'
                    : timerState === 'warn'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${isCurrentLocked ? 100 : timerPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
              <span>
                Deck Progress: {Math.round(((currentQuestionIdx + (isCurrentLocked ? 1 : 0)) / deck.length) * 100)}%
              </span>
              <span>Shuffled Questions &amp; Options · 30s Limit Per Question</span>
            </div>
          </div>

          {/* Question Prompt */}
          <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white leading-relaxed">
            {currentQ.question}
          </h2>

          {/* Options List */}
          <div className="space-y-3">
            {currentQ.options.map((opt, optIdx) => {
              const isChosen = currentChoice === optIdx;
              const isCorrectOption = optIdx === currentQ.correctIndex;

              let buttonStyle =
                'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 text-slate-800 dark:text-slate-200';
              let letterBadgeStyle =
                'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200';

              if (isCurrentLocked) {
                if (isCorrectOption) {
                  buttonStyle =
                    'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold';
                  letterBadgeStyle = 'bg-emerald-600 text-white';
                } else if (isChosen && !isCorrectOption) {
                  buttonStyle =
                    'bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-900 dark:text-rose-200';
                  letterBadgeStyle = 'bg-rose-600 text-white';
                } else {
                  buttonStyle =
                    'bg-slate-50/40 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-75';
                }
              }

              return (
                <button
                  key={`${currentQ.id}-${optIdx}`}
                  type="button"
                  onClick={() => handleSelectOption(optIdx)}
                  disabled={isCurrentLocked}
                  className={`min-h-[52px] w-full text-left p-4 rounded-xl border text-xs sm:text-sm transition flex items-center justify-between gap-3 ${buttonStyle} ${
                    isCurrentLocked ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${letterBadgeStyle}`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="leading-relaxed">{opt}</span>
                  </div>

                  {isCurrentLocked && isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Check className="w-4 h-4" /> Correct
                    </span>
                  )}
                  {isCurrentLocked && isChosen && !isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      <X className="w-4 h-4" /> Your Pick
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Immediate Feedback & Technical Explanation */}
          {isCurrentLocked && (
            <div
              className={`p-4 sm:p-5 rounded-xl border space-y-2 ${
                currentChoice === currentQ.correctIndex
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span
                  className={
                    currentChoice === currentQ.correctIndex
                      ? 'text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5'
                      : 'text-rose-700 dark:text-rose-300 flex items-center gap-1.5'
                  }
                >
                  {currentChoice === currentQ.correctIndex ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Correct Answer (+15 XP)
                    </>
                  ) : currentChoice === -1 ? (
                    <>
                      <Clock className="w-4 h-4" /> Time&apos;s Up — 30 Seconds Expired
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4" /> Incorrect Selection
                    </>
                  )}
                </span>
                <span className="font-mono text-slate-500">
                  Correct: Option {String.fromCharCode(65 + currentQ.correctIndex)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {currentQ.explanation}
              </p>
            </div>
          )}

          {/* Bottom Controls */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => startCourseQuiz(selectedCourse, null)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>New Shuffled Set</span>
              </button>

              {answeredCount > 0 && currentQuestionIdx < deck.length - 1 && (
                <button
                  type="button"
                  onClick={handleFinishQuiz}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Finish &amp; Review ({answeredCount} Answered)</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              disabled={!isCurrentLocked}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition whitespace-nowrap"
            >
              {currentQuestionIdx < deck.length - 1 ? (
                <>
                  <span>
                    {currentChoice === -1 ? 'Continue After Timeout' : 'Next Question (30s)'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Finish &amp; Review Score</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* RESULTS & REVIEW SCREEN */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-8">
          <div className="text-center space-y-3 max-w-lg mx-auto">
            <div className="inline-flex p-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Award className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              {selectedCourse.name} Quiz Completed
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              You answered <strong>{score}</strong> out of <strong>{reviewPool.length}</strong> correctly ({percentage}%).
              {timedOutCount > 0 ? ` ${timedOutCount} timed out at 30s.` : ''}
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2 font-mono tabular-nums text-xs">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300">
                <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">XP Earned</span>
                <span className="text-base font-black">+{score * 15} XP</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100">
                <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Accuracy</span>
                <span className="text-base font-black">{percentage}%</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100">
                <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Avg Speed</span>
                <span className="text-base font-black">{avgSolveSec}s</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startCourseQuiz(selectedCourse, null)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Randomized 100 Qs</span>
            </button>

            {score < reviewPool.length && (
              <button
                type="button"
                onClick={handleRetryIncorrect}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition whitespace-nowrap"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Retry Incorrect ({reviewPool.length - score})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('#/code-lab')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Practice in Code Lab</span>
            </button>
          </div>

          {/* Question-by-Question Review */}
          <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-500" />
              Detailed Review &amp; Explanations ({reviewPool.length} Reviewed)
            </h3>

            <div className="space-y-3">
              {reviewPool.map((q, idx) => {
                const userChoice = selectedAnswers[q.id];
                const isCorrect = userChoice === q.correctIndex;
                const isTimeout = userChoice === -1;

                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-xl border text-xs space-y-2.5 ${
                      isCorrect
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white flex items-start gap-2">
                        {isCorrect ? (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <X className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <span>
                          {idx + 1}. {q.question}
                        </span>
                      </h4>
                      <span
                        className={`text-[11px] font-bold shrink-0 font-mono tabular-nums ${
                          isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {isCorrect ? `Correct (${solveTimes[q.id] || 0}s)` : isTimeout ? 'Timed Out (30s)' : 'Incorrect'}
                      </span>
                    </div>

                    <div className="pl-6 space-y-1">
                      <div className="text-slate-600 dark:text-slate-300">
                        <strong>Your Answer: </strong>
                        <span>
                          {isTimeout
                            ? 'No selection before 30s expired'
                            : userChoice !== undefined
                            ? q.options[userChoice]
                            : 'Not answered'}
                        </span>
                      </div>
                      {!isCorrect && (
                        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          <strong>Correct Answer: </strong>
                          <span>{q.options[q.correctIndex]}</span>
                        </div>
                      )}
                      <p className="text-slate-500 dark:text-slate-400 pt-0.5 leading-relaxed">
                        <strong>Explanation: </strong>
                        {q.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
