import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  BookOpen,
  Sparkles,
  AlertCircle,
  Check,
  Code2,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  Target,
  Lock,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Columns2,
} from 'lucide-react';
import { lessonService } from '../services/lessonService';
import { subscribeCmsBootstrap } from '../services/cmsService';
import { executionService } from '../services/executionService';
import { CodeEditor } from '../components/CodeEditor';
import { LivePreview } from '../components/LivePreview';
import { LanguageIcon } from '../components/LanguageIcon';
import { useToast } from '../components/Toast';
import { gameAudio } from '../utils/gameAudio';
import { updatePageSEO } from '../services/seoService';
import { Lesson, LanguageId, ConsoleOutputMessage } from '../types';

const SANDBOX_HEIGHT_KEY = 'codevaible-lesson-sandbox-height';
const SANDBOX_HEIGHT_PRESETS = [
  { label: 'S', title: 'Compact (280px)', value: 280 },
  { label: 'M', title: 'Standard (380px)', value: 380 },
  { label: 'L', title: 'Tall (520px)', value: 520 },
  { label: 'XL', title: 'Extra Tall (660px)', value: 660 },
] as const;

interface LessonDetailPageProps {
  languageId: LanguageId;
  lessonId: string;
  onNavigate: (route: string) => void;
}

const DRAFT_HANDOFF_KEY = 'codevaible-draft-handoff';

interface ExecutionOutcome {
  executed: boolean;
  hasError: boolean;
  errorText?: string;
}

interface VerificationFeedback {
  checked: boolean;
  passed: boolean;
  message: string;
  missingItems?: string[];
}

function stripCommentsForVerification(code: string): string {
  return code
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ')
    .replace(/^\s*--.*$/gm, ' ');
}

function verifyTypedSolution(
  lesson: Lesson,
  rawCode: string,
  execOutcome: ExecutionOutcome
): VerificationFeedback {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return {
      checked: true,
      passed: false,
      message: 'Your sandbox is empty. Read Your Task above and type your code by hand before clicking Run & Verify.',
    };
  }

  if (lesson.languageId === 'html') {
    if (/\sstyle\s*=/i.test(trimmed) || /<style\b/i.test(trimmed) || /<script\b/i.test(trimmed)) {
      return {
        checked: true,
        passed: false,
        message: 'Use pure HTML only in this HTML lesson — remove inline CSS (style=...), <style>, or <script> tags.',
      };
    }
  }

  if (lesson.languageId === 'css') {
    if (/<style\b|<\/style>|<html\b|<body\b/i.test(trimmed)) {
      return {
        checked: true,
        passed: false,
        message: 'Write pure CSS rules only in this CSS lesson (no <style> or HTML wrapper tags needed).',
      };
    }
  }

  if (execOutcome.hasError) {
    return {
      checked: true,
      passed: false,
      message: execOutcome.errorText
        ? `Fix the error before completing: ${execOutcome.errorText}`
        : 'Fix the syntax or runtime error in your code and click Run & Verify again.',
    };
  }

  const codeToCheck = stripCommentsForVerification(trimmed);
  const practice = lesson.practice;
  const missingItems: string[] = [];

  if (practice?.requiredPatterns && practice.requiredPatterns.length > 0) {
    for (const req of practice.requiredPatterns) {
      if (req.isRegex) {
        try {
          const regex = new RegExp(req.pattern, 'i');
          if (!regex.test(codeToCheck)) {
            missingItems.push(req.label);
          }
        } catch {
          if (!codeToCheck.toLowerCase().includes(req.pattern.toLowerCase())) {
            missingItems.push(req.label);
          }
        }
      } else if (!codeToCheck.toLowerCase().includes(req.pattern.toLowerCase())) {
        missingItems.push(req.label);
      }
    }
  } else if (practice?.expectedKeyword) {
    if (!codeToCheck.toLowerCase().includes(practice.expectedKeyword.toLowerCase())) {
      missingItems.push(practice.expectedKeyword);
    }
  }

  if (missingItems.length > 0) {
    return {
      checked: true,
      passed: false,
      message: 'Your code ran, but some required parts of the task are missing:',
      missingItems,
    };
  }

  return {
    checked: true,
    passed: true,
    message: 'Great work! Your hand-typed solution passed verification and unlocked lesson completion.',
  };
}

