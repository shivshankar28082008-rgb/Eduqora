import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Send,
  Grid3X3,
  ArrowLeft,
  Loader2,
  Clock,
  Flag,
  RotateCcw,
  CloudCheck,
  CloudOff,
} from 'lucide-react';
import {
  webdevService,
  type WebDevExamStartResponse,
  type WebDevExamResult,
} from '../../services/webdevService';

interface WebDevExamViewProps {
  exam: WebDevExamStartResponse;
  submitting: boolean;
  error: string;
  onExit: () => void;
  onSubmit: (answers: Record<string, number>, autoSubmitted?: boolean) => Promise<WebDevExamResult | void>;
  onAutoExpired: (result: WebDevExamResult) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function getExamBackupStorageKey(attemptId: string): string {
  return `cv_webdev_exam_backup_${attemptId}`;
}

export function clearExamBackup(attemptId: string): void {
  try {
    localStorage.removeItem(getExamBackupStorageKey(attemptId));
  } catch {
    // Ignore storage errors
  }
}

function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

type SubjectFilter = string;

const MODULE_SHORT_LABELS: Record<string, string> = {
  html: 'HTML',
  css: 'CSS',
  javascript: 'JS',
  'java-core': 'Core',
  'java-oop': 'OOP',
  'java-advanced': 'Adv',
};

const MODULE_DISPLAY_LABELS: Record<string, string> = {
  html: 'HTML',
  css: 'CSS',
  javascript: 'JavaScript',
  'java-core': 'Core Java',
  'java-oop': 'OOP & Collections',
  'java-advanced': 'Advanced Java',
};

function getShortModuleLabel(slug: string, fallbackTitle?: string): string {
  if (MODULE_SHORT_LABELS[slug]) return MODULE_SHORT_LABELS[slug];
  if (fallbackTitle) return fallbackTitle.split(' ')[0];
  return slug.toUpperCase();
}

function getDisplayModuleLabel(slug: string, fallbackTitle?: string): string {
  return MODULE_DISPLAY_LABELS[slug] || fallbackTitle || slug;
}

interface BackupState {
  answers: Record<string, number>;
  markedForReview: string[];
  updatedAt: number;
}

function loadInitialExamState(exam: WebDevExamStartResponse): {
  answers: Record<string, number>;
  marked: string[];
} {
  const allowedIds = new Set(exam.questions.map((q) => q.id));
  const serverAnswers: Record<string, number> = {};
  if (exam.savedAnswers) {
    for (const [k, v] of Object.entries(exam.savedAnswers)) {
      if (allowedIds.has(k) && typeof v === 'number' && v >= 0 && v <= 3) {
        serverAnswers[k] = v;
      }
    }
  }
  const serverMarked = (exam.markedForReview || []).filter((id) => allowedIds.has(id));

  try {
    const raw = localStorage.getItem(getExamBackupStorageKey(exam.attemptId));
    if (!raw) return { answers: serverAnswers, marked: serverMarked };
    const parsed = JSON.parse(raw) as BackupState;
    if (!parsed || typeof parsed !== 'object') {
      return { answers: serverAnswers, marked: serverMarked };
    }
    const mergedAnswers: Record<string, number> = { ...serverAnswers };
    if (parsed.answers && typeof parsed.answers === 'object') {
      for (const [k, v] of Object.entries(parsed.answers)) {
        if (allowedIds.has(k) && typeof v === 'number' && v >= 0 && v <= 3 && !(k in mergedAnswers)) {
          mergedAnswers[k] = v;
        }
      }
    }
    const markedSet = new Set(serverMarked);
    if (Array.isArray(parsed.markedForReview)) {
      for (const id of parsed.markedForReview) {
        if (allowedIds.has(id)) markedSet.add(id);
      }
    }
    return { answers: mergedAnswers, marked: Array.from(markedSet) };
  } catch {
    return { answers: serverAnswers, marked: serverMarked };
  }
}

export const WebDevExamView: React.FC<WebDevExamViewProps> = ({
  exam,
  submitting,
  error,
  onExit,
  onSubmit,
  onAutoExpired,
}) => {
  const initialState = useMemo(() => loadInitialExamState(exam), [exam]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initialState.answers);
  const [markedIds, setMarkedIds] = useState<string[]>(initialState.marked);
  const [viewMode, setViewMode] = useState<'question' | 'review'>('question');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [paletteOpenMobile, setPaletteOpenMobile] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');

  // Synchronize countdown strictly with server deadline & clock offset
  const clockOffsetRef = useRef<number>(
    exam.serverNow ? Date.parse(exam.serverNow) - Date.now() : 0
  );
  const deadlineMsRef = useRef<number>(
    exam.deadlineAt
      ? Date.parse(exam.deadlineAt)
      : Date.now() + Math.max(0, exam.remainingSeconds || 90 * 60) * 1000
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const serverNow = Date.now() + clockOffsetRef.current;
    return Math.max(0, Math.floor((deadlineMsRef.current - serverNow) / 1000));
  });

