import React, { useEffect, useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import { javascript as jsLang } from '@codemirror/lang-javascript';
import { python as pythonLang } from '@codemirror/lang-python';
import { cpp as cppLang } from '@codemirror/lang-cpp';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Gauge,
  Heart,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  ARCADE_CODING_GAMES,
  ArcadeChallengeLevel,
  ArcadeCodingGameId,
} from '../../data/arcadeGamesData';
import { GameMode, UserGameProfile } from '../../types/game';
import { ArcadeGameProgressMap, gameService } from '../../services/gameService';
import { executionService } from '../../services/executionService';
import { gameAudio } from '../../utils/gameAudio';

interface CodingArenaGameProps {
  gameId: ArcadeCodingGameId;
  profile: UserGameProfile;
  arcadeProgress: ArcadeGameProgressMap;
  onProfileUpdated: (updated: UserGameProfile, arcade: ArcadeGameProgressMap) => void;
  onExit: () => void;
  isLoggedIn?: boolean;
  onRequestSaveLogin?: () => void;
}

interface ArenaTestResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

function escapeCloseScriptTag(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script');
}

function safeJsonScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/**
 * Executes JavaScript / DSA student code inside an isolated <iframe sandbox="allow-scripts">
 * without allow-same-origin, eval(), or new Function() in the main app context.
 */
async function runJsInIsolatedSandbox(params: {
  studentCode: string;
  harnessCode: string;
  timeoutMs?: number;
}): Promise<{
  results: ArenaTestResult[];
  logs: string[];
  errors: string[];
  elapsedMs: number;
}> {
  const nonce = `arena_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const safeNonce = safeJsonScript(nonce);
  const safeStudent = escapeCloseScriptTag(params.studentCode);
  const safeHarness = escapeCloseScriptTag(params.harnessCode);

  const srcDoc = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /></head>
<body>
<script>
(function() {
  var NONCE = ${safeNonce};
  window.__logs = [];
  window.__errors = [];
  window.__results = [];
  function fmt(v) {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  console.log = function() {
    window.__logs.push(Array.prototype.slice.call(arguments).map(fmt).join(' '));
  };
  console.warn = function() {
    window.__logs.push('[WARN] ' + Array.prototype.slice.call(arguments).map(fmt).join(' '));
  };
  console.error = function() {
    window.__logs.push('[ERR] ' + Array.prototype.slice.call(arguments).map(fmt).join(' '));
  };
  window.__assertEq = function(id, label, actual, expected) {
    var pass = JSON.stringify(actual) === JSON.stringify(expected);
    window.__results.push({
      id: id,
      label: label,
      passed: pass,
      detail: pass ? 'Verified: ' + fmt(actual) : 'Expected ' + fmt(expected) + ', got ' + fmt(actual)
    });
  };
  window.__assertBool = function(id, label, cond, failMsg) {
    window.__results.push({
      id: id,
      label: label,
      passed: Boolean(cond),
      detail: cond ? 'Verified' : (failMsg || 'Assertion failed')
    });
  };
  window.addEventListener('error', function(ev) {
    window.__errors.push(ev && ev.message ? ev.message : 'Syntax or runtime error');
  });
})();
</script>
<script>
${safeStudent}
</script>
<script>
(async function() {
  var t0 = performance.now();
  try {
    if (window.__errors.length === 0) {
      ${safeHarness}
    }
  } catch (err) {
    window.__errors.push(err && err.message ? err.name + ': ' + err.message : String(err));
  }
  var elapsed = Math.max(1, Math.round((performance.now() - t0) * 100) / 100);
  window.parent.postMessage({
    channel: 'codevaible-arena-js-sandbox',
    nonce: ${safeNonce},
    results: window.__results,
    logs: window.__logs,
    errors: window.__errors,
    elapsedMs: elapsed
  }, '*');
})();
</script>
</body>
</html>`;

  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ results: [], logs: [], errors: ['Sandbox unavailable'], elapsedMs: 0 });
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.width = '10px';
    iframe.style.height = '10px';
    iframe.style.opacity = '0';

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      window.clearTimeout(timer);
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        results: [],
        logs: [],
        errors: ['Execution timed out (>2500ms) — check for infinite loops or exponential recursion!'],
        elapsedMs: 2500,
      });
    }, params.timeoutMs || 2500);

    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== iframe.contentWindow) return;
      const d = ev.data;
      if (!d || d.channel !== 'codevaible-arena-js-sandbox' || d.nonce !== nonce) return;
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        results: Array.isArray(d.results) ? d.results : [],
        logs: Array.isArray(d.logs) ? d.logs : [],
        errors: Array.isArray(d.errors) ? d.errors : [],
        elapsedMs: Number(d.elapsedMs || 1),
      });
    };

    window.addEventListener('message', onMsg);
    iframe.srcdoc = srcDoc;
    document.body.appendChild(iframe);
  });
}

