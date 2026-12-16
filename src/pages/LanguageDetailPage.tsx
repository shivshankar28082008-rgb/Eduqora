import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Clock, CheckCircle2, Play, ArrowRight, Code2, Tag, Search } from 'lucide-react';
import { lessonService } from '../services/lessonService';
import { subscribeCmsBootstrap } from '../services/cmsService';
import { DifficultyLevel, LanguageId } from '../types';

interface LanguageDetailPageProps {
  languageId: LanguageId;
  onNavigate: (route: string) => void;
}

export const LanguageDetailPage: React.FC<LanguageDetailPageProps> = ({ languageId, onNavigate }) => {
  const [cmsTick, setCmsTick] = useState(0);

  useEffect(() => {
    return subscribeCmsBootstrap(() => setCmsTick((t) => t + 1));
  }, []);

  const language = useMemo(() => lessonService.getLanguageById(languageId), [languageId, cmsTick]);
  const lessons = useMemo(() => lessonService.getLessonsByLanguage(languageId), [languageId, cmsTick]);
  const progress = lessonService.getLanguageProgress(languageId);
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (difficultyFilter !== 'All' && lesson.difficulty !== difficultyFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.description.toLowerCase().includes(q) ||
        String(lesson.order).includes(q)
      );
    });
  }, [lessons, searchQuery, difficultyFilter]);

  if (!language) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200">Language Not Found</h2>
        <p className="text-sm text-slate-500 mt-2">The requested curriculum track does not exist.</p>
        <button
          onClick={() => onNavigate('#/learn')}
          className="mt-6 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg"
        >
          ← Return to Library
        </button>
      </div>
    );
  }

  const completedCount = lessons.filter(l => lessonService.isLessonCompleted(l.id)).length;
  const totalMinutes = lessons.reduce((acc, curr) => acc + curr.estimatedMinutes, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Back button */}
      <button
        onClick={() => onNavigate('#/learn')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 mb-6 transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Learning Library
      </button>

      {/* Curriculum Header Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm mb-10">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${language.badgeBg}`}>
                {language.difficulty}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> ~{totalMinutes} mins total
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              {language.name} Curriculum
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
              {language.description}
            </p>
          </div>

          <button
            onClick={() => onNavigate(`#/code-lab?lang=${language.id}`)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition whitespace-nowrap self-start"
          >
            <Code2 className="w-4 h-4" />
            Open {language.name} in Code Lab
          </button>
        </div>

        {/* Progress summary bar */}
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold mb-2 text-slate-700 dark:text-slate-300">
            <span>Course Completion</span>
            <span className="text-indigo-600 dark:text-indigo-400">{progress}% ({completedCount} of {lessons.length} lessons)</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            Lessons unlock completion when you type and pass the solution in each lesson&apos;s live sandbox.
          </p>
        </div>
      </div>

      {/* Video Masterclass / Overview */}
      {language.videoEmbedUrl && (
        <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {language.name} Video Masterclass
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Watch the complete tutorial while learning concepts and coding hands-on
              </p>
            </div>
          </div>
          <div className="w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm">
            <iframe
              className="w-full h-full"
              src={language.videoEmbedUrl}
              title={`${language.name} Video Masterclass`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Dedicated HTML Tags Reference Section */}
      {language.id === 'html' && (
        <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-indigo-950 via-slate-900 to-[#0c1222] text-white border border-indigo-900/60 shadow-md mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold uppercase tracking-wider border border-indigo-400/30">
                <Tag className="w-3.5 h-3.5" />
                <span>Learn &rarr; HTML Reference</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white">
                Complete HTML Tags Reference &amp; Hinglish Guide
              </h3>
              <p className="text-xs sm:text-sm text-indigo-200/90 leading-relaxed">
                Explore all HTML5 elements, semantic structures, void tags, attributes, events, and modern CSS alternatives for obsolete elements with an interactive live Code Lab and interview prep.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
              <button
                onClick={() => onNavigate('#/html-reference')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition"
              >
                <BookOpen className="w-4 h-4" />
                <span>Open HTML Reference</span>
              </button>
              <button
                onClick={() => onNavigate('#/html-practice')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-200 font-semibold text-xs border border-indigo-700/50 transition"
              >
                <Code2 className="w-4 h-4" />
                <span>Practice Lab</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-500" />
            Curriculum Modules ({filteredLessons.length}/{lessons.length})
          </h2>

          {lessons.length > 5 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${language.name} modules...`}
                  aria-label={`Search ${language.name} curriculum modules`}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52"
                />
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficultyFilter(lvl)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                      difficultyFilter === lvl
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {lessons.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500">
            Lessons for this track are currently being organized.
          </div>
        ) : filteredLessons.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 text-sm">
            No modules match your filter.{' '}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDifficultyFilter('All');
              }}
              className="text-indigo-600 dark:text-indigo-400 font-semibold underline ml-1"
            >
              Reset filters
            </button>
          </div>
        ) : (
          filteredLessons.map((lesson) => {
            const isCompleted = lessonService.isLessonCompleted(lesson.id);

            return (
              <div
                key={lesson.id}
                onClick={() => onNavigate(`#/learn/${language.id}/${lesson.id}`)}
                className={`flex items-center justify-between p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border cursor-pointer transition duration-150 ${
                  isCompleted
                    ? 'border-emerald-200/80 dark:border-emerald-950/60 hover:border-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:shadow-xs'
                }`}
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono font-bold text-sm text-slate-400 dark:text-slate-500 mt-0.5">
                    {String(lesson.order).padStart(2, '0')}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {lesson.title}
                      </h3>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {lesson.difficulty}
                      </span>
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.2 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {lesson.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="hidden sm:inline-flex items-center text-xs text-slate-400 font-medium">
                    <Clock className="w-3 h-3 mr-1" /> {lesson.estimatedMinutes}m
                  </span>
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
