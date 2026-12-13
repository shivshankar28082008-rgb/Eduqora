import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  BookOpen,
  Terminal,
  Code2,
  FileText,
  ArrowRight,
  Network,
  Gamepad2,
} from 'lucide-react';
import { searchService } from '../services/searchService';
import { SearchResultItem } from '../types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (route: string) => void;
}

const QUICK_JUMPS = [
  { label: 'Online Code Lab IDE', subtitle: 'Write & run HTML, CSS, JS', url: '#/code-lab', icon: Code2 },
  { label: 'HTML5 Tag Reference', subtitle: 'Every tag & Hinglish guide', url: '#/html-reference', icon: FileText },
  { label: 'DSA Visualizer', subtitle: 'Interactive sorting & trees', url: '#/dsa', icon: Network },
  { label: 'Python Track', subtitle: 'Beginner automation & logic', url: '#/learn/python', icon: Terminal },
  { label: 'SQL Track', subtitle: 'Live database queries', url: '#/learn/sql', icon: BookOpen },
  { label: 'Game Zone', subtitle: 'Bug Hunter & 12 coding games', url: '#/game-zone', icon: Gamepad2 },
];

export const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'lesson' | 'language' | 'project' | 'resource'>('all');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const raw = searchService.search(query);
    const filtered = activeFilter === 'all' ? raw : raw.filter((r) => r.type === activeFilter);
    setResults(filtered);
    setSelectedIndex(0);
  }, [query, activeFilter]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex].url);
    }
  };

  const handleSelect = (url: string) => {
    onNavigate(url);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global curriculum and tool search"
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 gap-3">
          <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <label htmlFor="global-search-input" className="sr-only">
            Search lessons, languages, tags, SQL, or projects
          </label>
          <input
            id="global-search-input"
            ref={inputRef}
            type="text"
            placeholder="Search lessons, HTML tags, DSA, SQL, or projects..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 text-base outline-none font-medium"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
            ESC
          </span>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 overflow-x-auto text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium mr-1 shrink-0">Filter:</span>
          {(['all', 'lesson', 'language', 'project', 'resource'] as const).map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => setActiveFilter(f)}
              className={`px-2.5 py-1 rounded-lg capitalize font-medium whitespace-nowrap shrink-0 transition ${
                activeFilter === f
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              {f === 'all' ? 'All Content' : f + 's'}
            </button>
          ))}
        </div>

        {/* Results or Quick Jumps */}
        <div className="max-h-96 overflow-y-auto p-3">
          {!query.trim() ? (
            <div className="space-y-3">
              <p className="px-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Popular destinations
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {QUICK_JUMPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      key={item.url}
                      onClick={() => handleSelect(item.url)}
                      className="flex items-center gap-3 p-3 rounded-xl text-left border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition"
                    >
                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-slate-500 dark:text-slate-400 space-y-3">
              <Search className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No results found for &ldquo;{query}&rdquo;
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Try keywords like &ldquo;flexbox&rdquo;, &ldquo;div&rdquo;, &ldquo;Python&rdquo;, &ldquo;SQL&rdquo;, or &ldquo;binary search&rdquo;.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveFilter('all');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  Clear search
                </button>
                <button
                  type="button"
                  onClick={() => handleSelect('#/code-lab')}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition"
                >
                  Open Code Lab
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleSelect(item.url)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left flex items-center justify-between p-3 rounded-xl cursor-pointer transition ${
                    selectedIndex === idx
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex-shrink-0">
                      {item.type === 'lesson' && <BookOpen className="w-4 h-4 text-indigo-500" />}
                      {item.type === 'language' && <Terminal className="w-4 h-4 text-emerald-500" />}
                      {item.type === 'project' && <Code2 className="w-4 h-4 text-amber-500" />}
                      {item.type === 'resource' && <FileText className="w-4 h-4 text-cyan-500" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-[11px] capitalize text-slate-500 dark:text-slate-400 shrink-0">
                          {item.type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">
                ↑↓
              </kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">
                ↵
              </kbd>{' '}
              Open
            </span>
          </div>
          <span>Codevaible Learning Lab</span>
        </div>
      </div>
    </div>
  );
};
