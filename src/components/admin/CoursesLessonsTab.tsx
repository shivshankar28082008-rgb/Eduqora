import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Search,
  BookOpen,
  FileCode,
  X,
  Save,
  AlertTriangle,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import type { CmsCourseRecord, CmsLessonRecord } from '../../server/types/cms';

interface CoursesLessonsTabProps {
  initialMode?: 'courses' | 'lessons';
  onDataChanged?: () => void;
}

const EMPTY_COURSE: CmsCourseRecord = {
  id: '',
  slug: '',
  name: '',
  shortDesc: '',
  description: '',
  category: 'Programming',
  difficulty: 'Beginner',
  thumbnailUrl: '',
  color: '#4f46e5',
  badgeBg: '',
  iconName: 'Code',
  lessonCount: 0,
  sortOrder: 1,
  isPublished: true,
  isPopular: false,
  videoEmbedUrl: '',
};

const EMPTY_LESSON: CmsLessonRecord = {
  id: '',
  courseId: 'html',
  languageId: 'html',
  slug: '',
  orderIndex: 1,
  title: '',
  description: '',
  difficulty: 'Beginner',
  estimatedMinutes: 10,
  whatIsIt: '',
  whyUseIt: '',
  syntax: '',
  exampleCode: '',
  cssCode: '',
  jsCode: '',
  expectedOutput: '',
  explanation: '',
  importantNotes: [],
  commonMistakes: [],
  practice: null,
  quiz: null,
  isPublished: true,
};