export const CodingArenaGame: React.FC<CodingArenaGameProps> = ({
  gameId,
  arcadeProgress,
  onProfileUpdated,
  onExit,
  isLoggedIn = true,
  onRequestSaveLogin,
}) => {
  const game = ARCADE_CODING_GAMES[gameId];
  const savedIds = arcadeProgress[game.id]?.completedLevelIds || [];

  const [mode, setMode] = useState<GameMode>('challenge');
  const [levelIdx, setLevelIdx] = useState<number>(0);
  const level: ArcadeChallengeLevel = game.levels[levelIdx];

  const [code, setCode] = useState<string>(level.starterCode);
  const [consoleLines, setConsoleLines] = useState<string[]>([]);
  const [testResults, setTestResults] = useState<ArenaTestResult[]>([]);
  const [execError, setExecError] = useState<string | null>(null);
  const [execMs, setExecMs] = useState<number | null>(null);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  const [hearts, setHearts] = useState<number>(3);
  const [mistakes, setMistakes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(level.timeLimitSeconds);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => gameAudio.isMuted());
  const [phase, setPhase] = useState<'PLAYING' | 'VICTORY' | 'GAME_OVER'>('PLAYING');
  const [earnedReward, setEarnedReward] = useState<{ xp: number; coins: number; score: number } | null>(null);

  const editorExtensions = useMemo(() => {
    if (game.editorLang === 'python') return [pythonLang()];
    if (game.editorLang === 'c' || game.editorLang === 'cpp') return [cppLang()];
    return [jsLang({ jsx: false })];
  }, [game.editorLang]);

  const resetForLevel = (idx: number, nextMode: GameMode = mode) => {
    const nextLvl = game.levels[idx];
    setLevelIdx(idx);
    setMode(nextMode);
    setCode(nextLvl.starterCode);
    setConsoleLines([]);
    setTestResults([]);
    setExecError(null);
    setExecMs(null);
    setIsExecuting(false);
    setHearts(3);
    setMistakes(0);
    setTimeLeft(nextLvl.timeLimitSeconds);
    setStartedAt(Date.now());
    setHintsUsed(0);
    setPhase('PLAYING');
    setEarnedReward(null);
  };

  useEffect(() => {
    resetForLevel(0, 'challenge');
  }, [gameId]);

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'challenge') return;
    if (timeLeft <= 0) {
      gameAudio.playGameOver();
      setPhase('GAME_OVER');
      return;
    }
    const t = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timerRef(t));
  }, [phase, mode, timeLeft]);

  function timerRef(id: number) {
    return id;
  }

  const handleRunCode = async () => {
    if (isExecuting) return;
    setIsExecuting(true);
    setExecError(null);
    setConsoleLines([]);
    setTestResults([]);

    if (game.runnerType === 'js-sandbox') {
      const res = await runJsInIsolatedSandbox({
        studentCode: code,
        harnessCode: level.sampleRunnerCode,
      });
      setExecMs(res.elapsedMs);
      setConsoleLines(res.logs.length > 0 ? res.logs : ['(No console output)']);
      if (res.errors.length > 0) {
        setExecError(res.errors.join('\n'));
      }
      setIsExecuting(false);
      return;
    }

    // Backend Python / C / C++ execution
    const hasCustomMain =
      (game.editorLang === 'c' || game.editorLang === 'cpp') && /\bint\s+main\s*\(/.test(code);
    const combinedCode = hasCustomMain ? code : `${code}\n${level.sampleRunnerCode}`;

    const execRes =
      game.editorLang === 'python'
        ? await executionService.executePython(combinedCode)
        : await executionService.executeCompiledLanguage(game.editorLang, combinedCode);

    setExecMs(execRes.executionTimeMs || null);
    const outLogs = execRes.messages.filter((m) => m.type === 'log' || m.type === 'info').map((m) => m.text);
    const errs = execRes.messages.filter((m) => m.type === 'error').map((m) => m.text);
    setConsoleLines(outLogs.length > 0 ? outLogs : execRes.success ? ['Program exited cleanly (0).'] : []);
    if (!execRes.success || errs.length > 0) {
      setExecError(errs.join('\n') || execRes.runtimeError || 'Execution error');
    }
    setIsExecuting(false);
  };

  const handleSubmitSolution = async () => {
    if (isExecuting || phase !== 'PLAYING') return;
    setIsExecuting(true);
    setExecError(null);
    setConsoleLines([]);

    let results: ArenaTestResult[] = [];
    let runtimeErr: string | null = null;
    let measuredMs = 1;

    if (game.runnerType === 'js-sandbox') {
      const res = await runJsInIsolatedSandbox({
        studentCode: code,
        harnessCode: level.testHarnessCode,
      });
      results = res.results;
      measuredMs = res.elapsedMs;
      setConsoleLines(res.logs);
      if (res.errors.length > 0) {
        runtimeErr = res.errors.join('\n');
      }
    } else {
      if ((game.editorLang === 'c' || game.editorLang === 'cpp') && /\bint\s+main\s*\(/.test(code)) {
        runtimeErr = 'Please keep only the target function/class in the editor (remove extra main() so the automated test suite can run).';
      } else {
        const combined = `${code}\n${level.testHarnessCode}`;
        const execRes =
          game.editorLang === 'python'
            ? await executionService.executePython(combined)
            : await executionService.executeCompiledLanguage(game.editorLang, combined);
        measuredMs = execRes.executionTimeMs || 1;

        const allText = execRes.messages.map((m) => m.text);
        const parsedTests: ArenaTestResult[] = [];
        const extraLogs: string[] = [];

        allText.forEach((line) => {
          if (line.startsWith('PASS|') || line.startsWith('FAIL|')) {
            const parts = line.split('|');
            parsedTests.push({
              id: parts[1] || `t${parsedTests.length + 1}`,
              label: parts[2] || 'Test case',
              passed: parts[0] === 'PASS',
              detail: parts[3] || (parts[0] === 'PASS' ? 'Verified' : 'Assertion failed'),
            });
          } else {
            extraLogs.push(line);
          }
        });

        results = parsedTests;
        setConsoleLines(extraLogs);
        if (!execRes.success) {
          runtimeErr =
            execRes.messages.filter((m) => m.type === 'error').map((m) => m.text).join('\n') ||
            execRes.runtimeError ||
            'Compilation or runtime error';
        }
      }
    }

    setExecMs(measuredMs);
    setTestResults(results);
    setExecError(runtimeErr);
    setIsExecuting(false);

    const passedCount = results.filter((r) => r.passed).length;
    const totalCount = results.length;
    const allPassed = !runtimeErr && totalCount > 0 && passedCount === totalCount;
    const roundAccuracy = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

    if (!allPassed) {
      gameAudio.playError();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);

      if (mode === 'challenge') {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          gameAudio.playGameOver();
          setPhase('GAME_OVER');
          const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          const res = await gameService.recordArcadeResult({
            gameId: game.id,
            gameTitle: game.title,
            levelId: level.id,
            levelTitle: level.title,
            levelNumber: level.levelNumber,
            mode,
            score: 0,
            xpEarned: 0,
            coinsEarned: 0,
            accuracy: roundAccuracy,
            mistakes: nextMistakes,
            durationSeconds: duration,
            won: false,
          });
          onProfileUpdated(res.updatedProfile, res.arcadeProgress);
        }
      }
      return;
    }

    // Passed all hidden tests!
    gameAudio.playSuccess();
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });

    const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const speedBonus = mode === 'challenge' ? Math.max(0, timeLeft) * 2 : 0;
    const score =
      mode === 'challenge'
        ? Math.max(120, 250 + speedBonus + hearts * 40 - mistakes * 25 - hintsUsed * 15)
        : 100;

    const res = await gameService.recordArcadeResult({
      gameId: game.id,
      gameTitle: game.title,
      levelId: level.id,
      levelTitle: level.title,
      levelNumber: level.levelNumber,
      mode,
      score,
      xpEarned: mode === 'practice' ? 18 : level.xpReward,
      coinsEarned: mode === 'practice' ? 0 : level.coinReward,
      accuracy: 100,
      mistakes,
      durationSeconds: duration,
      won: true,
    });

    onProfileUpdated(res.updatedProfile, res.arcadeProgress);
    setEarnedReward({ xp: res.xpAwarded, coins: res.coinsAwarded, score });
    setPhase('VICTORY');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Arena Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Exit
          </button>
          <div className="min-w-0">
            <div className={`flex items-center gap-2 text-xs font-semibold ${game.accentClass}`}>
              {gameId === 'dsa-algorithm-race' ? (
                <Gauge className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Cpu className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {game.title} · Level {level.levelNumber}/{game.levels.length} · {level.topic}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {level.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => resetForLevel(levelIdx, 'practice')}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition ${
                mode === 'practice'
                  ? `bg-white dark:bg-slate-900 ${game.badgeTextClass} shadow-xs`
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Practice
            </button>
            <button
              type="button"
              onClick={() => resetForLevel(levelIdx, 'challenge')}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition ${
                mode === 'challenge'
                  ? `bg-white dark:bg-slate-900 ${game.badgeTextClass} shadow-xs`
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Challenge
            </button>
          </div>

          {mode === 'challenge' && (
            <>
              <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      i < hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                {timeLeft}s
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setMuted(gameAudio.toggleMute())}
            aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
            className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Level Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {game.levels.map((lvl, idx) => {
          const cleared = savedIds.includes(lvl.id);
          const active = idx === levelIdx;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetForLevel(idx)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 border transition ${
                active
                  ? `${game.buttonClass} border-transparent text-white`
                  : cleared
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>L{lvl.levelNumber}</span>
              <span className="hidden sm:inline">{lvl.topic}</span>
              {cleared && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {!isLoggedIn && onRequestSaveLogin && (
          <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300">
              Playing as Guest — solve and run real tests freely without logging in.
            </span>
            <button
              type="button"
              onClick={onRequestSaveLogin}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Sign in to Save Progress →
            </button>
          </div>
        )}

        {/* Challenge Prompt Card */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">
              {game.languageLabel} · {level.difficulty}
              {level.complexityTarget ? ` · Target ${level.complexityTarget}` : ''}
            </span>
            <span className="font-mono">
              Reward: +{level.xpReward} XP · +{level.coinReward} Coins
            </span>
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
            {level.prompt}
          </p>
        </div>

        {/* DSA Complexity Race Bar (when playing DSA Algorithm Race) */}
        {gameId === 'dsa-algorithm-race' && (
          <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <Gauge className="w-4 h-4" />
                Algorithm Efficiency Race ({level.complexityTarget} vs Brute-Force O(n²))
              </span>
              {execMs !== null && (
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  Last run: {execMs}ms
                </span>
              )}
            </div>
            <div className="space-y-1.5 text-[11px] font-mono">
              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 dark:text-slate-300 shrink-0">Your Code</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      phase === 'VICTORY'
                        ? 'bg-emerald-500 w-full'
                        : execMs !== null && !execError
                        ? 'bg-rose-500 w-2/3'
                        : 'bg-slate-400 w-1/5'
                    }`}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-500 shrink-0">O(n²) Rival</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-amber-500/70 w-1/3" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Editor + Output Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* CodeMirror Editor */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#1e1e1e] overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-[#181818] border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-300">
              <span>
                challenge.{game.editorLang === 'python' ? 'py' : game.editorLang === 'javascript' ? 'js' : game.editorLang}
              </span>
              <span className="text-[11px] text-slate-400">Editable Code · Line Numbers On</span>
            </div>
            <div className="flex-1 min-h-[260px] max-h-[420px] overflow-auto">
              <CodeMirror
                value={code}
                theme={vscodeDark}
                extensions={editorExtensions}
                onChange={(val) => setCode(val)}
                basicSetup={{
                  lineNumbers: true,
                  highlightActiveLineGutter: true,
                  highlightActiveLine: true,
                  foldGutter: false,
                }}
                minHeight="260px"
                className="text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Live Test Results & Console */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-indigo-500" />
                Output &amp; Test Results
              </span>
              {execMs !== null && (
                <span className="font-mono text-[11px] text-slate-500">{execMs}ms</span>
              )}
            </div>

            <div className="p-4 flex-1 space-y-4 overflow-y-auto max-h-[380px] text-xs">
              {execError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-mono whitespace-pre-wrap">
                  {execError}
                </div>
              )}

              {testResults.length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-slate-700 dark:text-slate-300">
                    Validation Suite ({testResults.filter((r) => r.passed).length}/{testResults.length} Passed)
                  </p>
                  {testResults.map((tr) => (
                    <div
                      key={tr.id}
                      className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                        tr.passed
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {tr.passed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold">{tr.label}</p>
                        <p className="font-mono text-[11px] opacity-85 break-words">{tr.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="font-bold text-slate-600 dark:text-slate-400">Program Console</p>
                <div className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs min-h-[90px] space-y-1 overflow-x-auto">
                  {consoleLines.length === 0 ? (
                    <span className="text-slate-500">
                      Click &ldquo;Run Code&rdquo; to inspect sample output or &ldquo;Submit Solution&rdquo; to run hidden tests.
                    </span>
                  ) : (
                    consoleLines.map((line, i) => (
                      <div key={i} className="whitespace-pre-wrap break-words">
                        {line}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Progressive Hints */}
        {hintsUsed > 0 && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4" />
              Hints Unlocked ({hintsUsed}/{level.hints.length})
            </p>
            <ul className="space-y-1 text-xs text-amber-900 dark:text-amber-200 list-disc pl-4">
              {level.hints.slice(0, hintsUsed).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Victory Card */}
        {phase === 'VICTORY' && earnedReward && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Level {level.levelNumber} Verified!
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    All hidden test cases passed cleanly.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs font-bold">
                <span className="text-indigo-600 dark:text-indigo-400">+{earnedReward.xp} XP</span>
                <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" /> +{earnedReward.coins}
                </span>
                <span className="text-slate-700 dark:text-slate-300">Score {earnedReward.score}</span>
              </div>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900/70 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
              <strong>What You Learned:</strong> {level.explanation}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {levelIdx < game.levels.length - 1 ? (
                <button
                  type="button"
                  onClick={() => resetForLevel(levelIdx + 1)}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 ${game.buttonClass}`}
                >
                  <Sparkles className="w-4 h-4" />
                  Next Level
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Finish &amp; Return to Game Zone
                </button>
              )}
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Replay Level
              </button>
            </div>
          </div>
        )}

        {/* Game Over Card */}
        {phase === 'GAME_OVER' && (
          <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-4">
            <h3 className="text-base font-extrabold text-rose-700 dark:text-rose-300">
              Challenge Ended — Out of Hearts or Time!
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Switch to Practice Mode to debug without heart penalties, or retry Challenge Mode.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx, 'challenge')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Retry Challenge
              </button>
              <button
                type="button"
                onClick={() => resetForLevel(levelIdx, 'practice')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Switch to Practice Mode
              </button>
            </div>
          </div>
        )}

        {/* Action Toolbar */}
        {phase === 'PLAYING' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (hintsUsed < level.hints.length) {
                    gameAudio.playHint();
                    setHintsUsed((h) => h + 1);
                  }
                }}
                disabled={hintsUsed >= level.hints.length}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5"
              >
                <HelpCircle className="w-4 h-4" />
                Hint ({hintsUsed}/{level.hints.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCode(level.starterCode);
                  setTestResults([]);
                  setExecError(null);
                  setConsoleLines([]);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Code
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleRunCode}
                disabled={isExecuting}
                className="min-h-[44px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                {isExecuting ? 'Running...' : 'Run Code'}
              </button>
              <button
                type="button"
                onClick={handleSubmitSolution}
                disabled={isExecuting}
                className={`min-h-[44px] flex-1 sm:flex-none px-6 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ${game.buttonClass}`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isExecuting ? 'Testing...' : 'Submit Solution'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
