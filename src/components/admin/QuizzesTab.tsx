import React, { useState, useEffect } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  CheckSquare,
  X,
  Save,
  HelpCircle,
} from 'lucide-react';
import { adminFetch } from '../../services/cmsService';
import { useToast } from '../Toast';
import type { CmsQuizQuestionRecord, CmsQuizRecord } from '../../server/types/cms';

const EMPTY_QUIZ: CmsQuizRecord = {
  id: '',
  courseId: 'html',
  lessonId: null,
  title: '',
  slug: '',
  description: '',
  difficulty: 'Beginner',
  timeLimitSec: 30,
  totalMarks: 100,
  passingMarks: 60,
  isPublished: true,
};

const EMPTY_QUESTION: CmsQuizQuestionRecord = {
  id: '',
  quizId: '',
  questionText: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
  marks: 1,
  sortOrder: 1,
};

export const QuizzesTab: React.FC = () => {
  const { toast } = useToast();
  const [quizzes, setQuizzes] = useState<CmsQuizRecord[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<string>('');
  const [questions, setQuestions] = useState<CmsQuizQuestionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  const [editingQuiz, setEditingQuiz] = useState<CmsQuizRecord | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<CmsQuizQuestionRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const loadQuizzes = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: CmsQuizRecord[] }>('/api/admin/quizzes');
      const items = res.items || [];
      setQuizzes(items);
      if (items.length > 0 && !selectedQuizId) {
        setSelectedQuizId(items[0].id);
      }
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadQuestions = async (quizId: string) => {
    if (!quizId) {
      setQuestions([]);
      return;
    }
    setLoadingQuestions(true);
    try {
      const res = await adminFetch<{ items: CmsQuizQuestionRecord[] }>(
        `/api/admin/quizzes/${encodeURIComponent(quizId)}/questions`
      );
      setQuestions(res.items || []);
    } catch (err: any) {
      toast('Questions Load Failed', err.message, 'error');
    } finally {
      setLoadingQuestions(false);
    }
  };

  useEffect(() => {
    void loadQuizzes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedQuizId) {
      void loadQuestions(selectedQuizId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedQuizId]);

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuiz) return;
    setSaving(true);
    try {
      const cleanId = editingQuiz.id.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      await adminFetch('/api/admin/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          ...editingQuiz,
          id: cleanId,
          slug: (editingQuiz.slug || cleanId).trim().toLowerCase(),
        }),
      });
      toast('Quiz Saved', `${editingQuiz.title} updated.`, 'success');
      setEditingQuiz(null);
      await loadQuizzes();
      setSelectedQuizId(cleanId);
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleQuizPublish = async (quiz: CmsQuizRecord) => {
    try {
      await adminFetch('/api/admin/quizzes', {
        method: 'POST',
        body: JSON.stringify({ ...quiz, isPublished: !quiz.isPublished }),
      });
      toast(quiz.isPublished ? 'Quiz Unpublished' : 'Quiz Published', quiz.title, 'info');
      await loadQuizzes();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleDeleteQuiz = async (quiz: CmsQuizRecord) => {
    try {
      await adminFetch(`/api/admin/quizzes/${encodeURIComponent(quiz.id)}`, {
        method: 'DELETE',
      });
      toast('Quiz Removed', `${quiz.title} deleted.`, 'info');
      if (selectedQuizId === quiz.id) setSelectedQuizId('');
      await loadQuizzes();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion || !selectedQuizId) return;
    const cleanOptions = editingQuestion.options.map((o) => o.trim()).filter(Boolean);
    if (cleanOptions.length < 2) {
      toast('Options Required', 'Provide at least 2 answer choices.', 'error');
      return;
    }
    setSaving(true);
    try {
      const cleanId =
        editingQuestion.id.trim() || `q-${selectedQuizId}-${Date.now().toString(36)}`;
      await adminFetch(`/api/admin/quizzes/${encodeURIComponent(selectedQuizId)}/questions`, {
        method: 'POST',
        body: JSON.stringify({
          ...editingQuestion,
          id: cleanId,
          options: cleanOptions,
          correctIndex: Math.min(editingQuestion.correctIndex, cleanOptions.length - 1),
        }),
      });
      toast('Question Saved', 'Question added to quiz bank.', 'success');
      setEditingQuestion(null);
      await loadQuestions(selectedQuizId);
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await adminFetch(`/api/admin/quiz-questions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      toast('Question Deleted', 'Removed from quiz bank.', 'info');
      await loadQuestions(selectedQuizId);
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  if (loading) {
    return <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />;
  }

  const selectedQuiz = quizzes.find((q) => q.id === selectedQuizId) || null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Quiz Tracks */}
      <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-indigo-500" />
            Quizzes ({quizzes.length})
          </h3>
          <button
            type="button"
            onClick={() => setEditingQuiz({ ...EMPTY_QUIZ })}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New Quiz
          </button>
        </div>

        <div className="space-y-2 max-h-[540px] overflow-y-auto">
          {quizzes.map((q) => (
            <div
              key={q.id}
              onClick={() => setSelectedQuizId(q.id)}
              className={`p-3 rounded-xl border cursor-pointer transition ${
                selectedQuizId === q.id
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{q.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {q.courseId.toUpperCase()} · {q.difficulty} · {q.timeLimitSec}s/Q
                  </p>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleQuizPublish(q)}
                    className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    title={q.isPublished ? 'Unpublish' : 'Publish'}
                  >
                    {q.isPublished ? <Eye className="w-3.5 h-3.5 text-emerald-500" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingQuiz({ ...q })}
                    className="p-1 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuiz(q)}
                    className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Question Bank */}
      <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-purple-500" />
              {selectedQuiz ? `${selectedQuiz.title} — Questions` : 'Select a Quiz'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Custom CMS questions are stored in MySQL and merge cleanly with quizzes.
            </p>
          </div>
          {selectedQuiz && (
            <button
              type="button"
              onClick={() =>
                setEditingQuestion({
                  ...EMPTY_QUESTION,
                  quizId: selectedQuiz.id,
                  sortOrder: questions.length + 1,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Question
            </button>
          )}
        </div>

        {loadingQuestions ? (
          <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : questions.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
            No custom MCQ questions saved for this quiz yet. Click &ldquo;Add Question&rdquo; to add one.
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {questions.map((item, index) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {index + 1}. {item.questionText}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingQuestion({ ...item })}
                      className="p-1 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(item.id)}
                      className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {item.options.map((opt, oi) => (
                    <div
                      key={oi}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${
                        oi === item.correctIndex
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {String.fromCharCode(65 + oi)}. {opt}
                    </div>
                  ))}
                </div>
                {item.explanation && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Explanation: {item.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quiz Editor Modal */}
      {editingQuiz && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuiz}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingQuiz.id ? `Edit Quiz: ${editingQuiz.title}` : 'Create Quiz'}
              </h3>
              <button type="button" onClick={() => setEditingQuiz(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Quiz ID</label>
                <input
                  required
                  value={editingQuiz.id}
                  onChange={(e) => setEditingQuiz({ ...editingQuiz, id: e.target.value, slug: e.target.value })}
                  placeholder="quiz-html-adv"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Course ID</label>
                <input
                  required
                  value={editingQuiz.courseId}
                  onChange={(e) => setEditingQuiz({ ...editingQuiz, courseId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Quiz Title</label>
                <input
                  required
                  value={editingQuiz.title}
                  onChange={(e) => setEditingQuiz({ ...editingQuiz, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Difficulty</label>
                <select
                  value={editingQuiz.difficulty}
                  onChange={(e) =>
                    setEditingQuiz({ ...editingQuiz, difficulty: e.target.value as CmsQuizRecord['difficulty'] })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Time Per Q (sec)</label>
                <input
                  type="number"
                  min={5}
                  value={editingQuiz.timeLimitSec}
                  onChange={(e) =>
                    setEditingQuiz({ ...editingQuiz, timeLimitSec: parseInt(e.target.value, 10) || 30 })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingQuiz.description}
                  onChange={(e) => setEditingQuiz({ ...editingQuiz, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <label className="col-span-2 flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={editingQuiz.isPublished}
                  onChange={(e) => setEditingQuiz({ ...editingQuiz, isPublished: e.target.checked })}
                />
                Published
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingQuiz(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                Save Quiz
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Question Editor Modal */}
      {editingQuestion && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuestion}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingQuestion.id ? 'Edit Question' : 'Add MCQ Question'}
              </h3>
              <button type="button" onClick={() => setEditingQuestion(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Question Prompt</label>
              <textarea
                required
                rows={3}
                value={editingQuestion.questionText}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, questionText: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div className="space-y-2">
              <label className="block font-semibold text-slate-500">Options (select correct radio)</label>
              {editingQuestion.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={editingQuestion.correctIndex === idx}
                    onChange={() => setEditingQuestion({ ...editingQuestion, correctIndex: idx })}
                  />
                  <input
                    required={idx < 2}
                    value={opt}
                    onChange={(e) => {
                      const next = [...editingQuestion.options];
                      next[idx] = e.target.value;
                      setEditingQuestion({ ...editingQuestion, options: next });
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Explanation</label>
              <textarea
                rows={2}
                value={editingQuestion.explanation}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, explanation: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                Save Question
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