export const LessonDetailPage: React.FC<LessonDetailPageProps> = ({
  languageId,
  lessonId,
  onNavigate,
}) => {
  const { toast } = useToast();
  const [cmsTick, setCmsTick] = useState(0);
  const [lesson, setLesson] = useState<Lesson | undefined>(lessonService.getLessonById(lessonId));
  const [editorCode, setEditorCode] = useState<string>('');
  const [compiledHtml, setCompiledHtml] = useState<string>('');
  const [consoleMessages, setConsoleMessages] = useState<ConsoleOutputMessage[]>([]);
  const [sqlResult, setSqlResult] = useState<any>(undefined);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [outputRevealed, setOutputRevealed] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [verificationResult, setVerificationResult] = useState<VerificationFeedback | null>(null);
  const [isSandboxFullscreen, setIsSandboxFullscreen] = useState<boolean>(false);
  const [sandboxViewMode, setSandboxViewMode] = useState<'split' | 'code' | 'preview'>('split');
  const [sandboxHeightPx, setSandboxHeightPx] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SANDBOX_HEIGHT_KEY));
      if (saved >= 240 && saved <= 760) return saved;
    } catch {
      // ignore storage errors
    }
    return 380;
  });
  const [audioMuted, setAudioMuted] = useState<boolean>(() => gameAudio.isMuted());
  const currentExecIdRef = useRef<string>('');

  useEffect(() => {
    return subscribeCmsBootstrap(() => setCmsTick((t) => t + 1));
  }, []);

  const allLessonsInLang = lessonService.getLessonsByLanguage(languageId);
  const language = lessonService.getLanguageById(languageId);
  const nextLesson = lessonService.getNextLesson(lessonId);
  const prevLesson = lessonService.getPrevLesson(lessonId);

  useEffect(() => {
    if (cmsTick === 0) return;
    const updated = lessonService.getLessonById(lessonId) || lessonService.getLessonsByLanguage(languageId)[0];
    if (updated) {
      setLesson(updated);
    }
  }, [cmsTick, lessonId, languageId]);

  const handleChangeSandboxHeight = (px: number) => {
    const clamped = Math.max(240, Math.min(760, px));
    setSandboxHeightPx(clamped);
    try {
      localStorage.setItem(SANDBOX_HEIGHT_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !audioMuted;
    setAudioMuted(nextMuted);
    gameAudio.setMuted(nextMuted);
    if (!nextMuted) {
      gameAudio.playQuizAnswer(true);
    }
  };

  // Fullscreen keyboard Escape handler & body scroll lock
  useEffect(() => {
    if (!isSandboxFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSandboxFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isSandboxFullscreen]);

  // Listen for sandbox iframe console output & runtime errors
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && (e.data.source === 'codevaible-code-runner' || e.data.source === 'eduqora-code-runner')) {
        if (e.data.executionId && currentExecIdRef.current && e.data.executionId !== currentExecIdRef.current) {
          return;
        }
        const newMsg: ConsoleOutputMessage = {
          id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
          type: e.data.type || 'log',
          text: e.data.text || '',
          file: e.data.file,
          line: e.data.line,
          column: e.data.col,
          timestamp: e.data.timestamp || new Date().toLocaleTimeString(),
        };
        setConsoleMessages((prev) => [...prev.slice(-50), newMsg]);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Initialize every lesson with an EMPTY sandbox so students type code by hand
  useEffect(() => {
    const loaded = lessonService.getLessonById(lessonId) || allLessonsInLang[0];
    if (loaded) {
      setLesson(loaded);
      setEditorCode('');
      setCompiledHtml('');
      setConsoleMessages([]);
      setSqlResult(undefined);
      setVerificationResult(null);
      setOutputRevealed(false);
      setIsCompleted(lessonService.isLessonCompleted(loaded.id));
      lessonService.setLastVisited(loaded.languageId, loaded.id, loaded.title);

      const langName = language?.name || loaded.languageId.toUpperCase();
      const rawTitle = `${loaded.title} (${langName}) | Codevaible`;
      const seoTitle = rawTitle.length <= 60 ? rawTitle : `${loaded.title} | Codevaible`.slice(0, 60);
      const baseDesc = `${loaded.description} Practice ${langName} interactively with syntax blueprints and live sandbox verification on Codevaible.`;
      const seoDesc = baseDesc.length > 160 ? `${baseDesc.slice(0, 157)}...` : baseDesc;

      updatePageSEO({
        title: seoTitle,
        description: seoDesc,
        canonicalPath: `/learn/${loaded.languageId}/${loaded.id}`,
        keywords: `${loaded.title}, ${langName} tutorial, learn ${loaded.languageId}, codevaible`,
        ogType: 'article',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Learn', path: '/learn' },
          { name: langName, path: `/learn/${loaded.languageId}` },
          { name: loaded.title, path: `/learn/${loaded.languageId}/${loaded.id}` },
        ],
        schema: {
          '@type': 'LearningResource',
          name: `${loaded.title} — ${langName}`,
          description: seoDesc,
          learningResourceType: 'Interactive Tutorial',
          educationalLevel: loaded.difficulty,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, languageId]);

  const executeCurrentCode = async (code: string, lang: string): Promise<ExecutionOutcome> => {
    const execId = `lesson-exec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    currentExecIdRef.current = execId;
    setConsoleMessages([]);

    if (!code.trim()) {
      setCompiledHtml('');
      setSqlResult(undefined);
      return { executed: false, hasError: false };
    }

    if (lang === 'html') {
      const bundle = executionService.bundleWebProject(
        [{ name: 'index.html', content: code }],
        execId
      );
      setCompiledHtml(bundle.compiledHtml || '');
      if (bundle.messages.length > 0) {
        setConsoleMessages(bundle.messages);
      }
      return { executed: true, hasError: !bundle.success };
    }

    if (lang === 'css') {
      const cleanCss = code.replace(/<\/?style[^>]*>/gi, '');
      const previewHostHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="styles.css">
</head>
<body style="padding: 16px; font-family: system-ui, sans-serif;">
  <header class="header nav-bar">
    <span class="brand badge">Codevaible</span>
    <nav class="links"><a href="#one">Learn</a><a href="#two">Practice</a></nav>
  </header>
  <div id="hero" class="highlight box box-demo card container grid flex">
    <h1 class="title">CSS Preview Target</h1>
    <h3 class="subtitle">Component Heading</h3>
    <p class="text description">Styled live by your CSS selectors and rules.</p>
    <ul class="list grid"><li>Item One</li><li>Item Two</li><li>Item Three</li></ul>
    <button type="button" class="btn primary">Action Button</button>
  </div>
</body>
</html>`;
      const bundle = executionService.bundleWebProject(
        [
          { name: 'index.html', content: previewHostHtml },
          { name: 'styles.css', content: cleanCss },
        ],
        execId
      );
      setCompiledHtml(bundle.compiledHtml || '');
      if (bundle.messages.length > 0) {
        setConsoleMessages(bundle.messages);
      }
      return { executed: true, hasError: !bundle.success };
    }

    if (lang === 'javascript') {
      const jsHostHtml = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"></head>
<body style="padding: 16px; font-family: system-ui, sans-serif; color: #334155;">
  <div id="output" class="target">
    <p id="status">JavaScript sandbox executed. Inspect the Console tab below.</p>
    <button id="actionBtn" type="button">Run Action</button>
    <input id="inputBox" type="text" value="Codevaible" />
    <ul id="list"><li>Item 1</li></ul>
  </div>
  <script src="script.js"></script>
</body>
</html>`;
      const bundle = executionService.bundleWebProject(
        [
          { name: 'index.html', content: jsHostHtml },
          { name: 'script.js', content: code },
        ],
        execId
      );
      setCompiledHtml(bundle.compiledHtml || '');
      if (bundle.messages.length > 0) {
        setConsoleMessages(bundle.messages);
      }
      return { executed: true, hasError: !bundle.success };
    }

    if (lang === 'sql') {
      const res = await executionService.executeSql(code);
      setConsoleMessages(res.messages);
      setSqlResult(res.sqlResult);

      const sqlRows = res.sqlResult?.rows || [];
      const sqlCols = res.sqlResult?.columns || [];
      const tableHtml =
        sqlCols.length > 0
          ? `
        <div style="overflow-x: auto; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px;">
          <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 12px;">
            <thead>
              <tr style="background: rgba(255,255,255,0.06); border-bottom: 1px solid rgba(255,255,255,0.1);">
                ${sqlCols
                  .map((c) => `<th style="padding: 8px 12px; font-weight: 600; color: #e2e8f0;">${c}</th>`)
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${sqlRows
                .map(
                  (r, i) => `
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.05); background: ${
                  i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)'
                }">
                  ${sqlCols
                    .map(
                      (c) =>
                        `<td style="padding: 8px 12px; white-space: nowrap; color: #cbd5e1;">${
                          r[c] !== null && r[c] !== undefined
                            ? r[c]
                            : '<span style="color:#64748b;font-style:italic;">NULL</span>'
                        }</td>`
                    )
                    .join('')}
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
          : `
        <div style="padding: 24px; text-align: center; color: #94a3b8;">
          ${res.messages
            .map(
              (m) =>
                `<div style="margin-bottom: 6px; color: ${
                  m.type === 'error' ? '#f87171' : m.type === 'success' ? '#34d399' : '#f8fafc'
                };">${m.text}</div>`
            )
            .join('')}
        </div>
      `;

      const outHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { margin: 0; background: #090d16; color: #f1f5f9; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; line-height: 1.6; padding: 16px; box-sizing: border-box; }
            .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.1); color: #94a3b8; font-size: 11px; }
          </style>
        </head>
        <body>
          <div class="header">
            <span>Database Query Result (${sqlRows.length} rows)</span>
            <span>Status: ${res.success ? 'Success' : 'Error'}</span>
          </div>
          ${tableHtml}
        </body>
        </html>
      `;
      setCompiledHtml(outHtml);
      return {
        executed: true,
        hasError: !res.success,
        errorText: res.runtimeError,
      };
    }

    const res =
      lang === 'python'
        ? await executionService.executePython(code)
        : await executionService.executeCompiledLanguage(lang, code);

    setConsoleMessages(res.messages);
    const outHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { margin: 0; background: #090d16; color: #f1f5f9; font-family: monospace; font-size: 13px; line-height: 1.6; padding: 16px; }
          .line { margin-bottom: 4px; }
          .log { color: #f8fafc; }
          .info { color: #38bdf8; }
          .success { color: #34d399; font-weight: bold; }
          .error { color: #f87171; background: rgba(239,68,68,0.1); padding: 4px 8px; border-radius: 4px; }
          .warn { color: #fbbf24; }
        </style>
      </head>
      <body>
        ${res.messages.map((m) => `<div class="line ${m.type}">${m.text}</div>`).join('')}
      </body>
      </html>
    `;
    setCompiledHtml(outHtml);

    const errLower = (res.runtimeError || '').toLowerCase();
    const isCompilerUnavailable =
      errLower.includes('not installed') ||
      errLower.includes('offline') ||
      errLower.includes('connection failed');

    return {
      executed: true,
      hasError: !res.success && !isCompilerUnavailable,
      errorText: !res.success && !isCompilerUnavailable ? res.runtimeError : undefined,
    };
  };

  const handleRunAndVerify = async () => {
    if (!lesson || isRunning) return;
    setIsRunning(true);
    try {
      const outcome = await executeCurrentCode(editorCode, lesson.languageId);
      const verdict = verifyTypedSolution(lesson, editorCode, outcome);
      setVerificationResult(verdict);

      if (verdict.passed) {
        const alreadyDone = lessonService.isLessonCompleted(lesson.id);
        const res = lessonService.markLessonCompleted(lesson.id);
        setIsCompleted(true);
        gameAudio.playLessonComplete(!alreadyDone);

        if (!alreadyDone) {
          confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.7 },
          });
          toast(`Completed: ${lesson.title}`, `+${res.xpGained} XP added to your profile!`, 'success');
        } else {
          toast('Solution Verified', 'Great job! Your typed solution passes all checks.', 'success');
        }
      } else {
        gameAudio.playQuizAnswer(false);
        toast('Verification Incomplete', 'Review the hint below the sandbox and try again.', 'error');
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleResetCode = () => {
    if (!lesson) return;
    setEditorCode('');
    setCompiledHtml('');
    setConsoleMessages([]);
    setSqlResult(undefined);
    setVerificationResult(null);
    toast('Sandbox cleared', 'Type your solution from scratch in the editor.', 'info');
  };

  const handleOpenInCodeLab = () => {
    if (!lesson) return;
    if (lesson.languageId === 'html' || lesson.languageId === 'css' || lesson.languageId === 'javascript') {
      try {
        const files =
          lesson.languageId === 'html'
            ? [{ name: 'index.html', language: 'html', content: editorCode, isEntry: true }]
            : lesson.languageId === 'css'
            ? [
                {
                  name: 'index.html',
                  language: 'html',
                  content: '<h1>CSS Sandbox Preview</h1>\n<p>Linked to styles.css</p>',
                  isEntry: true,
                },
                { name: 'styles.css', language: 'css', content: editorCode },
              ]
            : [
                {
                  name: 'index.html',
                  language: 'html',
                  content: '<h1>JS Sandbox</h1>\n<p>Check the Console tab below.</p>',
                  isEntry: true,
                },
                { name: 'script.js', language: 'javascript', content: editorCode },
              ];
        sessionStorage.setItem(
          DRAFT_HANDOFF_KEY,
          JSON.stringify({
            title: `${lesson.title} Lab`,
            language: lesson.languageId === 'css' ? 'css' : 'html',
            files,
          })
        );
        onNavigate('#/code-lab?draft=1');
        return;
      } catch {
        // Fallback
      }
    }
    onNavigate('#/code-lab');
  };

  const handleBlockedBlueprintCopy = (e: React.SyntheticEvent) => {
    e.preventDefault();
    toast('Blueprint copying disabled', 'Read the syntax blueprint and type it manually in the sandbox below.', 'info');
  };

  const scrollToSandbox = () => {
    const el = document.getElementById('try-it-yourself');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast('Complete the Sandbox Task', 'Type your code by hand and click Run & Verify to unlock completion.', 'info');
  };

  if (!lesson) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Lesson Not Found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          That lesson could not be found. Browse all available tracks in the curriculum library.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/learn')}
          className="min-h-[42px] px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition"
        >
          Return to Learning Library
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Breadcrumbs and Completion Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('#/learn')}
            className="hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap"
          >
            Curriculum
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate(`#/learn/${languageId}`)}
            className="hover:text-indigo-600 dark:hover:text-indigo-400 capitalize inline-flex items-center gap-1 whitespace-nowrap"
          >
            <LanguageIcon id={languageId} size={14} />
            <span>{language?.name || languageId}</span>
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 dark:text-slate-200 font-bold truncate max-w-xs">
            {lesson.title}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isCompleted ? (
            <span className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Completed (+20 XP)</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={scrollToSandbox}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>Verify in Sandbox to Complete (+20 XP)</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Lesson Selector */}
      <div className="lg:hidden mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <label
            htmlFor="mobile-lesson-select"
            className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
          >
            <LanguageIcon id={languageId} size={15} />
            {language?.name} Modules ({allLessonsInLang.length})
          </label>
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold tabular-nums">
            {allLessonsInLang.findIndex((l) => l.id === lesson.id) + 1} of {allLessonsInLang.length}
          </span>
        </div>
        <select
          id="mobile-lesson-select"
          value={lesson.id}
          onChange={(e) => onNavigate(`#/learn/${languageId}/${e.target.value}`)}
          className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-xl px-3 py-2 text-xs font-medium outline-none"
        >
          {allLessonsInLang.map((l, idx) => (
            <option key={l.id} value={l.id}>
              {idx + 1}. {l.title} {lessonService.isLessonCompleted(l.id) ? '(Done)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* 3-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Lesson Navigator */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sticky top-20 max-h-[80vh] overflow-y-auto hidden lg:block">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <LanguageIcon id={languageId} size={18} />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                {language?.name} Modules
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
              {allLessonsInLang.length} Total
            </span>
          </div>

          <div className="space-y-1">
            {allLessonsInLang.map((l, index) => {
              const active = l.id === lesson.id;
              const done = lessonService.isLessonCompleted(l.id);

              return (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => onNavigate(`#/learn/${languageId}/${l.id}`)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition ${
                    active
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-200 dark:border-indigo-800'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate">{l.title}</span>
                  </div>
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />}
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER COLUMN: Detailed Lesson Content & Live Interactive Editor */}
        <article className="lg:col-span-7 space-y-10">
          {/* Header */}
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 tabular-nums">
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                {lesson.difficulty}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> {lesson.estimatedMinutes} min read
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
              {lesson.title}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              {lesson.description}
            </p>
          </div>

          {/* Section: What is it? */}
          <section id="what-is-it" className="space-y-3 pt-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-500" />
              What is it?
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
              {lesson.whatIsIt}
            </p>
          </section>

          {/* Section: Why use it? */}
          <section id="why-use-it" className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Why use it?
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
              {lesson.whyUseIt}
            </p>
          </section>

          {/* Section: YOUR TASK (Placed directly ABOVE Syntax Blueprint) */}
          {lesson.practice && (
            <section
              id="task"
              className="space-y-3 p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/60"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Your Task: {lesson.practice.title}
                </h2>
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
                  {language?.name || lesson.languageId} Only
                </span>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                {lesson.practice.instruction}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Study the Syntax Blueprint below, then type your solution by hand in the empty Live Sandbox and click <strong>Run &amp; Verify</strong> to unlock completion (+20 XP).
              </p>
            </section>
          )}

          {/* Section: Syntax Blueprint (Non-selectable / Non-copyable) */}
          <section id="syntax" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Code2 className="w-4 h-4 text-cyan-500" />
                Syntax Blueprint
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Read &amp; type manually — copying disabled
              </span>
            </div>
            <div
              onCopy={handleBlockedBlueprintCopy}
              onCut={handleBlockedBlueprintCopy}
              onContextMenu={handleBlockedBlueprintCopy}
              onDragStart={handleBlockedBlueprintCopy}
              className="bg-[#090d16] text-indigo-300 p-4 rounded-xl font-mono text-xs overflow-x-auto border border-slate-800 leading-relaxed select-none cursor-default"
            >
              <pre className="select-none">{lesson.syntax}</pre>
            </div>
          </section>

          {/* Section: TRY IT YOURSELF (Empty Hand-Typed Sandbox with Customizable Height & Fullscreen) */}
          <section
            id="try-it-yourself"
            className={
              isSandboxFullscreen
                ? 'fixed inset-0 z-50 bg-[#fafbfc] dark:bg-[#090d16] p-4 sm:p-6 flex flex-col gap-3 overflow-y-auto'
                : 'space-y-4 pt-4'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-emerald-500" />
                  <span>Try It Yourself (Live Sandbox)</span>
                  {isSandboxFullscreen && (
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      — {lesson.title}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Type your {language?.name || lesson.languageId} code from scratch (copy-paste disabled) and press Run &amp; Verify (or Ctrl+Enter).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* View mode toggle */}
                <div
                  role="group"
                  aria-label="Sandbox layout mode"
                  className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setSandboxViewMode('split')}
                    title="Split View"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                      sandboxViewMode === 'split'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSandboxViewMode('code')}
                    title="Code Only"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                      sandboxViewMode === 'code'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSandboxViewMode('preview')}
                    title="Preview Only"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                      sandboxViewMode === 'preview'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Preview</span>
                  </button>
                </div>

                {/* Editor height presets (shown in inline mode) */}
                {!isSandboxFullscreen && (
                  <div
                    role="group"
                    aria-label="Sandbox editor height"
                    className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
                  >
                    {SANDBOX_HEIGHT_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleChangeSandboxHeight(preset.value)}
                        title={preset.title}
                        className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition ${
                          sandboxHeightPx === preset.value
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Audio mute toggle */}
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={audioMuted ? 'Unmute completion audio' : 'Mute completion audio'}
                  title={audioMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-indigo-500" />}
                </button>

                {(lesson.languageId === 'html' ||
                  lesson.languageId === 'css' ||
                  lesson.languageId === 'javascript') && (
                  <button
                    type="button"
                    onClick={handleOpenInCodeLab}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition whitespace-nowrap"
                    title="Continue editing this snippet in the full Code Lab IDE"
                  >
                    <span>Open in Code Lab</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetCode}
                  aria-label="Clear sandbox"
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Clear Sandbox"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsSandboxFullscreen((prev) => !prev)}
                  aria-label={isSandboxFullscreen ? 'Exit fullscreen sandbox' : 'Expand sandbox fullscreen'}
                  title={isSandboxFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  {isSandboxFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  {isSandboxFullscreen && <span className="hidden sm:inline">Exit</span>}
                </button>

                <button
                  type="button"
                  onClick={handleRunAndVerify}
                  disabled={isRunning}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-xs shadow-xs transition whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>{isRunning ? 'Verifying...' : 'Run & Verify'}</span>
                </button>
              </div>
            </div>

            {/* Editor & Live Preview Grid */}
            <div
              className={`grid gap-4 ${
                sandboxViewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              } ${isSandboxFullscreen ? 'flex-1 min-h-0' : ''}`}
            >
              {sandboxViewMode !== 'preview' && (
                <div
                  style={isSandboxFullscreen ? undefined : { height: `${sandboxHeightPx}px` }}
                  className={isSandboxFullscreen ? 'h-full min-h-[360px]' : ''}
                >
                  <CodeEditor
                    code={editorCode}
                    onChange={setEditorCode}
                    language={lesson.languageId}
                    disableCopyPaste={true}
                    runLabel="Run & Verify"
                    onRun={handleRunAndVerify}
                    onReset={handleResetCode}
                    minHeight="100%"
                  />
                </div>
              )}
              {sandboxViewMode !== 'code' && (
                <div
                  style={isSandboxFullscreen ? undefined : { height: `${sandboxHeightPx}px` }}
                  className={isSandboxFullscreen ? 'h-full min-h-[360px]' : ''}
                >
                  <LivePreview
                    compiledHtml={compiledHtml}
                    sqlResult={sqlResult}
                    consoleMessages={consoleMessages}
                    onClearConsole={() => setConsoleMessages([])}
                    language={lesson.languageId}
                    onRefresh={handleRunAndVerify}
                  />
                </div>
              )}
            </div>

            {/* Verification Feedback Banner */}
            {verificationResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  verificationResult.passed
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                }`}
              >
                <div className="flex items-start gap-2 font-semibold">
                  {verificationResult.passed ? (
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{verificationResult.message}</span>
                </div>
                {verificationResult.missingItems && verificationResult.missingItems.length > 0 && (
                  <ul className="list-disc list-inside pl-6 space-y-1 font-medium">
                    {verificationResult.missingItems.map((item, idx) => (
                      <li key={idx}>Missing or incomplete: {item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Section: Explanation & Active Retrieval Expected Output */}
          <section id="explanation" className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Explanation &amp; Expected Output
            </h2>
            <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {lesson.explanation}
              </p>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Quick Check: Can you predict the output?
                  </span>
                  <button
                    type="button"
                    onClick={() => setOutputRevealed((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:border-indigo-400 transition"
                  >
                    {outputRevealed ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide Output</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Reveal Expected Output</span>
                      </>
                    )}
                  </button>
                </div>

                {outputRevealed ? (
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                    {lesson.expectedOutput}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Think through what the code prints or renders first, then reveal to check your reasoning.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Section: Important Notes & Common Mistakes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 bg-blue-50/50 dark:bg-blue-950/20 rounded-xl border border-blue-200/70 dark:border-blue-900/40 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Important Notes
              </h3>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-disc list-inside">
                {lesson.importantNotes.map((note, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-5 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200/70 dark:border-rose-900/40 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Common Mistakes
              </h3>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-disc list-inside">
                {lesson.commonMistakes.map((mistake, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {mistake}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom Previous & Next Navigation */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            {prevLesson ? (
              <button
                type="button"
                onClick={() => onNavigate(`#/learn/${languageId}/${prevLesson.id}`)}
                className="inline-flex items-center gap-2 min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous: {prevLesson.title}</span>
              </button>
            ) : (
              <div />
            )}

            {nextLesson ? (
              <button
                type="button"
                onClick={() => onNavigate(`#/learn/${languageId}/${nextLesson.id}`)}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white hover:bg-indigo-600 text-xs font-semibold transition"
              >
                <span>Next: {nextLesson.title}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenInCodeLab}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
              >
                <span>Finish Track &amp; Build in Code Lab</span>
                <Code2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>

        {/* RIGHT COLUMN: Table of Contents */}
        <aside className="lg:col-span-2 hidden lg:block sticky top-20 text-xs space-y-3">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
            On This Page
          </p>
          <nav aria-label="Lesson sections" className="space-y-2 text-slate-500 dark:text-slate-400">
            <a href="#what-is-it" className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition">
              What is it?
            </a>
            <a href="#why-use-it" className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition">
              Why use it?
            </a>
            {lesson.practice && (
              <a href="#task" className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Your Task
              </a>
            )}
            <a href="#syntax" className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition">
              Syntax Blueprint
            </a>
            <a
              href="#try-it-yourself"
              className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition font-semibold text-indigo-600 dark:text-indigo-400"
            >
              Try It Yourself
            </a>
            <a href="#explanation" className="block hover:text-indigo-600 dark:hover:text-indigo-400 transition">
              Expected Output
            </a>
          </nav>
        </aside>
      </div>
    </div>
  );
};
