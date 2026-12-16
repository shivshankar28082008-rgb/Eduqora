import React, { useEffect, useState } from 'react';
import { Search, ArrowRight, Network, Tag, X, RotateCcw } from 'lucide-react';
import { lessonService } from '../services/lessonService';
import { subscribeCmsBootstrap } from '../services/cmsService';
import { LanguageIcon } from '../components/LanguageIcon';

interface LearnPageProps {
  onNavigate: (route: string) => void;
}

export const LearnPage: React.FC<LearnPageProps> = ({ onNavigate }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [languages, setLanguages] = useState(() => lessonService.getLanguages());

  useEffect(() => {
    setLanguages(lessonService.getLanguages());
    return subscribeCmsBootstrap(() => {
      setLanguages(lessonService.getLanguages());
    });
  }, []);

  const filteredLanguages = languages.filter((lang) => {
    const matchesSearch =
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.shortDesc.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDiff = selectedDifficulty === 'all' || lang.difficulty === selectedDifficulty;
    return matchesSearch && matchesDiff;
  });

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedDifficulty('all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Header */}
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
          Codevaible Curriculums · {languages.length} Language Tracks
        </p>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
          Learning Library
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
          Clear explanations, syntax blueprints, and live browser practice. Pick a language to explore its structured modules.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="relative w-full sm:w-80">
          <label htmlFor="learn-search-input" className="sr-only">
            Search programming language or skill
          </label>
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="learn-search-input"
            type="text"
            placeholder="Search language or skill..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20 border border-transparent focus:border-indigo-500 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear language search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium mr-1 hidden sm:inline shrink-0">
            Difficulty:
          </span>
          {(['all', 'Beginner', 'Intermediate', 'Advanced'] as const).map((diff) => (
            <button
              type="button"
              key={diff}
              onClick={() => setSelectedDifficulty(diff)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg font-medium whitespace-nowrap shrink-0 transition ${
                selectedDifficulty === diff
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {diff === 'all' ? 'All Levels' : diff}
            </button>
          ))}
        </div>
      </div>

      {/* Featured: DSA with HTML & HTML Reference Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
        <div
          onClick={() => onNavigate('#/dsa')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('#/dsa');
            }
          }}
          className="p-6 rounded-2xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 border border-indigo-700/50 text-white shadow-md cursor-pointer hover:border-indigo-500 transition-all flex flex-col justify-between gap-5 group"
        >
          <div className="space-y-2">
            <p className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5" />
              <span>Interactive Visualizer</span>
            </p>
            <h2 className="text-xl font-bold tracking-tight text-white group-hover:text-indigo-200 transition-colors">
              DSA with HTML — Learn, Visualize &amp; Practice
            </h2>
            <p className="text-xs sm:text-sm text-indigo-200/90 leading-relaxed">
              Master Data Structures and Algorithms through step-by-step HTML visualizations, JavaScript code, and practice questions.
            </p>
          </div>

          <div>
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-950 font-bold text-xs shadow-sm group-hover:bg-indigo-50 transition">
              <span>Open DSA Section</span>
              <ArrowRight className="w-4 h-4 text-indigo-600" />
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('#/html-reference')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('#/html-reference');
            }
          }}
          className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 border border-slate-700/60 text-white shadow-md cursor-pointer hover:border-emerald-400 transition-all flex flex-col justify-between gap-5 group"
        >
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>Reference Hub</span>
            </p>
            <h2 className="text-xl font-bold tracking-tight text-white group-hover:text-emerald-300 transition-colors">
              HTML5 Tags Reference &amp; Hinglish Guide
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every standard HTML5 element, semantic container, form control, and modern CSS replacement with live preview examples.
            </p>
          </div>

          <div>
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-sm group-hover:bg-emerald-500 transition">
              <span>Explore All Tags</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </span>
          </div>
        </div>
      </div>

      {/* Language Tracks Grid or Empty State */}
      {filteredLanguages.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No tracks match your current filter
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? `No language track found for "${searchQuery}" at ${selectedDifficulty === 'all' ? 'any level' : `${selectedDifficulty} level`}.`
              : `No tracks found at ${selectedDifficulty} level.`}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredLanguages.map((lang) => {
            const progress = lessonService.getLanguageProgress(lang.id);

            return (
              <div
                key={lang.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 hover:border-indigo-500/50 hover:shadow-md transition duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div
                      style={{ backgroundColor: `${lang.color}15`, borderColor: `${lang.color}30` }}
                      className="w-12 h-12 rounded-xl flex items-center justify-center border"
                    >
                      <LanguageIcon id={lang.id} size={28} />
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{lang.difficulty}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{lang.lessonCount} Lessons</span>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {lang.name}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {lang.description}
                  </p>

                  {lang.videoEmbedUrl && (
                    <div className="mt-4 rounded-xl overflow-hidden aspect-video bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <iframe
                        className="w-full h-full"
                        src={lang.videoEmbedUrl}
                        title={`${lang.name} Video Tutorial`}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    </div>
                  )}

                  {/* Progress bar */}
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-400 tabular-nums">
                      <span>Progress</span>
                      <span className="text-indigo-600 dark:text-indigo-400">{progress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                    {lang.lessonCount} Modules
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(`#/learn/${lang.id}`)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white hover:bg-indigo-600 dark:hover:bg-indigo-600 text-xs font-semibold transition"
                  >
                    <span>Open Track</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
