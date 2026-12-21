import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Send,
  Grid3X3,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import type { WebDevExamStartResponse, WebDevExamResult } from '../../services/webdevService';

interface WebDevExamViewProps {
  exam: WebDevExamStartResponse;
  submitting: boolean;
  error: string;
  onExit: () => void;
  onSubmit: (answers: Record<string, number>) => Promise<WebDevExamResult | void>;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const WebDevExamView: React.FC<WebDevExamViewProps> = ({
  exam,
  submitting,
  error,
  onExit,
  onSubmit,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [viewMode, setViewMode] = useState<'question' | 'review'>('question');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const questions = exam.questions;
  const total = questions.length;
  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => typeof answers[q.id] === 'number').length;
  const unansweredCount = total - answeredCount;
  const progressPct = Math.round((answeredCount / total) * 100);

  const selectAnswer = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleOpenConfirm = () => {
    if (unansweredCount > 0) {
      setViewMode('review');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setConfirmOpen(false);
    await onSubmit(answers);
  };

  const jumpToFirstUnanswered = () => {
    const idx = questions.findIndex((q) => typeof answers[q.id] !== 'number');
    if (idx !== -1) {
      setCurrentIndex(idx);
      setViewMode('question');
    }
  };

  return (
    <div className="space-y-6">
      {/* Exam Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Course Notes
            </button>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Final Examination — {exam.courseTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {total} Questions · HTML (35) · CSS (35) · JavaScript (30) · Passing Score: {exam.passingScore}%
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'question' ? 'review' : 'question'))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              {viewMode === 'question' ? 'Review Grid' : 'Back to Question'}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-700 dark:text-slate-300">
              Answered: <span className="font-mono text-indigo-600 dark:text-indigo-400">{answeredCount}</span> / {total}
            </span>
            <span className={unansweredCount === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
              {unansweredCount === 0 ? 'All 100 answered — Ready to submit!' : `${unansweredCount} remaining`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                unansweredCount === 0 ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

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
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold uppercase tracking-wider">
                  Question {currentQ.questionNumber} of {total}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                  {currentQ.moduleSlug} Module
                </span>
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
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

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
                  onClick={() => setViewMode('review')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Review &amp; Submit <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Q1–100 Quick Navigator Grid */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Question Navigator
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                {answeredCount}/{total}
              </span>
            </div>

            <div className="grid grid-cols-10 sm:grid-cols-10 lg:grid-cols-10 gap-1.5 max-h-[340px] overflow-y-auto pr-0.5">
              {questions.map((q, idx) => {
                const isAnswered = typeof answers[q.id] === 'number';
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    title={`Question ${q.questionNumber} (${q.moduleSlug.toUpperCase()}) - ${isAnswered ? 'Answered' : 'Unanswered'}`}
                    className={`aspect-square rounded-md text-[10px] font-bold transition flex items-center justify-center ${
                      isActive
                        ? 'bg-indigo-600 text-white ring-2 ring-indigo-300 dark:ring-indigo-700'
                        : isAnswered
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {q.questionNumber}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-200 dark:bg-emerald-900 border border-emerald-400" />
                Answered ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700" />
                Pending ({unansweredCount})
              </span>
            </div>

            <button
              type="button"
              onClick={handleOpenConfirm}
              disabled={submitting}
              className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                unansweredCount === 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {unansweredCount === 0 ? 'Submit Final Exam' : `Review (${unansweredCount} unanswered)`}
            </button>
          </div>
        </div>
      ) : (
        /* Review Before Submit View */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Review Your Answers Before Submitting
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All 100 questions must be answered. Click any number below to jump back and edit your answer.
              </p>
            </div>
            {unansweredCount > 0 && (
              <button
                type="button"
                onClick={jumpToFirstUnanswered}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
              >
                Jump to First Unanswered
              </button>
            )}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {questions.map((q, idx) => {
              const sel = answers[q.id];
              const isAnswered = typeof sel === 'number';
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setViewMode('question');
                  }}
                  className={`p-2 rounded-xl border text-center transition ${
                    isAnswered
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <div className="text-xs font-bold">{q.questionNumber}</div>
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
              onClick={handleOpenConfirm}
              disabled={submitting || unansweredCount > 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {unansweredCount > 0
                ? `Answer All 100 Questions (${unansweredCount} Left)`
                : submitting
                ? 'Grading Exam...'
                : 'Submit Final Exam'}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Submit Final Examination?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              You have answered all <strong>{total}</strong> questions. Once submitted, your exam will be graded immediately on the server. If you score <strong>{exam.passingScore}% or higher</strong>, your official A4 certificate will be issued automatically.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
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
