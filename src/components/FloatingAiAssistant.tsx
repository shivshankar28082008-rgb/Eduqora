import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  X,
  Send,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  RotateCcw,
  Copy,
  Check,
} from 'lucide-react';
import { getBackendBaseUrl } from '../services/apiConfig';
import { matchFallbackLocalAnswer, matchInstantLocalAnswer } from '../data/localAiAnswers';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  stepsToSolve?: string[];
  codeHint?: string;
  followUps?: string[];
}

interface FloatingAiAssistantProps {
  currentRoute: string;
}

const QUICK_QUESTIONS = [
  'What can I do in Code Lab?',
  'How do I center a div cleanly in CSS?',
  'What is the difference between == and === in JS?',
  'Why does a segmentation fault happen in C++?',
  'When should I use SQL WHERE vs HAVING?',
];

export const FloatingAiAssistant: React.FC<FloatingAiAssistantProps> = ({ currentRoute }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && sessionStorage.getItem('codevaible-ai-hidden') === '1';
    } catch {
      return false;
    }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const askQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: ChatItem = {
      id: `q-${Date.now()}`,
      role: 'user',
      text: q,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // 1. Instant local answers for greetings, identity, and Codevaible platform questions (works without API)
    const instantMatch = matchInstantLocalAnswer(q);
    if (instantMatch) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: instantMatch.answer,
          stepsToSolve: instantMatch.stepsToSolve,
          codeHint: instantMatch.codeHint,
          followUps: instantMatch.followUps,
        },
      ]);
      return;
    }

    setLoading(true);

    try {
      const baseUrl = getBackendBaseUrl();
      const historyPayload = messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const endpoints = [`${baseUrl}/api/ai/ask`, '/api/ai/ask'];
      let response: Response | null = null;
      let lastErr: any = null;

      for (const ep of endpoints) {
        try {
          response = await fetch(ep, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              question: q,
              pageContext: currentRoute || '/',
              history: historyPayload,
            }),
          });
          break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!response) {
        throw lastErr || new Error('Could not connect to AI Assistant server.');
      }

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'Here is how to solve that:',
          stepsToSolve: Array.isArray(data.stepsToSolve) ? data.stepsToSolve : [],
          codeHint: typeof data.codeHint === 'string' ? data.codeHint : '',
          followUps: Array.isArray(data.followUps) ? data.followUps : [],
        },
      ]);
    } catch {
      // 2. Fallback to built-in stored coding answers when live API is unavailable
      const fallback = matchFallbackLocalAnswer(q, currentRoute || '/');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: fallback.answer,
          stepsToSolve: fallback.stepsToSolve,
          codeHint: fallback.codeHint,
          followUps: fallback.followUps,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyHint = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDismissWidget = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(false);
    setIsDismissed(true);
    try {
      sessionStorage.setItem('codevaible-ai-hidden', '1');
    } catch {
      // ignore storage errors
    }
  };

  if (isDismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end">
      {/* Chat Popover Panel */}
      {isOpen && (
        <div
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[75dvh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          role="dialog"
          aria-label="Codevaible AI Question & Solution Assistant"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Codevaible AI Helper
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Ask doubts · Get problem solutions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="min-w-[34px] min-h-[34px] rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Helper"
                className="min-w-[34px] min-h-[34px] rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                    Quick Questions
                  </span>
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => askQuestion(q)}
                      disabled={loading}
                      className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 bg-slate-50/60 dark:bg-slate-800/40 text-xs font-medium text-slate-700 dark:text-slate-200 transition flex items-center gap-2"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                if (m.role === 'user') {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[85%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-indigo-600 text-white text-xs leading-relaxed">
                        {m.text}
                      </div>
                    </div>
                  );
                }

                if (m.role === 'error') {
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{m.text}</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl rounded-tl-sm bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 space-y-2.5"
                  >
                    <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>

                    {m.stepsToSolve && m.stepsToSolve.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-slate-200/80 dark:border-slate-700">
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 block">
                          Solution Steps
                        </span>
                        <ul className="space-y-1">
                          {m.stepsToSolve.map((step, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.codeHint && (
                      <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto relative">
                        <button
                          type="button"
                          onClick={() => handleCopyHint(m.id, m.codeHint!)}
                          aria-label="Copy snippet"
                          className="absolute top-1.5 right-1.5 p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        <pre className="pr-6 whitespace-pre-wrap">{m.codeHint}</pre>
                      </div>
                    )}

                    {m.followUps && m.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.followUps.map((f, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={loading}
                            onClick={() => askQuestion(f)}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 text-left transition"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {loading && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                <span>Finding answer...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Question Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-end gap-2"
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  askQuestion(input);
                }
              }}
              placeholder="Ask any question or paste an error..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none text-xs text-slate-900 dark:text-white resize-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="min-w-[42px] min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center transition shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right AI Agent Launcher with Close/Dismiss Button */}
      <div className="inline-flex items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 border border-indigo-500/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-label={isOpen ? 'Close Codevaible AI Helper' : 'Open Codevaible AI Helper'}
          className="min-h-[48px] pl-4 pr-3 py-3 hover:bg-indigo-700 inline-flex items-center gap-2 text-xs font-bold transition whitespace-nowrap"
        >
          <Bot className="w-5 h-5 shrink-0" />
          <span>{isOpen ? 'Close AI' : 'Ask AI'}</span>
        </button>
        <button
          type="button"
          onClick={handleDismissWidget}
          title="Hide Ask AI"
          aria-label="Hide Ask AI button"
          className="min-w-[40px] min-h-[48px] px-2.5 flex items-center justify-center border-l border-indigo-500/50 hover:bg-indigo-700/90 text-indigo-100 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
