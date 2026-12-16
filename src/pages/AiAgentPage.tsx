import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot,
  Play,
  Send,
  Wrench,
  Code2,
  FolderOpen,
  Download,
  Copy,
  Check,
  Plus,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Terminal,
  ArrowRight,
  FileCode,
  Layout,
  RefreshCw,
} from 'lucide-react';
import { CodeEditor } from '../components/CodeEditor';
import { LivePreview } from '../components/LivePreview';
import { LanguageIcon } from '../components/LanguageIcon';
import { useToast } from '../components/Toast';
import { executionService, initSqlDatabase } from '../services/executionService';
import { storageService } from '../services/storageService';
import { getBackendBaseUrl } from '../services/apiConfig';
import { withTimeout, isOfflineError, useOnlineStatus } from '../utils/asyncHelpers';
import { ConsoleOutputMessage, LanguageId, Project, ProjectFile } from '../types';

type AgentMode = 'build' | 'debug' | 'refactor' | 'explain';
type TargetLang = 'auto' | 'html-web' | 'python' | 'sql' | 'c' | 'cpp' | 'java' | 'php';

interface GeneratedFileItem {
  name: string;
  language: string;
  content: string;
}

interface AgentTurn {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  steps?: string[];
  explanationNotes?: string;
  nextSuggestions?: string[];
  runLanguage?: string;
  fileCount?: number;
  retryPrompt?: string;
  retryMode?: AgentMode;
  retryLang?: TargetLang;
  retryRuntimeError?: string;
  timestamp: number;
}

const STARTER_TASKS: Array<{
  title: string;
  lang: TargetLang;
  mode: AgentMode;
  prompt: string;
}> = [
  {
    title: 'Expense Tracker Web App',
    lang: 'html-web',
    mode: 'build',
    prompt:
      'Build a responsive Expense Tracker web app in HTML, CSS, and JavaScript with categories, live balance summary, add/delete items, and localStorage persistence.',
  },
  {
    title: 'Python Grade Analyzer Script',
    lang: 'python',
    mode: 'build',
    prompt:
      'Write a clean Python script that analyzes a dataset of student test scores, computes mean, median, pass rate, top performer, and prints a formatted summary report.',
  },
  {
    title: 'C++ Binary Search + Unit Tests',
    lang: 'cpp',
    mode: 'build',
    prompt:
      'Implement overflow-safe iterative Binary Search and lower_bound in C++17 with a clean suite of test assertions in main() verifying edge cases.',
  },
  {
    title: 'SQL Student Analytics Query',
    lang: 'sql',
    mode: 'build',
    prompt:
      'Write a SQL query against tables students(id, name, track, xp) and enrollments(student_id, course_id, score, status) to rank top tracks by average score and completed count.',
  },
  {
    title: 'C Linked List Implementation',
    lang: 'c',
    mode: 'build',
    prompt:
      'Write a complete memory-safe Singly Linked List in C supporting push_front, push_back, print_list, reverse_list, and free_list with sample output in main().',
  },
  {
    title: 'Interactive Pomodoro Study Timer',
    lang: 'html-web',
    mode: 'build',
    prompt:
      'Create a responsive Pomodoro study timer with 25-min focus / 5-min break presets, start/pause/reset controls, visual countdown ring, and completed session counter.',
  },
];

function inferProjectLanguage(files: GeneratedFileItem[], runLang: string): LanguageId {
  const lower = runLang.toLowerCase();
  if (lower === 'python') return 'python';
  if (lower === 'sql') return 'sql';
  if (lower === 'c') return 'c';
  if (lower === 'cpp') return 'cpp';
  if (lower === 'java') return 'java';
  if (lower === 'php') return 'php';
  if (lower === 'go') return 'go';
  if (lower === 'rust') return 'rust';
  if (lower === 'csharp') return 'csharp';
  const first = files[0]?.name.toLowerCase() || '';
  if (first.endsWith('.py')) return 'python';
  if (first.endsWith('.sql')) return 'sql';
  if (first.endsWith('.c')) return 'c';
  if (first.endsWith('.cpp')) return 'cpp';
  if (first.endsWith('.java')) return 'java';
  return 'html';
}

function renderFileBadgeIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return <LanguageIcon id="html" size={14} />;
  if (lower.endsWith('.css')) return <LanguageIcon id="css" size={14} />;
  if (lower.endsWith('.js') || lower.endsWith('.ts')) return <LanguageIcon id="javascript" size={14} />;
  if (lower.endsWith('.py')) return <LanguageIcon id="python" size={14} />;
  if (lower.endsWith('.sql')) return <LanguageIcon id="sql" size={14} />;
  if (lower.endsWith('.c')) return <LanguageIcon id="c" size={14} />;
  if (lower.endsWith('.cpp')) return <LanguageIcon id="cpp" size={14} />;
  if (lower.endsWith('.java')) return <LanguageIcon id="java" size={14} />;
  if (lower.endsWith('.php')) return <LanguageIcon id="php" size={14} />;
  return <FileCode className="w-3.5 h-3.5 text-slate-400" />;
}

export const AiAgentPage: React.FC<{ onNavigate: (route: string) => void }> = ({ onNavigate }) => {
  const { toast } = useToast();

  const [mode, setMode] = useState<AgentMode>('build');
  const [targetLanguage, setTargetLanguage] = useState<TargetLang>('auto');
  const [promptInput, setPromptInput] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [turns, setTurns] = useState<AgentTurn[]>([]);

  const [files, setFiles] = useState<GeneratedFileItem[]>([
    {
      name: 'index.html',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Codevaible AI Workspace</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <h1>Codevaible AI Agent Ready</h1>
    <p>Describe an app, algorithm, SQL query, or bug on the left and click Generate &amp; Run.</p>
  </main>
  <script src="script.js"></script>
</body>
</html>`,
    },
    {
      name: 'styles.css',
      language: 'css',
      content: `body {
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f8fafc;
  color: #0f172a;
}

.card {
  max-width: 520px;
  padding: 2rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

h1 {
  margin: 0 0 0.5rem;
  font-size: 1.5rem;
}

p {
  margin: 0;
  color: #475569;
  line-height: 1.6;
}`,
    },
    {
      name: 'script.js',
      language: 'javascript',
      content: `console.log('Codevaible AI workspace initialized.');`,
    },
  ]);

  const [activeFileIndex, setActiveFileIndex] = useState<number>(0);
  const [runLanguage, setRunLanguage] = useState<string>('html-web');
  const [rightView, setRightView] = useState<'split' | 'code' | 'preview'>('split');

  // Execution & preview output state
  const [compiledHtml, setCompiledHtml] = useState<string>('');
  const [executionKey, setExecutionKey] = useState<string>('init');
  const [sqlResult, setSqlResult] = useState<{ columns: string[]; rows: any[] } | undefined>(undefined);
  const [consoleMessages, setConsoleMessages] = useState<ConsoleOutputMessage[]>([]);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [lastRuntimeError, setLastRuntimeError] = useState<string | null>(null);
  const [exitCode, setExitCode] = useState<number | null>(null);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | undefined>(undefined);
  const [copiedFile, setCopiedFile] = useState<boolean>(false);
  const isOnline = useOnlineStatus();

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, isGenerating]);

  const activeFile = files[activeFileIndex] || files[0];

  const executeWorkspaceFiles = useCallback(
    async (targetFiles: GeneratedFileItem[], execLang: string) => {
      if (!targetFiles.length) return;
      setIsExecuting(true);
      setLastRuntimeError(null);
      setSqlResult(undefined);

      const normalized = execLang.toLowerCase();
      const firstFile = targetFiles[0];
      const hasHtml = targetFiles.some((f) => f.name.toLowerCase().endsWith('.html'));

      try {
        if (normalized === 'html-web' || hasHtml) {
          const virtualFiles = targetFiles.map((f) => ({
            name: f.name,
            language: f.language as any,
            content: f.content,
          }));
          const res = executionService.bundleWebProject(virtualFiles);
          setCompiledHtml(res.compiledHtml || '');
          setExecutionKey(`web-${Date.now()}`);
          setConsoleMessages(res.messages);
          setExitCode(res.success ? 0 : 1);
          if (!res.success && res.messages.length > 0) {
            setLastRuntimeError(res.messages.map((m) => m.text).join('\n'));
          }
          setIsExecuting(false);
          return;
        }

        if (normalized === 'javascript') {
          const jsContent = targetFiles.map((f) => f.content).join('\n');
          const res = executionService.bundleWebProject([
            {
              name: 'index.html',
              language: 'html',
              content: `<!DOCTYPE html><html><body style="font-family:system-ui;padding:16px;background:#fff;color:#0f172a;"><h3>JavaScript Output</h3><pre id="out"></pre><script>(function(){const o=document.getElementById('out');const orig=console.log;console.log=(...a)=>{orig(...a);o.textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x,null,2):String(x)).join(' ')+'\\n';};})();\n${jsContent.replace(/<\/script>/gi, '<\\/script>')}\n</script></body></html>`,
            },
          ]);
          setCompiledHtml(res.compiledHtml || '');
          setExecutionKey(`js-${Date.now()}`);
          setConsoleMessages(res.messages);
          setExitCode(0);
          setIsExecuting(false);
          return;
        }

        if (normalized === 'sql' || firstFile.name.toLowerCase().endsWith('.sql')) {
          await initSqlDatabase();
          const res = await executionService.executeSql(firstFile.content);
          setCompiledHtml('');
          setSqlResult(res.sqlResult);
          setConsoleMessages(res.messages);
          setExitCode(res.success ? 0 : 1);
          setExecutionTimeMs(res.sqlResult?.executionTimeMs);
          if (!res.success) {
            setLastRuntimeError(res.runtimeError || 'SQL execution failed');
          }
          setIsExecuting(false);
          return;
        }

        const backendLangs = ['python', 'c', 'cpp', 'java', 'php', 'go', 'rust', 'csharp'];
        const resolvedBackendLang = backendLangs.includes(normalized)
          ? normalized
          : firstFile.language;

        if (backendLangs.includes(resolvedBackendLang)) {
          setCompiledHtml('');
          const res = await withTimeout(
            executionService.executeBackendLanguage({
              language: resolvedBackendLang,
              code: firstFile.content,
              files: targetFiles.map((f) => ({ name: f.name, content: f.content })),
            }),
            25000,
            'Sandbox execution timed out. Check for infinite loops or network issues and run again.'
          );
          setConsoleMessages(res.messages);
          setExitCode(res.exitCode ?? (res.success ? 0 : 1));
          setExecutionTimeMs(res.executionTimeMs);
          if (!res.success) {
            setLastRuntimeError(res.runtimeError || 'Program execution failed');
          }
          setIsExecuting(false);
          return;
        }

        setIsExecuting(false);
      } catch (err: any) {
        setIsExecuting(false);
        const errMsg = isOfflineError(err)
          ? 'Cannot run backend languages while offline. Reconnect and try again.'
          : err?.message || 'Execution failed';
        setLastRuntimeError(errMsg);
        setConsoleMessages((prev) => [
          ...prev,
          {
            id: `exec-err-${Date.now()}`,
            type: 'error',
            text: errMsg,
            timestamp: new Date().toLocaleTimeString(),
          },
        ]);
      }
    },
    []
  );

  // Initial render preview of starter HTML workspace
  useEffect(() => {
    executeWorkspaceFiles(files, 'html-web');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const callAiAgent = async (
    userPrompt: string,
    overrideMode?: AgentMode,
    overrideLang?: TargetLang,
    runtimeErrorText?: string
  ) => {
    const cleanPrompt = userPrompt.trim();
    if (!cleanPrompt || isGenerating) return;

    const effectiveMode = overrideMode || mode;
    const effectiveLang = overrideLang || targetLanguage;

    if (!isOnline) {
      setTurns((prev) => [
        ...prev,
        {
          id: `turn-err-${Date.now()}`,
          role: 'error',
          text: 'You appear to be offline. Reconnect to the internet and retry your AI Agent request.',
          retryPrompt: cleanPrompt,
          retryMode: effectiveMode,
          retryLang: effectiveLang,
          retryRuntimeError: runtimeErrorText,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    const userTurn: AgentTurn = {
      id: `turn-u-${Date.now()}`,
      role: 'user',
      text: cleanPrompt,
      timestamp: Date.now(),
    };
    setTurns((prev) => [...prev, userTurn]);
    setPromptInput('');
    setIsGenerating(true);

    try {
      const baseUrl = getBackendBaseUrl();
      const historyPayload = turns
        .filter((t) => t.role === 'user' || t.role === 'assistant')
        .slice(-6)
        .map((t) => ({ role: t.role, text: t.text }));

      const includeCurrentFiles =
        effectiveMode === 'debug' ||
        effectiveMode === 'refactor' ||
        effectiveMode === 'explain' ||
        Boolean(runtimeErrorText) ||
        turns.length > 0;

      const endpointCandidates = [`${baseUrl}/api/ai/agent`, '/api/ai/agent'];
      let response: Response | null = null;
      let lastFetchErr: any = null;

      for (const endpoint of endpointCandidates) {
        const controller = new AbortController();
        const timerId = window.setTimeout(() => controller.abort(), 45000);
        try {
          response = await fetch(endpoint, {
            method: 'POST',
            signal: controller.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: cleanPrompt,
              mode: effectiveMode,
              targetLanguage: effectiveLang,
              runtimeError: runtimeErrorText || '',
              currentFiles: includeCurrentFiles ? files : [],
              history: historyPayload,
            }),
          });
          window.clearTimeout(timerId);
          break;
        } catch (err) {
          window.clearTimeout(timerId);
          lastFetchErr = err;
        }
      }

      if (!response) {
        throw lastFetchErr || new Error('Could not reach Codevaible AI Agent server endpoint.');
      }

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || `AI Agent returned HTTP ${response.status}`);
      }

      const generatedFiles: GeneratedFileItem[] = Array.isArray(data.files) ? data.files : [];
      const nextRunLang = String(data.runLanguage || 'none').toLowerCase();

      if (generatedFiles.length > 0) {
        setFiles(generatedFiles);
        setActiveFileIndex(0);
        setRunLanguage(nextRunLang);
      }

      const assistantTurn: AgentTurn = {
        id: `turn-a-${Date.now()}`,
        role: 'assistant',
        text: data.summary || 'Completed your code task.',
        steps: Array.isArray(data.steps) ? data.steps : [],
        explanationNotes: data.explanationNotes || '',
        nextSuggestions: Array.isArray(data.nextSuggestions) ? data.nextSuggestions : [],
        runLanguage: nextRunLang,
        fileCount: generatedFiles.length,
        timestamp: Date.now(),
      };
      setTurns((prev) => [...prev, assistantTurn]);

      if (generatedFiles.length > 0 && nextRunLang !== 'none') {
        const joinedCode = generatedFiles.map((f) => f.content).join('\n');
        const needsStdin =
          /\b(input\(|scanf\(|fgets\(|cin\s*>>|Scanner\b)/.test(joinedCode);
        if (!needsStdin) {
          await executeWorkspaceFiles(generatedFiles, nextRunLang);
        } else {
          setConsoleMessages([
            {
              id: `stdin-note-${Date.now()}`,
              type: 'info',
              text: 'Interactive input detected. Click "Run Code" when ready to execute in sandbox.',
              timestamp: new Date().toLocaleTimeString(),
            },
          ]);
        }
      }
    } catch (err: any) {
      const isAborted = err?.name === 'AbortError';
      const msg = isAborted
        ? 'AI Agent request timed out. Please try again with a shorter request or check your connection.'
        : isOfflineError(err)
        ? 'Connection lost while contacting AI Agent. Check your internet and click Retry.'
        : err?.message || 'Unable to generate code right now.';
      setTurns((prev) => [
        ...prev,
        {
          id: `turn-err-${Date.now()}`,
          role: 'error',
          text: msg,
          retryPrompt: cleanPrompt,
          retryMode: effectiveMode,
          retryLang: effectiveLang,
          retryRuntimeError: runtimeErrorText,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateActiveCode = (newContent: string) => {
    setFiles((prev) =>
      prev.map((f, idx) => (idx === activeFileIndex ? { ...f, content: newContent } : f))
    );
  };

  const handleAddBlankFile = () => {
    const idx = files.length + 1;
    const newFile: GeneratedFileItem = {
      name: `file${idx}.js`,
      language: 'javascript',
      content: '// New file\n',
    };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileIndex(files.length);
  };

  const handleOpenInCodeLab = () => {
    const newId = 'proj-ai-' + Date.now();
    const projectLang = inferProjectLanguage(files, runLanguage);
    const projectFiles: ProjectFile[] = files.map((f, idx) => ({
      id: `f-${newId}-${idx}`,
      name: f.name,
      language: (f.language as LanguageId) || projectLang,
      content: f.content,
      isEntry: idx === 0,
    }));

    const firstUserPrompt = turns.find((t) => t.role === 'user')?.text || 'AI Generated Project';
    const title = firstUserPrompt.slice(0, 42) + (firstUserPrompt.length > 42 ? '...' : '');

    const newProject: Project = {
      id: newId,
      title: `AI: ${title}`,
      description: 'Generated by Codevaible AI Agent',
      language: projectLang,
      files: projectFiles,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const existing = storageService.getProjects();
    storageService.saveProjects([newProject, ...existing]);
    toast('Saved project! Opening in Code Lab IDE...', undefined, 'success');
    onNavigate(`#/code-lab?project=${newId}`);
  };

  const handleCopyActiveFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 1800);
      toast(`Copied ${activeFile.name} to clipboard`, undefined, 'success');
    } catch {
      toast('Clipboard permission denied', undefined, 'error');
    }
  };

  const handleDownloadActiveFile = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleResetAgent = () => {
    setTurns([]);
    setLastRuntimeError(null);
    setConsoleMessages([]);
    setSqlResult(undefined);
    toast('Started a fresh AI Agent session', undefined, 'info');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Top Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
            <Bot className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              Codevaible AI Coding Agent
            </span>
            <span aria-hidden="true">·</span>
            <span>Real Code Generation &amp; Live Sandbox Execution</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Build, Execute &amp; Debug with AI
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetAgent}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Session</span>
          </button>

          <button
            type="button"
            onClick={handleOpenInCodeLab}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open in Code Lab IDE</span>
          </button>
        </div>
      </div>

      {/* Main Dual-Pane Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT PANE: AGENT PROMPT, TASK PLAN & STEPS (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden min-h-[600px] lg:max-h-[780px]">
          {/* Mode & Language Controls */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'build', label: 'Build App' },
                  { id: 'debug', label: 'Fix Code' },
                  { id: 'refactor', label: 'Optimize' },
                  { id: 'explain', label: 'Explain' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                    mode === m.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="agent-lang-select"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 shrink-0"
              >
                Target Stack
              </label>
              <select
                id="agent-lang-select"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as TargetLang)}
                className="flex-1 max-w-[230px] min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="auto">Auto-Detect from Prompt</option>
                <option value="html-web">HTML + CSS + JavaScript</option>
                <option value="python">Python 3 (Real Sandbox)</option>
                <option value="sql">SQL Queries (Live Tables)</option>
                <option value="c">C (GCC Compiler)</option>
                <option value="cpp">C++17 (G++ Compiler)</option>
                <option value="java">Java</option>
                <option value="php">PHP</option>
              </select>
            </div>
          </div>

          {/* Conversation & Real Execution Trace */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {turns.length === 0 ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    What should the AI Agent build for you?
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Generate complete runnable web projects, Python scripts, C/C++ algorithms, or SQL queries. Everything runs directly in Codevaible&apos;s live preview and compilers.
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                    One-Click Real Engineering Tasks
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {STARTER_TASKS.map((task) => (
                      <button
                        key={task.title}
                        type="button"
                        onClick={() => {
                          setMode(task.mode);
                          setTargetLanguage(task.lang);
                          callAiAgent(task.prompt, task.mode, task.lang);
                        }}
                        disabled={isGenerating}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 bg-slate-50/70 dark:bg-slate-800/40 text-left transition flex items-center justify-between gap-2 group"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                            {task.title}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                            {task.prompt}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              turns.map((turn) => {
                if (turn.role === 'user') {
                  return (
                    <div
                      key={turn.id}
                      className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                    >
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 block mb-1">
                        You
                      </span>
                      {turn.text}
                    </div>
                  );
                }

                if (turn.role === 'error') {
                  return (
                    <div
                      key={turn.id}
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-2"
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Agent Notice</span>
                      </div>
                      <p className="leading-relaxed">{turn.text}</p>
                      {turn.retryPrompt && (
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() =>
                            callAiAgent(
                              turn.retryPrompt!,
                              turn.retryMode,
                              turn.retryLang,
                              turn.retryRuntimeError
                            )
                          }
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={turn.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        Codevaible AI Agent
                      </span>
                      {turn.fileCount !== undefined && turn.fileCount > 0 && (
                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          {turn.fileCount} file{turn.fileCount > 1 ? 's' : ''} ready
                        </span>
                      )}
                    </div>

                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {turn.text}
                    </p>

                    {turn.steps && turn.steps.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                          Actions Executed
                        </span>
                        <ul className="space-y-1">
                          {turn.steps.map((step, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {turn.explanationNotes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                        {turn.explanationNotes}
                      </p>
                    )}

                    {turn.nextSuggestions && turn.nextSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {turn.nextSuggestions.map((sug, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={isGenerating}
                            onClick={() => callAiAgent(sug)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 transition text-left"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isGenerating && (
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex items-center gap-3 text-xs text-indigo-700 dark:text-indigo-300 font-semibold">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Codevaible AI Agent is engineering and writing your files...</span>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              callAiAgent(promptInput);
            }}
            className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/60 dark:bg-slate-900"
          >
            <textarea
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  callAiAgent(promptInput);
                }
              }}
              rows={3}
              placeholder="Ask Codevaible AI Agent to generate an app, write Python/C++ code, fix a bug in the editor, or create SQL queries..."
              className="w-full p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none text-xs sm:text-sm text-slate-900 dark:text-white resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Enter to run · Shift+Enter newline
              </span>
              <button
                type="submit"
                disabled={isGenerating || !promptInput.trim()}
                aria-busy={isGenerating}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Generate &amp; Run</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT PANE: EDITABLE WORKSPACE + LIVE SANDBOX OUTPUT (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden min-h-[600px] lg:max-h-[780px]">
          {/* Workspace File Tabs & Action Toolbar */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            {/* File Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
              {files.map((file, idx) => (
                <button
                  key={`${file.name}-${idx}`}
                  type="button"
                  onClick={() => setActiveFileIndex(idx)}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition whitespace-nowrap shrink-0 border ${
                    activeFileIndex === idx
                      ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  {renderFileBadgeIcon(file.name)}
                  <span>{file.name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddBlankFile}
                title="Add new file"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Run, Fix, Copy, View Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'split', label: 'Split', icon: Layout },
                    { id: 'code', label: 'Code', icon: Code2 },
                    { id: 'preview', label: 'Output', icon: Terminal },
                  ] as const
                ).map((v) => {
                  const Icon = v.icon;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setRightView(v.id)}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition whitespace-nowrap ${
                        rightView === v.id
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span className="hidden sm:inline">{v.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleCopyActiveFile}
                title="Copy current file"
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition whitespace-nowrap"
              >
                {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedFile ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadActiveFile}
                title="Download current file"
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={isExecuting}
                onClick={() => executeWorkspaceFiles(files, runLanguage)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition whitespace-nowrap"
              >
                {isExecuting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-white" />
                )}
                <span>Run Code</span>
              </button>
            </div>
          </div>

          {/* Self-Healing Fix Banner if Sandbox Reported Error */}
          {lastRuntimeError && (
            <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-medium truncate max-w-md">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="truncate">Error detected in sandbox output</span>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() =>
                  callAiAgent(
                    'Fix the error in the current workspace files and verify all logic cleanly.',
                    'debug',
                    targetLanguage,
                    lastRuntimeError
                  )
                }
                className="min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition whitespace-nowrap"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Auto-Fix with AI Agent</span>
              </button>
            </div>
          )}

          {/* Split Editor + Live Preview Body */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {rightView !== 'preview' && activeFile && (
              <div
                className={`${
                  rightView === 'split' ? 'h-[52%] min-h-[240px]' : 'flex-1'
                } border-b border-slate-200 dark:border-slate-800 overflow-hidden`}
              >
                <CodeEditor
                  code={activeFile.content}
                  onChange={handleUpdateActiveCode}
                  language={activeFile.language}
                  fileName={activeFile.name}
                  onRun={() => executeWorkspaceFiles(files, runLanguage)}
                  minHeight="240px"
                  className="h-full"
                />
              </div>
            )}

            {rightView !== 'code' && (
              <div className={`${rightView === 'split' ? 'h-[48%] min-h-[220px]' : 'flex-1'} overflow-hidden`}>
                <LivePreview
                  compiledHtml={compiledHtml}
                  executionKey={executionKey}
                  sqlResult={sqlResult}
                  consoleMessages={consoleMessages}
                  onClearConsole={() => setConsoleMessages([])}
                  language={
                    runLanguage === 'html-web'
                      ? 'html'
                      : runLanguage === 'sql'
                      ? 'sql'
                      : files[0]?.language || 'javascript'
                  }
                  onRefresh={() => executeWorkspaceFiles(files, runLanguage)}
                  isRunning={isExecuting}
                  exitCode={exitCode}
                  executionTimeMs={executionTimeMs}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