  const answersRef = useRef(answers);
  const markedRef = useRef(markedIds);
  const autoSubmittedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  answersRef.current = answers;
  markedRef.current = markedIds;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Re-sync timer if a new attempt loads
  useEffect(() => {
    clockOffsetRef.current = exam.serverNow ? Date.parse(exam.serverNow) - Date.now() : 0;
    deadlineMsRef.current = exam.deadlineAt
      ? Date.parse(exam.deadlineAt)
      : Date.now() + Math.max(0, exam.remainingSeconds || 90 * 60) * 1000;
    autoSubmittedRef.current = false;
    const serverNow = Date.now() + clockOffsetRef.current;
    setRemainingSeconds(Math.max(0, Math.floor((deadlineMsRef.current - serverNow) / 1000)));
  }, [exam.attemptId, exam.deadlineAt, exam.serverNow, exam.remainingSeconds]);

  // Countdown tick & automatic submission at 00:00
  useEffect(() => {
    const tick = () => {
      const serverNow = Date.now() + clockOffsetRef.current;
      const secs = Math.max(0, Math.floor((deadlineMsRef.current - serverNow) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        setConfirmOpen(false);
        clearExamBackup(exam.attemptId);
        void onSubmit(answersRef.current, true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [exam.attemptId, onSubmit]);

  const flushProgressToServer = async (
    nextAnswers: Record<string, number>,
    nextMarked: string[]
  ) => {
    if (autoSubmittedRef.current || submitting) return;
    if (mountedRef.current) setSaveState('saving');
    try {
      const res = await webdevService.saveExamProgress(exam.attemptId, nextAnswers, nextMarked);
      if (!mountedRef.current) return;
      if (res.expired === true && 'result' in res) {
        autoSubmittedRef.current = true;
        clearExamBackup(exam.attemptId);
        onAutoExpired(res.result);
        return;
      }
      if ('serverNow' in res && res.serverNow) {
        clockOffsetRef.current = Date.parse(res.serverNow) - Date.now();
      }
      setSaveState('saved');
    } catch {
      if (mountedRef.current) setSaveState('error');
    }
  };

  const persistBackupAndScheduleSave = (
    nextAnswers: Record<string, number>,
    nextMarked: string[]
  ) => {
    try {
      const backup: BackupState = {
        answers: nextAnswers,
        markedForReview: nextMarked,
        updatedAt: Date.now(),
      };
      localStorage.setItem(getExamBackupStorageKey(exam.attemptId), JSON.stringify(backup));
    } catch {
      // Ignore quota errors
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState('saving');
    saveTimerRef.current = window.setTimeout(() => {
      void flushProgressToServer(nextAnswers, nextMarked);
    }, 500);
  };

  // Warn before accidental tab close while exam is active
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (autoSubmittedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const questions = exam.questions;
  const total = questions.length;
  const currentQ = questions[currentIndex];
  const markedSet = useMemo(() => new Set(markedIds), [markedIds]);

  const answeredCount = questions.filter((q) => typeof answers[q.id] === 'number').length;
  const unansweredCount = total - answeredCount;
  const markedCount = markedIds.length;
  const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  const subjectTabs = useMemo(() => {
    const order: string[] = [];
    const counts = new Map<string, number>();
    const titles = new Map<string, string>();
    for (const q of questions) {
      if (!counts.has(q.moduleSlug)) {
        order.push(q.moduleSlug);
        counts.set(q.moduleSlug, 0);
        titles.set(q.moduleSlug, q.moduleTitle);
      }
      counts.set(q.moduleSlug, (counts.get(q.moduleSlug) || 0) + 1);
    }
    return [
      { id: 'all', label: 'All', fullLabel: 'All', count: total },
      ...order.map((slug) => ({
        id: slug,
        label: getShortModuleLabel(slug, titles.get(slug)),
        fullLabel: getDisplayModuleLabel(slug, titles.get(slug)),
        count: counts.get(slug) || 0,
      })),
    ];
  }, [questions, total]);

  const filteredQuestions = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => subjectFilter === 'all' || q.moduleSlug === subjectFilter);
  }, [questions, subjectFilter]);

  const selectAnswer = (questionId: string, optionIdx: number) => {
    const nextAnswers = { ...answers, [questionId]: optionIdx };
    setAnswers(nextAnswers);
    persistBackupAndScheduleSave(nextAnswers, markedIds);
  };

  const clearResponse = (questionId: string) => {
    if (!(questionId in answers)) return;
    const nextAnswers = { ...answers };
    delete nextAnswers[questionId];
    setAnswers(nextAnswers);
    persistBackupAndScheduleSave(nextAnswers, markedIds);
  };

  const toggleMarkForReview = (questionId: string) => {
    const nextMarked = markedSet.has(questionId)
      ? markedIds.filter((id) => id !== questionId)
      : [...markedIds, questionId];
    setMarkedIds(nextMarked);
    persistBackupAndScheduleSave(answers, nextMarked);
  };

  const handleExit = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await flushProgressToServer(answersRef.current, markedRef.current);
    onExit();
  };

  const handleConfirmSubmit = async () => {
    if (autoSubmittedRef.current || submitting) return;
    autoSubmittedRef.current = true;
    setConfirmOpen(false);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    clearExamBackup(exam.attemptId);
    const res = await onSubmit(answersRef.current, false);
    if (!res) {
      // Allow retry if submission request failed with network error
      autoSubmittedRef.current = false;
    }
  };

  const jumpToFirstUnanswered = () => {
    const idx = questions.findIndex((q) => typeof answers[q.id] !== 'number');
    if (idx !== -1) {
      setCurrentIndex(idx);
      setViewMode('question');
      setPaletteOpenMobile(false);
    }
  };

  const jumpToFirstMarked = () => {
    const idx = questions.findIndex((q) => markedSet.has(q.id));
    if (idx !== -1) {
      setCurrentIndex(idx);
      setViewMode('question');
      setPaletteOpenMobile(false);
    }
  };

  const timerTone =
    remainingSeconds <= 120
      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
      : remainingSeconds <= 600
      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
      : 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300';

  const getPaletteTileClass = (qId: string, isActive: boolean) => {
    const isAnswered = typeof answers[qId] === 'number';
    const isMarked = markedSet.has(qId);
    if (isActive) {
      return 'bg-indigo-600 text-white ring-2 ring-indigo-300 dark:ring-indigo-700';
    }
    if (isAnswered && isMarked) {
      return 'bg-violet-600 text-white border border-violet-700';
    }
    if (isMarked) {
      return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-400/80 dark:border-amber-700';
    }
    if (isAnswered) {
      return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-800';
    }
    return 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700';
  };

  return (
    <div className="space-y-5">
      {/* Exam Header + Sticky Countdown Bar */}
      <div className="sticky top-16 z-30 p-4 sm:p-5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => void handleExit()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Save &amp; Pause (Timer Keeps Running)
            </button>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
              Final Examination — {exam.courseTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              {total} Randomized MCQs ·{' '}
              {subjectTabs
                .filter((t) => t.id !== 'all')
                .map((t) => `${t.label} (${t.count})`)
                .join(' · ')}{' '}
              · Pass: {exam.passingScore}% · No negative marking
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Autosave Indicator */}
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300"
              title="Answers auto-save to server"
            >
              {saveState === 'saving' ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-indigo-500" /> Saving...
                </>
              ) : saveState === 'error' ? (
                <>
                  <CloudOff className="w-3 h-3 text-amber-500" /> Local backup
                </>
              ) : (
                <>
                  <CloudCheck className="w-3 h-3 text-emerald-500" /> Saved
                </>
              )}
            </span>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-sm sm:text-base font-black tabular-nums ${timerTone}`}
              aria-live="polite"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'question' ? 'review' : 'question'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              {viewMode === 'question' ? 'Review All' : 'Question View'}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-semibold">
            <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-300">
              <span>
                Answered: <span className="font-mono text-emerald-600 dark:text-emerald-400">{answeredCount}</span>/{total}
              </span>
              <span>
                Unanswered: <span className="font-mono text-slate-600 dark:text-slate-400">{unansweredCount}</span>
              </span>
              <span>
                Marked: <span className="font-mono text-amber-600 dark:text-amber-400">{markedCount}</span>
              </span>
            </div>
            <span className="font-mono text-indigo-600 dark:text-indigo-400">{progressPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                unansweredCount === 0 ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {exam.resumed && (
        <div className="px-4 py-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-200">
          Your active examination attempt has been resumed with your saved answers and remaining server time.
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {viewMode === 'question' && currentQ ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Question Card */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 shadow-xs flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold uppercase tracking-wider">
                    Question {currentQ.questionNumber} of {total}
                  </span>
                  {markedSet.has(currentQ.id) && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                      <Flag className="w-3 h-3" /> Marked
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                    {getDisplayModuleLabel(currentQ.moduleSlug, currentQ.moduleTitle)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaletteOpenMobile((v) => !v)}
                    className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Grid3X3 className="w-3 h-3" /> Palette
                  </button>
                </div>
              </div>

              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                {currentQ.questionText}
              </h3>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const selected = answers[currentQ.id] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => selectAnswer(currentQ.id, idx)}
                      className={`w-full text-left p-3.5 sm:p-4 rounded-xl border transition flex items-start gap-3 ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-950 dark:text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="text-sm leading-snug pt-0.5 break-words">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>

                <button
                  type="button"
                  onClick={() => toggleMarkForReview(currentQ.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                    markedSet.has(currentQ.id)
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {markedSet.has(currentQ.id) ? 'Unmark Review' : 'Mark for Review'}
                </button>

                <button
                  type="button"
                  onClick={() => clearResponse(currentQ.id)}
                  disabled={typeof answers[currentQ.id] !== 'number'}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Clear
                </button>
              </div>

              {currentIndex < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Review &amp; Submit <Send className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Q1–100 Navigation Palette */}
          <div
            className={`lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 ${
              paletteOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Question Palette
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                {answeredCount}/{total}
              </span>
            </div>

            {/* Subject Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">
              {subjectTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubjectFilter(tab.id)}
                  title={`${tab.fullLabel} (${tab.count})`}
                  className={`py-1.5 rounded-lg transition truncate px-1 ${
                    subjectFilter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-10 gap-1.5 max-h-[320px] overflow-y-auto pr-0.5">
              {filteredQuestions.map(({ q, idx }) => {
                const isActive = idx === currentIndex;
                const isAnswered = typeof answers[q.id] === 'number';
                const isMarked = markedSet.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setPaletteOpenMobile(false);
                    }}
                    title={`Q${q.questionNumber} (${getShortModuleLabel(q.moduleSlug, q.moduleTitle)}) · ${
                      isAnswered && isMarked
                        ? 'Answered & Marked'
                        : isMarked
                        ? 'Marked for Review'
                        : isAnswered
                        ? 'Answered'
                        : 'Unanswered'
                    }`}
                    className={`aspect-square rounded-md text-[10px] font-bold transition flex items-center justify-center ${getPaletteTileClass(
                      q.id,
                      isActive
                    )}`}
                  >
                    {q.questionNumber}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[10px] text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-200 dark:bg-emerald-900 border border-emerald-400" />
                Answered ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-slate-200 dark:bg-slate-700" />
                Unanswered ({unansweredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-200 dark:bg-amber-900 border border-amber-400" />
                Marked ({markedCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-violet-600" />
                Answered+Marked
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {submitting ? 'Grading Exam...' : 'Submit Final Exam'}
            </button>
          </div>
        </div>
      ) : (
        /* Review Before Submit View */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Review Your Examination Sheet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any question number to jump back and change your answer. There is no negative marking for wrong or unanswered questions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {markedCount > 0 && (
                <button
                  type="button"
                  onClick={jumpToFirstMarked}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                >
                  Jump to Marked ({markedCount})
                </button>
              )}
              {unansweredCount > 0 && (
                <button
                  type="button"
                  onClick={jumpToFirstUnanswered}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  First Unanswered ({unansweredCount})
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {questions.map((q, idx) => {
              const sel = answers[q.id];
              const isAnswered = typeof sel === 'number';
              const isMarked = markedSet.has(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setViewMode('question');
                  }}
                  className={`p-2 rounded-xl border text-center transition ${
                    isAnswered && isMarked
                      ? 'bg-violet-50 dark:bg-violet-950/40 border-violet-400 text-violet-800 dark:text-violet-300'
                      : isMarked
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      : isAnswered
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-center gap-0.5">
                    {q.questionNumber}
                    {isMarked && <Flag className="w-2.5 h-2.5" />}
                  </div>
                  <div className="text-[10px] font-mono opacity-80">
                    {isAnswered ? OPTION_LETTERS[sel] : '—'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setViewMode('question')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Return to Questions
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {submitting ? 'Grading Exam...' : 'Submit Final Exam'}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Submit Final Examination?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Once submitted, your answers cannot be modified and your score will be graded immediately on the server.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold block">Answered</span>
                <span className="text-lg font-black font-mono text-emerald-800 dark:text-emerald-200">{answeredCount}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400 font-semibold block">Unanswered</span>
                <span className="text-lg font-black font-mono text-slate-900 dark:text-white">{unansweredCount}</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span className="text-amber-700 dark:text-amber-300 font-semibold block">Marked for Review</span>
                <span className="text-lg font-black font-mono text-amber-800 dark:text-amber-200">{markedCount}</span>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                <span className="text-indigo-700 dark:text-indigo-300 font-semibold block">Time Remaining</span>
                <span className="text-lg font-black font-mono text-indigo-800 dark:text-indigo-200">{formatCountdown(remainingSeconds)}</span>
              </div>
            </div>

            {unansweredCount > 0 && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                You still have <strong>{unansweredCount}</strong> unanswered question(s). Unanswered questions receive 0 marks (no negative marking).
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Continue Exam
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSubmit()}
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