export const CoursesLessonsTab: React.FC<CoursesLessonsTabProps> = ({
  initialMode = 'courses',
  onDataChanged,
}) => {
  const { toast } = useToast();
  const [mode, setMode] = useState<'courses' | 'lessons'>(initialMode);
  const [courses, setCourses] = useState<CmsCourseRecord[]>([]);
  const [lessons, setLessons] = useState<CmsLessonRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCourseId, setFilterCourseId] = useState<string>('all');

  const [editingCourse, setEditingCourse] = useState<CmsCourseRecord | null>(null);
  const [isNewCourse, setIsNewCourse] = useState(false);
  const [courseIdTouched, setCourseIdTouched] = useState(false);
  const [editingLesson, setEditingLesson] = useState<CmsLessonRecord | null>(null);
  const [isNewLesson, setIsNewLesson] = useState(false);
  const [lessonIdTouched, setLessonIdTouched] = useState(false);
  const [practiceJson, setPracticeJson] = useState<string>('');
  const [notesText, setNotesText] = useState<string>('');
  const [mistakesText, setMistakesText] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'course' | 'lesson';
    id: string;
    label: string;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, lRes] = await Promise.all([
        adminFetch<{ items: CmsCourseRecord[] }>('/api/admin/courses'),
        adminFetch<{ items: CmsLessonRecord[] }>('/api/admin/lessons'),
      ]);
      setCourses((cRes.items || []).sort((a, b) => a.sortOrder - b.sortOrder));
      setLessons((lRes.items || []).sort((a, b) => a.orderIndex - b.orderIndex));
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [courses, search]);

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((l) => {
      if (filterCourseId !== 'all' && l.courseId !== filterCourseId && l.languageId !== filterCourseId) {
        return false;
      }
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q) ||
        l.languageId.toLowerCase().includes(q)
      );
    });
  }, [lessons, search, filterCourseId]);

  const openLessonEditor = (lesson: CmsLessonRecord, createNew = false) => {
    setIsNewLesson(createNew);
    setLessonIdTouched(!createNew);
    setEditingLesson({ ...lesson });
    setNotesText((lesson.importantNotes || []).join('\n'));
    setMistakesText((lesson.commonMistakes || []).join('\n'));
    setPracticeJson(lesson.practice ? JSON.stringify(lesson.practice, null, 2) : '');
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    setSaving(true);
    try {
      const payload: CmsCourseRecord = {
        ...editingCourse,
        id: editingCourse.id.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
        slug: (editingCourse.slug || editingCourse.id).trim().toLowerCase(),
      };
      await adminFetch('/api/admin/courses', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await invalidateCmsBootstrap();
      toast('Course Saved', `${payload.name} updated and synced to site.`, 'success');
      setEditingCourse(null);
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCoursePublish = async (course: CmsCourseRecord) => {
    try {
      await adminFetch('/api/admin/courses', {
        method: 'POST',
        body: JSON.stringify({ ...course, isPublished: !course.isPublished }),
      });
      await invalidateCmsBootstrap();
      toast(
        course.isPublished ? 'Course Unpublished' : 'Course Published',
        `${course.name} visibility updated on site.`,
        'info'
      );
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleMoveCourse = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= courses.length) return;
    const copy = [...courses];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    try {
      await adminFetch('/api/admin/courses/reorder', {
        method: 'PUT',
        body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
      });
      await invalidateCmsBootstrap();
      await loadData();
    } catch (err: any) {
      toast('Reorder Failed', err.message, 'error');
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson) return;
    let parsedPractice: Record<string, unknown> | null = null;
    if (practiceJson.trim()) {
      try {
        parsedPractice = JSON.parse(practiceJson);
      } catch {
        toast('Invalid Practice JSON', 'Please fix JSON syntax in the Practice field.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const cleanId = editingLesson.id.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      const payload: CmsLessonRecord = {
        ...editingLesson,
        id: cleanId,
        slug: (editingLesson.slug || cleanId).trim().toLowerCase(),
        importantNotes: notesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        commonMistakes: mistakesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        practice: parsedPractice,
      };
      await adminFetch('/api/admin/lessons', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await invalidateCmsBootstrap();
      toast('Lesson Saved', `${payload.title} updated and synced to site.`, 'success');
      setEditingLesson(null);
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLessonPublish = async (lesson: CmsLessonRecord) => {
    try {
      await adminFetch('/api/admin/lessons', {
        method: 'POST',
        body: JSON.stringify({ ...lesson, isPublished: !lesson.isPublished }),
      });
      await invalidateCmsBootstrap();
      toast(
        lesson.isPublished ? 'Lesson Unpublished' : 'Lesson Published',
        `${lesson.title} visibility updated on site.`,
        'info'
      );
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleMoveLesson = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= filteredLessons.length) return;
    const copy = [...filteredLessons];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    try {
      await adminFetch('/api/admin/lessons/reorder', {
        method: 'PUT',
        body: JSON.stringify({ orderedIds: copy.map((l) => l.id) }),
      });
      await invalidateCmsBootstrap();
      await loadData();
    } catch (err: any) {
      toast('Reorder Failed', err.message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'course') {
        await adminFetch(`/api/admin/courses/${encodeURIComponent(deleteTarget.id)}`, {
          method: 'DELETE',
        });
      } else {
        await adminFetch(`/api/admin/lessons/${encodeURIComponent(deleteTarget.id)}`, {
          method: 'DELETE',
        });
      }
      await invalidateCmsBootstrap();
      toast('Deleted', `${deleteTarget.label} removed from site.`, 'info');
      setDeleteTarget(null);
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  if (loading) {
    return <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('courses')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              mode === 'courses'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Courses ({courses.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('lessons')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              mode === 'lessons'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Lessons ({lessons.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={mode === 'courses' ? 'Search courses...' : 'Search lessons...'}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
            />
          </div>
          {mode === 'lessons' && (
            <select
              value={filterCourseId}
              onChange={(e) => setFilterCourseId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="all">All Tracks</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              if (mode === 'courses') {
                setIsNewCourse(true);
                setCourseIdTouched(false);
                setEditingCourse({ ...EMPTY_COURSE, sortOrder: courses.length + 1 });
              } else {
                const defaultCourseId =
                  filterCourseId === 'all' ? courses[0]?.id || 'html' : filterCourseId;
                openLessonEditor(
                  {
                    ...EMPTY_LESSON,
                    courseId: defaultCourseId,
                    languageId: defaultCourseId,
                    orderIndex: filteredLessons.length + 1,
                  },
                  true
                );
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {mode === 'courses' ? 'New Course' : 'New Lesson'}
          </button>
        </div>
      </div>

      {/* Courses List */}
      {mode === 'courses' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                  <th className="py-3 px-4 font-semibold">Order</th>
                  <th className="py-3 px-4 font-semibold">Course</th>
                  <th className="py-3 px-4 font-semibold">Category &amp; Level</th>
                  <th className="py-3 px-4 font-semibold">Lessons</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCourses.map((course, idx) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 tabular-nums font-semibold text-slate-500">
                      #{course.sortOrder}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: course.color || '#4f46e5' }}
                        />
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{course.name}</p>
                          <p className="text-[11px] text-slate-500 truncate max-w-xs">
                            {course.shortDesc}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {course.category}
                      </span>
                      <span className="text-slate-400"> · {course.difficulty}</span>
                    </td>
                    <td className="py-3 px-4 tabular-nums">{course.lessonCount}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          course.isPublished
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {course.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleCoursePublish(course)}
                          title={course.isPublished ? 'Unpublish' : 'Publish'}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {course.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCourse(idx, -1)}
                          disabled={idx === 0 || Boolean(search)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCourse(idx, 1)}
                          disabled={idx === filteredCourses.length - 1 || Boolean(search)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewCourse(false);
                            setCourseIdTouched(true);
                            setEditingCourse({ ...course });
                          }}
                          title="Edit course"
                          className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ type: 'course', id: course.id, label: course.name })
                          }
                          className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Lessons List */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                  <th className="py-3 px-4 font-semibold">#</th>
                  <th className="py-3 px-4 font-semibold">Lesson Title</th>
                  <th className="py-3 px-4 font-semibold">Track</th>
                  <th className="py-3 px-4 font-semibold">Level &amp; Time</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLessons.map((lesson, idx) => (
                  <tr key={lesson.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 tabular-nums font-semibold text-slate-500">
                      {lesson.orderIndex}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{lesson.title}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-md">
                        {lesson.description}
                      </p>
                    </td>
                    <td className="py-3 px-4 uppercase font-semibold text-indigo-600 dark:text-indigo-400">
                      {lesson.languageId}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {lesson.difficulty} · {lesson.estimatedMinutes}m
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          lesson.isPublished
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {lesson.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleLessonPublish(lesson)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {lesson.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveLesson(idx, -1)}
                          disabled={idx === 0 || Boolean(search)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveLesson(idx, 1)}
                          disabled={idx === filteredLessons.length - 1 || Boolean(search)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openLessonEditor(lesson, false)}
                          title="Edit lesson"
                          className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ type: 'lesson', id: lesson.id, label: lesson.title })
                          }
                          className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Course Editor Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCourse}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isNewCourse ? 'Create New Course' : `Edit Course: ${editingCourse.name}`}
              </h3>
              <button type="button" onClick={() => setEditingCourse(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Course Name</label>
                <input
                  required
                  value={editingCourse.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    const autoId =
                      isNewCourse && !courseIdTouched
                        ? nextName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                        : editingCourse.id;
                    setEditingCourse({
                      ...editingCourse,
                      name: nextName,
                      id: autoId,
                      slug: autoId || editingCourse.slug,
                    });
                  }}
                  placeholder="e.g. TypeScript Mastery"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">
                  Course ID (slug){!isNewCourse && ' — locked'}
                </label>
                <input
                  required
                  readOnly={!isNewCourse}
                  value={editingCourse.id}
                  onChange={(e) => {
                    setCourseIdTouched(true);
                    setEditingCourse({ ...editingCourse, id: e.target.value, slug: e.target.value });
                  }}
                  placeholder="e.g. typescript"
                  className={`w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono ${
                    !isNewCourse
                      ? 'bg-slate-100 dark:bg-slate-800/40 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-50 dark:bg-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Category</label>
                <input
                  value={editingCourse.category}
                  onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Difficulty</label>
                <select
                  value={editingCourse.difficulty}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, difficulty: e.target.value as CmsCourseRecord['difficulty'] })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Short Tagline</label>
                <input
                  required
                  value={editingCourse.shortDesc}
                  onChange={(e) => setEditingCourse({ ...editingCourse, shortDesc: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Full Description</label>
                <textarea
                  rows={3}
                  required
                  value={editingCourse.description}
                  onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Accent Color</label>
                <input
                  type="text"
                  value={editingCourse.color}
                  onChange={(e) => setEditingCourse({ ...editingCourse, color: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Lesson Count</label>
                <input
                  type="number"
                  value={editingCourse.lessonCount}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, lessonCount: parseInt(e.target.value, 10) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Thumbnail URL</label>
                <input
                  type="text"
                  value={editingCourse.thumbnailUrl}
                  onChange={(e) => setEditingCourse({ ...editingCourse, thumbnailUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Video Embed URL</label>
                <input
                  type="text"
                  value={editingCourse.videoEmbedUrl}
                  onChange={(e) => setEditingCourse({ ...editingCourse, videoEmbedUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={editingCourse.isPublished}
                    onChange={(e) => setEditingCourse({ ...editingCourse, isPublished: e.target.checked })}
                  />
                  Published on Website
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={editingCourse.isPopular}
                    onChange={(e) => setEditingCourse({ ...editingCourse, isPopular: e.target.checked })}
                  />
                  Popular Badge
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Course'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lesson Editor Modal */}
      {editingLesson && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLesson}
            className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isNewLesson ? 'Create New Lesson' : `Edit Lesson: ${editingLesson.title}`}
              </h3>
              <button type="button" onClick={() => setEditingLesson(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">
                  Lesson ID{!isNewLesson && ' — locked'}
                </label>
                <input
                  required
                  readOnly={!isNewLesson}
                  value={editingLesson.id}
                  onChange={(e) => {
                    setLessonIdTouched(true);
                    setEditingLesson({ ...editingLesson, id: e.target.value, slug: e.target.value });
                  }}
                  placeholder="html-tables"
                  className={`w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono ${
                    !isNewLesson
                      ? 'bg-slate-100 dark:bg-slate-800/40 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-50 dark:bg-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Course / Track</label>
                <select
                  required
                  value={editingLesson.courseId}
                  onChange={(e) =>
                    setEditingLesson({ ...editingLesson, courseId: e.target.value, languageId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.id})
                    </option>
                  ))}
                  {!courses.some((c) => c.id === editingLesson.courseId) && (
                    <option value={editingLesson.courseId}>{editingLesson.courseId}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Order Index &amp; Minutes</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={editingLesson.orderIndex}
                    onChange={(e) =>
                      setEditingLesson({ ...editingLesson, orderIndex: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                  <input
                    type="number"
                    min={1}
                    value={editingLesson.estimatedMinutes}
                    onChange={(e) =>
                      setEditingLesson({
                        ...editingLesson,
                        estimatedMinutes: parseInt(e.target.value, 10) || 10,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Lesson Title</label>
                <input
                  required
                  value={editingLesson.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    const autoId =
                      isNewLesson && !lessonIdTouched
                        ? `${editingLesson.languageId}-${nextTitle
                            .trim()
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '')}`
                        : editingLesson.id;
                    setEditingLesson({
                      ...editingLesson,
                      title: nextTitle,
                      id: autoId,
                      slug: autoId || editingLesson.slug,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Difficulty</label>
                <select
                  value={editingLesson.difficulty}
                  onChange={(e) =>
                    setEditingLesson({
                      ...editingLesson,
                      difficulty: e.target.value as CmsLessonRecord['difficulty'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-500 mb-1">Summary Description</label>
                <input
                  required
                  value={editingLesson.description}
                  onChange={(e) => setEditingLesson({ ...editingLesson, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">What Is It</label>
                  <textarea
                    rows={2}
                    value={editingLesson.whatIsIt}
                    onChange={(e) => setEditingLesson({ ...editingLesson, whatIsIt: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Why Use It</label>
                  <textarea
                    rows={2}
                    value={editingLesson.whyUseIt}
                    onChange={(e) => setEditingLesson({ ...editingLesson, whyUseIt: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">HTML / Main Code</label>
                  <textarea
                    rows={4}
                    value={editingLesson.exampleCode}
                    onChange={(e) => setEditingLesson({ ...editingLesson, exampleCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 text-emerald-300 border border-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">CSS Code (optional)</label>
                  <textarea
                    rows={4}
                    value={editingLesson.cssCode}
                    onChange={(e) => setEditingLesson({ ...editingLesson, cssCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sky-300 border border-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">JS Code (optional)</label>
                  <textarea
                    rows={4}
                    value={editingLesson.jsCode}
                    onChange={(e) => setEditingLesson({ ...editingLesson, jsCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 text-amber-300 border border-slate-800 font-mono"
                  />
                </div>
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Expected Output</label>
                  <textarea
                    rows={2}
                    value={editingLesson.expectedOutput}
                    onChange={(e) => setEditingLesson({ ...editingLesson, expectedOutput: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Explanation</label>
                  <textarea
                    rows={2}
                    value={editingLesson.explanation}
                    onChange={(e) => setEditingLesson({ ...editingLesson, explanation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="sm:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Important Notes (one per line)</label>
                  <textarea
                    rows={2}
                    value={notesText}
                    onChange={(e) => setNotesText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 mb-1">Common Mistakes (one per line)</label>
                  <textarea
                    rows={2}
                    value={mistakesText}
                    onChange={(e) => setMistakesText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-500 mb-1">Practice Challenge JSON (optional)</label>
                <textarea
                  rows={3}
                  value={practiceJson}
                  onChange={(e) => setPracticeJson(e.target.value)}
                  placeholder='{"title":"Practice","instructions":"...","starterCode":"...","hint":"..."}'
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold pt-1">
                <input
                  type="checkbox"
                  checked={editingLesson.isPublished}
                  onChange={(e) => setEditingLesson({ ...editingLesson, isPublished: e.target.checked })}
                />
                Published on Website
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLesson(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Lesson'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Explicit Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Confirm Deletion
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Delete {deleteTarget.type} <strong>{deleteTarget.label}</strong>? This removes it from the MySQL CMS database.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
